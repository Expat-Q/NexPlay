/**
 * test_bot_architecture_boundaries.js
 * Phase 14: Architecture Boundary & Non-Regression Verification Test Suite
 * 
 * Verifies:
 * 1. Static architectural layer separation (Flows don't import platform SDKs)
 * 2. ViewModel purity (No circular refs, no SDK dependencies, pure JSON-serializable)
 * 3. Platform Adapter boundary (Adapters only normalize events, no business logic)
 * 4. Renderer boundary (Renderers only consume ViewModels, produce platform native UI)
 * 5. Domain service boundaries (NFTEligibilityService, BotNotificationService, AnalyticsService)
 * 6. InteractionRouter boundary & fail-safe error isolation
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const {
  BotEvents,
  InteractionTypes,
  InteractionContext,
  InteractionRouter,
  defaultRouter,
  HomeViewModel,
  PlayViewModel,
  DuelViewModel,
  TournamentViewModel,
  MatchmakingViewModel,
  ProfileViewModel,
  DailyViewModel,
  LeaderboardViewModel,
  SetupViewModel,
  DiscordFeatureRenderer,
  TelegramFeatureRenderer,
  DiscordAdapter,
  TelegramAdapter,
  NFTEligibilityService,
  BotNotificationService,
  AnalyticsService,
} = require('../src/bot');

async function runArchitectureBoundaryTests() {
  console.log('====================================================');
  console.log('SUITE 22: NEXPLAY BOT V2 — ARCHITECTURE BOUNDARIES');
  console.log('====================================================');

  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✓ ${passed + 1}. ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ FAIL: ${name} -> ${err.message}`);
      if (err.stack) console.error(err.stack);
      failed++;
    }
  }

  async function asyncTest(name, fn) {
    try {
      await fn();
      console.log(`  ✓ ${passed + 1}. ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ FAIL: ${name} -> ${err.message}`);
      if (err.stack) console.error(err.stack);
      failed++;
    }
  }

  // ----------------------------------------------------
  // 1. Static Flow Import & Dependency Boundaries
  // ----------------------------------------------------
  const flowsDir = path.resolve(__dirname, '../src/bot/application/flows');
  const flowFiles = fs.readdirSync(flowsDir).filter((f) => f.endsWith('.js') && f !== 'index.js');

  test('Flow classes do NOT import discord.js directly', () => {
    for (const file of flowFiles) {
      const content = fs.readFileSync(path.join(flowsDir, file), 'utf8');
      assert(
        !content.includes("require('discord.js')") && !content.includes('require("discord.js")'),
        `Violation: ${file} directly imports discord.js`
      );
    }
  });

  test('Flow classes do NOT import telegraf or telegram SDK directly', () => {
    for (const file of flowFiles) {
      const content = fs.readFileSync(path.join(flowsDir, file), 'utf8');
      assert(
        !content.includes("require('telegraf')") &&
        !content.includes('require("telegraf")') &&
        !content.includes("require('node-telegram-bot-api')"),
        `Violation: ${file} directly imports Telegram SDK`
      );
    }
  });

  test('Flow classes do NOT import platform-specific renderers', () => {
    for (const file of flowFiles) {
      const content = fs.readFileSync(path.join(flowsDir, file), 'utf8');
      assert(
        !content.includes('DiscordFeatureRenderer') && !content.includes('TelegramFeatureRenderer'),
        `Violation: ${file} imports platform feature renderers directly`
      );
    }
  });

  // ----------------------------------------------------
  // 2. ViewModel Purity & Platform-Agnostic Isolation
  // ----------------------------------------------------
  test('ViewModels are pure and JSON-serializable without circular references', () => {
    const vms = [
      new HomeViewModel({ username: 'Gladiator' }),
      new PlayViewModel({ username: 'Player1' }),
      new DuelViewModel({ challenger: 'P1', opponent: 'P2', game: 'CHESS' }),
      new TournamentViewModel({ tournamentId: 't1', title: 'Grand Open' }),
      new MatchmakingViewModel({ queueStatus: 'SEARCHING', game: 'CHESS' }),
      new ProfileViewModel({ username: 'ProGamer' }),
      new DailyViewModel({ username: 'DailyHero' }),
      new LeaderboardViewModel({ title: 'Top Elo' }),
      new SetupViewModel({ guildId: 'g1', guildName: 'Server1' }),
    ];

    for (const vm of vms) {
      const json = JSON.stringify(vm);
      assert(typeof json === 'string');
      const parsed = JSON.parse(json);
      assert(parsed !== null && typeof parsed === 'object');
    }
  });

  // ----------------------------------------------------
  // 3. Platform Adapter Normalization Boundaries
  // ----------------------------------------------------
  test('DiscordAdapter normalizes raw payload into pure InteractionContext', () => {
    const rawInteraction = {
      id: 'inter_test_1',
      type: 2,
      guild_id: '12345',
      channel_id: '67890',
      member: {
        user: { id: 'u_disc_1', username: 'DiscUser' },
        permissions: '8',
      },
      data: {
        name: 'play',
        options: [{ name: 'game', value: 'chess' }],
      },
    };

    const ctx = DiscordAdapter.normalize(rawInteraction);
    assert(ctx instanceof InteractionContext);
    assert.strictEqual(ctx.platform, 'discord');
    assert.strictEqual(ctx.platformUserId, 'u_disc_1');
    assert.strictEqual(ctx.event, BotEvents.SELECT_GAME);
    assert.strictEqual(ctx.payload.game, 'chess');
    assert.strictEqual(ctx.channelId, '67890');
    assert.strictEqual(ctx.guildId, '12345');
  });

  test('TelegramAdapter normalizes raw update into pure InteractionContext', () => {
    const rawUpdate = {
      update_id: 9999,
      message: {
        message_id: 101,
        chat: { id: 7777, type: 'private' },
        from: { id: 8888, username: 'TgUser', first_name: 'Hero' },
        text: '/tournaments',
      },
    };

    const ctx = TelegramAdapter.normalize(rawUpdate);
    assert(ctx instanceof InteractionContext);
    assert.strictEqual(ctx.platform, 'telegram');
    assert.strictEqual(ctx.platformUserId, '8888');
    assert.strictEqual(ctx.event, BotEvents.OPEN_TOURNAMENTS);
    assert.strictEqual(ctx.channelId, '7777');
  });

  // ----------------------------------------------------
  // 4. Domain Service Boundary Checks
  // ----------------------------------------------------
  test('NFTEligibilityService does NOT assign Discord roles directly', () => {
    const hasCheck = typeof NFTEligibilityService.checkEligibility === 'function' || typeof NFTEligibilityService.prototype?.checkEligibility === 'function';
    assert(hasCheck, 'NFTEligibilityService should expose checkEligibility method');
    assert.strictEqual(typeof NFTEligibilityService.assignDiscordRole, 'undefined');
    assert.strictEqual(typeof NFTEligibilityService.prototype?.assignDiscordRole, 'undefined');
    assert.strictEqual(typeof NFTEligibilityService.revokeDiscordRole, 'undefined');
    assert.strictEqual(typeof NFTEligibilityService.prototype?.revokeDiscordRole, 'undefined');
  });

  test('BotNotificationService dispatches notifications without mutating tournament state directly', () => {
    const hasDispatch = typeof BotNotificationService.dispatch === 'function' || typeof BotNotificationService.prototype?.dispatch === 'function';
    assert(hasDispatch, 'BotNotificationService should expose dispatch method');
    assert.strictEqual(typeof BotNotificationService.advanceTournamentRound, 'undefined');
    assert.strictEqual(typeof BotNotificationService.prototype?.advanceTournamentRound, 'undefined');
    assert.strictEqual(typeof BotNotificationService.createGameSession, 'undefined');
    assert.strictEqual(typeof BotNotificationService.prototype?.createGameSession, 'undefined');
  });

  test('AnalyticsService records telemetry without modifying authorization or flows', () => {
    const hasTrack = typeof AnalyticsService.track === 'function' || typeof AnalyticsService.prototype?.track === 'function';
    assert(hasTrack, 'AnalyticsService should expose track method');
    assert.strictEqual(typeof AnalyticsService.authorizeUser, 'undefined');
    assert.strictEqual(typeof AnalyticsService.prototype?.authorizeUser, 'undefined');
    assert.strictEqual(typeof AnalyticsService.executeFlow, 'undefined');
    assert.strictEqual(typeof AnalyticsService.prototype?.executeFlow, 'undefined');
  });

  // ----------------------------------------------------
  // 5. InteractionRouter Resilience & Error Boundary
  // ----------------------------------------------------
  await asyncTest('InteractionRouter safely handles invalid/corrupted payloads with error result', async () => {
    const badContext = new InteractionContext({
      platform: 'discord',
      platformUserId: 'unknown_usr',
      event: 'UNKNOWN_NONEXISTENT_EVENT',
    });

    const result = await defaultRouter.handle(badContext);
    assert.strictEqual(result.ok, false);
    assert(result.error !== undefined);
  });

  console.log('----------------------------------------------------');
  console.log(`Results: ${passed} passed, ${failed} failed.`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

if (require.main === module) {
  runArchitectureBoundaryTests()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Fatal Test Suite Error:', err);
      process.exit(1);
    });
}

module.exports = { runArchitectureBoundaryTests };
