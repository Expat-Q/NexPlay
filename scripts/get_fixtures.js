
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

async function run() {
    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db(dbName);

        console.log(`Connected to ${dbName}`);

        // Get Season
        const meta = await db.collection("system_metadata").findOne({ key: "current_season" });
        // Check both potential locations for season info
        const seasonConfig = await db.collection("system_metadata").findOne({ _id: "season_info" });

        const seasonId = meta ? parseInt(meta.value) : (seasonConfig?.currentSeason || 1);

        console.log(`Current Season: ${seasonId}`);

        const fixtures = await db.collection("league_fixtures")
            .find({ season_id: seasonId })
            .sort({ week_num: 1, _id: 1 })
            .toArray();

        if (fixtures.length === 0) {
            console.log("No fixtures found for this season.");
        } else {
            console.log(`Found ${fixtures.length} fixtures.`);
            // Group by week
            const byWeek = {};
            fixtures.forEach(f => {
                if (!byWeek[f.week_num]) byWeek[f.week_num] = [];
                byWeek[f.week_num].push(f);
            });

            // Current week calculation (simple approximation or from db)
            // If we want "current week" specifically, we might need season start date.
            // But for now, let's just list them all grouped.

            Object.keys(byWeek).forEach(week => {
                console.log(`\n=== WEEK ${week} ===`);
                byWeek[week].forEach(f => {
                    const statusIcon = f.status === 'completed' ? '✅' : '⏳';
                    console.log(`${statusIcon} ${f.home_team_name} vs ${f.away_team_name} [${f.home_score}-${f.away_score}]`);
                });
            });
        }

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}
run();
