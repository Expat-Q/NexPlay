const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { MongoClient } = require('mongodb');

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('Missing MONGODB_URI');
    process.exit(1);
  }

  const client = new MongoClient(uri);
  try {
    await client.connect();
    const dbName = process.env.MONGODB_DB_NAME || 'baseminiappv2';
    const db = client.db(dbName);
    const col = db.collection('tournaments');

    const filter = {
      status: {
        $in: [
          'UPCOMING', 'upcoming',
          'OPEN', 'open',
          'REGISTRATION_OPEN', 'registration_open',
          'READY', 'ready',
          'IN_PROGRESS', 'in_progress',
          'LIVE', 'live'
        ]
      }
    };

    const countBefore = await col.countDocuments(filter);
    console.log(`Found ${countBefore} upcoming/open tournaments to mark as COMPLETED`);

    const result = await col.updateMany(filter, {
      $set: {
        status: 'COMPLETED',
        settledAt: new Date(),
        updatedAt: new Date()
      }
    });

    console.log(`Successfully updated ${result.modifiedCount} tournaments to COMPLETED.`);
  } catch (err) {
    console.error('Error updating tournaments:', err);
  } finally {
    await client.close();
  }
}

main();
