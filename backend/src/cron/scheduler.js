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

    // 3. Automated Onchain Escrow Settlement Retry: Runs Every 15 Minutes
    cron.schedule('*/15 * * * *', async () => {
      await retryPendingOnchainSettlements();
    });

    // 4. Automated Leaderboard Tournament Expiry Settlement: Runs Every 2 Minutes
    cron.schedule('*/2 * * * *', async () => {
      await settleExpiredLeaderboardTournaments();
    });

    // 5. Automated 5-Minute No-Show Check-in Forfeit: Runs Every 1 Minute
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
      'function tournaments(bytes32) external view returns (bytes32 tournamentId, address sponsor, address tokenAddress, uint256 prizeAmount, uint256 createdAt, uint8 status)',
      'function settleTournament(bytes32 _tournamentId, address[] calldata _winners, uint256[] calldata _payouts) external',
      'function settleTournamentNFT(bytes32 _tournamentId, address _winner) external',
    ];
    const escrowContract = new ethers.Contract(escrowAddress, escrowAbi, wallet);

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

          const totalPrizeUnits = onchainPrizeAmount;

          // Compute multi-winner payouts (70%/30% for 4 players; 50%/25%/15% for 8+ players)
          const participants = Array.isArray(t.participants) && t.participants.length > 0
            ? t.participants
            : await db.collection('tournament_participants').find({ tournamentId: t.id }).toArray();

          const winners = [];
          const payouts = [];

          // 1st place winner
          if (winnerAddress && ethers.isAddress(winnerAddress)) {
            winners.push(winnerAddress);
          }

          // 2nd and 3rd place winners
          let secondPlace = null;
          let thirdPlace = null;

          if (t.tournamentType === 'LEADERBOARD' && participants.length > 1) {
            const sorted = [...participants].sort((a, b) => {
              const ptsA = (a.points !== undefined) ? Number(a.points) : ((a.wins || 0) * 3 + (a.draws || 0));
              const ptsB = (b.points !== undefined) ? Number(b.points) : ((b.wins || 0) * 3 + (b.draws || 0));
              return ptsB - ptsA || (b.wins || 0) - (a.wins || 0);
            });
            if (sorted[1]) secondPlace = sorted[1].wallet || sorted[1].userId;
            if (sorted[2]) thirdPlace = sorted[2].wallet || sorted[2].userId;
          } else if (Array.isArray(t.matches) && t.matches.length > 0) {
            // Find final match runner-up
            const maxPlayers = Number(t.maxPlayers || 16);
            const totalRounds = Math.max(1, Math.ceil(Math.log2(maxPlayers)));
            const finalMatch = t.matches.find(m => Number(m.round) === totalRounds || m.id === `R${totalRounds}-M1`) || t.matches[t.matches.length - 1];
            if (finalMatch) {
              const p1Wallet = finalMatch.player1?.wallet || finalMatch.player1?.userId;
              const p2Wallet = finalMatch.player2?.wallet || finalMatch.player2?.userId;
              if (p1Wallet && p1Wallet.toLowerCase() !== winnerAddress.toLowerCase()) {
                secondPlace = p1Wallet;
              } else if (p2Wallet && p2Wallet.toLowerCase() !== winnerAddress.toLowerCase()) {
                secondPlace = p2Wallet;
              }
            }
            // Semi-final losers for 3rd place
            const semiRound = totalRounds - 1;
            if (semiRound >= 1) {
              const semiMatches = t.matches.filter(m => Number(m.round) === semiRound);
              for (const sm of semiMatches) {
                const smP1 = sm.player1?.wallet || sm.player1?.userId;
                const smP2 = sm.player2?.wallet || sm.player2?.userId;
                const loser = (sm.winner_wallet && sm.winner_wallet.toLowerCase() === smP1?.toLowerCase()) ? smP2 : smP1;
                if (loser && loser.toLowerCase() !== winnerAddress.toLowerCase() && (!secondPlace || loser.toLowerCase() !== secondPlace.toLowerCase())) {
                  thirdPlace = loser;
                  break;
                }
              }
            }
          }

          // Fallback to participants array if 2nd/3rd not resolved
          if (!secondPlace && participants[1]) {
            const p2Addr = participants[1].wallet || participants[1].userId;
            if (p2Addr && p2Addr.toLowerCase() !== winnerAddress.toLowerCase()) secondPlace = p2Addr;
          }
          if (!thirdPlace && participants[2]) {
            const p3Addr = participants[2].wallet || participants[2].userId;
            if (p3Addr && p3Addr.toLowerCase() !== winnerAddress.toLowerCase() && (!secondPlace || p3Addr.toLowerCase() !== secondPlace.toLowerCase())) {
              thirdPlace = p3Addr;
            }
          }

          if (secondPlace && ethers.isAddress(secondPlace) && !winners.some(w => w.toLowerCase() === secondPlace.toLowerCase())) {
            winners.push(secondPlace);
          }
          if (thirdPlace && ethers.isAddress(thirdPlace) && !winners.some(w => w.toLowerCase() === thirdPlace.toLowerCase())) {
            winners.push(thirdPlace);
          }

          const maxPlayers = Number(t.maxPlayers || 16);
          if (winners.length === 3) {
            payouts.push((totalPrizeUnits * 50n) / 100n);
            payouts.push((totalPrizeUnits * 25n) / 100n);
            payouts.push((totalPrizeUnits * 15n) / 100n);
          } else if (winners.length === 2) {
            if (maxPlayers <= 4) {
              payouts.push((totalPrizeUnits * 70n) / 100n);
              payouts.push((totalPrizeUnits * 30n) / 100n);
            } else {
              payouts.push((totalPrizeUnits * 50n) / 100n);
              payouts.push((totalPrizeUnits * 25n) / 100n);
            }
          } else {
            payouts.push(totalPrizeUnits);
          }

          logger.info(`CRON: Broadcasting settleTournament for ${t.id} onchain (${winners.join(', ')})...`);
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
 * Automatically evaluate and auto-forfeit matches where one player checked in >= 5 minutes ago and opponent no-showed
 */
async function autoForfeitNoShowTournamentMatches() {
  try {
    const db = await getDatabase();
    const fiveMinutesMs = 5 * 60 * 1000;

    const activeTournaments = await db.collection('tournaments').find({
      tournamentType: { $ne: 'LEADERBOARD' },
      status: { $in: ['LIVE', 'IN_PROGRESS', 'OPEN', 'REGISTRATION_CLOSED', 'STARTED', 'REGISTRATION_OPEN', 'UPCOMING'] }
    }).limit(20).toArray();

    if (activeTournaments.length === 0) return;

    for (const t of activeTournaments) {
      if (!Array.isArray(t.matches) || t.matches.length === 0) continue;

      let tournamentChanged = false;
      const matches = t.matches;
      const maxPlayers = Number(t.maxPlayers || 16);
      const totalRounds = Math.max(1, Math.ceil(Math.log2(maxPlayers)));

      for (let i = 0; i < matches.length; i++) {
        const m = matches[i];
        if (m.status === 'COMPLETED') continue;

        const p1Checked = Boolean(m.player1CheckedIn);
        const p2Checked = Boolean(m.player2CheckedIn);

        if ((p1Checked && !p2Checked) || (p2Checked && !p1Checked)) {
          const checkInTimeStr = p1Checked ? m.player1CheckInTime : m.player2CheckInTime;
          const checkInTime = checkInTimeStr ? new Date(checkInTimeStr).getTime() : 0;
          const elapsed = checkInTime > 0 ? (Date.now() - checkInTime) : 0;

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

              // Advance winner to next round
              const roundNumber = Number(m.round || 1);
              const nextRound = roundNumber + 1;
              const matchNum = parseInt(String(m.id).split('-M')[1] || '1', 10) || 1;
              const nextMatchNum = Math.ceil(matchNum / 2);
              const nextMatchId = `R${nextRound}-M${nextMatchNum}`;
              const isNextPlayer1 = (matchNum % 2 !== 0);

              const nextMatchIndex = matches.findIndex((matchItem) => matchItem.id === nextMatchId);
              if (nextMatchIndex !== -1) {
                if (isNextPlayer1) {
                  matches[nextMatchIndex].player1 = {
                    wallet: winnerWallet,
                    username: winnerUsername,
                    avatar: winnerObj?.avatar,
                    score: 0
                  };
                } else {
                  matches[nextMatchIndex].player2 = {
                    wallet: winnerWallet,
                    username: winnerUsername,
                    avatar: winnerObj?.avatar,
                    score: 0
                  };
                }
                const otherSlot = isNextPlayer1 ? matches[nextMatchIndex].player2 : matches[nextMatchIndex].player1;
                if (otherSlot && (otherSlot.wallet || otherSlot.username)) {
                  matches[nextMatchIndex].status = 'live';
                }
              } else if (roundNumber >= totalRounds) {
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
      }

      if (tournamentChanged) {
        await db.collection('tournaments').updateOne(
          { _id: t._id },
          {
            $set: {
              matches: t.matches,
              status: t.status,
              winner_wallet: t.winner_wallet,
              winner_username: t.winner_username,
              champion: t.champion,
              championId: t.championId,
              onchainSettlementStatus: t.onchainSettlementStatus,
              completedAt: t.completedAt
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
