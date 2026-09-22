const { MongoClient } = require('mongodb');
const dns = require('dns');
const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

// Opt-in DNS override for local Windows development.
//
// Atlas SRV lookups fail on some Windows setups whose resolver does not handle SRV
// records. Overriding DNS fixes that, but it rewrites resolution for the entire
// process — including every outbound HTTP call — and silently bypasses split-horizon
// or corporate DNS. It is therefore opt-in (MONGO_FORCE_PUBLIC_DNS=true) rather than
// automatic, and still refuses to apply in production.
if (
  process.env.MONGO_FORCE_PUBLIC_DNS === 'true' &&
  process.env.NODE_ENV !== 'production' &&
  process.platform === 'win32'
) {
  try {
    dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
    console.warn('[Database] Process-wide DNS overridden to public resolvers (MONGO_FORCE_PUBLIC_DNS=true)');
  } catch (e) {
    // Ignore if custom DNS cannot be set
  }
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
  if (db) return db;
  try {
    return client.db(dbName);
  } catch (e) {
    return null;
  }
}

async function initializeIndexes(database) {
  try {
    console.log('[Database] Initializing collection indexes...');

    const indexList = [
      // 1. Users & Auth
      () => database.collection('users').createIndex({ id: 1 }, { unique: true, partialFilterExpression: { id: { $type: "string" } } }),
      () => database.collection('users').createIndex({ username: 1 }, { unique: true, partialFilterExpression: { username: { $type: "string" } } }),
      () => database.collection('users').createIndex({ wallet: 1 }, { unique: true, partialFilterExpression: { wallet: { $type: "string" } } }),
      () => database.collection('social_accounts').createIndex({ provider: 1, providerUserId: 1 }, { unique: true }),
      () => database.collection('social_accounts').createIndex({ userId: 1 }),
      () => database.collection('wallets').createIndex({ chainId: 1, address: 1 }, { unique: true }),
      () => database.collection('wallets').createIndex({ userId: 1 }),

      // 2. Profiles & Progression
      () => database.collection('profiles').createIndex({ userId: 1 }, { unique: true }),
      () => database.collection('xp_transactions').createIndex({ userId: 1, createdAt: -1 }),
      () => database.collection('game_ratings').createIndex({ userId: 1, gameType: 1 }, { unique: true }),
      () => database.collection('game_ratings').createIndex({ gameType: 1, rating: -1 }),

      // 3. Game Sessions & Events
      () => database.collection('game_sessions').createIndex({ id: 1 }, { unique: true }),
      () => database.collection('game_sessions').createIndex({ status: 1, gameType: 1 }),
      () => database.collection('game_sessions').createIndex({ tournamentId: 1 }),
      () => database.collection('game_sessions').createIndex({ battleId: 1 }),
      () => database.collection('game_players').createIndex({ gameId: 1, userId: 1 }, { unique: true }),
      () => database.collection('game_events').createIndex({ gameId: 1, sequenceNumber: 1 }, { unique: true }),

      // 4. Tournaments & Tasks
      () => database.collection('tournaments').createIndex({ id: 1 }, { unique: true }),
      () => database.collection('tournaments').createIndex({ status: 1, startTime: 1 }),
      () => database.collection('tournaments').createIndex({ isDiscordGated: 1 }),
      () => database.collection('tournaments').createIndex({ discordServerId: 1 }),
      () => database.collection('tournament_participants').createIndex({ tournamentId: 1, userId: 1 }, { unique: true }),
      () => database.collection('tournament_matches').createIndex({ tournamentId: 1, round: 1, matchNumber: 1 }),
      () => database.collection('social_tasks').createIndex({ tournamentId: 1 }),

      // 5. Battles (1v1 Wagers)
      () => database.collection('battles').createIndex({ id: 1 }, { unique: true }),
      () => database.collection('battles').createIndex({ status: 1, createdAt: -1 }),
      () => database.collection('battles').createIndex({ challengerId: 1 }),

      // 6. NFT Realms & Customizations (GaaS)
      () => database.collection('nft_projects').createIndex({ id: 1 }, { unique: true }),
      () => database.collection('nft_projects').createIndex({ slug: 1 }, { unique: true }),
      () => database.collection('nft_collections').createIndex({ chainId: 1, contractAddress: 1 }, { unique: true }),
      () => database.collection('nft_holdings').createIndex({ collectionId: 1, walletAddress: 1, tokenId: 1 }),
      () => database.collection('nft_holdings').createIndex({ userId: 1 }),
      () => database.collection('user_equipped_assets').createIndex({ userId: 1, gameType: 1, assetType: 1 }, { unique: true }),

      // 7. Transactions
      () => database.collection('pending_tx').createIndex({ tx_hash: 1 }, { unique: true, sparse: true }),

      // 8. Discord Multi-Server Isolation & Ratings
      () => database.collection('discord_server_config').createIndex({ guildId: 1 }, { unique: true }),
      () => database.collection('discord_server_ratings').createIndex({ guildId: 1, userId: 1, gameType: 1 }, { unique: true }),
      () => database.collection('discord_server_ratings').createIndex({ guildId: 1, gameType: 1, serverElo: -1 }),
    ];

    await Promise.allSettled(indexList.map(fn => fn().catch(() => {})));
    console.log('[Database] All collection indexes processed');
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
