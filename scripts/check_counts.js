
import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: resolve(__dirname, '../.env.local') });

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB_NAME || "baseminiappv2";

async function check() {
    const client = new MongoClient(uri);
    await client.connect();
    const db = client.db(dbName);

    const squadsCount = await db.collection("squads").countDocuments({});
    const registrationsCount = await db.collection("league_registrations").countDocuments({});

    console.log(`Squads Collection Count: ${squadsCount}`);
    console.log(`League Registrations Count: ${registrationsCount}`);

    await client.close();
}
check();
