const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB_NAME || 'baseminiappv2';

const ALLOWED_EMAILS = [
  'olagokeabdulqudus5@gmail.com',
  'olagokeolanrewaju66@gmail.com',
];

async function run() {
  if (!uri) {
    console.error('Missing MONGODB_URI');
    process.exit(1);
  }

  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);

  console.log('Connected to DB:', dbName);

  // 1. Find all users
  const allUsers = await db.collection('users').find({}).toArray();
  console.log(`Total users in DB: ${allUsers.length}`);

  for (const u of allUsers) {
    console.log(`User: id=${u.id || u._id} email=${u.email} username=${u.username} wallet=${u.wallet || u.address}`);
  }

  await client.close();
}

run().catch(console.error);
