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

const KEEP_WALLETS = [
  '0xe090c0e1c55aa739a2aaebcdcee0921a4e17efd5',
  '0x5ec9f43ff686c110ec4c5daeac72b357e64572b2',
];

const KEEP_EMAILS = [
  'olagokeabdulqudus5@gmail.com',
  'olagokeolanrewaju66@gmail.com',
];

async function run() {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);

  console.log('Connected to DB for cleanup:', dbName);

  // Set email on the two valid user records if not already set
  await db.collection('users').updateOne(
    { wallet: '0xe090c0e1c55aa739a2aaebcdcee0921a4e17efd5' },
    {
      $set: {
        email: 'Olagokeabdulqudus5@gmail.com',
        username: 'ExpatQ',
        displayName: 'ExpatQ',
        updatedAt: new Date(),
      }
    }
  );

  await db.collection('users').updateOne(
    { wallet: '0x5ec9f43ff686c110ec4c5daeac72b357e64572b2' },
    {
      $set: {
        email: 'Olagokeolanrewaju66@gmail.com',
        username: 'Grandmaster',
        displayName: 'Grandmaster',
        updatedAt: new Date(),
      }
    }
  );

  // Find all user IDs to keep
  const keepUsers = await db.collection('users').find({
    $or: [
      { wallet: { $in: KEEP_WALLETS } },
      { email: { $in: ['Olagokeabdulqudus5@gmail.com', 'Olagokeolanrewaju66@gmail.com', ...KEEP_EMAILS] } },
      { id: { $in: KEEP_WALLETS } }
    ]
  }).toArray();

  const keepIds = keepUsers.map(u => u.id || u.wallet);
  console.log('Keeping Users:', keepIds);

  // Delete other users
  const deleteUsersResult = await db.collection('users').deleteMany({
    wallet: { $nin: KEEP_WALLETS },
    id: { $nin: keepIds }
  });
  console.log(`Deleted ${deleteUsersResult.deletedCount} other users from users collection.`);

  // Delete other profiles
  const deleteProfilesResult = await db.collection('profiles').deleteMany({
    userId: { $nin: [...KEEP_WALLETS, ...keepIds] }
  });
  console.log(`Deleted ${deleteProfilesResult.deletedCount} other profiles.`);

  // Delete other wallets
  const deleteWalletsResult = await db.collection('wallets').deleteMany({
    address: { $nin: KEEP_WALLETS },
    userId: { $nin: [...KEEP_WALLETS, ...keepIds] }
  });
  console.log(`Deleted ${deleteWalletsResult.deletedCount} other wallets.`);

  // Delete other game ratings
  await db.collection('game_ratings').deleteMany({
    userId: { $nin: [...KEEP_WALLETS, ...keepIds] }
  });

  // Verify remaining users
  const remaining = await db.collection('users').find({}).toArray();
  console.log('\n--- REMAINING USERS ---');
  remaining.forEach(u => {
    console.log(`User: ${u.username} (${u.email}) - Wallet: ${u.wallet} - XP: ${u.xp || u.xp_balance}`);
  });

  await client.close();
}

run().catch(console.error);
