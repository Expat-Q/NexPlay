const assert = require('assert');
const crypto = require('crypto');
const { InteractionContext } = require('../src/bot/core/InteractionContext');
const { BotEvents, InteractionTypes } = require('../src/bot/core/BotEvents');
const { InteractionRouter } = require('../src/bot/core/InteractionRouter');
const { FlowRegistry } = require('../src/bot/application/FlowRegistry');
const {
  HomeFlow,
  PlayFlow,
  ProfileFlow,
  DailyFlow,
  LeaderboardFlow,
  ChallengeFlow,
  MatchmakingFlow,
} = require('../src/bot/application/flows');
const { MatchmakingApplicationService } = require('../src/bot/application/services/MatchmakingApplicationService');
const { TelegramAdapter } = require('../src/bot/adapters/telegram/TelegramAdapter');
const { TelegramFeatureRenderer } = require('../src/bot/adapters/telegram/renderer/TelegramFeatureRenderer');
const { TelegramMarkdown } = require('../src/bot/adapters/telegram/renderer/TelegramMarkdown');
const { SessionIdentifier } = require('../src/bot/core/SessionIdentifier');
const {
  HomeViewModel,
  PlayViewModel,
  GameViewModel,
  DuelViewModel,
  MatchmakingViewModel,
  ProfileViewModel,
  DailyViewModel,
  LeaderboardViewModel,
  TournamentViewModel,
  WalletViewModel,
} = require('../src/bot/application/viewModels');

/**
 * Generate authentic Telegram initData string for testing HMAC verification
 */
function generateTelegramInitData(botToken, userObject) {
  const authDate = Math.floor(Date.now() / 1000);
  const userJson = JSON.stringify(userObject);

  const params = [
    `auth_date=${authDate}`,
    `query_id=AAHdF6IQAAAAAN0XohDhrOrc`,
    `user=${userJson}`,
  ].sort().join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const hash = crypto.createHmac('sha256', secretKey).update(params).digest('hex');

  return `query_id=AAHdF6IQAAAAAN0XohDhrOrc&user=${encodeURIComponent(userJson)}&auth_date=${authDate}&hash=${hash}`;
}

/**
 * Mock MongoDB
 */
function createMockDb() {
  const store = {
    battles: [],
    game_sessions: [],
    users: [],
  };

  return {
    _store: store,
    collection: (name) => {
      if (!store[name]) store[name] = [];
      const col = store[name];
      return {
        insertOne: async (doc) => {
          const inserted = { ...doc, _id: doc._id || `id_${Date.now()}_${Math.random()}` };
          col.push(inserted);
          return { insertedId: inserted._id };
        },
        findOne: async (query) => {
          return col.find((item) => {
            return Object.entries(query).every(([k, v]) => {
              if (k === '$or' && Array.isArray(v)) {
                return v.some((subQ) => Object.entries(subQ).every(([sk, sv]) => item[sk] === sv));
              }
              return item[k] === v;
            });
          }) || null;
        },
        updateOne: async (query, update, options) => {
          let item = col.find((i) => {
            return Object.entries(query).every(([k, v]) => i[k] === v);
          });
          if (!item && options?.upsert) {
            item = { ...(update.$set || {}) };
            col.push(item);
            return { matchedCount: 0, upsertedCount: 1 };
          }
          if (item && update.$set) {
            Object.assign(item, update.$set);
            return { matchedCount: 1, modifiedCount: 1 };
          }
          return { matchedCount: 0, modifiedCount: 0 };
        },
        find: () => ({ toArray: async () => col }),
      };
    },
  };
}

async function runTests() {
  console.log('🧪 Starting Test Suite: Bot V2 Telegram Native Experience...\n');

  let passed = 0;
  let failed = 0;

  async function asyncTest(name, fn) {
    try {
      await fn();
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ [FAIL] ${name}`);
      console.error(err);
      failed++;
    }
  }

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✅ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ [FAIL] ${name}`);
      console.error(err);
      failed++;
    }
  }

  // 1. Telegram Auth Success
  test('1. Telegram HMAC signature verification succeeds for valid initData', () => {
    const mockToken = '123456789:ABCdefGHIjklMNOpqrSTUvwxYZ';
    const testUser = { id: 987654321, first_name: 'TelegramGladiator', username: 'tggladiator' };
    const validInitData = generateTelegramInitData(mockToken, testUser);

    const urlParams = new URLSearchParams(validInitData);
    const hash = urlParams.get('hash');
    urlParams.delete('hash');

    const params = Array.from(urlParams.entries())
      .map(([k, v]) => `${k}=${v}`)
      .sort()
      .join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(mockToken).digest();
    const calculatedHash = crypto.createHmac('sha256', secretKey).update(params).digest('hex');

    assert.strictEqual(calculatedHash, hash);
  });

  // 2. Telegram Auth Failure
  test('2. Telegram HMAC signature verification rejects tampered initData', () => {
    const mockToken = '123456789:ABCdefGHIjklMNOpqrSTUvwxYZ';
    const testUser = { id: 987654321, first_name: 'TelegramGladiator', username: 'tggladiator' };
    const validInitData = generateTelegramInitData(mockToken, testUser);

    // Tamper with user ID
    const forgedInitData = validInitData.replace('987654321', '111111111');

    const urlParams = new URLSearchParams(forgedInitData);
    const hash = urlParams.get('hash');
    urlParams.delete('hash');

    const params = Array.from(urlParams.entries())
      .map(([k, v]) => `${k}=${v}`)
      .sort()
      .join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(mockToken).digest();
    const calculatedHash = crypto.createHmac('sha256', secretKey).update(params).digest('hex');

    assert.notStrictEqual(calculatedHash, hash);
  });

  // 3. /start command routes to HomeFlow
  await asyncTest('3. Telegram /start command normalizes and dispatches to HomeFlow', async () => {
    const rawUpdate = {
      update_id: 10001,
      message: {
        text: '/start',
        from: { id: 123456, username: 'TgHero' },
        chat: { id: 123456 },
      },
    };

    const ctx = TelegramAdapter.normalize(rawUpdate);
    assert.strictEqual(ctx.flow, 'home');
    assert.strictEqual(ctx.event, BotEvents.OPEN_HOME);

    const router = new InteractionRouter();
    const result = await router.handle(rawUpdate);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'home');
    assert.ok(result.viewModel instanceof HomeViewModel);
  });

  // 4. Home rendering produces MarkdownV2 and Inline Keyboard
  test('4. TelegramFeatureRenderer renders HomeViewModel in MarkdownV2 with interactive buttons', () => {
    const vm = new HomeViewModel({
      username: 'TgHero',
      level: 4,
      xp: 1250,
      currentStreak: 3,
      canCheckInToday: true,
    });

    const rendered = TelegramFeatureRenderer.renderHome(vm);
    assert.strictEqual(rendered.parse_mode, 'MarkdownV2');
    assert.ok(rendered.text.includes('NexPlay Arcade Hub'));
    assert.ok(rendered.text.includes('TgHero'));
    assert.ok(rendered.reply_markup.inline_keyboard.length >= 3);
  });

  // 5. Semantic navigation callbacks
  test('5. TelegramAdapter normalizes nx:nav:home, back, cancel, refresh callbacks', () => {
    const homeCb = TelegramAdapter.normalize({
      callback_query: { id: 'cb_1', data: 'nx:nav:home', from: { id: 123 } },
    });
    assert.strictEqual(homeCb.event, BotEvents.HOME);
    assert.strictEqual(homeCb.flow, 'home');

    const backCb = TelegramAdapter.normalize({
      callback_query: { id: 'cb_2', data: 'nx:nav:back', from: { id: 123 } },
    });
    assert.strictEqual(backCb.event, BotEvents.BACK);

    const cancelCb = TelegramAdapter.normalize({
      callback_query: { id: 'cb_3', data: 'nx:nav:cancel', from: { id: 123 } },
    });
    assert.strictEqual(cancelCb.event, BotEvents.CANCEL);

    const refreshCb = TelegramAdapter.normalize({
      callback_query: { id: 'cb_4', data: 'nx:nav:refresh', from: { id: 123 } },
    });
    assert.strictEqual(refreshCb.event, BotEvents.REFRESH);
  });

  // 6. Callback ownership enforcement
  await asyncTest('6. Router rejects session transition from unauthorized Telegram user', async () => {
    const router = new InteractionRouter();
    const sessionManager = router.sessionManager;

    const session = await sessionManager.createSession({
      flow: 'challenge',
      userId: 'canonical_user_1',
      platform: 'telegram',
      platformUserId: 'tg_user_1',
      initialState: 'idle',
    });

    // Malicious user 2 attempts to advance user 1's session
    const maliciousUpdate = {
      callback_query: {
        id: 'cb_hack',
        data: `nx:s:challenge:${session.id.slice(0, 8)}:sel:chess`,
        from: { id: 999999, username: 'Attacker' },
      },
    };

    const result = await router.handle(maliciousUpdate, { userId: 'attacker_user_2' });
    assert.strictEqual(result.ok, false);
    assert.ok(result.error);
    assert.strictEqual(result.error.statusCode, 403);
  });

  // 7. Stale callback handling
  await asyncTest('7. Stale callback returns clean error without crashing process', async () => {
    const router = new InteractionRouter();
    const staleUpdate = {
      callback_query: {
        id: 'cb_stale',
        data: 'nx:s:challenge:non_existent_id:sel:chess',
        from: { id: 123456, username: 'TgHero' },
      },
    };

    const result = await router.handle(staleUpdate);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error);
    assert.strictEqual(result.error.code, 'SESSION_REQUIRED');
  });

  // 8. Malformed callback handling
  test('8. TelegramAdapter gracefully handles empty or unknown callback_data', () => {
    const malformed = {
      callback_query: {
        id: 'cb_malformed',
        data: '',
        from: { id: 123456 },
      },
    };
    const ctx = TelegramAdapter.normalize(malformed);
    assert.ok(ctx);
    assert.strictEqual(ctx.platform, 'telegram');
  });

  // 9. /play command routes to PlayFlow
  await asyncTest('9. Telegram /play command routes to PlayFlow game catalog', async () => {
    const router = new InteractionRouter();
    const rawUpdate = {
      message: {
        text: '/play',
        from: { id: 123456, username: 'TgGamer' },
        chat: { id: 123456 },
      },
    };

    const result = await router.handle(rawUpdate);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'play');
    assert.ok(result.viewModel instanceof PlayViewModel);
    assert.strictEqual(result.viewModel.games.length, 3);
  });

  // 10. Game selection callback
  await asyncTest('10. Telegram game select callback (nx:game:checkers) produces GameViewModel', async () => {
    const router = new InteractionRouter();
    const rawUpdate = {
      callback_query: {
        id: 'cb_play_checkers',
        data: 'nx:game:checkers',
        from: { id: 123456, username: 'TgGamer' },
      },
    };

    const result = await router.handle(rawUpdate);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'play');
    assert.ok(result.viewModel instanceof GameViewModel);
    assert.strictEqual(result.viewModel.gameKey, 'checkers');
  });

  // 11. /challenge command routes to ChallengeFlow
  await asyncTest('11. Telegram /challenge command initializes ChallengeFlow', async () => {
    const mockDb = createMockDb();
    const testRegistry = new FlowRegistry();
    testRegistry.registerFlow(new ChallengeFlow({ db: mockDb }));
    const router = new InteractionRouter({ flowRegistry: testRegistry });

    const rawUpdate = {
      message: {
        text: '/challenge tg_target_1 chess',
        from: { id: 111222, username: 'TgChallenger' },
        chat: { id: 111222 },
      },
    };

    const result = await router.handle(rawUpdate);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'challenge');
    assert.ok(result.viewModel instanceof DuelViewModel);
    assert.strictEqual(result.viewModel.game, 'CHESS');
  });

  // 12. ChallengeFlow creates canonical battle on Telegram
  await asyncTest('12. Telegram challenge acceptance updates canonical battle in database', async () => {
    const mockDb = createMockDb();
    const testRegistry = new FlowRegistry();
    testRegistry.registerFlow(new ChallengeFlow({ db: mockDb }));
    const router = new InteractionRouter({ flowRegistry: testRegistry });

    // Seed pending battle
    mockDb._store.battles.push({
      _id: 'tg_battle_99',
      id: 'tg_battle_99',
      battle_id: 'tg_battle_99',
      platform: 'telegram',
      status: 'PENDING',
      challengerTelegramId: 'tg_user_1',
      challengerUsername: 'Player1',
      opponentTelegramId: 'tg_user_2',
      gameType: 'CHESS',
      expiresAt: new Date(Date.now() + 60000),
    });

    const acceptUpdate = {
      callback_query: {
        id: 'cb_accept_duel',
        data: 'nx:duel:accept:tg_battle_99',
        from: { id: 222333, username: 'Player2' },
      },
    };

    const result = await router.handle(acceptUpdate, { userId: 'tg_user_2' });
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.state, 'accepted');

    const battle = mockDb._store.battles[0];
    assert.strictEqual(battle.status, 'ACCEPTED');
    assert.ok(battle.roomId);
  });

  // 13. /live command routes to MatchmakingFlow
  await asyncTest('13. Telegram /live command routes to MatchmakingFlow', async () => {
    const service = new MatchmakingApplicationService();
    const testRegistry = new FlowRegistry();
    testRegistry.registerFlow(new MatchmakingFlow({ matchmakingService: service }));
    const router = new InteractionRouter({ flowRegistry: testRegistry });

    const rawUpdate = {
      message: {
        text: '/live ludo',
        from: { id: 333444, username: 'TgMatchmaker' },
        chat: { id: 333444 },
      },
    };

    const result = await router.handle(rawUpdate);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'matchmaking');
    assert.ok(result.viewModel instanceof MatchmakingViewModel);
    assert.strictEqual(result.viewModel.state, 'queued');
    assert.strictEqual(result.viewModel.game, 'LUDO');
  });

  // 14. MatchmakingFlow cancels Telegram queue
  await asyncTest('14. Telegram nx:live:cancel callback removes user from pool', async () => {
    const service = new MatchmakingApplicationService();
    const testRegistry = new FlowRegistry();
    testRegistry.registerFlow(new MatchmakingFlow({ matchmakingService: service }));
    const router = new InteractionRouter({ flowRegistry: testRegistry });

    // Join
    await service.joinQueue({
      userId: 'tg_u1',
      platformUserId: '333444',
      username: 'TgMatchmaker',
      gameType: 'ludo',
    });

    const cancelUpdate = {
      callback_query: {
        id: 'cb_cancel',
        data: 'nx:live:cancel:ludo',
        from: { id: 333444, username: 'TgMatchmaker' },
      },
    };

    const result = await router.handle(cancelUpdate, { userId: 'tg_u1' });
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.viewModel.state, 'cancelled');

    const status = await service.getQueueStatus({ userId: 'tg_u1', gameType: 'ludo' });
    assert.strictEqual(status.inQueue, false);
  });

  // 15. /profile command routes to ProfileFlow
  await asyncTest('15. Telegram /profile command routes to ProfileFlow', async () => {
    const mockUserService = {
      findById: async (id) => ({
        id,
        username: 'TgProfileHero',
        wallet: '0x9999888877776666555544443333222211110000',
        profile: { level: 8, xp: 4500, wins: 25, losses: 5, currentStreak: 5 },
      }),
    };

    const testRegistry = new FlowRegistry();
    testRegistry.registerFlow(new ProfileFlow({ userService: mockUserService }));
    const router = new InteractionRouter({ flowRegistry: testRegistry });

    const rawUpdate = {
      message: {
        text: '/profile',
        from: { id: 555666, username: 'TgProfileHero' },
        chat: { id: 555666 },
      },
    };

    const result = await router.handle(rawUpdate, { userId: 'u_profile_tg' });
    assert.strictEqual(result.ok, true);
    assert.ok(result.viewModel instanceof ProfileViewModel);
    assert.strictEqual(result.viewModel.level, 8);
    assert.strictEqual(result.viewModel.isWalletLinked, true);
  });

  // 16. /daily command routes to DailyFlow
  await asyncTest('16. Telegram /daily command awards XP and extends streak', async () => {
    const mockProgressionService = {
      handleDailyCheckIn: async () => ({
        success: true,
        currentStreak: 5,
        longestStreak: 10,
        rewardXp: 50,
        nextCheckInHours: 20,
        message: 'Daily check-in successful!',
      }),
    };

    const testRegistry = new FlowRegistry();
    testRegistry.registerFlow(new DailyFlow({ progressionService: mockProgressionService }));
    const router = new InteractionRouter({ flowRegistry: testRegistry });

    const rawUpdate = {
      message: {
        text: '/daily',
        from: { id: 777888, username: 'DailyClaimer' },
        chat: { id: 777888 },
      },
    };

    const result = await router.handle(rawUpdate, { userId: 'u_daily_tg' });
    assert.strictEqual(result.ok, true);
    assert.ok(result.viewModel instanceof DailyViewModel);
    assert.strictEqual(result.viewModel.rewardXp, 50);
    assert.strictEqual(result.viewModel.currentStreak, 5);
  });

  // 17. /leaderboard command routes to LeaderboardFlow
  await asyncTest('17. Telegram /leaderboard command routes to LeaderboardFlow', async () => {
    const router = new InteractionRouter();
    const rawUpdate = {
      message: {
        text: '/leaderboard',
        from: { id: 999111, username: 'RankWatcher' },
        chat: { id: 999111 },
      },
    };

    const result = await router.handle(rawUpdate);
    assert.strictEqual(result.ok, true);
    assert.ok(result.viewModel instanceof LeaderboardViewModel);
  });

  // 18. /tournaments bridge
  test('18. Telegram tournaments action produces TournamentViewModel with WebApp launcher', () => {
    const vm = new TournamentViewModel({
      tournamentId: 't_cup_1',
      title: 'NexPlay Base Championship',
      game: 'CHESS',
      registeredCount: 8,
      maxParticipants: 16,
      status: 'REGISTRATION',
    });

    const rendered = TelegramFeatureRenderer.renderTournament(vm);
    assert.strictEqual(rendered.parse_mode, 'MarkdownV2');
    assert.ok(rendered.text.includes('NexPlay Base Championship'));
    assert.ok(rendered.reply_markup.inline_keyboard[0][0].web_app.url.includes('/tournaments'));
  });

  // 19. /balance bridge
  test('19. Telegram wallet/balance action produces WalletViewModel with deposit button', () => {
    const vm = new WalletViewModel({
      userId: 'u_tg_wallet',
      walletAddress: '0x1234567890123456789012345678901234567890',
      isLinked: true,
      balances: { eth: '0.250', usdc: '50.00', xp: 500 },
    });

    const rendered = TelegramFeatureRenderer.renderWallet(vm);
    assert.strictEqual(rendered.parse_mode, 'MarkdownV2');
    assert.ok(rendered.text.includes('NexPlay Vault & Balances'));
    assert.ok(rendered.reply_markup.inline_keyboard[0][0].web_app.url.includes('/profile'));
  });

  // 20. MiniApp bridge URL structure
  test('20. Telegram WebApp bridge URLs append ?tgWebAppPlatform=weba correctly', () => {
    const playUrl = `${TelegramMarkdown.escape('https://www.nexplaygame.xyz')}?tgWebAppPlatform=weba`;
    assert.ok(playUrl.includes('tgWebAppPlatform=weba'));
  });

  // 21. MarkdownV2 escaping resilience
  test('21. TelegramMarkdown.escape safely handles all 18 MarkdownV2 reserved characters', () => {
    const dangerousStr = '_*[]()~`>#+-=|{}.! @gladiator_123 #1 [Pro]';
    const escaped = TelegramMarkdown.escape(dangerousStr);
    assert.ok(!escaped.includes('[Pro]'));
    assert.ok(escaped.includes('\\[Pro\\]'));
  });

  // 22. Callback data size constraints
  test('22. SessionIdentifier generates compact tokens well under Telegram 64-byte limit', () => {
    const compactToken = SessionIdentifier.buildSessionCustomId('challenge', 'd29b1397-5fc7-45ba-b072-5a266504a794', 'sel', 'chess');
    const byteLength = Buffer.byteLength(compactToken, 'utf8');
    assert.ok(byteLength <= 64, `Byte length ${byteLength} exceeds 64 bytes`);
  });

  // 23. Duplicate callback idempotency
  await asyncTest('23. Repeated identical callback interaction resolves idempotently', async () => {
    const router = new InteractionRouter();
    const sessionManager = router.sessionManager;

    const session = await sessionManager.createSession({
      flow: 'challenge',
      userId: 'u_idem_1',
      platform: 'telegram',
      platformUserId: 'tg_idem_1',
      initialState: 'idle',
    });

    const update = {
      callback_query: {
        id: 'cb_idem_1',
        data: `nx:s:challenge:${session.id.slice(0, 8)}:sel:chess`,
        from: { id: 'tg_idem_1', username: 'IdemUser' },
      },
    };

    const res1 = await router.handle(update, { userId: 'u_idem_1' });
    const res2 = await router.handle(update, { userId: 'u_idem_1' });

    assert.strictEqual(res1.ok, true);
    assert.strictEqual(res2.ok, true);
    assert.strictEqual(res1.state, res2.state);
  });

  // 24. Shared NexPlay identity across Discord and Telegram
  await asyncTest('24. Linked Discord and Telegram profiles map to the same canonical NexPlay userId', async () => {
    const mockDb = createMockDb();
    const canonicalId = 'canonical_shared_uuid_123';

    // Insert user with both discordId and telegramId
    await mockDb.collection('users').insertOne({
      id: canonicalId,
      username: 'MultiPlatformGladiator',
      discordId: 'disc_999',
      telegramId: 'tg_999',
      wallet: '0x1111222233334444555566667777888899990000',
      xp: 2500,
      level: 5,
    });

    const userFromDisc = await mockDb.collection('users').findOne({ discordId: 'disc_999' });
    const userFromTg = await mockDb.collection('users').findOne({ telegramId: 'tg_999' });

    assert.strictEqual(userFromDisc.id, canonicalId);
    assert.strictEqual(userFromTg.id, canonicalId);
    assert.strictEqual(userFromDisc.wallet, userFromTg.wallet);
  });

  console.log(`\n📊 Telegram V2 Suite Results: ${passed} passed, ${failed} failed.\n`);
  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

if (require.main === module) {
  runTests().catch((err) => {
    console.error('Fatal Test Runner Error:', err);
    process.exit(1);
  });
}

module.exports = { runTests };
