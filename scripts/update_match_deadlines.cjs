
const { MongoClient } = require('mongodb');

// Production URI from .env (User must set this before running or I hardcode what I know)
// Since I don't know the full URI, I'll rely on process.env passing it if run via next/scripts or just assume the user runs it with env vars.
// Alternatively, I can fetch from API if I had an admin endpoint.
// But scripts are usually direct DB.

// For now, I'll use the URI if available, or just log instructions.
const uri = process.env.MONGODB_URI;

async function run() {
    if (!uri) {
        console.error("Please set MONGODB_URI environment variable.");
        process.exit(1);
    }

    const client = new MongoClient(uri);

    try {
        await client.connect();
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const fixtures = db.collection("league_fixtures");

        // Find pending fixtures with no deadline
        const pending = await fixtures.find({ status: 'pending', deadline: { $exists: false } }).toArray();
        console.log(`Found ${pending.length} pending fixtures without deadline.`);

        if (pending.length > 0) {
            // Update them
            // Set deadline to CreatedAt + 6 hours OR Now + 6 hours?
            // Safer: Now + 6 hours to give people a chance.
            const deadline = new Date(Date.now() + 6 * 60 * 60 * 1000);

            const result = await fixtures.updateMany(
                { status: 'pending', deadline: { $exists: false } },
                { $set: { deadline: deadline } }
            );

            console.log(`Updated ${result.modifiedCount} fixtures with deadline: ${deadline.toISOString()}`);
        }

        // Also update Ludo games to Connect 4
        // If week_num matches, or just globally?
        // User said "remove ludo... suggest another interesting game".
        // I replaced it in Simulation for future. For existing Ludo games:
        const ludos = await fixtures.find({ game_type: 'ludo', status: 'pending' }).toArray();
        if (ludos.length > 0) {
            console.log(`Found ${ludos.length} pending Ludo fixtures. Updating to Connect 4...`);
            await fixtures.updateMany(
                { game_type: 'ludo', status: 'pending' },
                { $set: { game_type: 'connect4' } }
            );
        }

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}

run();
