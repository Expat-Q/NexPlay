const cron = require('node-cron');
const { ethers } = require('ethers');
const { getDatabase } = require('../config/database.config');
const { logger, logEscrowAlert } = require('../utils/monitoring');
const blockchainConfig = require('../config/blockchain.config');
const { ONCHAIN_PRIZES_ENABLED } = require('../config/features.config');

// Escrow settlement runs against the chain the escrow contract is deployed on,
// which is intentionally separate from the app's default network.
const ESCROW_CHAIN = blockchainConfig.chains[blockchainConfig.escrowChainId];

// Initialize Cron Jobs
function initScheduler() {
  console.log('Initializing Cron Scheduler...');

  // 1. Weekly Leaderboard Reset: Friday 11:00 AM UTC
  cron.schedule('0 11 * * 5', async () => {
    logger.info('CRON: Running Scheduled Leaderboard Reset...');
    await resetLeaderboard();
  }, {
    timezone: 'UTC'
  });

  // 2. Oracle Wallet Low-Gas Alert: Runs Every Hour
  //    Only meaningful when the oracle actually settles onchain.
  if (ONCHAIN_PRIZES_ENABLED) {
    cron.schedule('0 * * * *', async () => {
      await checkOracleGasBalance();
    });

    // 3. Leaderboard Tournament Expiry Settlement: Runs Every 2 Minutes
    cron.schedule('*/2 * * * *', async () => {
      await settleExpiredLeaderboardTournaments();
    });

    // 4. Automated 5-Minute No-Show Check-in Forfeit: Runs Every 1 Minute
    cron.schedule('* * * * *', async () => {
      await autoForfeitNoShowTournamentMatches();
    });

    // 5. Automated Tournament Auto-Fill with Bots on Scheduled Start Time: Runs Every 1 Minute
    cron.schedule('* * * * *', async () => {
      await autoFillUnfilledTournamentsWithBots();
    });

    // Run initial gas check 10 seconds after server boot
    setTimeout(checkOracleGasBalance, 10000);
  } else {
    // Still run Leaderboard tournament auto-settlement even if onchain escrow is disabled
    cron.schedule('*/2 * * * *', async () => {
      await settleExpiredLeaderboardTournaments();
    });

    // Still run 5-Minute No-Show Check-in Forfeit even if onchain escrow is disabled
    cron.schedule('* * * * *', async () => {
      await autoForfeitNoShowTournamentMatches();
    });

    // Still run Tournament Auto-Fill with Bots even if onchain escrow is disabled
    cron.schedule('* * * * *', async () => {
      await autoFillUnfilledTournamentsWithBots();
    });
    logger.info('CRON: Onchain settlement and oracle gas monitoring disabled (ONCHAIN_PRIZES_ENABLED=false).');
  }

  console.log(
    `Cron Scheduler initialized (Leaderboard Reset active; onchain settlement ${
      ONCHAIN_PRIZES_ENABLED ? 'active' : 'DISABLED'
    }).`
  );
}

/**
 * Retry queued onchain tournament escrow payouts
 */
async function retryPendingOnchainSettlements() {
  try {
    const db = await getDatabase();
    const pendingTournaments = await db.collection('tournaments').find({
      onchainSettlementStatus: 'PENDING_RETRY',
    }).limit(10).toArray();

    if (pendingTournaments.length === 0) return;

    logger.info(`CRON: Retrying ${pendingTournaments.length} pending onchain tournament settlements...`);

    const rpcUrl = ESCROW_CHAIN.rpcUrl;
    const oracleKey = process.env.REFEREE_ORACLE_PRIVATE_KEY || process.env.PRIVATE_KEY;
    if (!oracleKey) {
      logger.warn('ONCHAIN_RETRY_SKIPPED: REFEREE_ORACLE_PRIVATE_KEY not configured');
      return;
    }

    const provider = new ethers.JsonRpcProvider(rpcUrl, undefined, { staticNetwork: true });
    const wallet = new ethers.Wallet(oracleKey, provider);
    const escrowAddress = process.env.TOURNAMENT_ESCROW_ADDRESS || '0x4A591bD5f4bf04f68B84475189Efe4753aC67962';

    const escrowAbi = [
      'function owner() external view returns (address)',
      'function tournaments(bytes32) external view returns (bytes32 tournamentId, address sponsor, address tokenAddress, uint256 prizeAmount, uint256 createdAt, uint8 status)',
      'function settleTournament(bytes32 _tournamentId, address[] calldata _winners, uint256[] calldata _payouts) external',
      'function settleTournamentNFT(bytes32 _tournamentId, address _winner) external',
    ];
    const escrowContract = new ethers.Contract(escrowAddress, escrowAbi, wallet);
    let contractOwner = null;
    try {
      contractOwner = await escrowContract.owner();
    } catch {
      contractOwner = process.env.CONTRACT_DEPLOYER_WALLET || process.env.FEE_RECIPIENT_WALLET || '0x61846dCD0c6CC7E4d7C640ebfB1D0a2c159B632e';
    }

    const { resolveRankedPlayers, calculateTournamentPayouts } = require('../utils/payoutCalculator');

    for (const t of pendingTournaments) {
      try {
        const winnerAddress = t.champion?.userId || t.champion?.wallet || t.championId || t.winner_wallet;
        if (!winnerAddress || !winnerAddress.startsWith('0x')) continue;

        let tournamentBytes32 = t.escrowTournamentId;
        if (!tournamentBytes32 && !t.escrowTxHash) {
          logger.warn(
            `ONCHAIN_SETTLEMENT_SKIPPED: Tournament ${t.id} has no persisted escrowTournamentId or escrowTxHash; manual settlement required`
          );
          await db.collection('tournaments').updateOne(
            { id: t.id },
            { $set: { onchainSettlementStatus: 'MANUAL_REVIEW_REQUIRED', onchainSettlementError: 'MISSING_ESCROW_KEY' } }
          );
          continue;
        }

        // Check if DB key is funded; if not and escrowTxHash exists, resolve the actual bytes32 key from tx data
        if (t.escrowTxHash) {
          try {
            let testRecord = tournamentBytes32 ? await escrowContract.tournaments(tournamentBytes32) : null;
            if (!testRecord || Number(testRecord.status) === 0) {
              const depositTx = await provider.getTransaction(t.escrowTxHash);
              if (depositTx?.data && depositTx.data.length >= 74) {
                const resolvedKey = '0x' + depositTx.data.slice(10, 74);
                const resolvedRecord = await escrowContract.tournaments(resolvedKey);
                if (Number(resolvedRecord.status) === 1) {
                  tournamentBytes32 = resolvedKey;
                  await db.collection('tournaments').updateOne(
                    { id: t.id },
                    { $set: { escrowTournamentId: resolvedKey } }
                  );
                  logger.info(`ONCHAIN: Resolved funded escrow key from tx for ${t.id}: ${resolvedKey}`);
                }
              }
            }
          } catch (rErr) {
            logger.warn(`ONCHAIN: Error resolving bytes32 key for ${t.id}: ${rErr.message}`);
          }
        }

        let tx;
        const isNftPrize = Boolean(t.isNft);

        if (isNftPrize) {
          // Live NFT Escrow Settlement
          if (Array.isArray(t.escrowDepositIds) && t.escrowDepositIds.length > 0) {
            for (const depId of t.escrowDepositIds) {
              tx = await escrowContract.settleTournamentNFT(depId, winnerAddress);
            }
          } else {
            tx = await escrowContract.settleTournamentNFT(tournamentBytes32, winnerAddress);
          }
        } else {
          // Check onchain record directly to get exact deposited prizeAmount
          const onchainRecord = await escrowContract.tournaments(tournamentBytes32);
          const onchainStatus = Number(onchainRecord.status);
          const onchainPrizeAmount = onchainRecord.prizeAmount;

          if (onchainStatus !== 1 || onchainPrizeAmount <= 0n) {
            if (onchainStatus === 2) {
              logger.info(`ONCHAIN_ALREADY_SETTLED: Tournament ${t.id} was already settled onchain.`);
              await db.collection('tournaments').updateOne(
                { id: t.id },
                { $set: { onchainSettlementStatus: 'SETTLED_ONCHAIN', onchainSettledAt: new Date() } }
              );
            } else {
              logger.warn(`ONCHAIN_SETTLEMENT_SKIPPED: Tournament ${t.id} not active or unfunded onchain (status=${onchainStatus}, prize=${onchainPrizeAmount})`);
            }
            continue;
          }

          const rankedPlayers = resolveRankedPlayers(t);
          const maxPlayers = Number(t.maxPlayers || 16);
          const { winners, payouts, feeAmount, distributablePrize } = calculateTournamentPayouts(
            onchainPrizeAmount,
            rankedPlayers,
            maxPlayers,
            contractOwner
          );

          logger.info(`CRON: Broadcasting settleTournament for ${t.id} onchain (${winners.join(', ')})... Total: ${onchainPrizeAmount}, 5% Deployer Fee: ${feeAmount}, 95% Distributable: ${distributablePrize}`);
          if (Array.isArray(t.escrowDepositIds) && t.escrowDepositIds.length > 0) {
            for (const depId of t.escrowDepositIds) {
              tx = await escrowContract.settleTournament(depId, winners, payouts);
            }
          } else {
            tx = await escrowContract.settleTournament(tournamentBytes32, winners, payouts);
          }
        }

        await tx.wait(1);

        await db.collection('tournaments').updateOne(
          { id: t.id },
          {
            $set: {
              onchainSettlementStatus: 'SETTLED_ONCHAIN',
              onchainSettlementTxHash: tx.hash,
              onchainSettledAt: new Date(),
            },
          }
        );
        logger.info(`ONCHAIN_SETTLEMENT_SUCCESS: Tournament ${t.id} settled onchain`, { txHash: tx.hash });
      } catch (innerErr) {
        logger.error(`ONCHAIN_SETTLEMENT_FAILED: Tournament ${t.id}`, { error: innerErr.message });
      }
    }
  } catch (err) {
    logger.error('CRON_ONCHAIN_RETRY_ERROR', { error: err.message });
  }
}

/**
 * Automatically evaluate and crown champions for expired leaderboard tournaments
 */
async function settleExpiredLeaderboardTournaments() {
  try {
    const db = await getDatabase();
    const now = new Date();

    const expiredTournaments = await db.collection('tournaments').find({
      tournamentType: 'LEADERBOARD',
      status: { $in: ['LIVE', 'REGISTRATION_OPEN', 'OPEN', 'UPCOMING'] },
      endTime: { $lte: now }
    }).limit(10).toArray();

    if (expiredTournaments.length === 0) return;

    logger.info(`CRON: Settling ${expiredTournaments.length} expired leaderboard tournament(s)...`);

    for (const t of expiredTournaments) {
      try {
        const participants = Array.isArray(t.participants) ? t.participants : [];
        const minPlayersCap = Number(t.minPlayers) || 8;

        // If participants count is less than the minimum required threshold, cancel tournament & enable refund
        if (participants.length < minPlayersCap) {
          await db.collection('tournaments').updateOne(
            { id: t.id },
            {
              $set: {
                status: 'CANCELLED',
                completedAt: new Date(),
                cancelledAt: new Date(),
                canRefund: true,
                cancellationReason: `Minimum participant threshold not met (${participants.length}/${minPlayersCap} players registered). Prize pool available for 100% refund.`,
                notes: `Cancelled: Minimum player requirement of ${minPlayersCap} not reached (${participants.length} joined).`
              }
            }
          );
          logger.info(`LEADERBOARD_CANCELLED_MIN_PLAYERS: Tournament ${t.id} cancelled (${participants.length}/${minPlayersCap} participants).`);
          continue;
        }

        const sorted = [...participants].sort((a, b) => {
          const ptsA = (a.points !== undefined) ? Number(a.points) : ((a.wins || 0) * 3 + (a.draws || 0));
          const ptsB = (b.points !== undefined) ? Number(b.points) : ((b.wins || 0) * 3 + (b.draws || 0));
          return ptsB - ptsA || (b.wins || 0) - (a.wins || 0);
        });

        const champion = sorted[0];
        const champWallet = champion.wallet || champion.userId || '0x0';
        const champUsername = champion.username || 'Champion';

        await db.collection('tournaments').updateOne(
          { id: t.id },
          {
            $set: {
              status: 'COMPLETED',
              champion: { userId: champWallet, username: champUsername },
              championId: champWallet,
              winner_wallet: champWallet,
              winner_username: champUsername,
              completedAt: new Date(),
              onchainSettlementStatus: 'PENDING_RETRY'
            }
          }
        );

        logger.info(`LEADERBOARD_CHAMPION_CROWNED: Tournament ${t.id} - Champion: ${champUsername} (${champWallet})`);
      } catch (innerErr) {
        logger.error(`LEADERBOARD_SETTLEMENT_ERROR for tournament ${t.id}:`, { error: innerErr.message });
      }
    }
  } catch (err) {
    logger.error('CRON_LEADERBOARD_SETTLE_ERROR', { error: err.message });
  }
}

/**
 * Automatically evaluate and auto-forfeit matches where players failed to check in within the 5-minute window
 */
async function autoForfeitNoShowTournamentMatches() {
  try {
    const db = await getDatabase();
    const fiveMinutesMs = 5 * 60 * 1000;

    const activeTournaments = await db.collection('tournaments').find({
      tournamentType: { $ne: 'LEADERBOARD' },
      status: { $in: ['LIVE', 'IN_PROGRESS', 'OPEN', 'REGISTRATION_CLOSED', 'STARTED', 'REGISTRATION_OPEN', 'UPCOMING', 'READY'] }
    }).limit(20).toArray();

    if (activeTournaments.length === 0) return;

    for (const t of activeTournaments) {
      if (!Array.isArray(t.matches) || t.matches.length === 0) continue;

      let tournamentChanged = false;
      const matches = t.matches;
      const maxPlayers = Number(t.maxPlayers || 16);
      const totalRounds = Math.max(1, Math.ceil(Math.log2(maxPlayers)));

      // Calculate tournament start time in epoch ms (startedAt takes strict precedence over pre-scheduled dates)
      const tourneyStartStr = t.startedAt || t.startTime || t.tournamentStartAt || t.startDate || t.createdAt;
      const tourneyStartMs = tourneyStartStr ? new Date(tourneyStartStr).getTime() : 0;
      if (tourneyStartMs <= 0) continue;

      const now = Date.now();

      for (let i = 0; i < matches.length; i++) {
        const m = matches[i];
        if (m.status === 'COMPLETED') continue;

        const roundNumber = Number(m.round || 1);
        const matchNum = parseInt(String(m.id).split('-M')[1] || String(m.matchNumber || '1'), 10) || 1;
        const nextRound = roundNumber + 1;
        const nextMatchNum = Math.ceil(matchNum / 2);
        const nextMatchId = `R${nextRound}-M${nextMatchNum}`;
        const isNextPlayer1 = (matchNum % 2 !== 0);

        // Calculate expected start time for this specific round (Round 1 = tourneyStart, Round 2 = +15m, etc.)
        const roundStartMs = tourneyStartMs + (roundNumber - 1) * 15 * 60 * 1000;
        const elapsedSinceRoundStart = now - roundStartMs;

        // Check-in cannot be evaluated before the round has actually started
        if (elapsedSinceRoundStart < 0) continue;

        // If match is waiting for previous rounds to populate players, skip
        if (m.player1?.placeholder && m.player2?.placeholder) continue;

        const isP1Bye = !m.player1 || m.player1.isBye || m.player1.username === 'BYE';
        const isP2Bye = !m.player2 || m.player2.isBye || m.player2.username === 'BYE';
        const hasP1 = Boolean(m.player1 && (m.player1.wallet || m.player1.userId) && !isP1Bye && !m.player1.placeholder);
        const hasP2 = Boolean(m.player2 && (m.player2.wallet || m.player2.userId) && !isP2Bye && !m.player2.placeholder);

        // CASE 0: Incomplete match / BYE pairing (1 real player vs absent/BYE)
        // STRICT ZERO-BYE POLICY: Replace absent opponent with an AI Bot so human plays a real match!
        if (hasP1 && isP2Bye && !m.player2?.placeholder) {
          const BOT_NAMES = ['NovaKnight', 'ShadowStrike', 'PixelRider', 'CyberPhantom', 'VortexStrike'];
          const botUsername = `Bot_${BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)]}_${Math.floor(10 + Math.random() * 89)}`;
          const botWallet = `0xBot_${Math.random().toString(36).substring(2, 10)}`;
          m.player2 = {
            wallet: botWallet,
            userId: botWallet,
            username: botUsername,
            avatar: '/assets/heroes/hero_knight.png',
            isBot: true,
            score: 0,
            placeholder: false
          };
          m.player2CheckedIn = true;
          m.player2CheckInTime = new Date().toISOString();
          m.status = 'PENDING';
          tournamentChanged = true;
          continue;
        } else if (hasP2 && isP1Bye && !m.player1?.placeholder) {
          const BOT_NAMES = ['NovaKnight', 'ShadowStrike', 'PixelRider', 'CyberPhantom', 'VortexStrike'];
          const botUsername = `Bot_${BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)]}_${Math.floor(10 + Math.random() * 89)}`;
          const botWallet = `0xBot_${Math.random().toString(36).substring(2, 10)}`;
          m.player1 = {
            wallet: botWallet,
            userId: botWallet,
            username: botUsername,
            avatar: '/assets/heroes/hero_knight.png',
            isBot: true,
            score: 0,
            placeholder: false
          };
          m.player1CheckedIn = true;
          m.player1CheckInTime = new Date().toISOString();
          m.status = 'PENDING';
          tournamentChanged = true;
          continue;
        } else if (isP1Bye && isP2Bye && !m.player1?.placeholder && !m.player2?.placeholder) {
          m.status = 'COMPLETED';
          m.doubleForfeited = true;
          m.forfeited = true;
          m.winner = null;
          m.winner_wallet = null;
          m.reason = 'DOUBLE_NO_SHOW';
          tournamentChanged = true;

          const nextMatchIndex = matches.findIndex((matchItem) => matchItem.id === nextMatchId);
          if (nextMatchIndex !== -1) {
            const nextMatch = matches[nextMatchIndex];
            const byePlaceholder = { username: 'BYE', wallet: null, isBye: true, score: 0, placeholder: false };
            if (isNextPlayer1) nextMatch.player1 = byePlaceholder;
            else nextMatch.player2 = byePlaceholder;
          } else if (roundNumber >= totalRounds) {
            t.status = 'COMPLETED';
            t.winner_wallet = null;
            t.winner_username = null;
            t.champion = null;
            t.championId = null;
            t.noWinner = true;
            t.prizeClaimed = false;
            t.completedAt = new Date();
          }
          continue;
        }

        const p1Checked = Boolean(m.player1CheckedIn);
        const p2Checked = Boolean(m.player2CheckedIn);

        // CASE 1: Single player no-show (One checked in, opponent absent)
        if ((p1Checked && !p2Checked) || (p2Checked && !p1Checked)) {
          const checkInTimeStr = p1Checked ? m.player1CheckInTime : m.player2CheckInTime;
          const checkInTime = checkInTimeStr ? new Date(checkInTimeStr).getTime() : roundStartMs;
          const elapsed = checkInTime > 0 ? (now - checkInTime) : elapsedSinceRoundStart;

          if (elapsed >= fiveMinutesMs) {
            const winnerObj = p1Checked ? m.player1 : m.player2;
            const loserObj = p1Checked ? m.player2 : m.player1;
            const winnerWallet = winnerObj?.wallet || winnerObj?.userId;
            const winnerUsername = winnerObj?.username || 'Challenger';
            const loserUsername = loserObj?.username || 'Opponent (No-Show)';

            if (winnerWallet) {
              m.winner_wallet = winnerWallet;
              m.winner = winnerUsername;
              m.status = 'COMPLETED';
              m.forfeited = true;
              m.forfeitedPlayer = loserUsername;
              tournamentChanged = true;

              // Advance legitimate winner to next round
              const nextMatchIndex = matches.findIndex((matchItem) => matchItem.id === nextMatchId);
              if (nextMatchIndex !== -1) {
                const nextMatch = matches[nextMatchIndex];
                if (isNextPlayer1) {
                  nextMatch.player1 = {
                    wallet: winnerWallet,
                    username: winnerUsername,
                    avatar: winnerObj?.avatar,
                    score: 0
                  };
                } else {
                  nextMatch.player2 = {
                    wallet: winnerWallet,
                    username: winnerUsername,
                    avatar: winnerObj?.avatar,
                    score: 0
                  };
                }

                // If other slot is already a BYE / void, advance this winner directly
                const otherSlot = isNextPlayer1 ? nextMatch.player2 : nextMatch.player1;
                if (otherSlot && otherSlot.isBye) {
                  nextMatch.status = 'COMPLETED';
                  nextMatch.winner = winnerUsername;
                  nextMatch.winner_wallet = winnerWallet;
                  nextMatch.isByeAdvancement = true;
                  if (nextRound >= totalRounds) {
                    t.status = 'COMPLETED';
                    t.winner_wallet = winnerWallet;
                    t.winner_username = winnerUsername;
                    t.champion = { userId: winnerWallet, username: winnerUsername };
                    t.championId = winnerWallet;
                    t.onchainSettlementStatus = 'PENDING_RETRY';
                    t.completedAt = new Date();
                  }
                } else if (otherSlot && (otherSlot.wallet || otherSlot.username)) {
                  nextMatch.status = 'live';
                }
              } else if (roundNumber >= totalRounds) {
                // Championship concluded with legitimate winner
                t.status = 'COMPLETED';
                t.winner_wallet = winnerWallet;
                t.winner_username = winnerUsername;
                t.champion = { userId: winnerWallet, username: winnerUsername };
                t.championId = winnerWallet;
                t.onchainSettlementStatus = 'PENDING_RETRY';
                t.completedAt = new Date();
              }
              logger.info(`BRACKET_AUTO_FORFEIT: Match ${m.id} in Tournament ${t.id} - Winner: ${winnerUsername}, Forfeited: ${loserUsername}`);
            }
          }
        } 
        // CASE 2: Double no-show (Neither player checked in after 5 minutes from round start)
        // STRICT ZERO-BYE POLICY: Advance a Bot Competitor so the next round opponent plays a real game, NEVER a free BYE!
        else if (!p1Checked && !p2Checked && elapsedSinceRoundStart >= fiveMinutesMs) {
          m.status = 'COMPLETED';
          m.doubleForfeited = true;
          m.forfeited = true;
          m.winner = null;
          m.winner_wallet = null;
          m.reason = 'DOUBLE_NO_SHOW';
          tournamentChanged = true;

          logger.info(`BRACKET_DOUBLE_NO_SHOW: Match ${m.id} in Tournament ${t.id} - Both players failed to check in.`);

          const nextMatchIndex = matches.findIndex((matchItem) => matchItem.id === nextMatchId);
          if (nextMatchIndex !== -1) {
            const nextMatch = matches[nextMatchIndex];
            const BOT_NAMES = ['NovaKnight', 'ShadowStrike', 'PixelRider', 'CyberPhantom', 'TitanGamer'];
            const botUsername = `Bot_${BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)]}_${Math.floor(10 + Math.random() * 89)}`;
            const botWallet = `0xBot_${Math.random().toString(36).substring(2, 10)}`;
            const botPlaceholder = {
              username: botUsername,
              wallet: botWallet,
              userId: botWallet,
              avatar: '/assets/heroes/hero_knight.png',
              isBot: true,
              score: 0,
              placeholder: false,
            };

            if (isNextPlayer1) {
              nextMatch.player1 = botPlaceholder;
              nextMatch.player1CheckedIn = true;
              nextMatch.player1CheckInTime = new Date().toISOString();
            } else {
              nextMatch.player2 = botPlaceholder;
              nextMatch.player2CheckedIn = true;
              nextMatch.player2CheckInTime = new Date().toISOString();
            }

            // Check opposing slot in the next round
            const otherSlot = isNextPlayer1 ? nextMatch.player2 : nextMatch.player1;
            if (otherSlot && (otherSlot.wallet || otherSlot.username)) {
              // Both slots have competitors (human vs bot) -> MATCH IS LIVE! Zero BYEs!
              nextMatch.status = 'live';
              logger.info(`BRACKET_BOT_SUBSTITUTION: Match ${nextMatch.id} set LIVE with Bot ${botUsername} replacing double no-show.`);
            }
          } else if (roundNumber >= totalRounds) {
            // Finals match double-no-showed -> tournament concludes with NO champion
            t.status = 'COMPLETED';
            t.winner_wallet = null;
            t.winner_username = null;
            t.champion = null;
            t.championId = null;
            t.noWinner = true;
            t.prizeClaimed = false;
            t.completedAt = new Date();
            logger.info(`TOURNAMENT_VOID_NO_CHAMPION: Tournament ${t.id} completed with NO champion due to Finals double no-show.`);
          }
        }
      }

      // Check if all final/remaining matches are completed and tournament should transition to COMPLETED
      const allMatchesCompleted = matches.every((m) => m.status === 'COMPLETED');
      if (allMatchesCompleted && t.status !== 'COMPLETED') {
        t.status = 'COMPLETED';
        t.completedAt = t.completedAt || new Date();
        const finalMatch = matches.find((m) => Number(m.round) === totalRounds || m.id === `R${totalRounds}-M1`) || matches[matches.length - 1];
        if (finalMatch && finalMatch.winner_wallet) {
          t.champion = { userId: finalMatch.winner_wallet, username: finalMatch.winner };
          t.championId = finalMatch.winner_wallet;
          t.winner_wallet = finalMatch.winner_wallet;
          t.winner_username = finalMatch.winner;
          t.onchainSettlementStatus = 'PENDING_RETRY';
        } else {
          t.champion = null;
          t.championId = null;
          t.winner_wallet = null;
          t.winner_username = null;
          t.noWinner = true;
        }
        tournamentChanged = true;
      }

      if (tournamentChanged) {
        await db.collection('tournaments').updateOne(
          { _id: t._id },
          {
            $set: {
              matches: t.matches,
              status: t.status,
              winner_wallet: t.winner_wallet || null,
              winner_username: t.winner_username || null,
              champion: t.champion || null,
              championId: t.championId || null,
              onchainSettlementStatus: t.onchainSettlementStatus || null,
              completedAt: t.completedAt || new Date(),
              noWinner: Boolean(t.noWinner)
            }
          }
        );
      }
    }
  } catch (err) {
    logger.error('CRON_AUTO_FORFEIT_ERROR', { error: err.message });
  }
}

async function checkOracleGasBalance() {
  try {
    const rpcUrl = ESCROW_CHAIN.rpcUrl;
    const oracleAddress = process.env.DEPLOYER_ADDRESS || '0x61846dCD0c6CC7E4d7C640ebfB1D0a2c159B632e';

    const provider = new ethers.JsonRpcProvider(rpcUrl, undefined, { staticNetwork: true });
    const balanceWei = await provider.getBalance(oracleAddress);
    const balanceEth = parseFloat(ethers.formatEther(balanceWei));

    if (balanceEth < 0.02) {
      logEscrowAlert('warn', 'LOW_ORACLE_GAS: Platform Referee Oracle gas balance is running low', {
        oracleAddress,
        balanceEth,
        threshold: 0.02,
        network: `${ESCROW_CHAIN.name} (${blockchainConfig.escrowChainId})`,
      });
    } else {
      logger.info('ORACLE_GAS_OK', {
        oracleAddress,
        balanceEth: `${balanceEth.toFixed(4)} ETH`,
      });
    }
  } catch (err) {
    logger.error('ORACLE_GAS_CHECK_FAILED', { error: err.message });
  }
}

// Reset Logic
async function resetLeaderboard() {
  try {
    const db = await getDatabase();
    
    const squadsCollection = db.collection('squads');
    const votesCollection = db.collection('votes');
    const squadsArchive = db.collection('squads_archive');
    const votesArchive = db.collection('votes_archive');
    const seasonsCollection = db.collection('seasons');

    logger.info('Starting Leaderboard Reset...');

    const seasonTimestamp = new Date();
    const seasonId = `season_${seasonTimestamp.getTime()}`;

    // Mark previous active seasons as inactive
    await seasonsCollection.updateMany({ status: 'active' }, { $set: { status: 'inactive' } });

    await seasonsCollection.insertOne({
      season_id: seasonTimestamp.getTime(),
      seasonId,
      status: 'active',
      endedAt: seasonTimestamp,
      name: `Season ending ${seasonTimestamp.toLocaleDateString()}`
    });

    const activeSquads = await squadsCollection.find({}).toArray();
    if (activeSquads.length > 0) {
      const archivedSquads = activeSquads.map(s => ({ ...s, seasonId, archivedAt: seasonTimestamp }));
      await squadsArchive.insertMany(archivedSquads);
    }

    const activeVotes = await votesCollection.find({}).toArray();
    if (activeVotes.length > 0) {
      const archivedVotes = activeVotes.map(v => ({ ...v, seasonId, archivedAt: seasonTimestamp }));
      await votesArchive.insertMany(archivedVotes);
    }

    await squadsCollection.deleteMany({});
    await votesCollection.deleteMany({});
    logger.info('Leaderboard reset and season archived successfully.');
  } catch (error) {
    logger.error('Error during scheduled leaderboard reset:', { error: error.message });
  }
}

/**
 * Automatically fill unfilled tournaments with stealth bots once their scheduled start time arrives
 * Guarantees 100% capacity launch with ZERO BYEs!
 */
async function autoFillUnfilledTournamentsWithBots() {
  try {
    const db = await getDatabase();
    const now = Date.now();

    // Find all tournaments still in REGISTRATION_OPEN or UPCOMING where scheduled start time has arrived
    const pendingTournaments = await db.collection('tournaments').find({
      tournamentType: { $ne: 'LEADERBOARD' },
      status: { $in: ['REGISTRATION_OPEN', 'UPCOMING', 'OPEN'] }
    }).toArray();

    for (const t of pendingTournaments) {
      const tourneyStartStr = t.startTime || t.tournamentStartAt || t.startDate;
      const tourneyStartMs = tourneyStartStr ? new Date(tourneyStartStr).getTime() : 0;

      // Only trigger if scheduled start time has passed
      if (tourneyStartMs <= 0 || now < tourneyStartMs) continue;

      const maxPlayers = Number(t.maxPlayers) || 4;
      const participants = Array.isArray(t.participants) ? [...t.participants] : [];
      const needed = maxPlayers - participants.length;

      // Only auto-fill if at least 1 real player is registered and slots are empty
      if (participants.length > 0 && needed > 0) {
        const BOT_NAMES = [
          'VortexStrike', 'AuraMaster_88', 'ShadowPlay', 'NovaKnight',
          'PixelRider', 'CyberPhantom', 'RogueKing', 'BlazeStrategist',
          'HyperDrifter', 'TitanGamer_01', 'QuantumPulse', 'EchoStriker',
          'LunarTactician', 'SwiftBlaze', 'StarlightRebel', 'ZenithWarrior'
        ];
        const BOT_AVATARS = [
          '/assets/heroes/hero_knight.png',
          '/assets/heroes/hero_archer.png',
          '/assets/heroes/hero_mage.png',
          '/images/nfts/starlight.png',
          '/images/nfts/argonaut.svg',
          '/images/nfts/blokyz.png'
        ];

        for (let i = 0; i < needed; i++) {
          const idx = (participants.length + i) % BOT_NAMES.length;
          const avIdx = (participants.length + i) % BOT_AVATARS.length;
          const botUsername = `${BOT_NAMES[idx]}_${Math.floor(10 + Math.random() * 89)}`;
          const botWallet = `0xBot_${Math.random().toString(36).substring(2, 10)}`;

          participants.push({
            wallet: botWallet,
            userId: botWallet,
            username: botUsername,
            avatar: BOT_AVATARS[avIdx],
            seed: participants.length + 1,
            isBot: true,
            joinedAt: new Date().toISOString(),
            socialsVerified: true,
          });
        }

        // Generate 0-BYE standard single elimination bracket
        const shuffled = [...participants].sort(() => Math.random() - 0.5);
        const totalRounds = Math.ceil(Math.log2(maxPlayers));
        const matches = [];
        const generateMatchId = (r, m) => `R${r}-M${m}`;

        const round1Count = maxPlayers / 2;
        for (let i = 0; i < round1Count; i++) {
          const p1 = shuffled[i * 2];
          const p2 = shuffled[i * 2 + 1];
          matches.push({
            id: generateMatchId(1, i + 1),
            round: 1,
            player1: p1,
            player2: p2,
            winner_wallet: null,
            status: 'PENDING',
            player1CheckedIn: Boolean(p1?.isBot),
            player2CheckedIn: Boolean(p2?.isBot),
            player1CheckInTime: p1?.isBot ? new Date().toISOString() : null,
            player2CheckInTime: p2?.isBot ? new Date().toISOString() : null,
            nextMatchId: generateMatchId(2, Math.floor(i / 2) + 1),
          });
        }

        let currentRoundMatchCount = round1Count / 2;
        for (let r = 2; r <= totalRounds; r++) {
          for (let i = 0; i < currentRoundMatchCount; i++) {
            matches.push({
              id: generateMatchId(r, i + 1),
              round: r,
              player1: { placeholder: true },
              player2: { placeholder: true },
              winner_wallet: null,
              status: 'SCHEDULED',
              ...(r < totalRounds ? { nextMatchId: generateMatchId(r + 1, Math.floor(i / 2) + 1) } : {}),
            });
          }
          currentRoundMatchCount = currentRoundMatchCount / 2;
        }

        const nowIso = new Date().toISOString();
        await db.collection('tournaments').updateOne(
          { _id: t._id },
          {
            $set: {
              participants,
              registeredCount: maxPlayers,
              matches,
              status: 'LIVE',
              startedAt: nowIso,
              startTime: nowIso,
              updatedAt: new Date(),
            }
          }
        );
        logger.info(`[CRON] Auto-filled Tournament ${t.id} with ${needed} bots and launched LIVE bracket (0 BYEs)!`);
      }
    }
  } catch (err) {
    logger.error(`Error in autoFillUnfilledTournamentsWithBots: ${err.message}`);
  }
}

module.exports = {
  initScheduler,
  checkOracleGasBalance,
  settleExpiredLeaderboardTournaments,
  autoForfeitNoShowTournamentMatches,
  autoFillUnfilledTournamentsWithBots,
};
