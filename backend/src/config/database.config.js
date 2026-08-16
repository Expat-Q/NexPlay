const { MongoClient } = require('mongodb');
const dns = require('dns');
const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

// Ensure DNS servers can resolve MongoDB Atlas SRV records on Windows
try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
} catch (e) {
  // Ignore if custom DNS cannot be set
}

const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/baseminiappv2';
const dbName = process.env.MONGODB_DB_NAME || 'baseminiappv2';

const client = new MongoClient(uri, {
  maxPoolSize: 50,
  minPoolSize: 10,
  serverSelectionTimeoutMS: 15000,
});

let db = null;

async function connectToDatabase() {
  if (db) return db;

  try {
    console.log(`[Database] Connecting to MongoDB (${dbName})...`);
    await client.connect();
    db = client.db(dbName);
    console.log('[Database] MongoDB connected successfully!');

    // Initialize all indexes according to Backend Specification v1.0
    await initializeIndexes(db);

    return db;
  } catch (error) {
    console.error('[Database] MongoDB connection error:', error.message);
    throw error;
  }
}

function getDatabase() {
  if (!db) {
    throw new Error('[Database] Database not initialized. Call connectToDatabase() first.');
  }
  return db;
}

async function initializeIndexes(database) {
  try {
    console.log('[Database] Initializing collection indexes...');

    // 1. Users & Auth (clean legacy null values & indexes)
    await database.collection('users').dropIndex('wallet_1').catch(() => {});
    await database.collection('users').dropIndex('username_1').catch(() => {});
    await database.collection('users').dropIndex('id_1').catch(() => {});

    // Clean any legacy documents with null username or null id so indexes don't conflict
    await database.collection('users').updateMany({ username: null }, { $unset: { username: "" } }).catch(() => {});
    await database.collection('users').updateMany({ id: null }, { $unset: { id: "" } }).catch(() => {});

    await database.collection('users').createIndex(
      { id: 1 }, 
      { unique: true, partialFilterExpression: { id: { $type: "string" } } }
    );
    await database.collection('users').createIndex(
      { username: 1 }, 
      { unique: true, partialFilterExpression: { username: { $type: "string" } } }
    );
    await database.collection('social_accounts').createIndex({ provider: 1, providerUserId: 1 }, { unique: true });
    await database.collection('social_accounts').createIndex({ userId: 1 });
    await database.collection('wallets').createIndex({ chainId: 1, address: 1 }, { unique: true });
    await database.collection('wallets').createIndex({ userId: 1 });

    // 2. Profiles & Progression
    await database.collection('profiles').createIndex({ userId: 1 }, { unique: true });
    await database.collection('xp_transactions').createIndex({ userId: 1, createdAt: -1 });
    await database.collection('game_ratings').createIndex({ userId: 1, gameType: 1 }, { unique: true });
    await database.collection('game_ratings').createIndex({ gameType: 1, rating: -1 }); // Leaderboard sort

    // 3. Game Sessions & Events
    await database.collection('game_sessions').createIndex({ id: 1 }, { unique: true });
    await database.collection('game_sessions').createIndex({ status: 1, gameType: 1 });
    await database.collection('game_sessions').createIndex({ tournamentId: 1 });
    await database.collection('game_sessions').createIndex({ battleId: 1 });
    await database.collection('game_players').createIndex({ gameId: 1, userId: 1 }, { unique: true });
    await database.collection('game_events').createIndex({ gameId: 1, sequenceNumber: 1 }, { unique: true });

    // 4. Tournaments & Tasks
    await database.collection('tournaments').createIndex({ id: 1 }, { unique: true });
    await database.collection('tournaments').createIndex({ status: 1, startTime: 1 });
    await database.collection('tournament_participants').createIndex({ tournamentId: 1, userId: 1 }, { unique: true });
    await database.collection('tournament_matches').createIndex({ tournamentId: 1, round: 1, matchNumber: 1 });
    await database.collection('social_tasks').createIndex({ tournamentId: 1 });

    // 5. Battles (1v1 Wagers)
    await database.collection('battles').createIndex({ id: 1 }, { unique: true });
    await database.collection('battles').createIndex({ status: 1, createdAt: -1 });
    await database.collection('battles').createIndex({ challengerId: 1 });

    // 6. NFT Realms & Customizations (GaaS)
    await database.collection('nft_projects').createIndex({ id: 1 }, { unique: true });
    await database.collection('nft_projects').createIndex({ slug: 1 }, { unique: true });
    await database.collection('nft_collections').createIndex({ chainId: 1, contractAddress: 1 }, { unique: true });
    await database.collection('nft_holdings').createIndex({ collectionId: 1, walletAddress: 1, tokenId: 1 });
    await database.collection('nft_holdings').createIndex({ userId: 1 });
    await database.collection('user_equipped_assets').createIndex({ userId: 1, gameType: 1, assetType: 1 }, { unique: true });

    console.log('[Database] All collection indexes initialized successfully!');
  } catch (err) {
    console.warn('[Database] Note on index initialization:', err.message);
  }
}

async function closeConnection() {
  if (client) {
    await client.close();
    db = null;
    console.log('[Database] MongoDB connection closed');
  }
}

module.exports = {
  connectToDatabase,
  getDatabase,
  closeConnection,
};
