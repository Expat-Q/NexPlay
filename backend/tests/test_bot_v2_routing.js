/**
 * test_bot_v2_routing.js
 * Comprehensive Unit and Integration Test Suite for NexPlay Bot V2 Phase 4:
 * Interaction Router, Event Normalization & Flow Dispatch.
 */
const assert = require('assert');
const {
  BotEvents,
  InteractionTypes,
  InteractionContext,
  BotFlow,
  ApplicationResult,
  FlowRegistry,
  InteractionRouter,
  DiscordAdapter,
  TelegramAdapter,
  FlowDefinition,
  InteractionSessionManager,
  SessionRepository,
  BotError,
  InvalidInteractionError,
  UnknownEventError,
  SessionRequiredError,
  SessionForbiddenError,
  DailyViewModel,
  ProfileViewModel,
} = require('../src/bot');

async function runRoutingTestSuite() {
  console.log('🌐 Starting Bot V2 Interaction Routing & Event Normalization Unit Tests...\n');
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ [FAIL] ${name}: ${err.message}`);
      if (err.stack) console.error(err.stack);
      failed++;
    }
  }

  // ==========================================
  // 1. Semantic Events & Interaction Types
  // ==========================================
  console.log('--- 1. Semantic Events & Interaction Types ---');

  await test('BotEvents and InteractionTypes define canonical constants', () => {
    assert.strictEqual(InteractionTypes.COMMAND, 'command');
    assert.strictEqual(InteractionTypes.BUTTON, 'button');
    assert.strictEqual(InteractionTypes.SELECT, 'select');
    assert.strictEqual(InteractionTypes.CALLBACK, 'callback');

    assert.strictEqual(BotEvents.OPEN_HOME, 'OPEN_HOME');
    assert.strictEqual(BotEvents.SELECT_GAME, 'SELECT_GAME');
    assert.strictEqual(BotEvents.CLAIM_DAILY, 'CLAIM_DAILY');
    assert.strictEqual(BotEvents.BACK, 'BACK');
    assert.strictEqual(BotEvents.CANCEL, 'CANCEL');
  });

  // ==========================================
  // 2. Discord Interaction Normalization
  // ==========================================
  console.log('\n--- 2. Discord Interaction Normalization ---');

  await test('DiscordAdapter normalizes slash command (/play with game="chess")', () => {
    const rawSlash = {
      id: 'disc_int_101',
      type: 2, // APPLICATION_COMMAND
      guild_id: 'guild_999',
      channel_id: 'chan_888',
      member: {
        user: { id: 'disc_user_1', username: 'Gladiator' },
      },
      data: {
        name: 'play',
        options: [{ name: 'game', value: 'chess' }],
      },
    };

    const ctx = DiscordAdapter.normalize(rawSlash, { userId: 'usr_canon_1' });
    assert.strictEqual(ctx.platform, 'discord');
    assert.strictEqual(ctx.type, InteractionTypes.COMMAND);
    assert.strictEqual(ctx.userId, 'usr_canon_1');
    assert.strictEqual(ctx.platformUserId, 'disc_user_1');
    assert.strictEqual(ctx.event, BotEvents.SELECT_GAME);
    assert.strictEqual(ctx.flow, 'play');
    assert.strictEqual(ctx.payload.gameType, 'chess');
    assert.strictEqual(ctx.guildId, 'guild_999');
  });

  await test('DiscordAdapter normalizes button click (btn_daily_checkin)', () => {
    const rawButton = {
      id: 'disc_int_102',
      type: 3, // MESSAGE_COMPONENT
      guild_id: 'guild_999',
      member: { user: { id: 'disc_user_1', username: 'Gladiator' } },
      data: {
        custom_id: 'btn_daily_checkin',
        component_type: 2,
      },
    };

    const ctx = DiscordAdapter.normalize(rawButton);
    assert.strictEqual(ctx.platform, 'discord');
    assert.strictEqual(ctx.type, InteractionTypes.BUTTON);
    assert.strictEqual(ctx.event, BotEvents.CLAIM_DAILY);
    assert.strictEqual(ctx.flow, 'daily');
  });

  await test('DiscordAdapter normalizes compact session button (nx:s:challenge:d29b1397:sel:ludo)', () => {
    const rawSessionButton = {
      id: 'disc_int_103',
      type: 3,
      member: { user: { id: 'disc_user_1' } },
      data: {
        custom_id: 'nx:s:challenge:d29b1397:sel:ludo',
        component_type: 2,
      },
    };

    const ctx = DiscordAdapter.normalize(rawSessionButton);
    assert.strictEqual(ctx.flow, 'challenge');
    assert.strictEqual(ctx.sessionId, 'd29b1397');
    assert.strictEqual(ctx.event, BotEvents.SELECT_GAME);
    assert.strictEqual(ctx.payload.gameType, 'ludo');
  });

  await test('DiscordAdapter normalizes select menu (string select)', () => {
    const rawSelect = {
      id: 'disc_int_104',
      type: 3,
      member: { user: { id: 'disc_user_1' } },
      data: {
        custom_id: 'menu_select_game',
        component_type: 3,
        values: ['checkers'],
      },
    };

    const ctx = DiscordAdapter.normalize(rawSelect);
    assert.strictEqual(ctx.type, InteractionTypes.SELECT);
    assert.strictEqual(ctx.payload.selected, 'checkers');
    assert.strictEqual(ctx.payload.gameType, 'checkers');
  });

  await test('DiscordAdapter safely rejects malformed payloads', () => {
    assert.throws(
      () => DiscordAdapter.normalize(null),
      (err) => err instanceof InvalidInteractionError
    );
  });

  // ==========================================
  // 3. Telegram Update Normalization
  // ==========================================
  console.log('\n--- 3. Telegram Update Normalization ---');

  await test('TelegramAdapter normalizes text command (/play ludo)', () => {
    const rawTgCmd = {
      update_id: 2001,
      message: {
        chat: { id: 777888 },
        from: { id: 555666, username: 'tg_gamer' },
        text: '/play ludo',
      },
    };

    const ctx = TelegramAdapter.normalize(rawTgCmd, { userId: 'usr_canon_tg' });
    assert.strictEqual(ctx.platform, 'telegram');
    assert.strictEqual(ctx.type, InteractionTypes.COMMAND);
    assert.strictEqual(ctx.userId, 'usr_canon_tg');
    assert.strictEqual(ctx.platformUserId, '555666');
    assert.strictEqual(ctx.event, BotEvents.SELECT_GAME);
    assert.strictEqual(ctx.flow, 'play');
    assert.strictEqual(ctx.payload.gameType, 'ludo');
    assert.strictEqual(ctx.guildId, '777888');
  });

  await test('TelegramAdapter normalizes callback query (SELECT_GAME:chess)', () => {
    const rawTgCallback = {
      update_id: 2002,
      callback_query: {
        id: 'tg_cb_123',
        from: { id: 555666, username: 'tg_gamer' },
        message: { chat: { id: 777888 } },
        data: 'SELECT_GAME:chess',
      },
    };

    const ctx = TelegramAdapter.normalize(rawTgCallback);
    assert.strictEqual(ctx.platform, 'telegram');
    assert.strictEqual(ctx.type, InteractionTypes.CALLBACK);
    assert.strictEqual(ctx.event, BotEvents.SELECT_GAME);
    assert.strictEqual(ctx.payload.gameType, 'chess');
  });

  await test('TelegramAdapter normalizes compact session callback (nx:s:challenge:d29b1397:sel:ludo)', () => {
    const rawTgSessionCb = {
      update_id: 2003,
      callback_query: {
        id: 'tg_cb_124',
        from: { id: 555666 },
        data: 'nx:s:challenge:d29b1397:sel:ludo',
      },
    };

    const ctx = TelegramAdapter.normalize(rawTgSessionCb);
    assert.strictEqual(ctx.flow, 'challenge');
    assert.strictEqual(ctx.sessionId, 'd29b1397');
    assert.strictEqual(ctx.event, BotEvents.SELECT_GAME);
    assert.strictEqual(ctx.payload.gameType, 'ludo');
  });

  await test('TelegramAdapter normalizes navigation callback (nx:nav:cancel)', () => {
    const rawNav = {
      update_id: 2004,
      callback_query: {
        id: 'tg_cb_125',
        from: { id: 555666 },
        data: 'nx:nav:cancel',
      },
    };

    const ctx = TelegramAdapter.normalize(rawNav);
    assert.strictEqual(ctx.event, BotEvents.CANCEL);
    assert.strictEqual(ctx.isSemanticNavigation(), true);
  });

  // ==========================================
  // 4. Cross-Platform Equivalence
  // ==========================================
  console.log('\n--- 4. Cross-Platform Normalization Equivalence ---');

  await test('Discord button and Telegram callback produce equivalent semantic application contexts', () => {
    const discordPayload = {
      id: 'd_1',
      type: 3,
      member: { user: { id: 'u_1' } },
      data: { custom_id: 'nx:s:challenge:sess100:sel:ludo' },
    };

    const telegramPayload = {
      update_id: 1,
      callback_query: {
        id: 't_1',
        from: { id: 'u_1' },
        data: 'nx:s:challenge:sess100:sel:ludo',
      },
    };

    const dCtx = DiscordAdapter.normalize(discordPayload, { userId: 'canon_u1' });
    const tCtx = TelegramAdapter.normalize(telegramPayload, { userId: 'canon_u1' });

    assert.strictEqual(dCtx.event, tCtx.event);
    assert.strictEqual(dCtx.flow, tCtx.flow);
    assert.strictEqual(dCtx.sessionId, tCtx.sessionId);
    assert.strictEqual(dCtx.payload.gameType, tCtx.payload.gameType);
    assert.strictEqual(dCtx.userId, tCtx.userId);
  });

  // ==========================================
  // 5. Router Stateless Flow Execution
  // ==========================================
  console.log('\n--- 5. Router Stateless Flow Execution ---');

  const sessionRepo = new SessionRepository();
  const sessionManager = new InteractionSessionManager({ repository: sessionRepo });
  const flowRegistry = new FlowRegistry();
  const router = new InteractionRouter({ sessionManager, flowRegistry });

  // Register Mock Stateless DailyFlow
  class MockDailyFlow extends BotFlow {
    constructor() {
      super({ name: 'daily', isSessionBound: false });
    }

    async handle(context) {
      const vm = new DailyViewModel({
        userId: context.userId,
        username: context.metadata?.username || 'Gladiator',
        success: true,
        rewardXp: 150,
        streakDays: 4,
      });

      return ApplicationResult.success({
        flow: this.name,
        state: 'claimed',
        viewModel: vm,
        effects: [{ type: 'AWARD_XP', payload: { userId: context.userId, xp: 150 } }],
      });
    }
  }

  flowRegistry.registerFlow(new MockDailyFlow());

  await test('Router handles stateless CLAIM_DAILY via handle() and produces ApplicationResult with effects', async () => {
    const rawSlash = {
      id: 'disc_daily_1',
      type: 2,
      member: { user: { id: 'disc_user_daily', username: 'DailyChampion' } },
      data: { name: 'daily' },
    };

    const result = await router.handle(rawSlash, { userId: 'usr_daily_1' });

    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'daily');
    assert.strictEqual(result.state, 'claimed');
    assert(result.viewModel instanceof DailyViewModel);
    assert.strictEqual(result.viewModel.rewardXp, 150);
    assert.strictEqual(result.effects.length, 1);
    assert.strictEqual(result.effects[0].type, 'AWARD_XP');
  });

  // ==========================================
  // 6. Router Session-Bound Multi-Step Flow (TestFlow)
  // ==========================================
  console.log('\n--- 6. Router Session-Bound Multi-Step TestFlow ---');

  // Define TestFlow state machine
  const testFlowDefinition = new FlowDefinition({
    flow: 'testflow',
    initialState: 'idle',
    states: {
      idle: {
        transitions: {
          SELECT_GAME: 'select_opponent',
          CANCEL: 'cancelled',
        },
      },
      select_opponent: {
        transitions: {
          CONFIRM: 'completed',
          BACK: 'idle',
          CANCEL: 'cancelled',
        },
      },
      confirm: {
        transitions: {
          CONFIRM: 'completed',
        },
      },
    },
  });

  sessionManager.registerFlow(testFlowDefinition);

  class MockTestFlow extends BotFlow {
    constructor() {
      super({
        name: 'testflow',
        isSessionBound: true,
        flowDefinition: testFlowDefinition,
      });
    }

    async handle(context, session) {
      return ApplicationResult.success({
        flow: this.name,
        state: session?.state || 'idle',
        session,
        metadata: {
          gameType: session?.data?.gameType,
        },
      });
    }
  }

  flowRegistry.registerFlow(new MockTestFlow());
  flowRegistry.mapEventToFlow(BotEvents.SELECT_GAME, 'testflow');
  flowRegistry.mapEventToFlow(BotEvents.CONFIRM, 'testflow');

  await test('Router orchestrates multi-step session-bound flow across transitions (Discord)', async () => {
    // Step 1: User clicks SELECT_GAME on Discord
    const discordStep1 = {
      id: 'd_step1',
      type: 3,
      member: { user: { id: 'disc_player1', username: 'P1' } },
      data: { custom_id: 'SELECT_GAME', values: ['ludo'], component_type: 3 },
    };

    const res1 = await router.handle(discordStep1, { userId: 'usr_p1' });
    assert.strictEqual(res1.ok, true);
    assert.strictEqual(res1.flow, 'testflow');
    assert.strictEqual(res1.state, 'select_opponent');
    assert.strictEqual(res1.session.version, 2);

    const sessionId = res1.session.id;

    // Step 2: User confirms on Discord using session button
    const discordStep2 = {
      id: 'd_step2',
      type: 3,
      member: { user: { id: 'disc_player1', username: 'P1' } },
      data: { custom_id: `nx:s:testflow:${sessionId}:cfm`, component_type: 2 },
    };

    const res2 = await router.handle(discordStep2, { userId: 'usr_p1' });
    assert.strictEqual(res2.ok, true);
    assert.strictEqual(res2.state, 'completed');
    assert.strictEqual(res2.session.status, 'completed');
    assert.strictEqual(res2.session.version, 3);
  });

  await test('Router orchestrates multi-step session-bound flow across transitions (Telegram)', async () => {
    // Step 1: User selects game via Telegram callback
    const tgStep1 = {
      update_id: 101,
      callback_query: {
        id: 'tg_cb_1',
        from: { id: 'tg_user_99', username: 'TelePlayer' },
        data: 'SELECT_GAME:chess',
      },
    };

    const res1 = await router.handle(tgStep1, { userId: 'usr_tele_99' });
    assert.strictEqual(res1.ok, true);
    assert.strictEqual(res1.flow, 'testflow');
    assert.strictEqual(res1.state, 'select_opponent');

    const sessionId = res1.session.id;

    // Step 2: User confirms on Telegram using session callback
    const tgStep2 = {
      update_id: 102,
      callback_query: {
        id: 'tg_cb_2',
        from: { id: 'tg_user_99', username: 'TelePlayer' },
        data: `nx:s:testflow:${sessionId}:cfm`,
      },
    };

    const res2 = await router.handle(tgStep2, { userId: 'usr_tele_99' });
    assert.strictEqual(res2.ok, true);
    assert.strictEqual(res2.state, 'completed');
    assert.strictEqual(res2.session.status, 'completed');
  });

  // ==========================================
  // 7. Router Error Boundaries & Security
  // ==========================================
  console.log('\n--- 7. Router Error Boundaries & Security ---');

  await test('Router returns structured error for unknown event without throwing', async () => {
    const unknownPayload = {
      id: 'unk_1',
      type: 2,
      member: { user: { id: 'u_unk' } },
      data: { name: 'non_existent_command_xyz' },
    };

    const res = await router.handle(unknownPayload);
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.error.code, 'UNKNOWN_EVENT');
    assert.strictEqual(res.error.statusCode, 400);
  });

  await test('Router rejects session transition from unauthorized user', async () => {
    const session = await sessionManager.createSession({
      userId: 'usr_owner',
      platform: 'discord',
      platformUserId: 'disc_owner',
      flow: 'testflow',
      initialState: 'idle',
    });

    const maliciousPayload = {
      id: 'd_hack',
      type: 3,
      member: { user: { id: 'disc_attacker' } },
      data: { custom_id: `nx:s:testflow:${session.id}:sel:chess` },
    };

    const res = await router.handle(maliciousPayload, { userId: 'usr_attacker' });
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.error.code, 'SESSION_FORBIDDEN');
    assert.strictEqual(res.error.statusCode, 403);
  });

  await test('Router handles duplicate interaction idempotently', async () => {
    const session = await sessionManager.createSession({
      userId: 'usr_idem',
      platform: 'discord',
      platformUserId: 'disc_idem',
      flow: 'testflow',
      initialState: 'idle',
    });

    const context1 = new InteractionContext({
      platform: 'discord',
      userId: 'usr_idem',
      platformUserId: 'disc_idem',
      interactionId: 'int_repeat_123',
      sessionId: session.id,
      flow: 'testflow',
      event: 'SELECT_GAME',
      payload: { gameType: 'chess' },
    });

    const res1 = await router.handle(context1);
    assert.strictEqual(res1.ok, true);
    assert.strictEqual(res1.session.version, 2);

    // Repeat identical interaction
    const res2 = await router.handle(context1);
    assert.strictEqual(res2.ok, true);
    assert.strictEqual(res2.session.version, 2); // Version not bumped again
  });

  console.log(`\n==========================================`);
  console.log(`Phase 4 Routing Tests Summary: ${passed} passed, ${failed} failed`);
  console.log(`==========================================\n`);

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runRoutingTestSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
