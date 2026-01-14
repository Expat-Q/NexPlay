const { MongoClient } = require('mongodb');
require('dotenv').config({ path: '.env.local' });

async function checkDB() {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
        console.error("No MONGODB_URI found");
        return;
    }
    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        console.log("Connected to DB:", db.databaseName);

        const bots = await db.collection("league_registrations").find({ is_bot: true }).toArray();
        const users = await db.collection("league_registrations").find({ is_bot: { $ne: true } }).toArray();
        const all = await db.collection("league_registrations").find({}).toArray();

        console.log(`\n--- LEAGUE REGISTRATIONS ---`);
        console.log(`Total: ${all.length}`);
        console.log(`Bots: ${bots.length}`);
        console.log(`Users: ${users.length}`);

        if (users.length > 0) {
            console.log("\nUser Entries in League Regs:");
            users.forEach(u => console.log(`- Name: ${u.team_name} | Season: ${u.season_id}`));
        } else {
            console.log("\nNo User entries found in league_registrations.");
        }

        const squads = await db.collection("squads").find({}).toArray();
        console.log(`\n--- LEGACY SQUADS ---`);
        console.log(`Total: ${squads.length}`);
        squads.forEach(s => console.log(`- Squad: ${s.name || s.team_name} | Wallet: ${s.owner_wallet || s.wallet}`));

    } catch (e) {
        console.error(e);
    } finally {
        await client.close();
    }
}

checkDB();
