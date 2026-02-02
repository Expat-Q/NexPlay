
import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

// Load env from root
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: resolve(__dirname, '../.env.local') });

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB_NAME || "baseminiappv2";

if (!uri) {
    console.error("No MONGODB_URI found in .env.local");
    process.exit(1);
}

// Configurable "User" wallet to act as the player
const USER_WALLET = "0x1111111111111111111111111111111111111111";

async function run() {
    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db(dbName);
        console.log(`Connected to ${dbName}`);

        // --- 1. Wipe Data ---
        console.log("Wiping league_registrations and league_fixtures...");
        await db.collection("league_registrations").deleteMany({});
        await db.collection("league_fixtures").deleteMany({});

        // --- 2. Reset Season (Force Season 4 to match what db says, OR force 1) ---
        // The previous get_fixtures.js script said "Current Season: 4".
        // If we want to actually SEE data, we must align the seed data with the System Season.
        // OR we reset the system season to 1.
        // Let's reset System Season to 1 for a clean slate.
        console.log("Resetting Season to 1...");

        // Update both metadata spots to be safe
        await db.collection("system_metadata").updateOne({ key: "current_season" }, { $set: { value: "1" } }, { upsert: true });
        await db.collection("season_config").updateOne(
            { id: "main_season" },
            {
                $set: {
                    currentSeason: 1,
                    cycleStart: new Date(),
                    registrationDurationDays: 1,
                    activeDurationDays: 3
                }
            },
            { upsert: true }
        );
        // Also internal season config from lib/season.ts usually looks at 'season_info' or 'system_metadata' depending on version.
        // Let's just update 'season_info' too to cover all bases found in codebase.
        await db.collection("system_metadata").updateOne({ _id: "season_info" }, {
            $set: {
                currentSeason: 1,
                cycleStart: new Date()
            }
        }, { upsert: true });

        // --- 3. Seed 8 Teams ---
        console.log("Seeding 8 Teams...");
        const teams = [
            { name: "Cyber United (YOU)", wallet: USER_WALLET, sport: "football" },
            { name: "Pixel FC", wallet: "0x2222222222222222222222222222222222222222", sport: "football" },
            { name: "Crypto City", wallet: "0x3333333333333333333333333333333333333333", sport: "football" },
            { name: "Meta Madrid", wallet: "0x4444444444444444444444444444444444444444", sport: "football" },
            { name: "Blockchain Bayern", wallet: "0x5555555555555555555555555555555555555555", sport: "football" },
            { name: "Token Tottenham", wallet: "0x6666666666666666666666666666666666666666", sport: "football" },
            { name: "DeFi Dortmund", wallet: "0x7777777777777777777777777777777777777777", sport: "football" },
            { name: "NFT Napoli", wallet: "0x8888888888888888888888888888888888888888", sport: "football" },
        ];

        const registrations = teams.map(t => ({
            wallet: t.wallet,
            sport: t.sport,
            team_name: t.name,
            season_id: 1,
            joined_at: new Date(),
            league_points: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            goals_for: 0,
            goals_against: 0,
            matches_played: 0,
            total_rating: Math.floor(Math.random() * 20) + 70,
            influencer_boost: 0
        }));

        await db.collection("league_registrations").insertMany(registrations);

        // --- 4. Generate Fixtures ---
        console.log("Generating Fixtures for Season 1...");
        const fixtures = [];

        // Week 1
        for (let i = 0; i < teams.length; i += 2) {
            fixtures.push({
                season_id: 1,
                week_num: 1,
                home_owner: teams[i].wallet,
                home_team_name: teams[i].name,
                away_owner: teams[i + 1].wallet,
                away_team_name: teams[i + 1].name,
                status: 'pending',
                home_score: 0,
                away_score: 0,
                created_at: new Date()
            });
        }

        // Week 2 (Shuffle)
        const shuffled = [...teams].sort(() => 0.5 - Math.random());
        for (let i = 0; i < shuffled.length; i += 2) {
            fixtures.push({
                season_id: 1,
                week_num: 2,
                home_owner: shuffled[i].wallet,
                home_team_name: shuffled[i].name,
                away_owner: shuffled[i + 1].wallet,
                away_team_name: shuffled[i + 1].name,
                status: 'pending',
                home_score: 0,
                away_score: 0,
                created_at: new Date()
            });
        }

        await db.collection("league_fixtures").insertMany(fixtures);

        console.log("Done! Season 1 initialized with fixtures.");

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}
run();
