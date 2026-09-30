/**
 * test_bot_home_v2.js
 * Comprehensive Unit and Integration Test Suite for NexPlay Bot V2 Phase 5:
 * NexPlay Home, Universal Navigation & First Production Flow.
 */
const assert = require('assert');
const {
  BotEvents,
  InteractionTypes,
  InteractionContext,
  HomeViewModel,
  HomeFlow,
  ApplicationResult,
  FlowRegistry,
  InteractionRouter,
  defaultRouter,
  DiscordAdapter,
  TelegramAdapter,
  DiscordFeatureRenderer,
  TelegramFeatureRenderer,
  GameViewModel,
  ProfileViewModel,
  TournamentViewModel,
  LeaderboardViewModel,
  DailyViewModel,
  WalletViewModel,
  DuelViewModel,
} = require('../src/bot');

async function runHomeTestSuite() {
  console.log('🏠 Starting Bot V2 NexPlay Home & Universal Navigation Unit Tests...\n');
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
  // 1. Home ViewModel Purity & Data Contracts
  // ==========================================
  console.log('--- 1. Home ViewModel Purity & Contracts ---');

  await test('HomeViewModel constructs with default values for unlinked/anonymous user', () => {
    const vm = new HomeViewModel({ username: 'Anonymous' });
    assert.strictEqual(vm.username, 'Anonymous');
    assert.strictEqual(vm.isLinked, false);
    assert.strictEqual(vm.level, 1);
    assert.strictEqual(vm.xp, 0);
    assert.strictEqual(vm.currentStreak, 0);
    assert.strictEqual(vm.canCheckInToday, true);
    assert(Array.isArray(vm.featuredGames));
    assert(Array.isArray(vm.actions));

    // Ensure pure serializability (no SDK / circular references)
    const json = JSON.stringify(vm);
    const parsed = JSON.parse(json);
    assert.strictEqual(parsed.username, 'Anonymous');
    assert.strictEqual(parsed.isLinked, false);
  });

  await test('HomeViewModel serializes linked user stats and Elo records', () => {
    const vm = new HomeViewModel({
      username: 'GrandmasterBase',
      isLinked: true,
      level: 12,
      xp: 4500,
      currentStreak: 7,
      canCheckInToday: false,
      elo: { chess: 1850, checkers: 1600, ludo: 1400 },
      featuredGames: [{ id: 'chess', title: 'Chess Masters', activePlayers: 120 }],
    });

    assert.strictEqual(vm.isLinked, true);
    assert.strictEqual(vm.level, 12);
    assert.strictEqual(vm.currentStreak, 7);
    assert.strictEqual(vm.canCheckInToday, false);
    assert.strictEqual(vm.elo.chess, 1850);
  });

  // ==========================================
  // 2. HomeFlow Execution & Resilience
  // ==========================================
  console.log('\n--- 2. HomeFlow Execution & Resilience ---');

  await test('HomeFlow handles normalized Discord context and returns ApplicationResult', async () => {
    const mockUserService = {
      findById: async (id) => ({
        id,
        username: 'BaseChampion',
        level: 5,
        xp: 1200,
        currentStreak: 3,
        profile: { lastCheckIn: new Date(Date.now() - 25 * 3600 * 1000) },
        elo: { chess: 1500, checkers: 1400, ludo: 1300 },
      }),
    };

    const flow = new HomeFlow({ userService: mockUserService });
    const ctx = new InteractionContext({
      platform: 'discord',
      userId: 'usr_champ_1',
      platformUserId: '123456789012345678',
      event: BotEvents.OPEN_HOME,
      metadata: { username: 'BaseChampion' },
    });

    const result = await flow.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'home');
    assert.strictEqual(result.state, 'idle');
    assert(result.viewModel instanceof HomeViewModel);
    assert.strictEqual(result.viewModel.username, 'BaseChampion');
    assert.strictEqual(result.viewModel.level, 5);
    assert.strictEqual(result.viewModel.canCheckInToday, true);
  });

  await test('HomeFlow recovers gracefully when database throws', async () => {
    const failingUserService = {
      findById: async () => {
        throw new Error('Database connection timed out');
      },
    };

    const flow = new HomeFlow({ userService: failingUserService });
    const ctx = new InteractionContext({
      platform: 'discord',
      userId: 'usr_fail_1',
      platformUserId: 'disc_fail_1',
      event: BotEvents.OPEN_HOME,
      metadata: { username: 'FallbackGladiator' },
    });

    const result = await flow.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'home');
    assert(result.viewModel instanceof HomeViewModel);
    assert.strictEqual(result.viewModel.username, 'FallbackGladiator');
    assert.strictEqual(result.viewModel.isLinked, false);
  });

  // ==========================================
  // 3. Discord Native Home Rendering
  // ==========================================
  console.log('\n--- 3. Discord Native Home Rendering ---');

  await test('DiscordFeatureRenderer renders valid Embed and ActionRows from HomeViewModel', () => {
    const vm = new HomeViewModel({
      username: 'DiscordWarrior',
      level: 4,
      xp: 850,
      currentStreak: 2,
      canCheckInToday: true,
      featuredGames: [
        { id: 'chess', title: 'Chess Masters', mode: 'Ranked', activePlayers: 100 },
        { id: 'ludo', title: 'Ludo Superstars', mode: 'Party', activePlayers: 150 },
      ],
    });

    const rendered = DiscordFeatureRenderer.renderHome(vm);
    assert(Array.isArray(rendered.embeds));
    assert.strictEqual(rendered.embeds.length, 1);
    const embed = rendered.embeds[0];

    assert(embed.title.includes('NexPlay Arcade Hub'));
    assert(embed.description.includes('DiscordWarrior'));
    assert(embed.description.includes('Level: `4`'));
    assert(embed.description.includes('XP: `850`'));

    // Check action rows & components
    assert(Array.isArray(rendered.components));
    assert(rendered.components.length >= 2);

    // Row 1: Select menu
    const row1 = rendered.components[0];
    assert.strictEqual(row1.type, 1);
    assert.strictEqual(row1.components[0].type, 3); // String Select Menu

    // Row 2: Action buttons (Claim Daily, My Stats, Tournaments)
    const row2 = rendered.components[1];
    assert.strictEqual(row2.type, 1);
    assert(row2.components.length >= 3);
    assert(row2.components[0].label.includes('Claim Daily'));
  });

  // ==========================================
  // 4. Telegram Native Home Rendering
  // ==========================================
  console.log('\n--- 4. Telegram Native Home Rendering ---');

  await test('TelegramFeatureRenderer renders MarkdownV2 and Inline Keyboard from HomeViewModel', () => {
    const vm = new HomeViewModel({
      username: 'TelegramKnight',
      level: 8,
      xp: 2400,
      currentStreak: 5,
      canCheckInToday: false,
    });

    const rendered = TelegramFeatureRenderer.renderHome(vm);
    assert(typeof rendered.text === 'string');
    assert.strictEqual(rendered.parse_mode, 'MarkdownV2');
    assert(rendered.text.includes('TelegramKnight'));
    assert(rendered.text.includes('8'));

    // Verify keyboard markup
    assert(rendered.reply_markup);
    assert(Array.isArray(rendered.reply_markup.inline_keyboard));
    const kb = rendered.reply_markup.inline_keyboard;
    assert(kb.length >= 3);

    // Row 1: WebApp button
    assert(kb[0][0].web_app && kb[0][0].web_app.url);

    // Row 2: Daily Checkin and Stats callbacks
    assert.strictEqual(kb[1][0].text, '✅ Daily Claimed');
    assert.strictEqual(kb[1][0].callback_data, 'nx:noop');
    assert.strictEqual(kb[1][1].text, '📊 My Stats');
  });

  // ==========================================
  // 5. Router Slash Command & Webhook Ingress
  // ==========================================
  console.log('\n--- 5. Router Slash Command & Webhook Ingress ---');

  await test('Slash command /play (no game option) routes to V2 HomeFlow', async () => {
    const rawSlash = {
      id: 'disc_play_home',
      type: 2,
      member: { user: { id: 'disc_user_1', username: 'PlayTester' } },
      data: { name: 'play' },
    };

    const result = await defaultRouter.handle(rawSlash);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'home');
    assert(result.viewModel instanceof HomeViewModel);
    assert.strictEqual(result.viewModel.username, 'PlayTester');
  });

  await test('Slash command /nexplay routes directly to V2 HomeFlow', async () => {
    const rawSlash = {
      id: 'disc_nexplay_cmd',
      type: 2,
      member: { user: { id: 'disc_user_2', username: 'NexPlayFan' } },
      data: { name: 'nexplay' },
    };

    const result = await defaultRouter.handle(rawSlash);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'home');
    assert(result.viewModel instanceof HomeViewModel);
    assert.strictEqual(result.viewModel.username, 'NexPlayFan');
  });

  await test('Slash command /play with game="chess" option routes to game select', async () => {
    const rawSlash = {
      id: 'disc_play_chess',
      type: 2,
      member: { user: { id: 'disc_user_3', username: 'ChessPro' } },
      data: {
        name: 'play',
        options: [{ name: 'game', value: 'chess' }],
      },
    };

    const result = await defaultRouter.handle(rawSlash);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'play');
    assert(result.viewModel instanceof GameViewModel);
    assert.strictEqual(result.viewModel.gameKey, 'chess');
  });

  await test('Telegram /start command routes to V2 HomeFlow', async () => {
    const rawTg = {
      update_id: 201,
      message: {
        message_id: 10,
        from: { id: 987654321, username: 'TelePilot' },
        chat: { id: 987654321, type: 'private' },
        text: '/start',
      },
    };

    const result = await defaultRouter.handle(rawTg);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.flow, 'home');
    assert(result.viewModel instanceof HomeViewModel);
    assert.strictEqual(result.viewModel.username, 'TelePilot');
  });

  // ==========================================
  // 6. Universal Navigation & Legacy Feature Bridges
  // ==========================================
  console.log('\n--- 6. Universal Navigation & Legacy Feature Bridges ---');

  await test('Navigation event HOME and REFRESH rebuild HomeViewModel', async () => {
    const homeCtx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_nav_user',
      event: BotEvents.HOME,
      metadata: { username: 'NavGladiator' },
    });

    const homeResult = await defaultRouter.handle(homeCtx);
    assert.strictEqual(homeResult.ok, true);
    assert.strictEqual(homeResult.flow, 'home');
    assert(homeResult.viewModel instanceof HomeViewModel);

    const refreshCtx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_nav_user',
      event: BotEvents.REFRESH,
      flow: 'home',
      metadata: { username: 'NavGladiator' },
    });

    const refreshResult = await defaultRouter.handle(refreshCtx);
    assert.strictEqual(refreshResult.ok, true);
    assert.strictEqual(refreshResult.flow, 'home');
    assert(refreshResult.viewModel instanceof HomeViewModel);
  });

  await test('Home action OPEN_PROFILE routes through compatibility bridge to ProfileViewModel', async () => {
    const ctx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_u_stats',
      event: BotEvents.OPEN_PROFILE,
      metadata: { username: 'StatsSeeker' },
    });

    const result = await defaultRouter.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert(result.viewModel instanceof ProfileViewModel);
    assert.strictEqual(result.viewModel.username, 'StatsSeeker');
  });

  await test('Home action OPEN_TOURNAMENTS routes through compatibility bridge to TournamentViewModel', async () => {
    const ctx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_u_tourn',
      event: BotEvents.OPEN_TOURNAMENTS,
      metadata: { username: 'BracketHero' },
    });

    const result = await defaultRouter.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert(result.viewModel instanceof TournamentViewModel);
    assert(result.viewModel.status === 'REGISTRATION_OPEN' || result.viewModel.status === 'OPEN');
  });

  await test('Home action OPEN_LEADERBOARD routes through compatibility bridge to LeaderboardViewModel', async () => {
    const ctx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_u_lb',
      event: BotEvents.OPEN_LEADERBOARD,
      metadata: { username: 'RankClimber' },
    });

    const result = await defaultRouter.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert(result.viewModel instanceof LeaderboardViewModel);
    assert.strictEqual(result.viewModel.scope, 'SERVER');
  });

  await test('Home action OPEN_WALLET routes through compatibility bridge to WalletViewModel', async () => {
    const ctx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_u_wallet',
      event: BotEvents.OPEN_WALLET,
      metadata: { username: 'CryptoPlayer' },
    });

    const result = await defaultRouter.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert(result.viewModel instanceof WalletViewModel);
    assert.strictEqual(result.viewModel.isLinked, true);
  });

  // ==========================================
  // 7. Cross-Platform Equivalence
  // ==========================================
  console.log('\n--- 7. Cross-Platform Equivalence ---');

  await test('Same application state produces consistent ViewModels while rendering platform-native outputs', async () => {
    const dPayload = {
      id: 'd_btn_home',
      type: 3,
      member: { user: { id: 'cross_u1', username: 'CrossGladiator' } },
      data: { custom_id: 'nx:nav:home', component_type: 2 },
    };

    const tPayload = {
      update_id: 301,
      callback_query: {
        id: 't_cb_home',
        from: { id: 'cross_u1', username: 'CrossGladiator' },
        data: 'nx:nav:home',
      },
    };

    const dRes = await defaultRouter.handle(dPayload);
    const tRes = await defaultRouter.handle(tPayload);

    assert.strictEqual(dRes.ok, true);
    assert.strictEqual(tRes.ok, true);
    assert.strictEqual(dRes.flow, tRes.flow);
    assert.strictEqual(dRes.viewModel.username, tRes.viewModel.username);
    assert.strictEqual(dRes.viewModel.level, tRes.viewModel.level);

    // Render presentations
    const dRender = DiscordFeatureRenderer.renderHome(dRes.viewModel);
    const tRender = TelegramFeatureRenderer.renderHome(tRes.viewModel);

    assert(dRender.embeds !== undefined); // Discord has embeds
    assert(tRender.text !== undefined); // Telegram has text Markdown
  });

  // ==========================================
  // Summary
  // ==========================================
  console.log('\n==========================================');
  console.log(`Phase 5 Home Tests Summary: ${passed} passed, ${failed} failed`);
  console.log('==========================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

if (require.main === module) {
  runHomeTestSuite()
    .then(() => {
      process.exit(0);
    })
    .catch((err) => {
      console.error('Fatal Test Suite Error:', err);
      process.exit(1);
    });
}

module.exports = { runHomeTestSuite };
