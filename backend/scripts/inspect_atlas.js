const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env.local') });
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI environment variable is required.');
  process.exit(1);
}
const dbName = process.env.MONGODB_DB_NAME || 'baseminiappv2';

async function run() {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);

  console.log('Connected to DB:', dbName);

  const collections = await db.listCollections().toArray();
  console.log('Collections:', collections.map(c => c.name));

  const users = await db.collection('users').find({}).toArray();
  console.log(`\n--- USERS (${users.length}) ---`);
  users.forEach((u, i) => {
    console.log(`[${i+1}] id=${u.id || u._id} email=${u.email} username=${u.username} wallet=${u.wallet || u.address || u.wallet_address} xp=${u.xp || u.xp_balance || 0} avatar=${u.avatarUrl || u.avatar}`);
  });

  const profiles = await db.collection('profiles').find({}).toArray();
  console.log(`\n--- PROFILES (${profiles.length}) ---`);
  profiles.forEach((p, i) => {
    console.log(`[${i+1}] userId=${p.userId} username=${p.username} xp=${p.xp || p.lifetimeXp} avatarUrl=${p.avatarUrl}`);
  });

  await client.close();
}

run().catch(console.error);
