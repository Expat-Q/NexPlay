
import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: resolve(__dirname, '../.env.local') });

async function check() {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("No MONGODB_URI");

    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');

        const count = await db.collection('league_fixtures').countDocuments({});
        console.log(`Total Fixtures: ${count}`);

        const weekCounts = await db.collection('league_fixtures').aggregate([
            { $group: { _id: '$week_num', count: { $sum: 1 } } },
            { $sort: { _id: 1 } }
        ]).toArray();

        console.log('Week Breakdown:', JSON.stringify(weekCounts, null, 2));

        // Check simulated status
        const completed = await db.collection('league_fixtures').countDocuments({ status: 'completed' });
        console.log(`Completed Matches: ${completed}`);

        const week1Completed = await db.collection('league_fixtures').countDocuments({ week_num: 1, status: 'completed' });
        console.log(`Week 1 Completed: ${week1Completed}`);

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}

check();
