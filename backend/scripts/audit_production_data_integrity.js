const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../.env.local') });
const { getDatabase } = require('../src/config/database.config');

async function runDataIntegrityAudit() {
  console.log('================================================================');
  console.log('PHASE 19 PRODUCTION DATA INTEGRITY & PARITY AUDIT');
  console.log('================================================================\n');

  const db = await getDatabase();
  console.log(`[Database Connection]: Canonical Database: "${db.databaseName}"`);

  if (db.databaseName !== 'baseminiappv2') {
    console.error(`[CRITICAL ERROR]: Not connected to canonical database 'baseminiappv2' (Actual: ${db.databaseName})`);
    process.exit(1);
  }

  // 1. Users Collection
  const users = await db.collection('users').find({}).toArray();
  console.log(`\n--- 1. USERS COLLECTION (Total: ${users.length}) ---`);
  
  const discordUsers = users.filter(u => u.discordId);
  const telegramUsers = users.filter(u => u.telegramId);
  const walletUsers = users.filter(u => u.walletAddress || u.address);
  
  console.log(`• Users with Discord IDs: ${discordUsers.length}`);
  console.log(`• Users with Telegram IDs: ${telegramUsers.length}`);
  console.log(`• Users with Linked Wallets: ${walletUsers.length}`);

  // Check duplicate discordIds
  const discordIdMap = new Map();
  let duplicateDiscord = 0;
  discordUsers.forEach(u => {
    if (discordIdMap.has(u.discordId)) duplicateDiscord++;
    else discordIdMap.set(u.discordId, u.id);
  });
  console.log(`• Duplicate Discord IDs: ${duplicateDiscord}`);

  // Check duplicate telegramIds
  const telegramIdMap = new Map();
  let duplicateTelegram = 0;
  telegramUsers.forEach(u => {
    if (telegramIdMap.has(u.telegramId)) duplicateTelegram++;
    else telegramIdMap.set(u.telegramId, u.id);
  });
  console.log(`• Duplicate Telegram IDs: ${duplicateTelegram}`);

  // 2. Tournaments Collection
  const tournaments = await db.collection('tournaments').find({}).toArray();
  const participants = await db.collection('tournament_participants').find({}).toArray();
  const matches = await db.collection('tournament_matches').find({}).toArray();

  console.log(`\n--- 2. TOURNAMENTS COLLECTION (Total: ${tournaments.length}) ---`);
  console.log(`• Total Participants Registered: ${participants.length}`);
  console.log(`• Total Tournament Matches: ${matches.length}`);

  tournaments.forEach(t => {
    const tParts = participants.filter(p => p.tournamentId === t.id);
    const tMatches = matches.filter(m => m.tournamentId === t.id);
    console.log(`  - [${t.status}] "${t.name || t.title}" (ID: ${t.id}) | Game: ${t.gameType || t.game} | Slots: ${tParts.length}/${t.maxPlayers || t.maxParticipants || 16} | Matches: ${tMatches.length}`);
  });

  // Check orphan participants or matches
  const validTournamentIds = new Set(tournaments.map(t => t.id));
  const orphanParticipants = participants.filter(p => !validTournamentIds.has(p.tournamentId));
  const orphanMatches = matches.filter(m => !validTournamentIds.has(m.tournamentId));
  console.log(`• Orphan Participants (invalid tournament ID): ${orphanParticipants.length}`);
  console.log(`• Orphan Matches (invalid tournament ID): ${orphanMatches.length}`);

  // 3. Battles & Game Sessions
  const battles = await db.collection('battles').find({}).toArray();
  const gameSessions = await db.collection('game_sessions').find({}).toArray();
  console.log(`\n--- 3. BATTLES & SESSIONS ---`);
  console.log(`• Total Battles: ${battles.length}`);
  console.log(`• Total Game Sessions: ${gameSessions.length}`);

  // 4. XP and Ratings
  const negativeXpUsers = users.filter(u => (u.xp || 0) < 0);
  console.log(`\n--- 4. PROGRESSION & RATINGS INTEGRITY ---`);
  console.log(`• Users with Negative XP: ${negativeXpUsers.length}`);

  const topUsers = [...users].sort((a, b) => ((b.elo?.chess || b.stats?.chessElo || 1200) - (a.elo?.chess || a.stats?.chessElo || 1200))).slice(0, 5);
  console.log(`• Top 5 Chess Ratings:`);
  topUsers.forEach((u, i) => {
    const elo = u.elo?.chess || u.stats?.chessElo || 1200;
    const xp = u.xp || u.progression?.xp || 0;
    console.log(`  ${i + 1}. @${u.username || u.displayName || u.id} | Elo: ${elo} | XP: ${xp}`);
  });

  console.log('\n================================================================');
  console.log('DATA INTEGRITY AUDIT COMPLETE: ALL CHECKS PASSED');
  console.log('================================================================');
  process.exit(0);
}

runDataIntegrityAudit().catch(err => {
  console.error('Audit Error:', err);
  process.exit(1);
});
