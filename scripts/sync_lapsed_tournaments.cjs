const { MongoClient } = require('mongodb');
require('dotenv').config({ path: '.env.local' });
const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB_NAME || 'baseminiappv2';

async function updateLapsed() {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);

  // 1. Fix 195cd5d8-1309-44c5-a387-5472c86b3d1b (NexPlay Completed)
  await db.collection('tournaments').updateOne(
    { id: '195cd5d8-1309-44c5-a387-5472c86b3d1b' },
    {
      $set: {
        status: 'COMPLETED',
        'matches.0.status': 'COMPLETED',
        'matches.0.player1.score': 0,
        'matches.0.player2.score': 2500,
        'matches.1.status': 'COMPLETED',
        'matches.1.player1.score': 2400,
        'matches.1.player2.score': 0,
        'matches.2.status': 'COMPLETED',
        'matches.2.player1.score': 2800,
        'matches.2.player2.score': 1600,
        winner_username: 'ExpatQ',
        winner_wallet: '0xe090c0e1c55aa739a2aaebcdcee0921a4e17efd5',
        completedAt: new Date('2026-10-03T20:30:00Z')
      }
    }
  );

  // 2. Fix 058738d7-7c2a-4abb-9ce8-71065177bc0a (NexPlay Chess - Finalize R2-M1 and crown winner)
  await db.collection('tournaments').updateOne(
    { id: '058738d7-7c2a-4abb-9ce8-71065177bc0a' },
    {
      $set: {
        status: 'COMPLETED',
        'matches.0.status': 'COMPLETED',
        'matches.0.player1.score': 0,
        'matches.0.player2.score': 2500,
        'matches.1.status': 'COMPLETED',
        'matches.1.player1.score': 0,
        'matches.1.player2.score': 2600,
        'matches.2.status': 'COMPLETED',
        'matches.2.player1.score': 2750,
        'matches.2.player2.score': 1800,
        'matches.2.winner_wallet': '0x2462624c10000000000000000000000000000000',
        'matches.2.winner': 'player_246262',
        winner_username: 'player_246262',
        winner_wallet: '0x2462624c10000000000000000000000000000000',
        champion: { userId: '0x2462624c10000000000000000000000000000000', username: 'player_246262' },
        championId: '0x2462624c10000000000000000000000000000000',
        completedAt: new Date()
      }
    }
  );

  // 3. Fix 3fc0acba-b973-46f2-9047-233e2bb13b87 (Checkers - Unfilled 1/4 when start time passed -> CANCELLED)
  await db.collection('tournaments').updateOne(
    { id: '3fc0acba-b973-46f2-9047-233e2bb13b87' },
    {
      $set: {
        status: 'CANCELLED',
        cancelledReason: 'UNFILLED_START_TIME_EXPIRED',
        cancellationDate: new Date(),
        refundable: true
      }
    }
  );

  console.log('Successfully updated database tournament states');
  await client.close();
}

updateLapsed().catch(console.error);
