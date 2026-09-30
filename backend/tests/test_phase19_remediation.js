const assert = require('assert');
const path = require('path');
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { connectToDatabase, getDatabase } = require('../src/config/database.config');
const { defaultRouter } = require('../src/bot/core/InteractionRouter');
const { handleDiscordInteraction } = require('../src/discord/bot');
const { getGlobalWebsiteLeaderboard, getServerLeaderboard } = require('../src/discord/serverIsolationService');
const ProfileViewModel = require('../src/bot/application/viewModels/ProfileViewModel');
const LeaderboardViewModel = require('../src/bot/application/viewModels/LeaderboardViewModel');
const DailyViewModel = require('../src/bot/application/viewModels/DailyViewModel');
const DuelViewModel = require('../src/bot/application/viewModels/DuelViewModel');
const GameViewModel = require('../src/bot/application/viewModels/GameViewModel');
const HomeViewModel = require('../src/bot/application/viewModels/HomeViewModel');
const SetupViewModel = require('../src/bot/application/viewModels/SetupViewModel');
const TournamentViewModel = require('../src/bot/application/viewModels/TournamentViewModel');
const MatchmakingViewModel = require('../src/bot/application/viewModels/MatchmakingViewModel');

async function runPhase19Tests() {
  console.log('================================================================');
  console.log('PHASE 19 INTEGRATION & RUNTIME DISCONNECT REMEDIATION TESTS');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function record(name, condition) {
    if (condition) {
      console.log(`[PASS] ${name}`);
      passed++;
    } else {
      console.error(`[FAIL] ${name}`);
      failed++;
    }
  }

  const db = await connectToDatabase();

  // Test 1: Canonical Database Connection & URI
  console.log('--- TEST GROUP 1: Canonical Mongo Alignment ---');
  record('Backend connected to canonical Mongo DB (baseminiappv2)', db.databaseName === 'baseminiappv2');
  
  const userCount = await db.collection('users').countDocuments();
  console.log(`Canonical DB User Count: ${userCount}`);
  record('Canonical database contains 47+ production users', userCount >= 47);

  const tourneys = await db.collection('tournaments').find({}).toArray();
  console.log(`Canonical DB Tournaments: ${tourneys.map(t => t.name || t.title).join(', ')}`);
  record('Canonical production tournament "LilPudgys" exists', tourneys.some(t => (t.name || t.title || '').toLowerCase().includes('pudg')));

  // Test 2: ViewModel Type Declarations
  console.log('\n--- TEST GROUP 2: ViewModel Type Contracts ---');
  const pVm = new ProfileViewModel({ userId: 'u1', username: 'Test' });
  record('ProfileViewModel has type "profile"', pVm.type === 'profile');

  const lVm = new LeaderboardViewModel({ entries: [] });
  record('LeaderboardViewModel has type "leaderboard"', lVm.type === 'leaderboard');

  const dVm = new DailyViewModel({ userId: 'u1', username: 'Test' });
  record('DailyViewModel has type "daily"', dVm.type === 'daily');

  const duVm = new DuelViewModel({ challengerUsername: 'Alice' });
  record('DuelViewModel has type "duel"', duVm.type === 'duel');

  const gVm = new GameViewModel({ gameKey: 'chess' });
  record('GameViewModel has type "game"', gVm.type === 'game');

  const hVm = new HomeViewModel({ username: 'Alice' });
  record('HomeViewModel has type "home"', hVm.type === 'home');

  const sVm = new SetupViewModel({ guildId: 'g1' });
  record('SetupViewModel has type "setup"', sVm.type === 'setup');

  const tVm = new TournamentViewModel({});
  record('TournamentViewModel has type "tournament"', tVm.type === 'tournament');

  const mmVm = new MatchmakingViewModel({});
  record('MatchmakingViewModel has type "matchmaking"', mmVm.type === 'matchmaking');

  // Test 3: Leaderboard Data Parity & Pagination
  console.log('\n--- TEST GROUP 3: Leaderboard Source & Component Routing ---');
  const globalLeaderboard = await getGlobalWebsiteLeaderboard('ALL', 200);
  console.log(`Global website leaderboard returned ${globalLeaderboard.length} users`);
  record('Global website leaderboard loads all canonical users (>= 40)', globalLeaderboard.length >= 40);
  
  // Verify top player has actual rating > 1200
  const topPlayer = globalLeaderboard[0];
  console.log(`Top Player: ${topPlayer.username} | Elo: ${topPlayer.elo} | XP: ${topPlayer.xp}`);
  record('Top player has non-default calculated rating/elo', topPlayer && topPlayer.elo >= 1200);

  // Test /leaderboards slash command via handleDiscordInteraction
  const lbSlashInteraction = {
    type: 2,
    data: { name: 'leaderboards', options: [] },
    member: { user: { id: '1197689143459856596', username: 'ExpatQ' }, roles: [] },
    guild_id: '1453863118580224161',
    channel_id: '1453863118580224164',
  };
  const lbSlashResult = await handleDiscordInteraction(lbSlashInteraction);
  record('/leaderboards slash command returns valid Discord response', lbSlashResult && lbSlashResult.type === 4);
  record('/leaderboards response contains embed with Leaderboard title', lbSlashResult.data?.embeds?.[0]?.title?.includes('Leaderboard'));
  record('/leaderboards response includes action components', Boolean(lbSlashResult.data?.components?.length));

  // Test select_leaderboard_view component routing
  const lbSelectInteraction = {
    type: 3,
    data: {
      custom_id: 'select_leaderboard_view',
      component_type: 3,
      values: ['VIEW_GLOBAL']
    },
    member: { user: { id: '1197689143459856596', username: 'ExpatQ' }, roles: [] },
    guild_id: '1453863118580224161',
    channel_id: '1453863118580224164',
  };
  const lbSelectResult = await handleDiscordInteraction(lbSelectInteraction);
  record('select_leaderboard_view component routes successfully', lbSelectResult && lbSelectResult.type === 4);

  // Test pagination button custom ID act:lb:page:GLOBAL:ALL:2
  const lbPageInteraction = {
    type: 3,
    data: {
      custom_id: 'act:lb:page:GLOBAL:ALL:2',
      component_type: 2,
    },
    member: { user: { id: '1197689143459856596', username: 'ExpatQ' }, roles: [] },
    guild_id: '1453863118580224161',
    channel_id: '1453863118580224164',
  };
  const lbPageResult = await handleDiscordInteraction(lbPageInteraction);
  record('Leaderboard page 2 button routes successfully', lbPageResult && lbPageResult.type === 4);
  const embed0 = lbPageResult.data?.embeds?.[0];
  record('Leaderboard page 2 displays Page 2 indicator', Boolean(embed0?.footer?.text?.includes('Page 2/') || embed0?.description?.includes('Page 2/')));

  // Test 4: /stats Execution via ProfileFlow
  console.log('\n--- TEST GROUP 4: /stats Execution via ProfileFlow ---');
  const statsInteraction = {
    type: 2,
    data: { name: 'stats', options: [] },
    member: { user: { id: '1197689143459856596', username: 'ExpatQ' }, roles: [] },
    guild_id: '1453863118580224161',
    channel_id: '1453863118580224164',
  };
  const statsResult = await handleDiscordInteraction(statsInteraction);
  record('/stats response renders profile embed', Boolean(statsResult.data?.embeds?.[0]?.title?.includes('Profile') || statsResult.data?.embeds?.[0]?.title?.includes('ExpatQ')));

  // Test 5: /tournaments Execution via TournamentFlow
  console.log('\n--- TEST GROUP 5: /tournaments via TournamentFlow ---');
  const tourneyInteraction = {
    type: 2,
    data: { name: 'tournaments', options: [] },
    member: { user: { id: '1197689143459856596', username: 'ExpatQ' }, roles: [] },
    guild_id: '1453863118580224161',
    channel_id: '1453863118580224164',
  };
  const tourneyResult = await handleDiscordInteraction(tourneyInteraction);
  record('/tournaments command returns valid Discord response', tourneyResult && tourneyResult.type === 4);
  record('/tournaments renders canonical LilPudgys tournament', tourneyResult.data?.embeds?.[0]?.description?.toLowerCase()?.includes('pudg'));

  // Test 6: /challenge Execution & Cancel Lifecycle
  console.log('\n--- TEST GROUP 6: /challenge via ChallengeFlow ---');
  const testBattleId = `test_battle_${Date.now()}`;
  const challengeInteraction = {
    type: 2,
    data: {
      name: 'challenge',
      options: [
        { name: 'opponent', value: '123456789012345678' },
        { name: 'game', value: 'CHESS' },
      ],
    },
    member: { user: { id: '1197689143459856596', username: 'ExpatQ' }, roles: [] },
    guild_id: '1453863118580224161',
    channel_id: '1453863118580224164',
  };
  const challengeResult = await handleDiscordInteraction(challengeInteraction);
  record('/challenge command returns valid duel embed', challengeResult && challengeResult.type === 4);

  // Test challenge cancel authorization
  await db.collection('battles').insertOne({
    id: testBattleId,
    battle_id: testBattleId,
    challengerId: '1197689143459856596',
    challengerDiscordId: '1197689143459856596',
    opponentDiscordId: '123456789012345678',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 600000),
    createdAt: new Date(),
  });

  // Non-challenger tries to cancel
  const unauthorizedCancel = {
    type: 3,
    data: { custom_id: `btn_cancel_challenge:${testBattleId}`, component_type: 2 },
    member: { user: { id: '999999999999999999', username: 'Imposter' }, roles: [] },
    guild_id: '1453863118580224161',
    channel_id: '1453863118580224164',
  };
  const unauthorizedResult = await handleDiscordInteraction(unauthorizedCancel);
  record('Non-challenger cannot cancel challenge', unauthorizedResult.data?.content?.includes('Only the gladiator who issued this challenge'));

  // Authorized challenger cancels
  const authorizedCancel = {
    type: 3,
    data: { custom_id: `btn_cancel_challenge:${testBattleId}`, component_type: 2 },
    member: { user: { id: '1197689143459856596', username: 'ExpatQ' }, roles: [] },
    guild_id: '1453863118580224161',
    channel_id: '1453863118580224164',
  };
  const authorizedResult = await handleDiscordInteraction(authorizedCancel);
  record('Authorized challenger successfully cancels challenge', authorizedResult && authorizedResult.type === 4);

  // Teardown test battle
  await db.collection('battles').deleteOne({ id: testBattleId });

  console.log('\n================================================================');
  console.log(`PHASE 19 TEST RESULTS: ${passed} PASSED / ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

runPhase19Tests().catch(e => {
  console.error('[Phase 19 Test Exception]:', e);
  process.exit(1);
});
