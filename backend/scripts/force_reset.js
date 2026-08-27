const { connectToDatabase } = require('../src/config/database.config');

async function run() {
    try {
        const db = await connectToDatabase();

        const usersRes = await db.collection('users').deleteMany({});
        const profilesRes = await db.collection('profiles').deleteMany({});
        const walletsRes = await db.collection('wallets').deleteMany({});
        const ratingsRes = await db.collection('game_ratings').deleteMany({});
        const battlesRes = await db.collection('battles').deleteMany({});
        const sessionsRes = await db.collection('game_sessions').deleteMany({});
        const resultsRes = await db.collection('game_results').deleteMany({});
        const eventsRes = await db.collection('game_events').deleteMany({});
        const xpHistoryRes = await db.collection('xp_history').deleteMany({});
        const xpTxRes = await db.collection('xp_transactions').deleteMany({});

        console.log('--- MOCK DATA WIPE COMPLETED ---');
        console.log(`Deleted Users: ${usersRes.deletedCount}`);
        console.log(`Deleted Profiles: ${profilesRes.deletedCount}`);
        console.log(`Deleted Wallets: ${walletsRes.deletedCount}`);
        console.log(`Deleted Game Ratings: ${ratingsRes.deletedCount}`);
        console.log(`Deleted Battles: ${battlesRes.deletedCount}`);
        console.log(`Deleted Game Sessions: ${sessionsRes.deletedCount}`);
        console.log(`Deleted XP History: ${xpHistoryRes.deletedCount + xpTxRes.deletedCount}`);
        console.log('All mock user data successfully wiped.');
        process.exit(0);
    } catch (err) {
        console.error('Reset error:', err.message);
        process.exit(1);
    }
}

run();
