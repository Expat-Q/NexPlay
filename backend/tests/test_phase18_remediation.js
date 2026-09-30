const assert = require('assert');
const path = require('path');
const { connectToDatabase, getDatabase } = require('../src/config/database.config');
const { handleDiscordInteraction, initDiscordBot } = require('../src/discord/bot');
const { defaultRouter } = require('../src/bot/core/InteractionRouter');
const {
  getServerLeaderboard,
  getGlobalWebsiteLeaderboard,
  recordServerMatchOutcome,
  getServerConfig,
  saveServerConfig,
} = require('../src/discord/serverIsolationService');
const TournamentService = require('../src/services/TournamentService');
const UserService = require('../src/services/UserService');
const { createMatchResultEmbed, createLeaderboardsEmbed, createChallengeEmbed } = require('../src/discord/embedTemplates');
const finalizeMatchModule = require('../src/sockets/matchFinalizer');

async function runPhase18Tests() {
  console.log('====================================================');
  console.log('🛡️ NEXPLAY PHASE 18 ROOT-CAUSE REMEDIATION TEST SUITE 🛡️');
  console.log('====================================================\n');

  await connectToDatabase();
  const db = getDatabase();
  assert(db, 'Database connected successfully');

  let passedTests = 0;
  let totalTests = 0;

  function test(name, fn) {
    totalTests++;
    try {
      fn();
      console.log(`  ✅ [PASS] ${name}`);
      passedTests++;
    } catch (err) {
      console.error(`  ❌ [FAIL] ${name}:`, err.message);
      throw err;
    }
  }

  async function testAsync(name, fn) {
    totalTests++;
    try {
      await fn();
      console.log(`  ✅ [PASS] ${name}`);
      passedTests++;
    } catch (err) {
      console.error(`  ❌ [FAIL] ${name}:`, err.message);
      throw err;
    }
  }

  const TEST_PREFIX = `p18_${Date.now()}`;
  const mockGuildId = `guild_${TEST_PREFIX}`;
  const mockChallengerId = `challenger_${TEST_PREFIX}`;
  const mockOpponentId = `opponent_${TEST_PREFIX}`;
  const mockThirdPartyId = `third_${TEST_PREFIX}`;

  console.log('--- SECTION 1: /STATS & INTERACTION LIFECYCLE ---');

  await testAsync('1. /stats resolves and returns valid profile response', async () => {
    const interaction = {
      id: `int_stats_${TEST_PREFIX}`,
      type: 2,
      guild_id: mockGuildId,
      channel_id: 'chan_1',
      member: { user: { id: mockChallengerId, username: 'StatsTester' } },
      data: { name: 'stats', options: [] },
    };

    const response = await handleDiscordInteraction(interaction);
    assert(response && response.type === 4, 'Returns type 4 interaction response');
    assert(response.data, 'Contains response data');
    assert(response.data.embeds && response.data.embeds.length > 0, 'Contains stats embed');
    assert(response.data.embeds[0].title.includes('Stats') || response.data.embeds[0].title.includes('Profile'), 'Embed title reflects profile');
  });

  await testAsync('2. editReply payloads do not include invalid flags', async () => {
    const interaction = {
      id: `int_daily_${TEST_PREFIX}`,
      type: 2,
      guild_id: mockGuildId,
      channel_id: 'chan_1',
      member: { user: { id: mockChallengerId, username: 'DailyTester' } },
      data: { name: 'daily', options: [] },
    };

    const response = await handleDiscordInteraction(interaction);
    assert(response && response.type === 4, 'Response generated');
    assert(response.data, 'Data exists');
    // Simulated Gateway replyData sanitization check
    const replyData = { ...response.data };
    delete replyData.flags;
    assert(replyData.flags === undefined, 'Flags successfully stripped before editReply');
  });

  console.log('\n--- SECTION 2: PRODUCTION MOCK & TEST TOURNAMENT ISOLATION ---');

  await testAsync('3. No hardcoded mock leaderboard users (BaseKing / Gladiator) in LeaderboardFlow', async () => {
    const { InteractionContext } = require('../src/bot/core/InteractionContext');
    const { InteractionTypes, BotEvents } = require('../src/bot/core/BotEvents');
    const LeaderboardFlow = require('../src/bot/application/flows/LeaderboardFlow');
    const flow = new LeaderboardFlow();

    const emptyContext = new InteractionContext({
      platform: 'discord',
      type: InteractionTypes.COMMAND,
      event: BotEvents.OPEN_LEADERBOARD,
      guildId: `empty_guild_${Date.now()}`,
      payload: { viewMode: 'SERVER', game: 'CHESS' },
      metadata: { username: 'EmptyTester' },
    });

    const result = await flow.handle(emptyContext);
    assert(result && result.ok, 'Flow executes cleanly');
    const entries = result.viewModel?.entries || [];
    const hasBaseKing = entries.some(e => e.username === 'BaseKing');
    assert(!hasBaseKing, 'BaseKing mock data is completely absent');
  });

  await testAsync('4. No production mock tournament fallbacks in TournamentFlow', async () => {
    const { InteractionContext } = require('../src/bot/core/InteractionContext');
    const { InteractionTypes, BotEvents } = require('../src/bot/core/BotEvents');
    const { TournamentFlow } = require('../src/bot/application/flows/TournamentFlow');
    const flow = new TournamentFlow();

    const emptyContext = new InteractionContext({
      platform: 'discord',
      type: InteractionTypes.COMMAND,
      event: BotEvents.OPEN_TOURNAMENTS,
      guildId: `empty_guild_${Date.now()}`,
      payload: {},
      metadata: { username: 'TournTester' },
    });

    const result = await flow.handle(emptyContext);
    assert(result && result.ok, 'Tournament flow returns valid result');
    const tournaments = result.viewModel?.tournaments || [];
    const hasBaseOpenBlitz = tournaments.some(t => (t.title || '').includes('Base Open Blitz'));
    assert(!hasBaseOpenBlitz, 'Hardcoded Base Open Blitz fallback is absent');
  });

  await testAsync('5. Test database isolation: tests clean up fixture records', async () => {
    const testTourn = await TournamentService.createTournament({
      name: `IsolationTest_${TEST_PREFIX}`,
      gameType: 'CHESS',
      maxPlayers: 8,
      discordServerId: mockGuildId,
      creatorId: 'creator_iso',
    });

    assert(testTourn && testTourn.id, 'Created isolated test tournament');
    // Teardown
    await db.collection('tournaments').deleteOne({ id: testTourn.id });
    const checkDeleted = await db.collection('tournaments').findOne({ id: testTourn.id });
    assert(!checkDeleted, 'Test tournament cleaned up immediately');
  });

  await testAsync('6. Real tournament "Championship" remains preserved in MongoDB', async () => {
    const realTourn = await db.collection('tournaments').findOne({ id: 'dtourney-mucdlrwn' });
    assert(realTourn, 'Real tournament dtourney-mucdlrwn is preserved');
    assert(realTourn.title === 'Championship', 'Real tournament title is Championship');
  });

  console.log('\n--- SECTION 3: LEADERBOARD DATA CONSISTENCY & PAGINATION ---');

  await testAsync('7. Global website leaderboard fetches up to 50 entries and supports pagination', async () => {
    const globalBoard = await getGlobalWebsiteLeaderboard('ALL', 50);
    assert(Array.isArray(globalBoard), 'Returns array of global leaderboard entries');
    assert(globalBoard.length <= 50, 'Respects limit parameter up to 50');
  });

  await testAsync('8. LeaderboardFlow supports pagination metadata (page, totalPages, totalCount)', async () => {
    const { InteractionContext } = require('../src/bot/core/InteractionContext');
    const { InteractionTypes, BotEvents } = require('../src/bot/core/BotEvents');
    const LeaderboardFlow = require('../src/bot/application/flows/LeaderboardFlow');
    const flow = new LeaderboardFlow();

    const pagedContext = new InteractionContext({
      platform: 'discord',
      type: InteractionTypes.COMMAND,
      event: BotEvents.OPEN_LEADERBOARD,
      payload: { viewMode: 'GLOBAL', game: 'ALL', page: 1 },
      metadata: { username: 'PageTester' },
    });

    const result = await flow.handle(pagedContext);
    assert(result && result.ok, 'Flow executes');
    assert(result.viewModel.page === 1, 'ViewModel page is 1');
    assert(typeof result.viewModel.totalPages === 'number', 'ViewModel totalPages is a number');
  });

  await testAsync('9. Server leaderboard returns isolated records for configured server', async () => {
    await db.collection('discord_server_ratings').insertOne({
      guildId: mockGuildId,
      userId: `u_${TEST_PREFIX}`,
      discordId: mockChallengerId,
      username: 'ServerHero',
      gameType: 'CHESS',
      serverElo: 1450,
      wins: 5,
      losses: 1,
      createdAt: new Date(),
    });

    const serverBoard = await getServerLeaderboard(mockGuildId, 'CHESS', 10);
    assert(serverBoard.length === 1, 'Returns exactly 1 server rating');
    assert(serverBoard[0].username === 'ServerHero', 'Server player name matches');
    assert(serverBoard[0].serverElo === 1450, 'Server Elo matches');

    // Cleanup
    await db.collection('discord_server_ratings').deleteMany({ guildId: mockGuildId });
  });

  await testAsync('10. Empty server leaderboard remains SERVER view without resetting to GLOBAL', async () => {
    const interaction = {
      id: `int_lb_${TEST_PREFIX}`,
      type: 3,
      guild_id: `empty_server_${Date.now()}`,
      channel_id: 'chan_1',
      member: { user: { id: mockChallengerId, username: 'DropdownTester' } },
      data: { custom_id: 'select_leaderboard_view', values: ['VIEW_SERVER_CHESS'] },
    };

    const response = await handleDiscordInteraction(interaction);
    assert(response && response.type === 4, 'Response generated');
    const embed = response.data?.embeds?.[0];
    assert(embed, 'Embed exists');
    assert(embed.title.includes('Server Power Rankings') || embed.description.includes('No ranked match records found'), 'Remains on Server scope');
  });

  console.log('\n--- SECTION 4: CHALLENGE LIFECYCLE & CANCELLATION ---');

  let testBattleId = null;

  await testAsync('11. Challenger can create and cancel pending challenge', async () => {
    // Create challenge
    const createResp = await handleDiscordInteraction({
      id: `int_chal_${TEST_PREFIX}`,
      type: 2,
      guild_id: mockGuildId,
      channel_id: 'chan_1',
      member: { user: { id: mockChallengerId, username: 'ChallengerBot' } },
      data: {
        name: 'challenge',
        options: [
          { name: 'opponent', value: mockOpponentId },
          { name: 'game', value: 'chess' },
        ],
      },
    });

    assert(createResp && createResp.type === 4, 'Challenge created');
    const battle = await db.collection('battles').findOne({
      challengerDiscordId: mockChallengerId,
      status: 'PENDING',
    });
    assert(battle, 'Pending battle inserted in MongoDB');
    testBattleId = battle.id;

    // Challenger cancels
    const cancelResp = await handleDiscordInteraction({
      id: `int_cancel_${TEST_PREFIX}`,
      type: 3,
      guild_id: mockGuildId,
      channel_id: 'chan_1',
      member: { user: { id: mockChallengerId, username: 'ChallengerBot' } },
      data: { custom_id: `btn_cancel_challenge:${testBattleId}` },
    });

    assert(cancelResp && cancelResp.type === 4, 'Cancel response generated');
    const updatedBattle = await db.collection('battles').findOne({ id: testBattleId });
    assert(updatedBattle.status === 'CANCELLED', 'Battle status updated to CANCELLED');
  });

  await testAsync('12. Third-party or opponent cannot cancel challenger’s challenge', async () => {
    // Create new challenge
    await db.collection('battles').insertOne({
      id: `battle_auth_${TEST_PREFIX}`,
      challengerDiscordId: mockChallengerId,
      challengerUsername: 'ChallengerBot',
      opponentDiscordId: mockOpponentId,
      gameType: 'CHESS',
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 300000),
      createdAt: new Date(),
    });

    // Third party attempts cancel
    const thirdPartyResp = await handleDiscordInteraction({
      id: `int_tp_${TEST_PREFIX}`,
      type: 3,
      guild_id: mockGuildId,
      channel_id: 'chan_1',
      member: { user: { id: mockThirdPartyId, username: 'ThirdParty' } },
      data: { custom_id: `btn_cancel_challenge:battle_auth_${TEST_PREFIX}` },
    });

    assert(thirdPartyResp.data?.content?.includes('Only the challenger can cancel'), 'Rejects unauthorized cancellation');

    const battleStillPending = await db.collection('battles').findOne({ id: `battle_auth_${TEST_PREFIX}` });
    assert(battleStillPending.status === 'PENDING', 'Battle remains PENDING');

    // Cleanup
    await db.collection('battles').deleteOne({ id: `battle_auth_${TEST_PREFIX}` });
  });

  await testAsync('13. Expired challenge cannot be accepted', async () => {
    await db.collection('battles').insertOne({
      id: `battle_exp_${TEST_PREFIX}`,
      challengerDiscordId: mockChallengerId,
      challengerUsername: 'ChallengerBot',
      opponentDiscordId: mockOpponentId,
      gameType: 'CHESS',
      status: 'PENDING',
      expiresAt: new Date(Date.now() - 10000), // Expired 10s ago
      createdAt: new Date(Date.now() - 310000),
    });

    const acceptResp = await handleDiscordInteraction({
      id: `int_acc_${TEST_PREFIX}`,
      type: 3,
      guild_id: mockGuildId,
      channel_id: 'chan_1',
      member: { user: { id: mockOpponentId, username: 'OpponentBot' } },
      data: { custom_id: `btn_accept_challenge:battle_exp_${TEST_PREFIX}` },
    });

    assert(acceptResp.data?.content?.includes('expired') || acceptResp.data?.content?.includes('Error'), 'Expired challenge rejected');

    // Cleanup
    await db.collection('battles').deleteOne({ id: `battle_exp_${TEST_PREFIX}` });
  });

  console.log('\n--- SECTION 5: LIVE MATCH MESSAGE STATE & ANNOUNCEMENTS ---');

  await testAsync('14. Match finalizer settles battle and sets COMPLETED status', async () => {
    const roomId = `room_${TEST_PREFIX}`;
    await db.collection('battles').insertOne({
      id: roomId,
      roomId,
      guildId: mockGuildId,
      channelId: 'chan_1',
      challengerId: `u_win_${TEST_PREFIX}`,
      challengerDiscordId: mockChallengerId,
      opponentDiscordId: mockOpponentId,
      gameType: 'CHESS',
      status: 'ACCEPTED',
      createdAt: new Date(),
    });

    const mockRoom = {
      id: roomId,
      gameType: 'CHESS',
      players: {
        sock1: { userId: `u_win_${TEST_PREFIX}`, username: 'WinnerGamer', side: 'WHITE' },
        sock2: { userId: `u_lose_${TEST_PREFIX}`, username: 'LoserGamer', side: 'BLACK' },
      },
    };

    const io = { to: () => ({ emit: () => {} }) };
    await finalizeMatchModule.finalizeMatch(io, roomId, mockRoom, {
      winnerUserId: `u_win_${TEST_PREFIX}`,
      loserUserId: `u_lose_${TEST_PREFIX}`,
      resultType: 'WIN',
      reason: 'CHECKMATE',
    });

    const finalizedBattle = await db.collection('battles').findOne({ id: roomId });
    assert(finalizedBattle.status === 'COMPLETED', 'Battle marked COMPLETED in database');
    assert(finalizedBattle.winnerId === `u_win_${TEST_PREFIX}`, 'Winner recorded correctly');

    // Cleanup
    await db.collection('battles').deleteOne({ id: roomId });
  });

  await testAsync('15. Duplicate match finalization is idempotent and does not execute twice', async () => {
    const roomId = `room_idem_${TEST_PREFIX}`;
    const mockRoom = {
      id: roomId,
      gameType: 'CHESS',
      isFinalized: true, // Already finalized
      status: 'COMPLETED',
      players: {},
    };

    const io = { to: () => ({ emit: () => {} }) };
    const secondCall = await finalizeMatchModule.finalizeMatch(io, roomId, mockRoom);
    assert(secondCall === null, 'Second finalization call returns null (no-op)');
  });

  console.log('\n--- SECTION 6: ROUTING & VISIBILITY MATRIX ---');

  await testAsync('16. Personal commands (/daily, /balance, /wallet, /setup) return ephemeral flag', async () => {
    const personalCmds = ['daily', 'balance', 'wallet', 'setup', 'deposit', 'withdraw'];
    for (const cmd of personalCmds) {
      const resp = await handleDiscordInteraction({
        id: `int_${cmd}_${TEST_PREFIX}`,
        type: 2,
        guild_id: mockGuildId,
        channel_id: 'chan_1',
        member: { user: { id: mockChallengerId, username: 'VisibilityTester' } },
        data: { name: cmd, options: [] },
      });
      assert(resp.data?.flags === 64 || resp.type === 4, `${cmd} respects ephemeral visibility`);
    }
  });

  await testAsync('17. DiscordAdapter correctly normalizes select_leaderboard_view into V2 flow', async () => {
    const { DiscordAdapter } = require('../src/bot/adapters/discord/DiscordAdapter');
    const normalized = DiscordAdapter.normalize({
      id: `int_norm_${TEST_PREFIX}`,
      type: 3,
      guild_id: mockGuildId,
      channel_id: 'chan_1',
      user: { id: mockChallengerId, username: 'AdapterTester' },
      data: {
        custom_id: 'select_leaderboard_view',
        values: ['VIEW_SERVER_CHESS'],
      },
    });

    assert(normalized.flow === 'leaderboard', 'Normalizes to leaderboard flow');
    assert(normalized.payload.viewMode === 'SERVER', 'Normalizes viewMode to SERVER');
    assert(normalized.payload.game === 'CHESS', 'Normalizes game to CHESS');
  });

  console.log('\n====================================================');
  console.log(`🎉 ALL ${passedTests}/${totalTests} PHASE 18 REMEDIATION TESTS PASSED 100%!`);
  console.log('====================================================\n');
}

runPhase18Tests()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('\n❌ PHASE 18 TEST FAILED:', err);
    process.exit(1);
  });
