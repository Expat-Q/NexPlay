/**
 * test_bot_v2_sessions.js
 * Comprehensive Unit and Integration Test Suite for NexPlay Bot V2 Phase 3:
 * Interaction Sessions, State Machine, Concurrency & Persistent Interaction Context.
 */
const assert = require('assert');
const {
  InteractionSession,
  SessionStatus,
  InteractionContext,
  FlowDefinition,
  SessionStateMachine,
  SemanticEvents,
  SessionRepository,
  InteractionSessionManager,
  SessionIdentifier,
  InteractionRouter,
  ActionTypes,
  BotError,
  SessionNotFoundError,
  SessionExpiredError,
  SessionCompletedError,
  SessionCancelledError,
  SessionForbiddenError,
  SessionVersionConflictError,
  InvalidTransitionError,
  InvalidSessionStateError,
} = require('../src/bot');

async function runSessionTestSuite() {
  console.log('🔄 Starting Bot V2 Interaction Sessions & State Machine Unit Tests...\n');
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
  // 1. Session Model & Initialization
  // ==========================================
  console.log('--- 1. InteractionSession Initialization & Defaults ---');

  await test('InteractionSession initializes with default version (1) and active status', () => {
    const session = new InteractionSession({
      userId: 'usr_1001',
      platform: 'discord',
      platformUserId: '987654321',
      flow: 'challenge',
      state: 'idle',
      data: { game: 'chess' },
    });

    assert(session.id.startsWith('sess_'));
    assert.strictEqual(session.userId, 'usr_1001');
    assert.strictEqual(session.platform, 'discord');
    assert.strictEqual(session.platformUserId, '987654321');
    assert.strictEqual(session.flow, 'challenge');
    assert.strictEqual(session.state, 'idle');
    assert.strictEqual(session.version, 1);
    assert.strictEqual(session.status, 'active');
    assert.strictEqual(session.isActive(), true);
    assert.strictEqual(session.isExpired(), false);
    assert.strictEqual(session.isTerminal(), false);
    assert.deepStrictEqual(session.data, { game: 'chess' });
  });

  await test('InteractionSession backward-compatible aliases and document serialization', () => {
    const session = new InteractionSession({
      sessionId: 'sess_abc123',
      flowType: 'tournament',
      step: 'select_tier',
      payload: { tier: 'gold' },
    });

    assert.strictEqual(session.id, 'sess_abc123');
    assert.strictEqual(session.sessionId, 'sess_abc123');
    assert.strictEqual(session.flow, 'tournament');
    assert.strictEqual(session.flowType, 'tournament');
    assert.strictEqual(session.state, 'select_tier');
    assert.strictEqual(session.step, 'select_tier');
    assert.strictEqual(session.data.tier, 'gold');
    assert.strictEqual(session.payload.tier, 'gold');

    const doc = session.toDocument();
    assert.strictEqual(doc._id, 'sess_abc123');
    assert.strictEqual(doc.flow, 'tournament');

    const revived = InteractionSession.fromDocument(doc);
    assert.strictEqual(revived.id, 'sess_abc123');
    assert.strictEqual(revived.state, 'select_tier');
  });

  // ==========================================
  // 2. Session Manager Creation & Retrieval
  // ==========================================
  console.log('\n--- 2. Session Manager Lifecycle & Retrieval ---');

  const repo = new SessionRepository();
  const manager = new InteractionSessionManager({ repository: repo });

  // Define minimal challenge flow fixture
  const challengeFlow = new FlowDefinition({
    flow: 'challenge',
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
          SELECT_OPPONENT: 'confirm',
          BACK: 'idle',
          CANCEL: 'cancelled',
        },
        guards: {
          SELECT_OPPONENT: (s, ev, payload) => Boolean(payload?.opponentId),
        },
      },
      confirm: {
        transitions: {
          CONFIRM: 'completed',
          BACK: 'select_opponent',
          CANCEL: 'cancelled',
        },
      },
    },
  });
  manager.registerFlow(challengeFlow);

  await test('createSession persists active session with flow defaults', async () => {
    const session = await manager.createSession({
      userId: 'usr_gamer1',
      platform: 'discord',
      platformUserId: 'disc_111',
      flow: 'challenge',
      initialData: { game: 'ludo' },
    });

    assert(session.id);
    assert.strictEqual(session.state, 'idle');
    assert.strictEqual(session.data.game, 'ludo');
    assert.strictEqual(session.version, 1);

    const fetched = await manager.getSession(session.id);
    assert.strictEqual(fetched.id, session.id);
    assert.strictEqual(fetched.userId, 'usr_gamer1');
  });

  await test('getActiveSession retrieves active session for canonical user and platform user', async () => {
    const userSession = await manager.getActiveSession('usr_gamer1', 'challenge');
    assert(userSession);
    assert.strictEqual(userSession.userId, 'usr_gamer1');

    const platformSession = await manager.getActiveSessionByPlatformUser('discord', 'disc_111', 'challenge');
    assert(platformSession);
    assert.strictEqual(platformSession.id, userSession.id);
  });

  // ==========================================
  // 3. Ownership & Platform Security
  // ==========================================
  console.log('\n--- 3. Ownership & Platform Security ---');

  await test('Transition rejects unauthorized user modifying another user session', async () => {
    const session = await manager.createSession({
      userId: 'usr_alice',
      platform: 'discord',
      platformUserId: 'disc_alice',
      flow: 'challenge',
    });

    await assert.rejects(
      async () => {
        await manager.transition({
          sessionId: session.id,
          userId: 'usr_bob_attacker', // Malicious user
          platform: 'discord',
          platformUserId: 'disc_bob',
          event: 'SELECT_GAME',
          payload: { game: 'chess' },
        });
      },
      (err) => err instanceof SessionForbiddenError && err.code === 'SESSION_FORBIDDEN'
    );
  });

  await test('Transition rejects platform spoofing (Telegram update claiming Discord session)', async () => {
    const session = await manager.createSession({
      userId: 'usr_alice',
      platform: 'discord',
      platformUserId: 'disc_alice',
      flow: 'challenge',
    });

    await assert.rejects(
      async () => {
        await manager.transition({
          sessionId: session.id,
          userId: 'usr_alice',
          platform: 'telegram', // Wrong platform
          platformUserId: 'tg_alice',
          event: 'SELECT_GAME',
        });
      },
      (err) => err instanceof SessionForbiddenError
    );
  });

  // ==========================================
  // 4. Expiration & Terminal Lifecycle
  // ==========================================
  console.log('\n--- 4. Session Expiration & Terminal Lifecycle ---');

  await test('Expired session lazily marks status and rejects transitions', async () => {
    const expiredSession = await manager.createSession({
      userId: 'usr_expired',
      platform: 'discord',
      platformUserId: 'disc_exp',
      flow: 'challenge',
      ttlMs: -5000, // Created already expired in the past
    });

    assert.strictEqual(expiredSession.isExpired(), true);

    await assert.rejects(
      async () => {
        await manager.transition({
          sessionId: expiredSession.id,
          userId: 'usr_expired',
          platform: 'discord',
          platformUserId: 'disc_exp',
          event: 'SELECT_GAME',
        });
      },
      (err) => err instanceof SessionExpiredError && err.code === 'SESSION_EXPIRED'
    );
  });

  await test('Completed and Cancelled sessions reject further transitions', async () => {
    const completedSession = await manager.createSession({
      userId: 'usr_comp',
      platform: 'discord',
      platformUserId: 'disc_comp',
      flow: 'challenge',
    });

    await manager.completeSession(completedSession.id, {
      userId: 'usr_comp',
      platformUserId: 'disc_comp',
    });

    await assert.rejects(
      async () => {
        await manager.transition({
          sessionId: completedSession.id,
          userId: 'usr_comp',
          platform: 'discord',
          platformUserId: 'disc_comp',
          event: 'SELECT_GAME',
        });
      },
      (err) => err instanceof SessionCompletedError && err.code === 'SESSION_COMPLETED'
    );
  });

  // ==========================================
  // 5. State Machine Transitions & Guards
  // ==========================================
  console.log('\n--- 5. State Machine Transitions & Guard Validations ---');

  await test('Valid state transition advances state and increments version', async () => {
    const session = await manager.createSession({
      userId: 'usr_trans',
      platform: 'discord',
      platformUserId: 'disc_trans',
      flow: 'challenge',
      initialState: 'idle',
    });

    assert.strictEqual(session.state, 'idle');
    assert.strictEqual(session.version, 1);

    const result = await manager.transition({
      sessionId: session.id,
      userId: 'usr_trans',
      platform: 'discord',
      platformUserId: 'disc_trans',
      event: 'SELECT_GAME',
      payload: { game: 'checkers' },
    });

    assert.strictEqual(result.changed, true);
    assert.strictEqual(result.state, 'select_opponent');
    assert.strictEqual(result.previousState, 'idle');
    assert.strictEqual(result.session.version, 2);
    assert.strictEqual(result.session.data.game, 'checkers');
  });

  await test('Invalid transition event is rejected with InvalidTransitionError', async () => {
    const session = await manager.createSession({
      userId: 'usr_inv',
      platform: 'discord',
      platformUserId: 'disc_inv',
      flow: 'challenge',
      initialState: 'idle',
    });

    await assert.rejects(
      async () => {
        // CONFIRM is only valid from 'confirm' state, not 'idle'
        await manager.transition({
          sessionId: session.id,
          userId: 'usr_inv',
          platform: 'discord',
          platformUserId: 'disc_inv',
          event: 'CONFIRM',
        });
      },
      (err) => err instanceof InvalidTransitionError && err.code === 'INVALID_TRANSITION'
    );
  });

  await test('Transition guard rejects invalid payload and allows valid payload', async () => {
    const session = await manager.createSession({
      userId: 'usr_guard',
      platform: 'discord',
      platformUserId: 'disc_guard',
      flow: 'challenge',
      initialState: 'idle',
    });

    // Advance to select_opponent
    await manager.transition({
      sessionId: session.id,
      userId: 'usr_guard',
      platform: 'discord',
      platformUserId: 'disc_guard',
      event: 'SELECT_GAME',
      payload: { game: 'chess' },
    });

    // Guard requires payload.opponentId
    await assert.rejects(
      async () => {
        await manager.transition({
          sessionId: session.id,
          userId: 'usr_guard',
          platform: 'discord',
          platformUserId: 'disc_guard',
          event: 'SELECT_OPPONENT',
          payload: {}, // Missing opponentId
        });
      },
      (err) => err instanceof InvalidTransitionError
    );

    // Provide required opponentId
    const res = await manager.transition({
      sessionId: session.id,
      userId: 'usr_guard',
      platform: 'discord',
      platformUserId: 'disc_guard',
      event: 'SELECT_OPPONENT',
      payload: { opponentId: 'usr_target_999' },
    });

    assert.strictEqual(res.state, 'confirm');
    assert.strictEqual(res.session.data.opponentId, 'usr_target_999');
  });

  // ==========================================
  // 6. Semantic Navigation (BACK, HOME, CANCEL, REFRESH)
  // ==========================================
  console.log('\n--- 6. Semantic Navigation (BACK, HOME, CANCEL, REFRESH) ---');

  await test('BACK navigation backtracks to previous state from history', async () => {
    const session = await manager.createSession({
      userId: 'usr_nav',
      platform: 'discord',
      platformUserId: 'disc_nav',
      flow: 'challenge',
      initialState: 'idle',
    });

    // idle -> select_opponent
    await manager.transition({
      sessionId: session.id,
      userId: 'usr_nav',
      platform: 'discord',
      platformUserId: 'disc_nav',
      event: 'SELECT_GAME',
      payload: { game: 'ludo' },
    });

    // select_opponent -> BACK -> idle
    const backResult = await manager.transition({
      sessionId: session.id,
      userId: 'usr_nav',
      platform: 'discord',
      platformUserId: 'disc_nav',
      event: 'BACK',
    });

    assert.strictEqual(backResult.state, 'idle');
    assert.strictEqual(backResult.previousState, 'select_opponent');
  });

  await test('CANCEL navigation cancels session and marks status cancelled', async () => {
    const session = await manager.createSession({
      userId: 'usr_cancel',
      platform: 'discord',
      platformUserId: 'disc_cancel',
      flow: 'challenge',
      initialState: 'idle',
    });

    const cancelRes = await manager.transition({
      sessionId: session.id,
      userId: 'usr_cancel',
      platform: 'discord',
      platformUserId: 'disc_cancel',
      event: 'CANCEL',
      payload: { reason: 'User clicked cancel button' },
    });

    assert.strictEqual(cancelRes.state, 'cancelled');
    assert.strictEqual(cancelRes.session.status, 'cancelled');
  });

  await test('REFRESH navigation retains current state idempotently', async () => {
    const session = await manager.createSession({
      userId: 'usr_ref',
      platform: 'discord',
      platformUserId: 'disc_ref',
      flow: 'challenge',
      initialState: 'idle',
    });

    const refRes = await manager.transition({
      sessionId: session.id,
      userId: 'usr_ref',
      platform: 'discord',
      platformUserId: 'disc_ref',
      event: 'REFRESH',
    });

    assert.strictEqual(refRes.state, 'idle');
  });

  // ==========================================
  // 7. Optimistic Concurrency & Version Conflicts
  // ==========================================
  console.log('\n--- 7. Optimistic Concurrency & Version Conflicts ---');

  await test('Stale version transition is rejected with SessionVersionConflictError', async () => {
    const session = await manager.createSession({
      userId: 'usr_ver',
      platform: 'discord',
      platformUserId: 'disc_ver',
      flow: 'challenge',
      initialState: 'idle',
    });

    // Transition 1: version 1 -> 2
    await manager.transition({
      sessionId: session.id,
      userId: 'usr_ver',
      platform: 'discord',
      platformUserId: 'disc_ver',
      expectedVersion: 1,
      event: 'SELECT_GAME',
      payload: { game: 'chess' },
    });

    // Transition 2 using stale version 1 -> rejected
    await assert.rejects(
      async () => {
        await manager.transition({
          sessionId: session.id,
          userId: 'usr_ver',
          platform: 'discord',
          platformUserId: 'disc_ver',
          expectedVersion: 1, // Stale!
          event: 'SELECT_OPPONENT',
          payload: { opponentId: 'usr_2' },
        });
      },
      (err) => err instanceof SessionVersionConflictError && err.code === 'SESSION_VERSION_CONFLICT'
    );
  });

  await test('Concurrent transition simulation: only one succeeds, second fails with version conflict', async () => {
    const session = await manager.createSession({
      userId: 'usr_race',
      platform: 'discord',
      platformUserId: 'disc_race',
      flow: 'challenge',
      initialState: 'idle',
    });

    // Two simulated concurrent interactions expecting version 1
    const promise1 = manager.transition({
      sessionId: session.id,
      userId: 'usr_race',
      platform: 'discord',
      platformUserId: 'disc_race',
      expectedVersion: 1,
      event: 'SELECT_GAME',
      payload: { game: 'chess' },
    });

    const promise2 = manager.transition({
      sessionId: session.id,
      userId: 'usr_race',
      platform: 'discord',
      platformUserId: 'disc_race',
      expectedVersion: 1,
      event: 'SELECT_GAME',
      payload: { game: 'checkers' },
    });

    const results = await Promise.allSettled([promise1, promise2]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    assert.strictEqual(fulfilled.length, 1, 'Exactly one concurrent transition should succeed');
    assert.strictEqual(rejected.length, 1, 'The competing concurrent transition should fail');
    assert(rejected[0].reason instanceof SessionVersionConflictError);
  });

  // ==========================================
  // 8. Idempotency & Duplicate Replay Protection
  // ==========================================
  console.log('\n--- 8. Idempotency & Duplicate Replay Protection ---');

  await test('Repeated interaction with identical interactionId returns idempotent result without re-executing', async () => {
    const session = await manager.createSession({
      userId: 'usr_idem',
      platform: 'discord',
      platformUserId: 'disc_idem',
      flow: 'challenge',
      initialState: 'idle',
    });

    const interactionId = 'int_discord_duplicate_12345';

    // First execution
    const firstResult = await manager.transition({
      sessionId: session.id,
      userId: 'usr_idem',
      platform: 'discord',
      platformUserId: 'disc_idem',
      interactionId,
      event: 'SELECT_GAME',
      payload: { game: 'chess' },
    });

    assert.strictEqual(firstResult.changed, true);
    assert.strictEqual(firstResult.state, 'select_opponent');
    assert.strictEqual(firstResult.session.version, 2);

    // Duplicate execution with same interactionId
    const duplicateResult = await manager.transition({
      sessionId: session.id,
      userId: 'usr_idem',
      platform: 'discord',
      platformUserId: 'disc_idem',
      interactionId,
      event: 'SELECT_GAME',
      payload: { game: 'chess' },
    });

    assert.strictEqual(duplicateResult.changed, false);
    assert.strictEqual(duplicateResult.idempotent, true);
    assert.strictEqual(duplicateResult.state, 'select_opponent');
    assert.strictEqual(duplicateResult.session.version, 2); // Version NOT incremented again
  });

  // ==========================================
  // 9. Restart & Persistence Recovery Simulation
  // ==========================================
  console.log('\n--- 9. Restart & Persistence Recovery Simulation ---');

  await test('Session state survives manager re-instantiation and repository reload', async () => {
    const sharedRepo = new SessionRepository();
    const managerInstance1 = new InteractionSessionManager({ repository: sharedRepo });
    managerInstance1.registerFlow(challengeFlow);

    // Create and mutate session on instance 1
    const session = await managerInstance1.createSession({
      userId: 'usr_survivor',
      platform: 'discord',
      platformUserId: 'disc_surv',
      flow: 'challenge',
      initialState: 'idle',
      initialData: { game: 'ludo' },
    });

    await managerInstance1.transition({
      sessionId: session.id,
      userId: 'usr_survivor',
      platform: 'discord',
      platformUserId: 'disc_surv',
      event: 'SELECT_GAME',
      payload: { opponentId: 'usr_opp' },
    });

    // Simulate complete process crash / new manager instance against same persistence
    const managerInstance2 = new InteractionSessionManager({ repository: sharedRepo });
    managerInstance2.registerFlow(challengeFlow);

    const recovered = await managerInstance2.getSession(session.id);
    assert(recovered);
    assert.strictEqual(recovered.id, session.id);
    assert.strictEqual(recovered.state, 'select_opponent');
    assert.strictEqual(recovered.version, 2);
    assert.strictEqual(recovered.data.game, 'ludo');
    assert.strictEqual(recovered.data.opponentId, 'usr_opp');
    assert.deepStrictEqual(recovered.metadata.stateHistory, ['idle']);
  });

  // ==========================================
  // 10. SessionIdentifier Codec & Platform Bounds
  // ==========================================
  console.log('\n--- 10. SessionIdentifier Codec & Platform Limits ---');

  await test('SessionIdentifier produces compact tokens meeting Discord (100) and Telegram (64 byte) limits', () => {
    const formatted = SessionIdentifier.format({
      flow: 'challenge',
      sessionId: 'sess_e9c3e66a-1234-4567-89ab-cdef01234567',
      action: 'sel',
      param: 'chess',
    });

    assert(formatted.startsWith('nx:s:challenge:'));
    assert(formatted.length <= 64, `Formatted ID exceeds 64 bytes: ${formatted.length}`);
    assert(Buffer.byteLength(formatted, 'utf8') <= 64);

    const parsed = SessionIdentifier.parse(formatted);
    assert.strictEqual(parsed.isSessionInteraction, true);
    assert.strictEqual(parsed.flow, 'challenge');
    assert.strictEqual(parsed.action, 'sel');
    assert.strictEqual(parsed.param, 'chess');
    assert.strictEqual(SessionIdentifier.matches('sess_e9c3e66a-1234-4567-89ab-cdef01234567', parsed.shortId), true);
  });

  // ==========================================
  // 11. InteractionContext & InteractionRouter Integration
  // ==========================================
  console.log('\n--- 11. InteractionContext & InteractionRouter Integration ---');

  await test('InteractionContext normalizes platform payloads into platform-agnostic context', () => {
    const discordCtx = InteractionContext.fromDiscord({
      id: 'disc_int_777',
      guild_id: 'guild_123',
      channel_id: 'chan_456',
      member: { user: { id: 'disc_user_999', username: 'Gamer' } },
    }, {
      userId: 'usr_canonical',
      event: 'SELECT_GAME',
      payload: { game: 'chess' },
    });

    assert.strictEqual(discordCtx.platform, 'discord');
    assert.strictEqual(discordCtx.userId, 'usr_canonical');
    assert.strictEqual(discordCtx.platformUserId, 'disc_user_999');
    assert.strictEqual(discordCtx.guildId, 'guild_123');
    assert.strictEqual(discordCtx.isEvent('SELECT_GAME'), true);
    assert.strictEqual(discordCtx.isSemanticNavigation(), false);

    const tgCtx = InteractionContext.fromTelegram({
      update_id: 123456,
      message: {
        chat: { id: 987654 },
        from: { id: 112233, username: 'tguser' },
      },
    }, {
      userId: 'usr_canonical',
      event: 'CANCEL',
    });

    assert.strictEqual(tgCtx.platform, 'telegram');
    assert.strictEqual(tgCtx.platformUserId, '112233');
    assert.strictEqual(tgCtx.isSemanticNavigation(), true);
  });

  await test('InteractionRouter dispatches session transitions seamlessly with middleware chain', async () => {
    const customRepo = new SessionRepository();
    const customManager = new InteractionSessionManager({ repository: customRepo });
    customManager.registerFlow(challengeFlow);

    const router = new InteractionRouter({ sessionManager: customManager });

    // Middleware that attaches telemetry
    router.use(async (ctx, next) => {
      ctx.metadata.traced = true;
      return next();
    });

    // Register flow transition handler
    router.register(ActionTypes.FLOW_TRANSITION, async (ctx) => {
      return {
        success: true,
        sessionState: ctx.session.state,
        traced: ctx.metadata.traced,
      };
    });

    const session = await customManager.createSession({
      userId: 'usr_router',
      platform: 'discord',
      platformUserId: 'disc_router',
      flow: 'challenge',
      initialState: 'idle',
    });

    const context = new InteractionContext({
      platform: 'discord',
      userId: 'usr_router',
      platformUserId: 'disc_router',
      sessionId: session.id,
      event: 'SELECT_GAME',
      payload: { game: 'chess' },
    });

    const dispatchResult = await router.dispatchSessionTransition({
      sessionId: session.id,
      event: 'SELECT_GAME',
      payload: { game: 'chess' },
      context,
    });

    assert.strictEqual(dispatchResult.success, true);
    assert.strictEqual(dispatchResult.sessionState, 'select_opponent');
    assert.strictEqual(dispatchResult.traced, true);
  });

  console.log(`\n==========================================`);
  console.log(`Phase 3 Session Tests Summary: ${passed} passed, ${failed} failed`);
  console.log(`==========================================\n`);

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runSessionTestSuite().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
