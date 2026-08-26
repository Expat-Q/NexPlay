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

    // Run initial gas check 10 seconds after server boot
    setTimeout(checkOracleGasBalance, 10000);
  } else {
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
    const db = getDatabase();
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
      'function settleTournament(bytes32 _tournamentId, address[] calldata _winners, uint256[] calldata _payouts) external',
    ];
    const escrowContract = new ethers.Contract(escrowAddress, escrowAbi, wallet);

    for (const t of pendingTournaments) {
      try {
        if (!t.champion?.userId || !t.champion.userId.startsWith('0x')) continue;

        // Use the escrow key persisted at creation time. Recomputing it here was the
        // bug: the studio funded escrow under a *different*, client-minted key, so
        // settleTournament always addressed an empty escrow slot. Tournaments created
        // before this field existed cannot be settled automatically — they are skipped
        // loudly rather than sent to a key that is known not to hold the deposit.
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

        const rawPrize = parseInt((t.prizePool || '100').replace(/[^0-9]/g, '') || '100', 10);
        const payoutUnits = ethers.parseUnits(rawPrize.toString(), 6); // USDC 6 decimals

        const tx = await escrowContract.settleTournament(tournamentBytes32, [t.champion.userId], [payoutUnits]);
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
 * Check Referee Oracle Gas Balance on the escrow chain
 */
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
    const db = getDatabase();
    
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
};
