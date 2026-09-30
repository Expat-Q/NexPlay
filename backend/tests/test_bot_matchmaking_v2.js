const assert = require('assert');
const { InteractionContext } = require('../src/bot/core/InteractionContext');
const { BotEvents, InteractionTypes } = require('../src/bot/core/BotEvents');
const { InteractionRouter } = require('../src/bot/core/InteractionRouter');
const { FlowRegistry } = require('../src/bot/application/FlowRegistry');
const { MatchmakingFlow, MatchmakingFlowDefinition } = require('../src/bot/application/flows/MatchmakingFlow');
const { MatchmakingApplicationService } = require('../src/bot/application/services/MatchmakingApplicationService');
const MatchmakingViewModel = require('../src/bot/application/viewModels/MatchmakingViewModel');
const { DiscordFeatureRenderer } = require('../src/bot/adapters/discord/renderer/DiscordFeatureRenderer');
const { TelegramFeatureRenderer } = require('../src/bot/adapters/telegram/renderer/TelegramFeatureRenderer');
const { DiscordAdapter } = require('../src/bot/adapters/discord/DiscordAdapter');
const { TelegramAdapter } = require('../src/bot/adapters/telegram/TelegramAdapter');
const { ValidationError } = require('../src/bot/core/BotErrors');

/**
 * Mock In-Memory MongoDB Database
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
              if (typeof v === 'object' && v !== null && v.$gt) {
                return item[k] > v.$gt;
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
            item = { ...(update.$set || {}), ...(update.$setOnInsert || {}) };
            col.push(item);
            return { matchedCount: 0, upsertedCount: 1 };
          }
          if (item && update.$set) {
            Object.assign(item, update.$set);
            return { matchedCount: 1, modifiedCount: 1 };
          }
          return { matchedCount: 0, modifiedCount: 0 };
        },
        find: (query) => ({
          toArray: async () => col,
        }),
      };
    },
  };
}

async function runTests() {
  console.log('🧪 Starting Test Suite: Bot V2 Live Matchmaking...\n');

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

  // 1. MatchmakingFlowDefinition states
  test('1. MatchmakingFlowDefinition defines expected states and transitions', () => {
    assert.strictEqual(MatchmakingFlowDefinition.name, 'matchmaking');
    assert.strictEqual(MatchmakingFlowDefinition.initialState, 'idle');
    assert.ok(MatchmakingFlowDefinition.states.idle);
    assert.ok(MatchmakingFlowDefinition.states.select_game);
    assert.ok(MatchmakingFlowDefinition.states.queued);
    assert.ok(MatchmakingFlowDefinition.states.matched);
    assert.ok(MatchmakingFlowDefinition.states.cancelled);
    assert.ok(MatchmakingFlowDefinition.states.expired);
  });

  // 2. Start matchmaking / Select game prompt
  await asyncTest('2. MatchmakingFlow presents game selection menu when no game is specified', async () => {
    const service = new MatchmakingApplicationService();
    const flow = new MatchmakingFlow({ matchmakingService: service });
    const context = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_user_1',
      event: BotEvents.OPEN_LIVE,
    });

    const result = await flow.handle(context);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.state, 'select_game');
    assert.ok(result.viewModel instanceof MatchmakingViewModel);
    assert.strictEqual(result.viewModel.state, 'select_game');
  });

  // 3. Invalid game rejected
  await asyncTest('3. MatchmakingFlow rejects invalid game with ValidationError', async () => {
    const service = new MatchmakingApplicationService();
    const flow = new MatchmakingFlow({ matchmakingService: service });
    const context = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_user_1',
      event: BotEvents.START_MATCHMAKING,
      payload: { gameType: 'fortnite' },
    });

    await assert.rejects(async () => {
      await flow.handle(context);
    }, ValidationError);
  });

  // 4. Join Queue
  await asyncTest('4. MatchmakingFlow enqueues single player into live pool', async () => {
    const service = new MatchmakingApplicationService();
    const flow = new MatchmakingFlow({ matchmakingService: service });
    const context = new InteractionContext({
      platform: 'discord',
      userId: 'u_p1',
      platformUserId: 'disc_p1',
      event: BotEvents.START_MATCHMAKING,
      payload: { gameType: 'chess' },
      metadata: { username: 'ChessChamp' },
    });

    const result = await flow.handle(context);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.state, 'queued');
    assert.strictEqual(result.viewModel.isQueued, true);
    assert.strictEqual(result.viewModel.game, 'CHESS');
    assert.strictEqual(result.viewModel.queuePosition, 1);
  });

  // 5. Duplicate queue prevented
  await asyncTest('5. Duplicate queue join is idempotent and retains queue state', async () => {
    const service = new MatchmakingApplicationService();
    const flow = new MatchmakingFlow({ matchmakingService: service });
    const context = new InteractionContext({
      platform: 'discord',
      userId: 'u_p1',
      platformUserId: 'disc_p1',
      event: BotEvents.START_MATCHMAKING,
      payload: { gameType: 'chess' },
      metadata: { username: 'ChessChamp' },
    });

    // First join
    await flow.handle(context);

    // Second join (double-click)
    const secondResult = await flow.handle(context);
    assert.strictEqual(secondResult.ok, true);
    assert.strictEqual(secondResult.state, 'queued');
    assert.ok(secondResult.viewModel.message.includes('already in the CHESS matchmaking queue'));
  });

  // 6. Queue state reconstruction & Refresh
  await asyncTest('6. MatchmakingFlow refreshes active queue status cleanly', async () => {
    const service = new MatchmakingApplicationService();
    const flow = new MatchmakingFlow({ matchmakingService: service });

    // Join
    await service.joinQueue({
      userId: 'u_p1',
      platformUserId: 'disc_p1',
      username: 'ChessChamp',
      gameType: 'chess',
    });

    const refreshContext = new InteractionContext({
      platform: 'discord',
      userId: 'u_p1',
      platformUserId: 'disc_p1',
      event: BotEvents.REFRESH_QUEUE,
      payload: { gameType: 'chess' },
    });

    const refreshResult = await flow.handle(refreshContext);
    assert.strictEqual(refreshResult.ok, true);
    assert.strictEqual(refreshResult.state, 'queued');
    assert.strictEqual(refreshResult.viewModel.queuePosition, 1);
  });

  // 7. Cancel queue
  await asyncTest('7. MatchmakingFlow cancels queue and removes user from live pool', async () => {
    const service = new MatchmakingApplicationService();
    const flow = new MatchmakingFlow({ matchmakingService: service });

    // Join
    await service.joinQueue({
      userId: 'u_p1',
      platformUserId: 'disc_p1',
      username: 'ChessChamp',
      gameType: 'chess',
    });

    const cancelContext = new InteractionContext({
      platform: 'discord',
      userId: 'u_p1',
      platformUserId: 'disc_p1',
      event: BotEvents.CANCEL_QUEUE,
      payload: { gameType: 'chess' },
    });

    const cancelResult = await flow.handle(cancelContext);
    assert.strictEqual(cancelResult.ok, true);
    assert.strictEqual(cancelResult.state, 'cancelled');

    // Verify queue is now empty
    const status = await service.getQueueStatus({ userId: 'u_p1', gameType: 'chess' });
    assert.strictEqual(status.inQueue, false);
  });

  // 8. Match found & Battle + Game Session Creation
  await asyncTest('8. Matchmaking pairs two gladiators, creates MongoDB battle and game_session', async () => {
    const mockDb = createMockDb();
    const service = new MatchmakingApplicationService({ db: mockDb });
    const flow = new MatchmakingFlow({ matchmakingService: service });

    // Player 1 joins
    const p1Context = new InteractionContext({
      platform: 'discord',
      userId: 'u_p1',
      platformUserId: 'disc_p1',
      event: BotEvents.START_MATCHMAKING,
      payload: { gameType: 'chess' },
      metadata: { username: 'Magnus' },
    });
    const p1Result = await flow.handle(p1Context);
    assert.strictEqual(p1Result.state, 'queued');

    // Player 2 joins same queue
    const p2Context = new InteractionContext({
      platform: 'discord',
      userId: 'u_p2',
      platformUserId: 'disc_p2',
      event: BotEvents.START_MATCHMAKING,
      payload: { gameType: 'chess' },
      metadata: { username: 'Hikaru' },
    });
    const p2Result = await flow.handle(p2Context);

    assert.strictEqual(p2Result.ok, true);
    assert.strictEqual(p2Result.state, 'matched');
    assert.strictEqual(p2Result.viewModel.isMatched, true);
    assert.strictEqual(p2Result.viewModel.opponent.username, 'Magnus');
    assert.ok(p2Result.viewModel.matchUrl.includes('mode=live'));
    assert.ok(p2Result.viewModel.battle.roomId);

    // Verify MongoDB documents
    assert.strictEqual(mockDb._store.battles.length, 1);
    const battle = mockDb._store.battles[0];
    assert.strictEqual(battle.status, 'ACCEPTED');
    assert.strictEqual(battle.gameType, 'CHESS');
    assert.strictEqual(battle.challengerUsername, 'Hikaru');
    assert.strictEqual(battle.opponentUsername, 'Magnus');

    assert.strictEqual(mockDb._store.game_sessions.length, 1);
    const gameSession = mockDb._store.game_sessions[0];
    assert.strictEqual(gameSession.status, 'WAITING');
    assert.strictEqual(gameSession.mode, 'RANKED');
    assert.strictEqual(gameSession.battleId, battle.id);

    // Verify Side-Effects notification emitted for Player 1
    assert.strictEqual(p2Result.effects.length, 1);
    assert.strictEqual(p2Result.effects[0].type, 'SEND_MATCH_FOUND_NOTIFICATION');
    assert.strictEqual(p2Result.effects[0].payload.recipientPlatformId, 'disc_p1');
  });

  // 9. Matchmaking across Discord and Telegram
  await asyncTest('9. Discord player can match against Telegram player in unified NexPlay pool', async () => {
    const mockDb = createMockDb();
    const service = new MatchmakingApplicationService({ db: mockDb });
    const flow = new MatchmakingFlow({ matchmakingService: service });

    // Discord Player queues for Ludo
    await flow.handle(new InteractionContext({
      platform: 'discord',
      userId: 'u_disc_user',
      platformUserId: 'disc_123',
      event: BotEvents.START_MATCHMAKING,
      payload: { gameType: 'ludo' },
      metadata: { username: 'DiscordLudoKing' },
    }));

    // Telegram Player queues for Ludo
    const tgResult = await flow.handle(new InteractionContext({
      platform: 'telegram',
      userId: 'u_tg_user',
      platformUserId: 'tg_456',
      event: BotEvents.START_MATCHMAKING,
      payload: { gameType: 'ludo' },
      metadata: { username: 'TelegramLudoQueen' },
    }));

    assert.strictEqual(tgResult.ok, true);
    assert.strictEqual(tgResult.state, 'matched');
    assert.strictEqual(tgResult.viewModel.opponent.username, 'DiscordLudoKing');
    assert.strictEqual(tgResult.viewModel.opponent.platform, 'discord');

    const battle = mockDb._store.battles[0];
    assert.strictEqual(battle.gameType, 'LUDO');
    assert.strictEqual(battle.opponentDiscordId, 'disc_123');
    assert.strictEqual(battle.challengerTelegramId, 'tg_456');
  });

  // 10. Queue Expiration TTL
  await asyncTest('10. Matchmaking service purges entries older than 2 minutes', async () => {
    const service = new MatchmakingApplicationService();
    // Simulate entry queued 3 minutes ago
    service.queues.set('chess', [
      {
        userId: 'u_stale',
        platformUserId: 'disc_stale',
        username: 'StaleGladiator',
        joinedAt: Date.now() - 180000,
      },
    ]);

    const status = await service.getQueueStatus({ userId: 'u_stale', gameType: 'chess' });
    assert.strictEqual(status.inQueue, false);
    assert.strictEqual(service.queues.get('chess').length, 0);
  });

  // 11. DiscordFeatureRenderer renders MatchmakingViewModel
  test('11. DiscordFeatureRenderer renders all matchmaking states (queued, matched, select_game, cancelled)', () => {
    // Select Game
    const selectVm = new MatchmakingViewModel({ state: 'select_game', game: 'CHESS' });
    const selectRendered = DiscordFeatureRenderer.renderMatchmaking(selectVm);
    assert.ok(selectRendered.embeds.length > 0);
    assert.ok(selectRendered.components.length > 0);

    // Queued
    const queuedVm = new MatchmakingViewModel({ state: 'queued', game: 'CHECKERS', queuePosition: 2 });
    const queuedRendered = DiscordFeatureRenderer.renderMatchmaking(queuedVm);
    assert.ok(queuedRendered.embeds[0].title.includes('Searching for CHECKERS'));
    assert.ok(queuedRendered.components.length > 0);

    // Matched
    const matchedVm = new MatchmakingViewModel({
      state: 'matched',
      game: 'LUDO',
      opponent: { username: 'Rival' },
      battle: { roomId: 'ludo-12345678' },
      matchUrl: 'https://nexplaygame.xyz/game/ludo/play?mode=live&matchId=ludo-12345678',
    });
    const matchedRendered = DiscordFeatureRenderer.renderMatchmaking(matchedVm);
    assert.ok(matchedRendered.embeds[0].title.includes('Live Match Found'));
    assert.ok(matchedRendered.components[0].components[0].url.includes('matchId=ludo-12345678'));

    // Cancelled
    const cancelVm = new MatchmakingViewModel({ state: 'cancelled', game: 'CHESS' });
    const cancelRendered = DiscordFeatureRenderer.renderMatchmaking(cancelVm);
    assert.ok(cancelRendered.embeds[0].title.includes('Matchmaking Cancelled'));
  });

  // 12. TelegramFeatureRenderer renders MatchmakingViewModel
  test('12. TelegramFeatureRenderer renders all matchmaking states in MarkdownV2', () => {
    // Queued
    const queuedVm = new MatchmakingViewModel({ state: 'queued', game: 'CHESS', queuePosition: 1 });
    const queuedRendered = TelegramFeatureRenderer.renderMatchmaking(queuedVm);
    assert.strictEqual(queuedRendered.parse_mode, 'MarkdownV2');
    assert.ok(queuedRendered.text.includes('Searching for CHESS Opponent'));
    assert.ok(queuedRendered.reply_markup.inline_keyboard.length > 0);

    // Matched
    const matchedVm = new MatchmakingViewModel({
      state: 'matched',
      game: 'CHESS',
      opponent: { username: 'Rival' },
      battle: { roomId: 'chess-abcdef12' },
    });
    const matchedRendered = TelegramFeatureRenderer.renderMatchmaking(matchedVm);
    assert.ok(matchedRendered.text.includes('MATCH FOUND'));
    assert.ok(matchedRendered.reply_markup.inline_keyboard.length > 0);
  });

  // 13. DiscordAdapter normalizes /live and custom IDs
  test('13. DiscordAdapter normalizes slash /live and custom buttons', () => {
    const rawSlash = {
      type: 2,
      data: {
        name: 'live',
        options: [{ name: 'game', value: 'checkers' }],
      },
      member: { user: { id: 'disc_caller_1', username: 'LivePlayer' } },
    };
    const slashCtx = DiscordAdapter.normalize(rawSlash);
    assert.strictEqual(slashCtx.flow, 'matchmaking');
    assert.strictEqual(slashCtx.event, BotEvents.START_MATCHMAKING);
    assert.strictEqual(slashCtx.payload.gameType, 'checkers');

    const rawButton = {
      type: 3,
      data: { custom_id: 'act:matchmaking:cancel:checkers' },
      member: { user: { id: 'disc_caller_1', username: 'LivePlayer' } },
    };
    const btnCtx = DiscordAdapter.normalize(rawButton);
    assert.strictEqual(btnCtx.flow, 'matchmaking');
    assert.strictEqual(btnCtx.event, BotEvents.CANCEL_QUEUE);
    assert.strictEqual(btnCtx.payload.gameType, 'checkers');
  });

  // 14. TelegramAdapter normalizes /live and callback queries
  test('14. TelegramAdapter normalizes /live text command and nx:live callbacks', () => {
    const rawCmd = {
      message: {
        text: '/live ludo',
        from: { id: 888888, username: 'TgLiveUser' },
        chat: { id: 888888 },
      },
    };
    const cmdCtx = TelegramAdapter.normalize(rawCmd);
    assert.strictEqual(cmdCtx.flow, 'matchmaking');
    assert.strictEqual(cmdCtx.event, BotEvents.START_MATCHMAKING);
    assert.strictEqual(cmdCtx.payload.gameType, 'ludo');

    const rawCallback = {
      callback_query: {
        id: 'cb_123',
        data: 'nx:live:cancel:ludo',
        from: { id: 888888, username: 'TgLiveUser' },
        message: { chat: { id: 888888 }, message_id: 42 },
      },
    };
    const cbCtx = TelegramAdapter.normalize(rawCallback);
    assert.strictEqual(cbCtx.flow, 'matchmaking');
    assert.strictEqual(cbCtx.event, BotEvents.CANCEL_QUEUE);
    assert.strictEqual(cbCtx.payload.gameType, 'ludo');
  });

  // 15. InteractionRouter end-to-end handles live matchmaking
  await asyncTest('15. InteractionRouter end-to-end handles raw Discord slash /live payload', async () => {
    const testRegistry = new FlowRegistry();
    const service = new MatchmakingApplicationService();
    testRegistry.registerFlow(new MatchmakingFlow({ matchmakingService: service }));
    const router = new InteractionRouter({ flowRegistry: testRegistry });

    const rawInteraction = {
      type: 2,
      data: {
        name: 'live',
        options: [{ name: 'game', value: 'chess' }],
      },
      member: { user: { id: 'disc_router_user', username: 'RouterPlayer' } },
      guild_id: 'guild_test',
      channel_id: 'chan_test',
    };

    const result = await router.handle(rawInteraction);
    if (!result.ok) {
      console.error('Test 15 Router Error:', result.error);
    }
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'matchmaking');
    assert.ok(result.viewModel instanceof MatchmakingViewModel);
    assert.strictEqual(result.viewModel.state, 'queued');
    assert.strictEqual(result.viewModel.game, 'CHESS');
  });

  // 16. Session vs Queue state separation
  await asyncTest('16. Session UI state is strictly separated from canonical MatchmakingService queue', async () => {
    const service = new MatchmakingApplicationService();
    const flow = new MatchmakingFlow({ matchmakingService: service });

    const mockSession = {
      id: 'sess_123',
      state: 'idle',
      data: {},
    };

    const context = new InteractionContext({
      platform: 'discord',
      userId: 'u_sep_user',
      platformUserId: 'disc_sep',
      event: BotEvents.START_MATCHMAKING,
      payload: { gameType: 'checkers' },
      metadata: { username: 'SeparationGladiator' },
    });

    await flow.handle(context, mockSession);
    assert.strictEqual(mockSession.state, 'queued');
    assert.strictEqual(mockSession.data.gameType, 'CHECKERS');

    // Verify service holds the actual queue entry
    const qStatus = await service.getQueueStatus({ userId: 'u_sep_user', gameType: 'checkers' });
    assert.strictEqual(qStatus.inQueue, true);
  });

  // 17. Server/Guild metadata preservation
  await asyncTest('17. Server/Guild and channel metadata are preserved across matched battle record', async () => {
    const mockDb = createMockDb();
    const service = new MatchmakingApplicationService({ db: mockDb });

    await service.joinQueue({
      userId: 'u_g1',
      platformUserId: 'disc_g1',
      username: 'GuildP1',
      platform: 'discord',
      guildId: 'guild_alpha',
      channelId: 'chan_alpha',
      gameType: 'ludo',
    });

    const matchRes = await service.joinQueue({
      userId: 'u_g2',
      platformUserId: 'disc_g2',
      username: 'GuildP2',
      platform: 'discord',
      guildId: 'guild_alpha',
      channelId: 'chan_alpha',
      gameType: 'ludo',
    });

    assert.strictEqual(matchRes.matched, true);
    const battle = mockDb._store.battles[0];
    assert.strictEqual(battle.guildId, 'guild_alpha');
    assert.strictEqual(battle.channelId, 'chan_alpha');
  });

  // 18. Concurrent double-click idempotency
  await asyncTest('18. Concurrent join requests from same user resolve idempotently with single queue entry', async () => {
    const service = new MatchmakingApplicationService();

    const [res1, res2] = await Promise.all([
      service.joinQueue({
        userId: 'u_concurrent_user',
        platformUserId: 'disc_concurrent',
        username: 'SpeedyGladiator',
        gameType: 'chess',
      }),
      service.joinQueue({
        userId: 'u_concurrent_user',
        platformUserId: 'disc_concurrent',
        username: 'SpeedyGladiator',
        gameType: 'chess',
      }),
    ]);

    assert.ok(res1.alreadyQueued || res2.alreadyQueued);
    assert.strictEqual(service.queues.get('chess').length, 1);
  });

  console.log(`\n📊 Matchmaking V2 Suite Results: ${passed} passed, ${failed} failed.\n`);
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
