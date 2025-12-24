const cron = require('node-cron');
const { getDatabase } = require('../db/mongoConnection');

// Initialize Cron Jobs
function initScheduler() {
    console.log('Initializing Cron Scheduler...');

    // Schedule Leaderboard Reset: Friday 12:00 PM WAT (11:00 AM UTC)
    // Cron Expression: 0 11 * * 5 (At 11:00 on Friday)
    cron.schedule('0 11 * * 5', async () => {
        console.log('Running Scheduled Leaderboard Reset...');
        await resetLeaderboard();
    }, {
        timezone: "UTC"
    });

    console.log('Cron Scheduler initialized. Next reset scheduled for Friday 11:00 AM UTC.');
}

// Reset Logic
async function resetLeaderboard() {
    const db = getDatabase();
    const session = db.client.startSession();

    try {
        await session.withTransaction(async () => {
            const squadsCollection = db.collection('squads');
            const votesCollection = db.collection('votes');
            const squadsArchive = db.collection('squads_archive');
            const votesArchive = db.collection('votes_archive');
            const seasonsCollection = db.collection('seasons');

            console.log('Starting Leaderboard Reset Transaction...');

            // 1. Create a Season Record
            const seasonTimestamp = new Date();
            const seasonId = `season_${seasonTimestamp.getTime()}`;

            await seasonsCollection.insertOne({
                seasonId,
                endedAt: seasonTimestamp,
                name: `Season ending ${seasonTimestamp.toLocaleDateString()}`
            }, { session });

            // 2. Archive Squads
            const activeSquads = await squadsCollection.find({}).toArray();
            if (activeSquads.length > 0) {
                const archivedSquads = activeSquads.map(s => ({ ...s, seasonId, archivedAt: seasonTimestamp }));
                await squadsArchive.insertMany(archivedSquads, { session });
                console.log(`Archived ${activeSquads.length} squads.`);
            }

            // 3. Archive Votes
            const activeVotes = await votesCollection.find({}).toArray();
            if (activeVotes.length > 0) {
                const archivedVotes = activeVotes.map(v => ({ ...v, seasonId, archivedAt: seasonTimestamp }));
                await votesArchive.insertMany(archivedVotes, { session });
                console.log(`Archived ${activeVotes.length} votes.`);
            }

            // 4. Clear Active Collections
            // We delete ALL squads so users must Create New Squads as requested
            await squadsCollection.deleteMany({}, { session });
            await votesCollection.deleteMany({}, { session });

            console.log('Cleared active squads and votes.');
        });

        console.log('Leaderboard Reset and Archive Completed Successfully.');
    } catch (error) {
        console.error('CRITICAL: Leaderboard Reset Failed:', error);
    } finally {
        await session.endSession();
    }
}

module.exports = { initScheduler };
