const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../backend/.env') });
const { MongoClient } = require('mongodb');

async function resetDb() {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/base_miniapp';
    const dbName = process.env.MONGODB_DB_NAME || 'baseminiappv2';

    // console.log(`Using URI: ${uri}`); // Debug if needed
    console.log(`Targeting DB: ${dbName}`);

    const client = new MongoClient(uri);

    try {
        await client.connect();
        const db = client.db(dbName);
        console.log(`Connected to database: ${db.databaseName}`);

        // List of collections to drop
        const collections = [
            'users', 'squads', 'tournaments', 'seasons',
            'battles', 'influencers', 'votes', 'matches',
            'audit_logs', 'game_questions', 'config'
        ];

        for (const name of collections) {
            try {
                await db.collection(name).drop();
                console.log(`Dropped collection: ${name}`);
            } catch (e) {
                if (e.code === 26) {
                    // Namespace not found (collection doesn't exist) - ignore
                    console.log(`Collection ${name} did not exist, skipping.`);
                } else {
                    console.error(`Error dropping ${name}:`, e.message);
                }
            }
        }

        console.log('--- Seeding Initial Data ---');

        // Seed Season 1
        await db.collection('seasons').insertOne({
            season_id: 1,
            seasonId: 1,
            name: "Season 1",
            start_date: new Date(),
            end_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // +30 days
            status: "active",
            phase: "regular",
            week_num: 1,
            is_simulated: false
        });
        console.log('✅ Created Season 1');

        console.log('Database Reset Complete. 🧹✨');

    } catch (error) {
        console.error('Error during reset:', error);
    } finally {
        await client.close();
    }
}

resetDb();
