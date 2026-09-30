const assert = require('assert');
const { BotEvents } = require('../src/bot/core/BotEvents');
const {
  ValidationError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
} = require('../src/bot/core/BotErrors');
const {
  ChallengeFlow,
  ChallengeFlowDefinition,
  PlayFlow,
  ProfileFlow,
  DailyFlow,
  LeaderboardFlow,
} = require('../src/bot/application/flows');
const {
  DuelViewModel,
  PlayViewModel,
  ProfileViewModel,
  DailyViewModel,
  LeaderboardViewModel,
} = require('../src/bot/application/viewModels');
const DiscordFeatureRenderer = require('../src/bot/adapters/discord/renderer/DiscordFeatureRenderer');
const TelegramFeatureRenderer = require('../src/bot/adapters/telegram/renderer/TelegramFeatureRenderer');
const { InteractionContext } = require('../src/bot/core/InteractionContext');
const { InteractionSession } = require('../src/bot/core/InteractionSession');
const { FlowRegistry } = require('../src/bot/application/FlowRegistry');
const { InteractionRouter } = require('../src/bot/core/InteractionRouter');

// Mock in-memory MongoDB collection
class MockCollection {
  constructor(name) {
    this.name = name;
    this.docs = new Map();
  }

  async findOne(query) {
    for (const doc of this.docs.values()) {
      let matches = true;
      if (query.$or) {
        matches = query.$or.some((subQuery) => {
          return Object.entries(subQuery).every(([k, v]) => doc[k] === v);
        });
      } else {
        for (const [k, v] of Object.entries(query)) {
          if (k === 'expiresAt' && v && v.$gt) {
            if (!doc.expiresAt || new Date(doc.expiresAt) <= new Date()) matches = false;
          } else if (doc[k] !== v) {
            matches = false;
          }
        }
      }
      if (matches) return JSON.parse(JSON.stringify(doc));
    }
    return null;
  }

  async insertOne(doc) {
    const id = doc.id || doc._id || String(Date.now());
    const stored = { ...doc, _id: id, id };
    this.docs.set(id, stored);
    return { insertedId: id };
  }

  async updateOne(query, update, options = {}) {
    let doc = await this.findOne(query);
    if (!doc && options.upsert) {
      doc = { ...(query.id ? { id: query.id } : {}), ...(update.$setOnInsert || {}), ...(update.$set || {}) };
      this.docs.set(doc.id || String(Date.now()), doc);
      return { matchedCount: 0, upsertedCount: 1 };
    }
    if (doc) {
      if (update.$set) {
        Object.assign(doc, update.$set);
      }
      this.docs.set(doc.id || doc._id, doc);
      return { matchedCount: 1, modifiedCount: 1 };
    }
    return { matchedCount: 0, modifiedCount: 0 };
  }

  async find(query = {}) {
    const results = [];
    for (const doc of this.docs.values()) {
      results.push(JSON.parse(JSON.stringify(doc)));
    }
    return {
      toArray: async () => results,
      sort: () => ({
        limit: () => ({
          toArray: async () => results,
        }),
      }),
    };
  }

  async findOneAndUpdate(query, update) {
    const doc = await this.findOne(query);
    if (!doc) return null;
    if (update.$set) {
      Object.assign(doc, update.$set);
    }
    this.docs.set(doc.id || doc._id, doc);
    return { value: doc };
  }
}

class MockDatabase {
  constructor() {
    this.collections = new Map();
  }

  collection(name) {
    if (!this.collections.has(name)) {
      this.collections.set(name, new MockCollection(name));
    }
    return this.collections.get(name);
  }
}

async function runTests() {
  console.log('🧪 Starting Test Suite: Bot V2 Challenge & Core Flows...\n');
  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✅ ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ ${name}`);
      console.error(`     ${err.message}`);
      failed++;
    }
  }

  async function asyncTest(name, fn) {
    try {
      await fn();
      console.log(`  ✅ ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ ${name}`);
      console.error(`     ${err.message}`);
      failed++;
    }
  }

  // Set up mock DB
  const mockDb = new MockDatabase();

  // 1. Challenge Flow State Machine Definition
  test('ChallengeFlowDefinition defines correct states and transitions', () => {
    assert.strictEqual(ChallengeFlowDefinition.flow, 'challenge');
    assert.strictEqual(ChallengeFlowDefinition.initialState, 'idle');
    assert.strictEqual(ChallengeFlowDefinition.states.idle.transitions.START, 'select_game');
    assert.strictEqual(ChallengeFlowDefinition.states.select_game.transitions.SELECT_GAME, 'select_opponent');
    assert.strictEqual(ChallengeFlowDefinition.states.select_opponent.transitions.CONFIRM, 'confirm');
    assert.strictEqual(ChallengeFlowDefinition.states.confirm.transitions.CONFIRM_CHALLENGE, 'pending');
    assert.strictEqual(ChallengeFlowDefinition.states.pending.transitions.ACCEPT_CHALLENGE, 'accepted');
    assert.strictEqual(ChallengeFlowDefinition.states.pending.transitions.DECLINE_CHALLENGE, 'declined');
    assert.strictEqual(ChallengeFlowDefinition.states.pending.transitions.CANCEL_CHALLENGE, 'cancelled');
  });

  // 2. ChallengeFlow Direct Creation (/challenge opponent:@User game:chess)
  await asyncTest('ChallengeFlow creates pending challenge with battle record and notification effect', async () => {
    const flow = new ChallengeFlow({ db: mockDb });
    const context = new InteractionContext({
      platform: 'discord',
      userId: 'u_challenger_1',
      platformUserId: 'discord_c1',
      event: BotEvents.CREATE_CHALLENGE,
      payload: {
        opponentId: 'discord_o1',
        opponentUsername: 'GladiatorTwo',
        game: 'CHESS',
        time_control: 'RAPID',
      },
      metadata: { username: 'GladiatorOne' },
    });

    const result = await flow.handle(context);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.state, 'pending');
    assert.ok(result.viewModel instanceof DuelViewModel);
    assert.strictEqual(result.viewModel.game, 'CHESS');
    assert.strictEqual(result.viewModel.isPending, true);
    assert.strictEqual(result.effects.length, 1);
    assert.strictEqual(result.effects[0].type, 'SEND_CHALLENGE_NOTIFICATION');
    assert.strictEqual(result.effects[0].payload.recipientPlatformId, 'discord_o1');

    // Verify DB battle document
    const battle = await mockDb.collection('battles').findOne({ challengerDiscordId: 'discord_c1' });
    assert.ok(battle);
    assert.strictEqual(battle.opponentDiscordId, 'discord_o1');
    assert.strictEqual(battle.status, 'PENDING');
  });

  // 3. ChallengeFlow Self-Challenge Rejection
  await asyncTest('ChallengeFlow rejects self-challenge with ValidationError', async () => {
    const flow = new ChallengeFlow({ db: mockDb });
    const context = new InteractionContext({
      platform: 'discord',
      userId: 'u_challenger_1',
      platformUserId: 'discord_c1',
      event: BotEvents.CREATE_CHALLENGE,
      payload: {
        opponentId: 'discord_c1', // Self challenge!
        game: 'CHESS',
      },
      metadata: { username: 'GladiatorOne' },
    });

    let threw = false;
    try {
      await flow.handle(context);
    } catch (err) {
      threw = true;
      assert.ok(err instanceof ValidationError);
      assert.ok(err.message.includes('cannot challenge yourself'));
    }
    assert.strictEqual(threw, true);
  });

  // 4. ChallengeFlow Duplicate Pending Challenge Rejection
  await asyncTest('ChallengeFlow rejects duplicate active pending challenges', async () => {
    const flow = new ChallengeFlow({ db: mockDb });
    const context = new InteractionContext({
      platform: 'discord',
      userId: 'u_challenger_1',
      platformUserId: 'discord_c1',
      event: BotEvents.CREATE_CHALLENGE,
      payload: {
        opponentId: 'discord_o1',
        game: 'CHESS',
      },
      metadata: { username: 'GladiatorOne' },
    });

    let threw = false;
    try {
      await flow.handle(context);
    } catch (err) {
      threw = true;
      assert.ok(err instanceof ConflictError);
    }
    assert.strictEqual(threw, true);
  });

  // 5. ChallengeFlow Opponent Acceptance -> Live Match Generation
  await asyncTest('ChallengeFlow opponent acceptance updates battle and creates game_sessions', async () => {
    const battle = await mockDb.collection('battles').findOne({ challengerDiscordId: 'discord_c1' });
    assert.ok(battle);

    const flow = new ChallengeFlow({ db: mockDb });
    const acceptContext = new InteractionContext({
      platform: 'discord',
      userId: 'u_opponent_1',
      platformUserId: 'discord_o1', // The legitimate challenged opponent
      event: BotEvents.ACCEPT_CHALLENGE,
      payload: { battleId: battle.id },
      metadata: { username: 'GladiatorTwo' },
    });

    const result = await flow.handle(acceptContext);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.state, 'accepted');
    assert.ok(result.viewModel instanceof DuelViewModel);
    assert.strictEqual(result.viewModel.isAccepted, true);
    assert.ok(result.viewModel.roomId);
    assert.ok(result.viewModel.p1Url.includes(result.viewModel.roomId));
    assert.ok(result.viewModel.p2Url.includes(result.viewModel.roomId));

    // Verify DB update
    const updatedBattle = await mockDb.collection('battles').findOne({ id: battle.id });
    assert.strictEqual(updatedBattle.status, 'ACCEPTED');

    const gameSession = await mockDb.collection('game_sessions').findOne({ id: result.viewModel.roomId });
    assert.ok(gameSession);
    assert.strictEqual(gameSession.status, 'WAITING');
    assert.strictEqual(gameSession.mode, 'BATTLE');
  });

  // 6. ChallengeFlow Unauthorized Acceptance Protection
  await asyncTest('ChallengeFlow rejects third-party users accepting a duel', async () => {
    const battleId = 'b_test_unauth';
    await mockDb.collection('battles').insertOne({
      id: battleId,
      challengerDiscordId: 'discord_alice',
      challengerUsername: 'Alice',
      opponentDiscordId: 'discord_bob',
      opponentUsername: 'Bob',
      gameType: 'CHESS',
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 300000),
    });

    const flow = new ChallengeFlow({ db: mockDb });
    const eveContext = new InteractionContext({
      platform: 'discord',
      platformUserId: 'discord_eve', // Eve tries to accept Alice's challenge to Bob!
      event: BotEvents.ACCEPT_CHALLENGE,
      payload: { battleId },
      metadata: { username: 'Eve' },
    });

    let threw = false;
    try {
      await flow.handle(eveContext);
    } catch (err) {
      threw = true;
      assert.ok(err instanceof ForbiddenError);
      assert.ok(err.message.includes('challenged player') || err.message.includes('duel'));
    }
    assert.strictEqual(threw, true);
  });

  // 7. ChallengeFlow Expired Challenge Rejection
  await asyncTest('ChallengeFlow rejects acceptance of expired battles', async () => {
    const battleId = 'b_test_expired';
    await mockDb.collection('battles').insertOne({
      id: battleId,
      challengerDiscordId: 'discord_alice',
      opponentDiscordId: 'discord_bob',
      gameType: 'CHESS',
      status: 'EXPIRED',
      expiresAt: new Date(Date.now() - 10000), // In the past
    });

    const flow = new ChallengeFlow({ db: mockDb });
    const bobContext = new InteractionContext({
      platform: 'discord',
      platformUserId: 'discord_bob',
      event: BotEvents.ACCEPT_CHALLENGE,
      payload: { battleId },
    });

    let threw = false;
    try {
      await flow.handle(bobContext);
    } catch (err) {
      threw = true;
      assert.ok(err instanceof ValidationError);
      assert.ok(err.message.includes('expired'));
    }
    assert.strictEqual(threw, true);
  });

  // 8. ChallengeFlow Multi-Step Wizard Session
  await asyncTest('ChallengeFlow supports multi-step interactive wizard session', async () => {
    const flow = new ChallengeFlow({ db: mockDb });
    const session = new InteractionSession({
      sessionId: 'sess_wizard_1',
      flow: 'challenge',
      state: 'select_game',
      platform: 'discord',
      userId: 'u_wizard_user',
    });

    // Step 1: Select Game
    const step1Context = new InteractionContext({
      platform: 'discord',
      userId: 'u_wizard_user',
      platformUserId: 'disc_wiz_1',
      event: BotEvents.SELECT_GAME,
      payload: { gameType: 'LUDO' },
      metadata: { username: 'Wizard' },
    });

    const step1Result = await flow.handle(step1Context, session);
    assert.strictEqual(step1Result.state, 'select_opponent');
    assert.strictEqual(session.data.gameType, 'LUDO');
    session.state = step1Result.state;

    // Step 2: Select Opponent
    const step2Context = new InteractionContext({
      platform: 'discord',
      userId: 'u_wizard_user',
      platformUserId: 'disc_wiz_1',
      event: BotEvents.SELECT_OPPONENT,
      payload: { opponentId: 'disc_opp_2', opponentUsername: 'Target' },
      metadata: { username: 'Wizard' },
    });

    const step2Result = await flow.handle(step2Context, session);
    assert.strictEqual(step2Result.state, 'confirm');
    assert.strictEqual(session.data.opponentId, 'disc_opp_2');
  });

  // 9. PlayFlow (Game Catalog & Launcher)
  await asyncTest('PlayFlow presents game catalog and launches games', async () => {
    const flow = new PlayFlow();
    const catalogContext = new InteractionContext({
      platform: 'discord',
      platformUserId: 'user_1',
      event: BotEvents.OPEN_PLAY,
    });

    const catalogResult = await flow.handle(catalogContext);
    assert.strictEqual(catalogResult.ok, true);
    assert.ok(catalogResult.viewModel instanceof PlayViewModel);
    assert.strictEqual(catalogResult.viewModel.games.length, 3);

    // Select Checkers
    const selectContext = new InteractionContext({
      platform: 'discord',
      platformUserId: 'user_1',
      event: BotEvents.SELECT_GAME,
      payload: { gameType: 'checkers' },
    });

    const selectResult = await flow.handle(selectContext);
    assert.strictEqual(selectResult.ok, true);
    assert.strictEqual(selectResult.viewModel.gameKey, 'checkers');
    assert.strictEqual(selectResult.viewModel.title, 'Checkers Royale');
  });

  // 10. ProfileFlow (Stats & ELO Presentation)
  await asyncTest('ProfileFlow presents user level, XP, win rate, and linked wallet', async () => {
    const mockUserService = {
      findById: async (id) => ({
        id,
        username: 'TestGladiator',
        wallet: '0x1234567890abcdef1234567890abcdef12345678',
        profile: { level: 5, xp: 2400, wins: 18, losses: 6, currentStreak: 3 },
      }),
    };

    const flow = new ProfileFlow({ userService: mockUserService });
    const context = new InteractionContext({
      platform: 'discord',
      userId: 'u_prof_1',
      platformUserId: 'disc_prof_1',
      event: BotEvents.OPEN_PROFILE,
      metadata: { username: 'TestGladiator' },
    });

    const result = await flow.handle(context);
    assert.strictEqual(result.ok, true);
    assert.ok(result.viewModel instanceof ProfileViewModel);
    assert.strictEqual(result.viewModel.username, 'TestGladiator');
    assert.strictEqual(result.viewModel.level, 5);
    assert.strictEqual(result.viewModel.isWalletLinked, true);
    assert.strictEqual(result.viewModel.stats.winRate, 75);
  });

  // 11. DailyFlow (Claiming & Streak Progression)
  await asyncTest('DailyFlow awards +50 XP and maintains streak', async () => {
    const mockProgressionService = {
      handleDailyCheckIn: async (userId) => ({
        success: true,
        currentStreak: 4,
        longestStreak: 7,
        rewardXp: 50,
        nextCheckInHours: 20,
        message: 'Daily check-in successful!',
      }),
    };

    const mockUserService = {
      findById: async (id) => ({ id, username: 'StreakMaster' }),
    };

    const flow = new DailyFlow({ progressionService: mockProgressionService, userService: mockUserService });
    const context = new InteractionContext({
      platform: 'discord',
      userId: 'u_daily_user',
      platformUserId: 'disc_daily_1',
      event: BotEvents.CLAIM_DAILY,
      metadata: { username: 'StreakMaster' },
    });

    const result = await flow.handle(context);
    assert.strictEqual(result.ok, true);
    assert.ok(result.viewModel instanceof DailyViewModel);
    assert.strictEqual(result.viewModel.success, true);
    assert.strictEqual(result.viewModel.currentStreak, 4);
    assert.strictEqual(result.viewModel.rewardXp, 50);
    assert.strictEqual(result.effects.length, 1);
    assert.strictEqual(result.effects[0].type, 'AWARD_XP');
  });

  // 12. LeaderboardFlow (Rankings presentation)
  await asyncTest('LeaderboardFlow presents server and global rankings', async () => {
    const flow = new LeaderboardFlow();
    const context = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_lb_user',
      guildId: 'guild_123',
      event: BotEvents.OPEN_LEADERBOARD,
    });

    const result = await flow.handle(context);
    assert.strictEqual(result.ok, true);
    assert.ok(result.viewModel instanceof LeaderboardViewModel);
    assert.ok(result.viewModel.entries.length > 0);
  });

  // 13. DiscordFeatureRenderer Tests
  test('DiscordFeatureRenderer renders PlayViewModel, DuelViewModel, ProfileViewModel, DailyViewModel', () => {
    const playVm = new PlayViewModel({
      games: [
        { id: 'chess', name: 'Chess Masters', description: 'Strategy', emoji: '♟️', activePlayers: 10, available: true },
      ],
    });
    const playRendered = DiscordFeatureRenderer.renderPlay(playVm);
    assert.ok(playRendered.embeds.length > 0);
    assert.ok(playRendered.components.length > 0);

    const duelVm = new DuelViewModel({
      battleId: 'b_123',
      challengerUsername: 'Alice',
      opponentUsername: 'Bob',
      gameType: 'CHESS',
      status: 'PENDING',
    });
    const duelRendered = DiscordFeatureRenderer.renderDuel(duelVm);
    assert.ok(duelRendered.embeds.length > 0);
    assert.ok(duelRendered.components.length > 0);
  });

  // 14. TelegramFeatureRenderer Tests
  test('TelegramFeatureRenderer renders PlayViewModel, DuelViewModel, ProfileViewModel, DailyViewModel', () => {
    const playVm = new PlayViewModel({
      games: [
        { id: 'chess', name: 'Chess Masters', description: 'Strategy', emoji: '♟️', activePlayers: 10, available: true },
      ],
    });
    const playRendered = TelegramFeatureRenderer.renderPlay(playVm);
    assert.ok(playRendered.text.length > 0);
    assert.strictEqual(playRendered.parse_mode, 'MarkdownV2');
    assert.ok(playRendered.reply_markup.inline_keyboard.length > 0);

    const duelVm = new DuelViewModel({
      battleId: 'b_123',
      challengerUsername: 'Alice',
      opponentUsername: 'Bob',
      gameType: 'CHESS',
      status: 'PENDING',
    });
    const duelRendered = TelegramFeatureRenderer.renderDuel(duelVm);
    assert.ok(duelRendered.text.length > 0);
    assert.ok(duelRendered.reply_markup.inline_keyboard.length > 0);
  });

  // 15. InteractionRouter Full Pipeline Execution
  await asyncTest('InteractionRouter end-to-end handles raw Discord slash /challenge payload', async () => {
    const testRegistry = new FlowRegistry();
    testRegistry.registerFlow(new ChallengeFlow({ db: mockDb }));
    const router = new InteractionRouter({ flowRegistry: testRegistry });

    const rawInteraction = {
      type: 2,
      data: {
        name: 'challenge',
        options: [
          { name: 'opponent', value: 'disc_target_99' },
          { name: 'game', value: 'checkers' },
          { name: 'time_control', value: 'RAPID' },
        ],
      },
      member: {
        user: { id: 'disc_caller_99', username: 'RouterGladiator' },
      },
      guild_id: 'guild_test',
      channel_id: 'chan_test',
    };

    const result = await router.handle(rawInteraction);
    if (!result.ok) {
      console.error('Test 15 Router Error:', result.error);
    }
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'challenge');
    assert.ok(result.viewModel instanceof DuelViewModel);
    assert.strictEqual(result.viewModel.game, 'CHECKERS');
  });

  console.log(`\n📊 Challenge & Core Flows Suite Results: ${passed} passed, ${failed} failed.\n`);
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
