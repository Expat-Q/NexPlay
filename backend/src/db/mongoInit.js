const { getDatabase } = require('./mongoConnection');

// Initialize the database collections
async function initDatabase() {
  try {
    console.log('Initializing MongoDB database...');

    const db = getDatabase();

    // Create indexes for better performance
    console.log('Creating indexes...');
    await db.collection('users').createIndex({ wallet: 1 }, { unique: true });
    await db.collection('squads').createIndex({ team_id: 1 }, { unique: true });
    await db.collection('squads').createIndex({ owner_wallet: 1 });
    await db.collection('votes').createIndex({ tx_hash: 1 }, { unique: true });

    // Enforce ONE VOTE PER WALLET globally
    try {
      // Cleanup duplicates before creating unique index
      const duplicates = await db.collection('votes').aggregate([
        { $group: { _id: "$voter_wallet", count: { $sum: 1 }, ids: { $push: "$_id" } } },
        { $match: { count: { $gt: 1 } } }
      ]).toArray();

      if (duplicates.length > 0) {
        console.log(`Found ${duplicates.length} wallets with duplicate votes. Cleaning up...`);
        for (const doc of duplicates) {
          // Keep the last one (pop/slice)
          const idsToDelete = doc.ids.slice(0, -1);
          await db.collection('votes').deleteMany({ _id: { $in: idsToDelete } });
        }
        console.log('Duplicate votes removed.');
      }

      await db.collection('votes').createIndex({ voter_wallet: 1 }, { unique: true });
    } catch (e) {
      if (e.code === 86) { // IndexKeySpecsConflict
        console.log('Dropping conflicting index on voter_wallet...');
        await db.collection('votes').dropIndex('voter_wallet_1');
        console.log('Recreating unique index on voter_wallet...');
        await db.collection('votes').createIndex({ voter_wallet: 1 }, { unique: true });
      } else {
        throw e;
      }
    }

    await db.collection('votes').createIndex({ team_id: 1 });

    console.log('MongoDB database initialized successfully!');
  } catch (error) {
    console.error('Error initializing MongoDB database:');
    console.error('Error name:', error.name);
    console.error('Error message:', error.message);
    if (error.code) console.error('Error code:', error.code);
    if (error.codeName) console.error('Error code name:', error.codeName);
    console.error('Stack trace:', error.stack);
    throw error;
  }
}

module.exports = { initDatabase };