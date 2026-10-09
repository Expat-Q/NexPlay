const path = require('path');
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { connectToDatabase } = require('../src/config/database.config');

async function cleanup() {
  const db = await connectToDatabase();
  const r1 = await db.collection('tournaments').deleteMany({
    id: { $regex: '^(test_tourney_|phase22_|phase23_|test_p29_|test_p25_)' }
  });
  const r2 = await db.collection('game_sessions').deleteMany({
    id: { $regex: '^(phase23_|test_|test_p29_|test_p25_)' }
  });
  const r3 = await db.collection('users').deleteMany({
    id: { $regex: '^(test_p29_|phase22_|phase23_)' }
  });
  const r4 = await db.collection('profiles').deleteMany({
    userId: { $regex: '^(test_p29_|phase22_|phase23_)' }
  });
  console.log(`Cleaned: ${r1.deletedCount} tournaments, ${r2.deletedCount} sessions, ${r3.deletedCount} users, ${r4.deletedCount} profiles.`);
  process.exit(0);
}

cleanup().catch((err) => {
  console.error(err);
  process.exit(1);
});
