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

    // Tournament Collection Indexes
    await db.collection('tournaments').createIndex({ id: 1 }, { unique: true });
    await db.collection('tournaments').createIndex({ status: 1 });
    await db.collection('tournaments').createIndex({ startTime: 1 });
    await db.collection('tournament_participants').createIndex({ tournamentId: 1, userId: 1 });
    await db.collection('tournament_matches').createIndex({ tournamentId: 1, round: 1, matchNumber: 1 });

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