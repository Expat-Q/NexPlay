/**
 * test_bot_v2_core.js
 * Unit tests for Bot V2 core contracts: BotErrors, InteractionSession, InteractionRouter, and ViewModels.
 */
const assert = require('assert');
const {
  BotError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  ConflictError,
  ExternalServiceError,
  UnsupportedActionError,
  InteractionSession,
  InMemorySessionStore,
  InteractionRouter,
  ActionTypes,
} = require('../src/bot/core');

const {
  HomeViewModel,
  GameViewModel,
  DuelViewModel,
  TournamentViewModel,
  ProfileViewModel,
  LeaderboardViewModel,
  DailyViewModel,
  WalletViewModel,
} = require('../src/bot/application/viewModels');

async function runTests() {
  console.log('🧪 Starting Bot V2 Core Unit Tests...\n');
  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ [FAIL] ${name}: ${err.message}`);
      failed++;
    }
  }

  async function asyncTest(name, fn) {
    try {
      await fn();
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ [FAIL] ${name}: ${err.message}`);
      failed++;
    }
  }

  // ==========================================
  // 1. Bot Errors Hierarchy Tests
  // ==========================================
  console.log('--- 1. Bot Errors Hierarchy ---');

  test('BotError base class properties', () => {
    const err = new BotError('INTERNAL_ERROR', 'Something went wrong', 'Internal error', 500);
    assert.strictEqual(err.name, 'BotError');
    assert.strictEqual(err.code, 'INTERNAL_ERROR');
    assert.strictEqual(err.userMessage, 'Something went wrong');
    assert.strictEqual(err.statusCode, 500);
    assert(err instanceof Error);
    assert(err instanceof BotError);
    const json = err.toJSON();
    assert.strictEqual(json.code, 'INTERNAL_ERROR');
  });

  test('UnauthorizedError defaults', () => {
    const err = new UnauthorizedError();
    assert.strictEqual(err.name, 'UnauthorizedError');
    assert.strictEqual(err.code, 'UNAUTHORIZED');
    assert.strictEqual(err.statusCode, 401);
    assert(err instanceof BotError);
  });

  test('ForbiddenError defaults', () => {
    const err = new ForbiddenError('Host role required');
    assert.strictEqual(err.name, 'ForbiddenError');
    assert.strictEqual(err.code, 'FORBIDDEN');
    assert.strictEqual(err.statusCode, 403);
    assert.strictEqual(err.message, 'Host role required');
  });

  test('NotFoundError defaults', () => {
    const err = new NotFoundError('Tournament not found');
    assert.strictEqual(err.name, 'NotFoundError');
    assert.strictEqual(err.code, 'NOT_FOUND');
    assert.strictEqual(err.statusCode, 404);
  });

  test('ValidationError defaults', () => {
    const err = new ValidationError('Cannot challenge yourself');
    assert.strictEqual(err.name, 'ValidationError');
    assert.strictEqual(err.code, 'VALIDATION_ERROR');
    assert.strictEqual(err.statusCode, 400);
  });

  test('ConflictError defaults', () => {
    const err = new ConflictError('A challenge is already pending');
    assert.strictEqual(err.name, 'ConflictError');
    assert.strictEqual(err.code, 'CONFLICT');
    assert.strictEqual(err.statusCode, 409);
  });

  test('ExternalServiceError defaults', () => {
    const err = new ExternalServiceError('Blockchain RPC failed');
    assert.strictEqual(err.name, 'ExternalServiceError');
    assert.strictEqual(err.code, 'EXTERNAL_SERVICE_ERROR');
    assert.strictEqual(err.statusCode, 502);
  });

  test('UnsupportedActionError defaults', () => {
    const err = new UnsupportedActionError('unknown:action');
    assert.strictEqual(err.name, 'UnsupportedActionError');
    assert.strictEqual(err.code, 'UNSUPPORTED_ACTION');
    assert.strictEqual(err.statusCode, 400);
    assert(err.message.includes('unknown:action'));
  });

  // ==========================================
  // 2. InteractionSession & Store Tests
  // ==========================================
  console.log('\n--- 2. InteractionSession & Store ---');

  test('InteractionSession initialization and defaults', () => {
    const session = new InteractionSession({
      userId: 'user-123',
      platform: 'discord',
      flowType: 'tournament_create',
    });
    assert(session.sessionId.startsWith('sess_'));
    assert.strictEqual(session.userId, 'user-123');
    assert.strictEqual(session.platform, 'discord');
    assert.strictEqual(session.flowType, 'tournament_create');
    assert.strictEqual(session.step, 'INIT');
    assert.strictEqual(session.status.toLowerCase(), 'active');
    assert.deepStrictEqual(session.data, {});
    assert.strictEqual(session.isExpired(), false);
  });

  test('InteractionSession advance, update, complete, abort', () => {
    const session = new InteractionSession({
      userId: 'user-123',
      platform: 'discord',
      flowType: 'duel_create',
    });
    session.advance('CHOOSE_GAME', { opponentId: 'user-456' });
    assert.strictEqual(session.step, 'CHOOSE_GAME');
    assert.strictEqual(session.data.opponentId, 'user-456');

    session.updateData({ wagerAmount: 100 });
    assert.strictEqual(session.data.wagerAmount, 100);
    assert.strictEqual(session.data.opponentId, 'user-456');

    session.complete({ matchId: 'm-999' });
    assert.strictEqual(session.status.toLowerCase(), 'completed');
    assert.strictEqual(session.data.matchId, 'm-999');

    const session2 = new InteractionSession({ userId: 'u2', platform: 'telegram', flowType: 'test' });
    session2.abort('User cancelled');
    assert.strictEqual(session2.status.toLowerCase(), 'cancelled');
    assert.strictEqual(session2.data.abortReason, 'User cancelled');
  });

  test('InteractionSession TTL expiry', () => {
    const expiredSession = new InteractionSession({
      userId: 'user-exp',
      platform: 'discord',
      flowType: 'test',
      ttlMs: -1000, // already expired
    });
    assert.strictEqual(expiredSession.isExpired(), true);
  });

  await asyncTest('InMemorySessionStore lifecycle and cleanup', async () => {
    const store = new InMemorySessionStore();
    const s1 = new InteractionSession({ userId: 'u1', platform: 'discord', flowType: 'f1' });
    const s2 = new InteractionSession({ userId: 'u1', platform: 'discord', flowType: 'f2' });

    await store.save(s1);
    await store.save(s2);

    const retrieved1 = await store.get(s1.sessionId);
    assert.strictEqual(retrieved1.sessionId, s1.sessionId);

    const userSessions = await store.getByUser('u1');
    assert.strictEqual(userSessions.length, 2);

    await store.delete(s1.sessionId);
    const retrievedAfterDel = await store.get(s1.sessionId);
    assert.strictEqual(retrievedAfterDel, null);

    await store.deleteByUser('u1');
    const remaining = await store.getByUser('u1');
    assert.strictEqual(remaining.length, 0);
  });

  // ==========================================
  // 3. InteractionRouter Tests
  // ==========================================
  console.log('\n--- 3. InteractionRouter ---');

  await asyncTest('InteractionRouter registration and dispatch', async () => {
    const router = new InteractionRouter();
    router.register(ActionTypes.DAILY_CLAIM, async (ctx) => {
      return new DailyViewModel({
        userId: ctx.userId,
        username: ctx.username,
        success: true,
        rewardXp: 100,
      });
    });

    assert.strictEqual(router.has(ActionTypes.DAILY_CLAIM), true);
    assert.strictEqual(router.has('nonexistent'), false);

    const result = await router.dispatch({
      action: ActionTypes.DAILY_CLAIM,
      userId: 'u-1',
      username: 'Alice',
    });

    assert(result instanceof DailyViewModel);
    assert.strictEqual(result.rewardXp, 100);
  });

  await asyncTest('InteractionRouter middleware onion execution', async () => {
    const router = new InteractionRouter();
    const order = [];

    router.use(async (ctx, next) => {
      order.push('mw1_before');
      ctx.mw1 = true;
      const res = await next();
      order.push('mw1_after');
      return res;
    });

    router.use(async (ctx, next) => {
      order.push('mw2_before');
      ctx.mw2 = true;
      const res = await next();
      order.push('mw2_after');
      return res;
    });

    router.register('test:order', async (ctx) => {
      order.push('handler');
      assert.strictEqual(ctx.mw1, true);
      assert.strictEqual(ctx.mw2, true);
      return { ok: true };
    });

    const res = await router.dispatch({ action: 'test:order' });
    assert.strictEqual(res.ok, true);
    assert.deepStrictEqual(order, ['mw1_before', 'mw2_before', 'handler', 'mw2_after', 'mw1_after']);
  });

  await asyncTest('InteractionRouter handles unsupported action', async () => {
    const router = new InteractionRouter();
    let threw = false;
    try {
      await router.dispatch({ action: 'unknown:action' });
    } catch (err) {
      threw = true;
      assert(err instanceof UnsupportedActionError);
      assert.strictEqual(err.code, 'UNSUPPORTED_ACTION');
    }
    assert.strictEqual(threw, true);
  });

  // ==========================================
  // 4. View Models Initialization Tests
  // ==========================================
  console.log('\n--- 4. Platform-Agnostic View Models ---');

  test('HomeViewModel', () => {
    const vm = new HomeViewModel({
      username: 'Player1',
      featuredGames: [{ id: 'chess', title: 'Speed Chess' }],
      userQuickStats: { level: 5, rank: 'Gold' },
    });
    const json = vm.toJSON();
    assert.strictEqual(json.username, 'Player1');
    assert.strictEqual(json.featuredGames.length, 1);
    assert.strictEqual(json.userQuickStats.level, 5);
  });

  test('GameViewModel', () => {
    const vm = new GameViewModel({
      gameId: 'chess',
      title: 'NexPlay Chess',
      category: 'BOARD',
      minPlayers: 2,
      maxPlayers: 2,
      activeRoomsCount: 14,
    });
    const json = vm.toJSON();
    assert.strictEqual(json.gameId, 'chess');
    assert.strictEqual(json.activeRoomsCount, 14);
  });

  test('DuelViewModel state getters', () => {
    const vm = new DuelViewModel({
      duelId: 'duel-101',
      challenger: { userId: 'u1', username: 'Challenger' },
      challenged: { userId: 'u2', username: 'Target' },
      game: 'chess',
      wager: '50 XP',
      status: 'PENDING',
    });
    assert.strictEqual(vm.isPending, true);
    assert.strictEqual(vm.isAccepted, false);
    assert.strictEqual(vm.isDeclined, false);
    const json = vm.toJSON();
    assert.strictEqual(json.challenger.username, 'Challenger');
  });

  test('TournamentViewModel getters (isFull, isOpen)', () => {
    const vm = new TournamentViewModel({
      tournamentId: 't-1',
      title: 'Weekly Arena',
      game: 'checkers',
      maxPlayers: 4,
      participants: [{ id: '1', username: 'P1' }, { id: '2', username: 'P2' }],
      status: 'REGISTRATION_OPEN',
    });
    assert.strictEqual(vm.currentParticipantCount, 2);
    assert.strictEqual(vm.isFull, false);
    assert.strictEqual(vm.isOpen, true);

    const fullVm = new TournamentViewModel({
      tournamentId: 't-2',
      title: 'Full Cup',
      game: 'chess',
      maxPlayers: 2,
      participants: [{ id: '1', username: 'P1' }, { id: '2', username: 'P2' }],
      status: 'ACTIVE',
    });
    assert.strictEqual(fullVm.isFull, true);
    assert.strictEqual(fullVm.isOpen, false);
  });

  test('ProfileViewModel truncatedWallet and stats', () => {
    const vm = new ProfileViewModel({
      userId: 'u-1',
      username: 'CyberKnight',
      level: 12,
      walletAddress: '0x1234567890abcdef1234567890abcdef12345678',
      stats: { totalGames: 20, wins: 15, losses: 5 },
      serverStats: { guildName: 'Alpha Clan', rating: 1450 },
    });
    assert.strictEqual(vm.isWalletLinked, true);
    assert.strictEqual(vm.truncatedWallet, '0x1234...5678');
    assert.strictEqual(vm.stats.winRate, 75);
    assert.strictEqual(vm.serverStats.rating, 1450);
  });

  test('LeaderboardViewModel formatting', () => {
    const vm = new LeaderboardViewModel({
      scope: 'SERVER',
      scopeName: 'Main Community',
      game: 'chess',
      entries: [
        { rank: 1, userId: 'u1', username: 'Grandmaster', value: 1800 },
        { rank: 2, userId: 'u2', username: 'Pro', value: 1650 },
      ],
    });
    const json = vm.toJSON();
    assert.strictEqual(json.scope, 'SERVER');
    assert.strictEqual(json.entries.length, 2);
  });

  test('DailyViewModel streak calculations', () => {
    const vm = new DailyViewModel({
      userId: 'u1',
      username: 'DailyGrinder',
      currentStreak: 5,
      longestStreak: 10,
      rewardXp: 125,
      canCheckIn: false,
      nextCheckInHours: 14,
    });
    const json = vm.toJSON();
    assert.strictEqual(json.currentStreak, 5);
    assert.strictEqual(json.canCheckIn, false);
    assert.strictEqual(json.rewardXp, 125);
  });

  test('WalletViewModel truncatedAddress and balances', () => {
    const vm = new WalletViewModel({
      userId: 'u1',
      username: 'VaultUser',
      walletAddress: '0xabcdef1234567890abcdef1234567890abcdef12',
      balances: { eth: '0.45', usdc: '250.00', xp: 4500 },
    });
    assert.strictEqual(vm.isLinked, true);
    assert.strictEqual(vm.truncatedAddress, '0xabcd...ef12');
    assert.strictEqual(vm.balances.usdc, '250.00');
  });

  console.log(`\n==========================================`);
  console.log(`Unit Tests Summary: ${passed} passed, ${failed} failed`);
  console.log(`==========================================\n`);

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
