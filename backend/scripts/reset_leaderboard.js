const { MongoClient } = require('mongodb');
const path = require('path');
const dotenvPath = path.resolve(__dirname, '../../.env');
console.log("Loading .env from:", dotenvPath);
require('dotenv').config({ path: dotenvPath });

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
    console.error("Missing MONGODB_URI");
    process.exit(1);
}

async function resetStats() {
    const client = new MongoClient(MONGODB_URI);

    try {
        await client.connect();
        console.log("Connected to DB");
        const db = client.db('miniapp'); // hardcoded or from env if needed
        const users = db.collection('users');

        // Reset games_won to 0
        const result = await users.updateMany(
            {},
            { $set: { "stats.games_won": 0 } }
        );

        console.log(`Reset games_won for ${result.modifiedCount} users.`);

    } catch (err) {
        console.error(err);
    } finally {
        await client.close();
    }
}

resetStats();
