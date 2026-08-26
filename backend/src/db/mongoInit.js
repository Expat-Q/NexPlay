const { getDatabase } = require('../config/database.config');

// Initialize the database collections
async function initDatabase() {
  try {
    console.log('Initializing MongoDB database...');

    const db = getDatabase();

    // Create indexes for better performance
    await db.collection('users').createIndex(
      { wallet: 1 }, 
      { unique: true, partialFilterExpression: { wallet: { $type: "string" } } }
    );
    await db.collection('squads').createIndex({ team_id: 1 }, { unique: true });
    await db.collection('squads').createIndex({ owner_wallet: 1 });
    await db.collection('squads').createIndex({ season_id: 1 });
    await db.collection('votes').createIndex({ tx_hash: 1 }, { unique: true });

    // League Collections Indexes
    await db.collection('seasons').createIndex({ status: 1 });
    await db.collection('seasons').createIndex({ season_id: 1 });
    await db.collection('matches').createIndex({ season_id: 1, week_num: 1 });
    await db.collection('matches').createIndex({ home_team_id: 1 });
    await db.collection('matches').createIndex({ away_team_id: 1 });
    await db.collection('influencers').createIndex({ handle: 1 }, { unique: true });

    // Enforce ONE VOTE PER WALLET PER SQUAD
    try {
      // First, drop the incorrect global unique index if it exists
      await db.collection('votes').dropIndex('voter_wallet_1').catch(() => { }); // Ignore error if not found

      // Create compound unique index on [voter_wallet + team_id]
      await db.collection('votes').createIndex(
        { voter_wallet: 1, team_id: 1 },
        { unique: true }
      );
    } catch (e) {
      console.error('Error setting up voting indexes:', e.message);
      // We don't want to crash init if this fails, just log it
    }

    await db.collection('votes').createIndex({ team_id: 1 });

    // Run self-healing schema normalization
    const { normalizeUserDatabase } = require('./migrateUsers');
    await normalizeUserDatabase().catch((e) => console.warn('[DB Normalizer] Skipped:', e.message));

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