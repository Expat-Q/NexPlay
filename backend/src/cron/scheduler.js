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

    const provider = new ethers.JsonRpcProvider(rpcUrl);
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

        const tournamentBytes32 = t.escrowTournamentId;
        if (!tournamentBytes32) {
          logger.warn(
            `ONCHAIN_SETTLEMENT_SKIPPED: Tournament ${t.id} has no persisted escrowTournamentId; manual settlement required`
          );
          await db.collection('tournaments').updateOne(
            { id: t.id },
            { $set: { onchainSettlementStatus: 'MANUAL_REVIEW_REQUIRED', onchainSettlementError: 'MISSING_ESCROW_KEY' } }
          );
          continue;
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

      // Calculate tournament start time in epoch ms
      const tourneyStartStr = t.startTime || t.tournamentStartAt || t.startDate || t.startedAt || t.createdAt;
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

        // CASE 0: Incomplete match / BYE pairing (1 real player vs BYE)
        if (hasP1 && isP2Bye && !m.player2?.placeholder) {
          const winnerWallet = m.player1.wallet || m.player1.userId;
          const winnerUsername = m.player1.username || 'Challenger';
          m.status = 'COMPLETED';
          m.winner = winnerUsername;
          m.winner_wallet = winnerWallet;
          m.isByeAdvancement = true;
          tournamentChanged = true;

          const nextMatchIndex = matches.findIndex((matchItem) => matchItem.id === nextMatchId);
          if (nextMatchIndex !== -1) {
            const nextMatch = matches[nextMatchIndex];
            const slotField = isNextPlayer1 ? 'player1' : 'player2';
            nextMatch[slotField] = {
              wallet: winnerWallet,
              username: winnerUsername,
              avatar: m.player1.avatar,
              score: 0
            };
          } else if (roundNumber >= totalRounds) {
            t.status = 'COMPLETED';
            t.winner_wallet = winnerWallet;
            t.winner_username = winnerUsername;
            t.champion = { userId: winnerWallet, username: winnerUsername };
            t.championId = winnerWallet;
            t.onchainSettlementStatus = 'PENDING_RETRY';
            t.completedAt = new Date();
          }
          continue;
        } else if (hasP2 && isP1Bye && !m.player1?.placeholder) {
          const winnerWallet = m.player2.wallet || m.player2.userId;
          const winnerUsername = m.player2.username || 'Challenger';
          m.status = 'COMPLETED';
          m.winner = winnerUsername;
          m.winner_wallet = winnerWallet;
          m.isByeAdvancement = true;
          tournamentChanged = true;

          const nextMatchIndex = matches.findIndex((matchItem) => matchItem.id === nextMatchId);
          if (nextMatchIndex !== -1) {
            const nextMatch = matches[nextMatchIndex];
            const slotField = isNextPlayer1 ? 'player1' : 'player2';
            nextMatch[slotField] = {
              wallet: winnerWallet,
              username: winnerUsername,
              avatar: m.player2.avatar,
              score: 0
            };
          } else if (roundNumber >= totalRounds) {
            t.status = 'COMPLETED';
            t.winner_wallet = winnerWallet;
            t.winner_username = winnerUsername;
            t.champion = { userId: winnerWallet, username: winnerUsername };
            t.championId = winnerWallet;
            t.onchainSettlementStatus = 'PENDING_RETRY';
            t.completedAt = new Date();
          }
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
            const byePlaceholder = {
              username: 'BYE',
              wallet: null,
              isBye: true,
              score: 0,
              placeholder: false,
            };

            if (isNextPlayer1) {
              nextMatch.player1 = byePlaceholder;
            } else {
              nextMatch.player2 = byePlaceholder;
            }

            // Check opposing slot in the next round
            const otherSlot = isNextPlayer1 ? nextMatch.player2 : nextMatch.player1;
            if (otherSlot && otherSlot.wallet && !otherSlot.isBye) {
              // The other branch has a legitimate winner -> they receive a BYE and auto-advance!
              nextMatch.status = 'COMPLETED';
              nextMatch.winner = otherSlot.username;
              nextMatch.winner_wallet = otherSlot.wallet;
              nextMatch.isByeAdvancement = true;
              if (nextRound >= totalRounds) {
                t.status = 'COMPLETED';
                t.winner_wallet = otherSlot.wallet;
                t.winner_username = otherSlot.username;
                t.champion = { userId: otherSlot.wallet, username: otherSlot.username };
                t.championId = otherSlot.wallet;
                t.onchainSettlementStatus = 'PENDING_RETRY';
                t.completedAt = new Date();
              }
              logger.info(`BRACKET_BYE_ADVANCE: Player ${otherSlot.username} receives BYE in Match ${nextMatch.id}`);
            } else if (otherSlot && otherSlot.isBye) {
              // Both branches double-no-showed -> next match is also double-no-showed/voided!
              nextMatch.status = 'COMPLETED';
              nextMatch.doubleForfeited = true;
              nextMatch.winner = null;
              nextMatch.winner_wallet = null;
              nextMatch.reason = 'DOUBLE_NO_SHOW';
              if (nextRound >= totalRounds) {
                t.status = 'COMPLETED';
                t.winner_wallet = null;
                t.winner_username = null;
                t.champion = null;
                t.championId = null;
                t.noWinner = true;
                t.prizeClaimed = false;
                t.completedAt = new Date();
              }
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

    const provider = new ethers.JsonRpcProvider(rpcUrl);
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

module.exports = {
  initScheduler,
  checkOracleGasBalance,
  settleExpiredLeaderboardTournaments,
  autoForfeitNoShowTournamentMatches,
};
