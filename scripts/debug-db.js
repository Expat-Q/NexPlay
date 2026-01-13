import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';
dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017";
const DB_NAME = process.env.MONGODB_DB_NAME || "baseminiappv2";

async function debug() {
    const client = new MongoClient(MONGODB_URI);
    try {
        await client.connect();
        const db = client.db(DB_NAME);
        console.log("Connected to DB:", DB_NAME);

        // 1. Check Seasons
        const seasons = await db.collection("league_seasons").find({}).toArray();
        console.log("\n--- SEASONS ---");
        console.log("Count:", seasons.length);
        console.log("Docs:", JSON.stringify(seasons, null, 2));

        const activeSeason = seasons.find(s => s.status === 'active');
        const activeSeasonId = activeSeason ? activeSeason.id : null;
        console.log("Active Season ID:", activeSeasonId);

        // 2. Check Registrations (Bots/Players)
        const registrations = await db.collection("league_registrations").find({ season_id: activeSeasonId }).toArray();
        const allRegistrations = await db.collection("league_registrations").find({}).toArray();
        console.log("\n--- REGISTRATIONS ---");
        console.log("Total Count (All Seasons):", allRegistrations.length);
        console.log(`Count (Active Season ${activeSeasonId}):`, registrations.length);
        if (registrations.length > 0) {
            console.log("Sample 1:", registrations[0]);
        }

        // 3. Check Fixtures
        const fixtures = await db.collection("league_fixtures").find({ season_id: activeSeasonId }).toArray();
        const allFixtures = await db.collection("league_fixtures").find({}).toArray();
        console.log("\n--- FIXTURES ---");
        console.log("Total Count (All Seasons):", allFixtures.length);
        console.log(`Count (Active Season ${activeSeasonId}):`, fixtures.length);
        if (fixtures.length > 0) {
            console.log("Sample 1:", fixtures[0]);
        }

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}

debug();
