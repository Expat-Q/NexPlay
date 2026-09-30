/**
 * NexPlay Bot V2 — Phase 13 Verification Suite
 * Analytics & Product Telemetry Tests
 */

const assert = require('assert');
const {
  AnalyticsService,
  AnalyticsEvents,
} = require('../src/bot/analytics/AnalyticsService');
const {
  AnalyticsEventNames,
  normalizeEventEnvelope,
} = require('../src/bot/analytics/AnalyticsEvents');
const { InteractionRouter } = require('../src/bot/core/InteractionRouter');
const { InteractionContext } = require('../src/bot/core/InteractionContext');
const { BotEvents } = require('../src/bot/core/BotEvents');
const { BotFlow, ApplicationResult } = require('../src/bot/application/flows/BotFlow');

// Mock in-memory database for analytics persistence testing
class MockAnalyticsDb {
  constructor({ shouldFail = false } = {}) {
    this.events = [];
    this.shouldFail = shouldFail;
    this.indexes = [];
  }

  collection(name) {
    const self = this;
    return {
      createIndex: async (idx) => {
        if (self.shouldFail) throw new Error('Database connection failed');
        self.indexes.push(idx);
        return 'idx_ok';
      },
      insertOne: async (doc) => {
        if (self.shouldFail) throw new Error('Write conflict or connection lost');
        self.events.push({ ...doc, _id: `doc_${self.events.length + 1}` });
        return { acknowledged: true, insertedId: `doc_${self.events.length}` };
      },
      find: (query = {}) => ({
        sort: (sortSpec) => ({
          limit: (n) => ({
            toArray: async () => {
              if (self.shouldFail) throw new Error('Read failure');
              let filtered = [...self.events];
              if (query.event) filtered = filtered.filter((e) => e.event === query.event);
              if (query.platform) filtered = filtered.filter((e) => e.platform === query.platform);
              if (query.feature) filtered = filtered.filter((e) => e.feature === query.feature);
              if (query.userId) filtered = filtered.filter((e) => e.userId === query.userId);
              if (query.occurredAt?.$gte) filtered = filtered.filter((e) => e.occurredAt >= query.occurredAt.$gte);
              if (query.occurredAt?.$lte) filtered = filtered.filter((e) => e.occurredAt <= query.occurredAt.$lte);

              if (sortSpec?.occurredAt === -1) {
                filtered.sort((a, b) => b.occurredAt - a.occurredAt);
              } else if (sortSpec?.occurredAt === 1) {
                filtered.sort((a, b) => a.occurredAt - b.occurredAt);
              }
              return filtered.slice(0, n);
            },
          }),
        }),
      }),
      distinct: async (field, query = {}) => {
        let filtered = [...self.events];
        if (query.occurredAt?.$gte) filtered = filtered.filter((e) => e.occurredAt >= query.occurredAt.$gte);
        const set = new Set(filtered.map((e) => e[field]).filter(Boolean));
        return Array.from(set);
      },
    };
  }
}

async function runAnalyticsTests() {
  console.log('====================================================');
  console.log('SUITE 21: NEXPLAY BOT V2 — ANALYTICS & TELEMETRY');
  console.log('====================================================');

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✓ ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ ${name}`);
      console.error(`    ${err.message}`);
      failed++;
    }
  }

  // 1. Event envelope normalization and validation
  await test('1. Event envelope normalizes required telemetry fields', () => {
    const envelope = normalizeEventEnvelope({
      event: 'bot_home_viewed',
      userId: 'usr_100',
      platform: 'discord',
      feature: 'home',
    });

    assert.strictEqual(envelope.event, 'bot_home_viewed');
    assert.strictEqual(envelope.userId, 'usr_100');
    assert.strictEqual(envelope.platform, 'discord');
    assert.strictEqual(envelope.feature, 'home');
    assert.ok(typeof envelope.eventId === 'string' && envelope.eventId.length > 10);
    assert.ok(envelope.occurredAt instanceof Date);
  });

  // 2. UUID eventId generation uniqueness
  await test('2. Normalizer generates unique UUID event IDs', () => {
    const env1 = normalizeEventEnvelope({ event: 'play_opened' });
    const env2 = normalizeEventEnvelope({ event: 'play_opened' });
    assert.notStrictEqual(env1.eventId, env2.eventId);
  });

  // 3. ISO Date occurredAt preservation/creation
  await test('3. Custom occurredAt timestamp is parsed into Date object', () => {
    const customTime = '2026-09-20T12:00:00.000Z';
    const env = normalizeEventEnvelope({
      event: 'match_found',
      occurredAt: customTime,
    });
    assert.strictEqual(env.occurredAt.toISOString(), customTime);
  });

  // 4. Platform normalization for valid platforms
  await test('4. Valid platforms (discord, telegram, web, system) are retained', () => {
    for (const plat of ['discord', 'telegram', 'web', 'system']) {
      const env = normalizeEventEnvelope({ event: 'test_event', platform: plat });
      assert.strictEqual(env.platform, plat);
    }
  });

  // 5. Unknown platform fallback to 'unknown'
  await test('5. Unrecognized platform falls back to unknown', () => {
    const env = normalizeEventEnvelope({ event: 'test_event', platform: 'custom_shell' });
    assert.strictEqual(env.platform, 'unknown');
  });

  // 6. Feature taxonomy categorization
  await test('6. Valid features are normalized and unknown feature falls back to system', () => {
    const envValid = normalizeEventEnvelope({ event: 't', feature: 'matchmaking' });
    assert.strictEqual(envValid.feature, 'matchmaking');

    const envFallback = normalizeEventEnvelope({ event: 't', feature: 'non_existent_feature' });
    assert.strictEqual(envFallback.feature, 'system');
  });

  // 7. Sensitive data redaction: privateKey stripped
  await test('7. Sensitive data filter redacts privateKey in metadata', () => {
    const service = new AnalyticsService();
    const sanitized = service.sanitizeMetadata({
      game: 'chess',
      privateKey: '0xabcdef1234567890abcdef1234567890',
      private_key: '0x9999999999999999',
    });

    assert.strictEqual(sanitized.game, 'chess');
    assert.strictEqual(sanitized.privateKey, '[REDACTED]');
    assert.strictEqual(sanitized.private_key, '[REDACTED]');
  });

  // 8. Sensitive data redaction: token & secret stripped
  await test('8. Sensitive data filter redacts token and secret fields', () => {
    const service = new AnalyticsService();
    const sanitized = service.sanitizeMetadata({
      botToken: 'bot_secret_123',
      sessionSecret: 'my_session_key',
      authToken: 'bearer_xyz',
    });

    assert.strictEqual(sanitized.botToken, '[REDACTED]');
    assert.strictEqual(sanitized.sessionSecret, '[REDACTED]');
    assert.strictEqual(sanitized.authToken, '[REDACTED]');
  });

  // 9. Sensitive data redaction: password & signature stripped
  await test('9. Sensitive data filter redacts password and signature', () => {
    const service = new AnalyticsService();
    const sanitized = service.sanitizeMetadata({
      userPassword: 'plaintext_password',
      signature: '0x1b439284902849028409284',
      seedPhrase: 'twelve secret seed words phrase',
    });

    assert.strictEqual(sanitized.userPassword, '[REDACTED]');
    assert.strictEqual(sanitized.signature, '[REDACTED]');
    assert.strictEqual(sanitized.seedPhrase, '[REDACTED]');
  });

  // 10. Sensitive data redaction: initData & cookie stripped
  await test('10. Sensitive data filter redacts initData and cookie headers', () => {
    const service = new AnalyticsService();
    const sanitized = service.sanitizeMetadata({
      initData: 'query_id=AAHd...&hash=9f8e...',
      cookie: 'connect.sid=s%3A...',
    });

    assert.strictEqual(sanitized.initData, '[REDACTED]');
    assert.strictEqual(sanitized.cookie, '[REDACTED]');
  });

  // 11. Nested sensitive metadata recursive sanitization
  await test('11. Recursively sanitizes nested objects and arrays in metadata', () => {
    const service = new AnalyticsService();
    const sanitized = service.sanitizeMetadata({
      user: {
        id: 'u1',
        credentials: {
          token: 'token_val',
        },
      },
      items: [{ name: 'NFT #1' }, { privateKey: 'secret_key' }],
    });

    assert.strictEqual(sanitized.user.id, 'u1');
    assert.strictEqual(sanitized.user.credentials.token, '[REDACTED]');
    assert.strictEqual(sanitized.items[0].name, 'NFT #1');
    assert.strictEqual(sanitized.items[1].privateKey, '[REDACTED]');
  });

  // 12. Long message string truncation in telemetry payloads
  await test('12. Truncates oversized string values to prevent telemetry bloat', () => {
    const service = new AnalyticsService();
    const longString = 'A'.repeat(3000);
    const sanitized = service.sanitizeMetadata({ bigText: longString });

    assert.ok(sanitized.bigText.length < 2100);
    assert.ok(sanitized.bigText.includes('[TRUNCATED]'));
  });

  // 13. Non-blocking error handling: track never throws on invalid input or database failures
  await test('13. track() is strictly non-blocking and catches database failures', async () => {
    const brokenDb = new MockAnalyticsDb({ shouldFail: true });
    const service = new AnalyticsService({ db: brokenDb });

    const result = await service.track('challenge_created', { userId: 'u100' });
    assert.strictEqual(result.success, false); // Returns failure object without throwing
    assert.ok(result.error);
  });

  // 14. In-memory buffer caching and query retrieval
  await test('14. AnalyticsService persists to in-memory buffer and database', async () => {
    const mockDb = new MockAnalyticsDb();
    const service = new AnalyticsService({ db: mockDb });

    await service.track(AnalyticsEventNames.MATCHMAKING_STARTED, {
      userId: 'u_1',
      platform: 'discord',
      feature: 'matchmaking',
      metadata: { game: 'chess' },
    });

    assert.strictEqual(mockDb.events.length, 1);
    assert.strictEqual(mockDb.events[0].event, 'matchmaking_started');
    assert.strictEqual(mockDb.events[0].metadata.game, 'chess');
  });

  // 15. Event querying with from/to timestamp filters
  await test('15. getEventStats filters by time range', async () => {
    const mockDb = new MockAnalyticsDb();
    const service = new AnalyticsService({ db: mockDb });

    const t1 = new Date('2026-09-01T10:00:00.000Z');
    const t2 = new Date('2026-09-10T10:00:00.000Z');
    const t3 = new Date('2026-09-20T10:00:00.000Z');

    await service.track({ event: 'play_opened', occurredAt: t1, userId: 'u1' });
    await service.track({ event: 'play_opened', occurredAt: t2, userId: 'u2' });
    await service.track({ event: 'play_opened', occurredAt: t3, userId: 'u3' });

    const results = await service.getEventStats({
      from: '2026-09-05T00:00:00.000Z',
      to: '2026-09-15T00:00:00.000Z',
    });

    assert.strictEqual(results.length, 1);
    assert.strictEqual(results[0].userId, 'u2');
  });

  // 16. Event querying with event, platform, and feature filters
  await test('16. getEventStats filters by event, platform, and feature', async () => {
    const mockDb = new MockAnalyticsDb();
    const service = new AnalyticsService({ db: mockDb });

    await service.track({ event: 'tournament_viewed', platform: 'discord', feature: 'tournament', userId: 'u1' });
    await service.track({ event: 'tournament_viewed', platform: 'telegram', feature: 'tournament', userId: 'u2' });
    await service.track({ event: 'daily_checkin_claimed', platform: 'discord', feature: 'daily', userId: 'u3' });

    const discordTourneys = await service.getEventStats({
      event: 'tournament_viewed',
      platform: 'discord',
    });

    assert.strictEqual(discordTourneys.length, 1);
    assert.strictEqual(discordTourneys[0].userId, 'u1');
  });

  // 17. User funnel query ordering and extraction
  await test('17. getUserFunnel returns chronological sequence for user', async () => {
    const mockDb = new MockAnalyticsDb();
    const service = new AnalyticsService({ db: mockDb });

    await service.track({ event: 'bot_home_viewed', userId: 'usr_funnel', occurredAt: new Date(1000) });
    await service.track({ event: 'play_opened', userId: 'usr_funnel', occurredAt: new Date(2000) });
    await service.track({ event: 'game_started', userId: 'usr_funnel', occurredAt: new Date(3000) });
    await service.track({ event: 'game_started', userId: 'other_user', occurredAt: new Date(4000) });

    const funnel = await service.getUserFunnel('usr_funnel');
    assert.strictEqual(funnel.length, 3);
    assert.strictEqual(funnel[0].event, 'bot_home_viewed');
    assert.strictEqual(funnel[1].event, 'play_opened');
    assert.strictEqual(funnel[2].event, 'game_started');
  });

  // 18. Daily Active Users (DAU) metric calculation
  await test('18. getDailyActiveUsers counts distinct users in window', async () => {
    const mockDb = new MockAnalyticsDb();
    const service = new AnalyticsService({ db: mockDb });

    const now = Date.now();
    await service.track({ event: 'play_opened', userId: 'u1', occurredAt: new Date(now - 1000) });
    await service.track({ event: 'play_opened', userId: 'u1', occurredAt: new Date(now - 2000) }); // duplicate user
    await service.track({ event: 'play_opened', userId: 'u2', occurredAt: new Date(now - 3000) });
    await service.track({ event: 'play_opened', userId: 'u3', occurredAt: new Date(now - 10 * 24 * 60 * 60 * 1000) }); // 10 days ago (outside 7d)

    const dau = await service.getDailyActiveUsers({ days: 7 });
    assert.strictEqual(dau, 2);
  });

  // 19. InteractionRouter instrumentation: INTERACTION_DISPATCHED & SUCCEEDED tracked
  await test('19. InteractionRouter tracks DISPATCHED and SUCCEEDED telemetry on successful flow execution', async () => {
    const mockDb = new MockAnalyticsDb();
    const analytics = new AnalyticsService({ db: mockDb });

    const router = new InteractionRouter({ analyticsService: analytics });

    class DummyFlow extends BotFlow {
      constructor() {
        super({ name: 'dummy_flow' });
      }
      async handle(ctx) {
        return ApplicationResult.success({ flow: 'dummy_flow', state: 'done' });
      }
    }

    router.flowRegistry.registerFlow(new DummyFlow());
    router.flowRegistry.mapEventToFlow('EXECUTE_DUMMY', 'dummy_flow');

    const ctx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_user_99',
      guildId: 'guild_99',
      event: 'EXECUTE_DUMMY',
    });

    const result = await router.handle(ctx);
    assert.strictEqual(result.ok, true);

    const dispatched = mockDb.events.find((e) => e.event === AnalyticsEventNames.INTERACTION_DISPATCHED);
    const succeeded = mockDb.events.find((e) => e.event === AnalyticsEventNames.INTERACTION_SUCCEEDED);

    assert.ok(dispatched, 'Expected INTERACTION_DISPATCHED event');
    assert.strictEqual(dispatched.userId, 'disc_user_99');
    assert.strictEqual(dispatched.platform, 'discord');

    assert.ok(succeeded, 'Expected INTERACTION_SUCCEEDED event');
    assert.strictEqual(succeeded.userId, 'disc_user_99');
  });

  // 20. InteractionRouter instrumentation: INTERACTION_FAILED tracked on error
  await test('20. InteractionRouter tracks INTERACTION_FAILED on invalid interaction', async () => {
    const mockDb = new MockAnalyticsDb();
    const analytics = new AnalyticsService({ db: mockDb });

    const router = new InteractionRouter({ analyticsService: analytics });

    // Missing user identity triggers InvalidInteractionError
    const invalidCtx = new InteractionContext({
      platform: 'discord',
      platformUserId: null,
      userId: null,
      event: 'UNKNOWN_EVENT_TEST',
    });

    const result = await router.handle(invalidCtx);
    assert.strictEqual(result.ok, false);

    const failed = mockDb.events.find((e) => e.event === AnalyticsEventNames.INTERACTION_FAILED);
    assert.ok(failed, 'Expected INTERACTION_FAILED event');
    assert.strictEqual(failed.platform, 'discord');
    assert.ok(failed.metadata.errorMessage);
  });

  console.log('----------------------------------------------------');
  console.log(`Results: ${passed} passed, ${failed} failed.`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

if (require.main === module) {
  runAnalyticsTests();
}

module.exports = { runAnalyticsTests };
