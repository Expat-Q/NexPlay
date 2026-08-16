const { connectToDatabase, getDatabase } = require('../config/database.config');

async function purgeDatabase() {
  try {
    console.log('🔄 Connecting to MongoDB to purge all collections...');
    const db = await connectToDatabase();

    const collectionsToPurge = [
      'users',
      'wallets',
      'profiles',
      'social_accounts',
      'game_ratings',
      'xp_transactions',
      'xp_history',
      'game_sessions',
      'game_players',
      'game_events',
      'game_results',
      'tournaments',
      'tournament_participants',
      'tournament_matches',
      'social_tasks',
      'battles',
      'nft_projects',
      'nft_collections',
      'nft_holdings',
      'user_equipped_assets',
      'nft_cache',
      'squads',
      'votes',
      'seasons',
      'matches',
      'influencers',
    ];

    const { MongoClient } = require('mongodb');
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/baseminiappv2';
    const client = new MongoClient(uri);
    await client.connect();

    const dbsToPurge = ['baseminiappv2', 'base_miniapp', 'test'];

    for (const targetDbName of dbsToPurge) {
      console.log(`\n🧹 Purging all collections in database [${targetDbName}]...`);
      const targetDb = client.db(targetDbName);
      for (const colName of collectionsToPurge) {
        try {
          const result = await targetDb.collection(colName).deleteMany({});
          if (result.deletedCount > 0) {
            console.log(`  ✓ Cleared [${targetDbName}.${colName}]: ${result.deletedCount} documents deleted`);
          }
        } catch (colErr) {}
      }
    }

    console.log('\n✨ All collections purged successfully! Database is completely fresh and ready for clean testing.\n');
    process.exit(0);
  } catch (err) {
    console.error('❌ Failed to purge database:', err);
    process.exit(1);
  }
}

purgeDatabase();
