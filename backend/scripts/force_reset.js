// Minimal script to reset stats
const { MongoClient } = require('mongodb');

// Hardcoded for reliability in this script only - user env might be tricky
// If this fails, I'll ask user for URI. But I'll try to read .env first manually.
const fs = require('fs');
const path = require('path');

let uri = process.env.MONGODB_URI;

if (!uri) {
    try {
        const envPath = path.resolve(__dirname, '../../.env');
        const envContent = fs.readFileSync(envPath, 'utf8');
        const match = envContent.match(/MONGODB_URI=(.*)/);
        if (match && match[1]) {
            uri = match[1].trim();
            // Remove quotes if present
            uri = uri.replace(/^["']|["']$/g, '');
        }
    } catch (e) {
        console.log("Could not read .env");
    }
}

if (!uri) {
    console.error("Missing MONGODB_URI. Please set it or add to .env");
    process.exit(1);
}

async function run() {
    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db('miniapp'); // Ensure DB name matches logic
        const users = db.collection('users');

        const res = await users.updateMany({}, { $set: { "stats.games_won": 0 } });
        console.log(`Reset complete: ${res.modifiedCount} users updated.`);
    } finally {
        await client.close();
    }
}

run();
