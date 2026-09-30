const assert = require('assert');
const { TournamentFlow, TournamentFlowDefinition } = require('../src/bot/application/flows/TournamentFlow');
const TournamentViewModel = require('../src/bot/application/viewModels/TournamentViewModel');
const DiscordFeatureRenderer = require('../src/bot/adapters/discord/renderer/DiscordFeatureRenderer');
const TelegramFeatureRenderer = require('../src/bot/adapters/telegram/renderer/TelegramFeatureRenderer');
const { TelegramAdapter } = require('../src/bot/adapters/telegram/TelegramAdapter');
const { DiscordAdapter } = require('../src/bot/adapters/discord/DiscordAdapter');
const { BotEvents } = require('../src/bot/core/BotEvents');
const { InteractionContext } = require('../src/bot/core/InteractionContext');

console.log('====================================================');
console.log('  TEST SUITE 18: BOT TOURNAMENT V2 (PHASE 10)');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function runTest(testName, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✅ [PASS] ${testName}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ [FAIL] ${testName}`);
    console.error(`     Error: ${err.message}\n${err.stack}`);
  }
}

async function runAsyncTest(testName, fn) {
  totalTests++;
  try {
    await fn();
    console.log(`  ✅ [PASS] ${testName}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ [FAIL] ${testName}`);
    console.error(`     Error: ${err.message}\n${err.stack}`);
  }
}

async function runAll() {
  // 1. TournamentViewModel Contract
  runTest('TournamentViewModel maintains correct data contract and view states', () => {
    const vm = new TournamentViewModel({
      viewState: 'details',
      tournamentId: 'tourn_123',
      title: 'NexPlay Grand Prix #1',
      game: 'CHESS',
      format: 'SINGLE_ELIMINATION',
      status: 'REGISTRATION_OPEN',
      maxPlayers: 16,
      entryFee: 10,
      prizePool: '160 USDC',
      participants: [{ userId: 'u_1', username: 'Gladiator1' }],
      user: { isParticipant: false, canJoin: true, canLeave: false },
    });

    assert.strictEqual(vm.type, 'tournament');
    assert.strictEqual(vm.viewState, 'details');
    assert.strictEqual(vm.tournament.id, 'tourn_123');
    assert.strictEqual(vm.tournament.title, 'NexPlay Grand Prix #1');
    assert.strictEqual(vm.tournament.game, 'CHESS');
    assert.strictEqual(vm.tournament.participantCount, 1);
    assert.strictEqual(vm.user.canJoin, true);
    assert.strictEqual(vm.user.isParticipant, false);
    assert.strictEqual(vm.isFull, false);
    assert.strictEqual(vm.isOpen, true);
  });

  // 2. TournamentFlowDefinition State Machine
  runTest('TournamentFlowDefinition has expected states and transitions', () => {
    assert.strictEqual(TournamentFlowDefinition.name, 'tournament');
    assert.ok(TournamentFlowDefinition.states.idle);
    assert.ok(TournamentFlowDefinition.states.browse);
    assert.ok(TournamentFlowDefinition.states.view_details);
    assert.ok(TournamentFlowDefinition.states.bracket);
    assert.ok(TournamentFlowDefinition.states.create);
    assert.ok(TournamentFlowDefinition.states.configure);
    assert.ok(TournamentFlowDefinition.states.confirm_create);
    assert.ok(TournamentFlowDefinition.states.joined);
  });

  // Mock Database Setup
  const mockTournaments = [
    {
      id: 'tr_alpha',
      name: 'Alpha Chess Arena',
      gameType: 'CHESS',
      status: 'REGISTRATION_OPEN',
      maxPlayers: 4,
      entryFee: 5,
      prizePool: '20 USDC',
      discordServerId: 'guild_1',
      gating: { nftRequired: false },
      createdAt: new Date(),
    },
    {
      id: 'tr_beta',
      name: 'Beta Checkers Championship',
      gameType: 'CHECKERS',
      status: 'IN_PROGRESS',
      maxPlayers: 8,
      entryFee: 0,
      prizePool: '500 XP',
      currentRound: 1,
      createdAt: new Date(),
    },
  ];

  const mockParticipants = [
    { tournamentId: 'tr_alpha', userId: 'u_p1', username: 'PlayerOne', registeredAt: new Date() },
    { tournamentId: 'tr_alpha', userId: 'u_p2', username: 'PlayerTwo', registeredAt: new Date() },
  ];

  const mockMatches = [
    {
      id: 'm_1_1',
      tournamentId: 'tr_beta',
      round: 1,
      matchNumber: 1,
      playerOne: { id: 'u_1', username: 'Alice' },
      playerTwo: { id: 'u_2', username: 'Bob' },
      winner: null,
      status: 'IN_PROGRESS',
    },
    {
      id: 'm_1_2',
      tournamentId: 'tr_beta',
      round: 1,
      matchNumber: 2,
      playerOne: { id: 'u_3', username: 'Charlie' },
      playerTwo: { id: 'u_4', username: 'Dave' },
      winner: 'u_3',
      status: 'COMPLETED',
    },
  ];

  const mockDb = {
    collection: (col) => {
      if (col === 'tournaments') {
        return {
          find: (q = {}) => ({
            sort: () => ({
              limit: () => ({
                toArray: async () => mockTournaments,
              }),
            }),
          }),
          findOne: async (q) => {
            const id = q.id || q.$or?.[0]?.id || q.$or?.[1]?.slug;
            return mockTournaments.find((t) => t.id === id || t.slug === id) || null;
          },
          updateOne: async (q, update) => {
            const t = mockTournaments.find((x) => x.id === q.id);
            if (t && update.$set) {
              Object.assign(t, update.$set);
            }
            return { modifiedCount: 1 };
          },
          insertOne: async (doc) => {
            mockTournaments.push(doc);
            return { insertedId: doc.id };
          },
        };
      }
      if (col === 'tournament_participants') {
        return {
          find: (q) => ({
            toArray: async () => mockParticipants.filter((p) => !q.tournamentId || p.tournamentId === q.tournamentId),
          }),
          findOne: async (q) => mockParticipants.find((p) => p.tournamentId === q.tournamentId && p.userId === q.userId) || null,
          deleteOne: async (q) => {
            const idx = mockParticipants.findIndex((p) => p.tournamentId === q.tournamentId && p.userId === q.userId);
            if (idx >= 0) mockParticipants.splice(idx, 1);
            return { deletedCount: idx >= 0 ? 1 : 0 };
          },
        };
      }
      if (col === 'tournament_matches') {
        return {
          find: (q) => ({
            toArray: async () => mockMatches.filter((m) => m.tournamentId === q.tournamentId),
          }),
          insertMany: async (docs) => {
            mockMatches.push(...docs);
            return { insertedCount: docs.length };
          },
        };
      }
      return { findOne: async () => null, find: () => ({ toArray: async () => [] }) };
    },
  };

  const mockTournamentService = {
    createTournament: async (params) => {
      const doc = { id: `tr_${Date.now()}`, ...params };
      mockTournaments.push(doc);
      return doc;
    },
    registerParticipant: async (tournamentId, userId, username) => {
      const doc = { tournamentId, userId, username, registeredAt: new Date() };
      mockParticipants.push(doc);
      return doc;
    },
    generateBracket: (participants) => {
      return {
        rounds: 1,
        matches: [
          {
            id: 'm_auto_1',
            round: 1,
            matchNumber: 1,
            playerOne: { id: participants[0]?.userId, username: participants[0]?.username },
            playerTwo: { id: participants[1]?.userId, username: participants[1]?.username },
            status: 'PENDING',
          },
        ],
      };
    },
  };

  const flow = new TournamentFlow({
    tournamentService: mockTournamentService,
    db: mockDb,
    appUrl: 'https://www.nexplaygame.xyz',
  });

  // 3. Tournament Browse Flow
  await runAsyncTest('TournamentFlow handles browse/list active tournaments', async () => {
    const ctx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_user_1',
      event: BotEvents.OPEN_TOURNAMENTS,
      payload: {},
    });

    const result = await flow.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.state, 'browse');
    assert.strictEqual(result.viewModel.viewState, 'browse');
    assert.strictEqual(result.viewModel.tournaments.length, 2);
    assert.strictEqual(result.viewModel.tournaments[0].title, 'Alpha Chess Arena');
  });

  // 4. Tournament Details Flow
  await runAsyncTest('TournamentFlow handles view tournament details', async () => {
    const ctx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_user_1',
      event: BotEvents.VIEW_TOURNAMENT_DETAILS,
      payload: { tournamentId: 'tr_alpha' },
    });

    const result = await flow.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.state, 'view_details');
    assert.strictEqual(result.viewModel.tournament.id, 'tr_alpha');
    assert.strictEqual(result.viewModel.tournament.participantCount, 2);
    assert.strictEqual(result.viewModel.user.canJoin, true);
  });

  // 5. Tournament Bracket View Flow
  await runAsyncTest('TournamentFlow handles bracket rendering with round structure', async () => {
    const ctx = new InteractionContext({
      platform: 'telegram',
      platformUserId: 'tg_user_1',
      event: BotEvents.VIEW_BRACKET,
      payload: { tournamentId: 'tr_beta' },
    });

    const result = await flow.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.state, 'bracket');
    assert.strictEqual(result.viewModel.bracket.rounds.length, 1);
    assert.strictEqual(result.viewModel.bracket.rounds[0].matches.length, 2);
    assert.strictEqual(result.viewModel.bracket.rounds[0].matches[1].winner, 'u_3');
  });

  // 6. Tournament Join Flow (Registration & Capacity)
  await runAsyncTest('TournamentFlow handles participant join and atomic slot reservation', async () => {
    const ctx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_p3',
      userId: 'u_p3',
      guildId: 'guild_1',
      event: BotEvents.JOIN_TOURNAMENT,
      payload: { tournamentId: 'tr_alpha' },
      metadata: { username: 'PlayerThree' },
    });

    const result = await flow.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.state, 'joined');
    assert.strictEqual(result.viewModel.viewState, 'joined');
    assert.strictEqual(result.effects.length, 1);
    assert.strictEqual(result.effects[0].type, 'SEND_TOURNAMENT_NOTIFICATION');
  });

  // 7. Tournament Auto-Start on Capacity Fill
  await runAsyncTest('TournamentFlow auto-generates bracket and starts tournament when capacity reached', async () => {
    const ctx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_p4',
      userId: 'u_p4',
      guildId: 'guild_1',
      event: BotEvents.JOIN_TOURNAMENT,
      payload: { tournamentId: 'tr_alpha' },
      metadata: { username: 'PlayerFour' },
    });

    const result = await flow.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.state, 'joined');
    assert.strictEqual(result.viewModel.tournament.status, 'IN_PROGRESS');
    // Check auto-start community announcement effect
    const announcementEffect = result.effects.find((e) => e.type === 'SEND_COMMUNITY_ANNOUNCEMENT');
    assert.ok(announcementEffect, 'Should emit SEND_COMMUNITY_ANNOUNCEMENT effect on auto-start');
  });

  // 8. Tournament Leave Flow
  await runAsyncTest('TournamentFlow handles leaving tournament registration', async () => {
    // Open a new tournament for leave testing
    mockTournaments.push({
      id: 'tr_leave_test',
      name: 'Leave Test Tourney',
      gameType: 'LUDO',
      status: 'REGISTRATION_OPEN',
      maxPlayers: 4,
    });
    mockParticipants.push({ tournamentId: 'tr_leave_test', userId: 'u_p_leaving', username: 'LeavingUser' });

    const ctx = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_leaving',
      userId: 'u_p_leaving',
      event: BotEvents.LEAVE_TOURNAMENT,
      payload: { tournamentId: 'tr_leave_test' },
      metadata: { username: 'LeavingUser' },
    });

    const result = await flow.handle(ctx);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.state, 'left');
    assert.strictEqual(result.viewModel.viewState, 'left');
  });

  // 9. Tournament Creation Wizard Flow
  await runAsyncTest('TournamentFlow guides user through multi-step tournament creation', async () => {
    // Step 1: Initialize creation
    const ctx1 = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_host_1',
      userId: 'u_host_1',
      guildId: 'guild_1',
      event: BotEvents.CREATE_TOURNAMENT,
      payload: {},
    });

    const res1 = await flow.handle(ctx1);
    assert.strictEqual(res1.ok, true);
    assert.strictEqual(res1.state, 'create');
    assert.strictEqual(res1.viewModel.viewState, 'create');

    // Step 2: Configure parameters
    const ctx2 = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_host_1',
      userId: 'u_host_1',
      guildId: 'guild_1',
      event: BotEvents.CONFIGURE_TOURNAMENT,
      payload: { name: 'Gladiator Invitational', game: 'CHESS', maxPlayers: 8, entryFee: 0 },
    });

    const res2 = await flow.handle(ctx2);
    assert.strictEqual(res2.ok, true);
    assert.strictEqual(res2.state, 'confirm_create');
    assert.strictEqual(res2.viewModel.tournament.title, 'Gladiator Invitational');

    // Step 3: Confirm & Publish
    const ctx3 = new InteractionContext({
      platform: 'discord',
      platformUserId: 'disc_host_1',
      userId: 'u_host_1',
      guildId: 'guild_1',
      event: BotEvents.CONFIRM_CREATE_TOURNAMENT,
      payload: { name: 'Gladiator Invitational', game: 'CHESS', maxPlayers: 8, entryFee: 0 },
    });

    const res3 = await flow.handle(ctx3);
    assert.strictEqual(res3.ok, true);
    assert.strictEqual(res3.state, 'created');
    assert.strictEqual(res3.viewModel.viewState, 'created');
  });

  // 10. Discord Feature Renderer
  runTest('DiscordFeatureRenderer properly renders tournament browse, details, and bracket', () => {
    const vmBrowse = new TournamentViewModel({
      viewState: 'browse',
      tournaments: [
        { id: 'tr_1', title: 'Open Blitz', game: 'CHESS', status: 'REGISTRATION_OPEN', participantCount: 4, maxPlayers: 8, prizePool: '100 XP' },
      ],
    });
    const renderedBrowse = DiscordFeatureRenderer.renderTournament(vmBrowse);
    assert.ok(renderedBrowse.embeds && renderedBrowse.embeds.length > 0);
    assert.ok(renderedBrowse.embeds[0].title.includes('Tournament'));

    const vmBracket = new TournamentViewModel({
      viewState: 'bracket',
      tournamentId: 'tr_1',
      title: 'Open Blitz',
      game: 'CHESS',
      status: 'IN_PROGRESS',
      rounds: [
        {
          round: 1,
          name: 'Round 1',
          matches: [
            { id: 'm1', matchNumber: 1, player1: { username: 'Alice' }, player2: { username: 'Bob' }, winner: null, status: 'IN_PROGRESS' },
          ],
        },
      ],
    });
    const renderedBracket = DiscordFeatureRenderer.renderTournament(vmBracket);
    assert.ok(renderedBracket.embeds && renderedBracket.embeds.length > 0);
    assert.ok(renderedBracket.embeds[0].description.includes('Alice'));
  });

  // 11. Telegram Feature Renderer
  runTest('TelegramFeatureRenderer properly renders tournament browse, details, and bracket', () => {
    const vmDetails = new TournamentViewModel({
      viewState: 'details',
      tournamentId: 'tr_tg_1',
      title: 'Telegram Arena #1',
      game: 'LUDO',
      status: 'REGISTRATION_OPEN',
      maxPlayers: 4,
      participantCount: 2,
      user: { canJoin: true, isParticipant: false },
    });
    const renderedDetails = TelegramFeatureRenderer.renderTournament(vmDetails);
    assert.strictEqual(renderedDetails.parse_mode, 'MarkdownV2');
    assert.ok(renderedDetails.text.includes('Telegram Arena'));
    assert.ok(renderedDetails.reply_markup.inline_keyboard.length > 0);
  });

  // 12. Telegram Adapter Callback Parsing
  runTest('TelegramAdapter correctly parses tournament callbacks', () => {
    const rawUpdate = {
      callback_query: {
        id: 'cb_123',
        from: { id: 998877, username: 'tele_gladiator' },
        message: { chat: { id: 998877 } },
        data: 'nx:tr:join:tr_alpha',
      },
    };

    const parsed = TelegramAdapter.normalizeInteraction(rawUpdate);
    assert.strictEqual(parsed.event, BotEvents.JOIN_TOURNAMENT);
    assert.strictEqual(parsed.payload.tournamentId, 'tr_alpha');
  });

  // 13. Discord Adapter Component Routing
  runTest('DiscordAdapter correctly normalizes tournament custom IDs', () => {
    const rawInteraction = {
      type: 3,
      data: {
        custom_id: 'btn_join_tournament:tr_alpha',
      },
      member: {
        user: { id: 'disc_p10', username: 'DiscP10' },
      },
      guild_id: 'guild_1',
    };

    const parsed = DiscordAdapter.normalizeInteraction(rawInteraction);
    assert.strictEqual(parsed.event, BotEvents.JOIN_TOURNAMENT);
    assert.strictEqual(parsed.payload.tournamentId, 'tr_alpha');
  });

  console.log('\n====================================================');
  console.log(`  PHASE 10 TOURNAMENT SUITE: ${passedTests}/${totalTests} Passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log('====================================================\n');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
  process.exit(0);
}

runAll().catch((e) => {
  console.error('Test Suite Failed:', e);
  process.exit(1);
});
