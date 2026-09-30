const assert = require('assert');
const {
  createStatsEmbed,
  createTournamentDetailEmbed,
  createDailyCheckInEmbed,
  createChallengeEmbed,
  createChallengeAcceptedEmbed,
  createLeaderboardsEmbed,
} = require('../src/discord/embedTemplates');
const { DiscordFeatureRenderer } = require('../src/bot/adapters/discord/renderer/DiscordFeatureRenderer');
const { handleDiscordInteraction } = require('../src/discord/bot');
const { getDatabase } = require('../src/config/database.config');

async function runTests() {
  console.log('--- Testing Layout, Information Architecture & Interactivity Upgrades ---');
  let passed = 0;
  let total = 0;

  function test(name, fn) {
    total++;
    try {
      fn();
      console.log(`✅ PASS: ${name}`);
      passed++;
    } catch (e) {
      console.error(`❌ FAIL: ${name} ->`, e.message);
    }
  }

  async function asyncTest(name, fn) {
    total++;
    try {
      await fn();
      console.log(`✅ PASS: ${name}`);
      passed++;
    } catch (e) {
      console.error(`❌ FAIL: ${name} ->`, e.message);
    }
  }

  // 1. Stats Embed Horizontal Layout
  test('createStatsEmbed uses clean horizontal layout and level progression bar', () => {
    const res = createStatsEmbed({
      user: {
        username: 'TestGladiator',
        level: 3,
        xp: 450,
        streak: 5,
        wallet: '0x1234567890abcdef1234567890abcdef12345678',
        profile: { wins: 15, losses: 5, currentStreak: 5, longestStreak: 7, xp: 450 },
      },
      serverRatings: [
        { gameType: 'CHESS', serverElo: 1450, wins: 10, losses: 2 },
        { gameType: 'CHECKERS', serverElo: 1250, wins: 3, losses: 1 },
        { gameType: 'LUDO', serverElo: 1300, wins: 2, losses: 2 },
      ],
      guildName: 'Test Guild',
    });

    assert.ok(res.embeds && res.embeds[0].fields, 'Embed should have fields array');
    const fields = res.embeds[0].fields;
    assert.ok(fields.some(f => f.name.includes('Arena Ratings') && f.value.includes('Chess')), 'Ratings should be formatted horizontally');
    assert.ok(fields.some(f => f.name.includes('Combat Record')), 'Record should be formatted horizontally');
    assert.ok(fields.some(f => f.name.includes('Progression') && f.value.includes('█')), 'Should have visual progress bar');
  });

  // 2. FeatureRenderer Profile Horizontal Layout
  test('DiscordFeatureRenderer.renderProfile produces horizontal layout and progress bar', () => {
    const res = DiscordFeatureRenderer.renderProfile({
      type: 'profile',
      userId: '123',
      username: 'ArenaChampion',
      level: 4,
      xp: 600,
      currentStreak: 6,
      isWalletLinked: true,
      walletAddress: '0xabcdefabcdefabcdefabcdefabcdefabcdefabcd',
      truncatedWallet: '0xabcd...abcd',
      stats: { wins: 20, losses: 5, winRate: 80, totalGames: 25 },
      serverStats: { ratings: { chess: 1550, checkers: 1300, ludo: 1200 } },
    });

    assert.ok(res.embeds && res.embeds[0].fields, 'Embed should have fields array');
    const fields = res.embeds[0].fields;
    assert.ok(fields.some(f => f.name.includes('Arena Ratings') && f.value.includes('Chess')));
    assert.ok(fields.some(f => f.name.includes('Combat Record')));
    assert.ok(fields.some(f => f.name.includes('Level 4 Progression')));
  });

  // 3. Tournament Details Grid Fields
  test('createTournamentDetailEmbed uses clean grid fields', () => {
    const res = createTournamentDetailEmbed({
      tournament: {
        id: 'tourney-12345678',
        name: 'Grand Base Masters',
        gameType: 'CHESS',
        maxPlayers: 16,
        currentPlayers: 2,
        prizePool: '100 USDC',
        format: '16-Player Single Elimination',
        discordServerId: 'guild-999',
      },
      participants: [
        { username: 'Alpha' },
        { username: 'Beta' },
      ],
    });

    assert.ok(res.embeds && res.embeds[0].fields, 'Embed should have fields');
    const fields = res.embeds[0].fields;
    assert.ok(fields.some(f => f.name.includes('Arena Game') && f.value.includes('CHESS')));
    assert.ok(fields.some(f => f.name.includes('Slots / Capacity') && f.value.includes('2 / 16')));
    assert.ok(fields.some(f => f.name.includes('Prize Pool') && f.value.includes('100 USDC')));
  });

  // 4. Daily Check-in Grid Fields
  test('createDailyCheckInEmbed uses inline streak & reward fields', () => {
    const res = createDailyCheckInEmbed({
      username: 'DailyWarrior',
      success: true,
      currentStreak: 4,
      longestStreak: 10,
      rewardXp: 50,
      nextCheckInHours: 20,
    });

    assert.ok(res.embeds && res.embeds[0].fields, 'Daily embed should have fields');
    const fields = res.embeds[0].fields;
    assert.ok(fields.some(f => f.name.includes('Current Streak') && f.value.includes('4 Days')));
    assert.ok(fields.some(f => f.name.includes('Reward XP') && f.value.includes('+50 XP')));
  });

  // 5. Challenge Versus Face-Off Embed
  test('createChallengeEmbed uses 1v1 versus face-off fields', () => {
    const res = createChallengeEmbed({
      challengerUsername: 'PlayerOne',
      opponentDiscordId: '987654321',
      game: 'CHESS',
      timeControl: 'RAPID (10m)',
      battleId: 'battle-xyz',
    });

    assert.ok(res.embeds && res.embeds[0].fields, 'Challenge embed should have fields');
    const fields = res.embeds[0].fields;
    assert.ok(fields.some(f => f.name.includes('Challenger') && f.value.includes('@PlayerOne')));
    assert.ok(fields.some(f => f.name.includes('Versus') && f.value.includes('1v1 DUEL')));
    assert.ok(fields.some(f => f.name.includes('Opponent') && f.value.includes('987654321')));
  });

  // 6. Challenge Accepted Match Ready Embed
  test('createChallengeAcceptedEmbed uses versus face-off match fields', () => {
    const res = createChallengeAcceptedEmbed({
      challengerUsername: 'PlayerOne',
      opponentUsername: 'PlayerTwo',
      game: 'CHESS',
      roomId: 'room-12345678',
      timeControl: 'RAPID (10m)',
    });

    assert.ok(res.embeds && res.embeds[0].fields, 'Challenge accepted embed should have fields');
    const fields = res.embeds[0].fields;
    assert.ok(fields.some(f => f.name.includes('Player 1') && f.value.includes('PlayerOne')));
    assert.ok(fields.some(f => f.name.includes('Player 2') && f.value.includes('PlayerTwo')));
    assert.ok(fields.some(f => f.name.includes('MATCH READY')));
  });

  // 7. FeatureRenderer Duel Face-Off Embed
  test('DiscordFeatureRenderer.renderDuel renders versus face-off layout', () => {
    const res = DiscordFeatureRenderer.renderDuel({
      type: 'duel',
      isPending: true,
      game: 'chess',
      challenger: { username: 'KnightRider' },
      challenged: { userId: '111222333' },
      opponentId: '111222333',
      timeControl: 'BLITZ (5m)',
      wager: '0 XP',
      battleId: 'duel-123',
    });

    assert.ok(res.embeds && res.embeds[0].fields, 'Duel render should have fields');
    const fields = res.embeds[0].fields;
    assert.ok(fields.some(f => f.name.includes('Challenger') && f.value.includes('KnightRider')));
    assert.ok(fields.some(f => f.name.includes('VERSUS')));
  });

  // 8. Monospace Table Mobile Truncation
  test('Leaderboard table defensively truncates long names to prevent mobile wrapping', () => {
    const res = createLeaderboardsEmbed({
      guildName: 'BigServer',
      viewMode: 'GLOBAL',
      game: 'CHESS',
      topGladiators: [
        { username: 'SuperExtremelyLongNameThatWouldBreakMobile', elo: 1800, xp: 5000 },
        { username: 'NormalPlayer', elo: 1400, xp: 1200 },
      ],
    });

    assert.ok(res.embeds && res.embeds[0].description);
    const desc = res.embeds[0].description;
    assert.ok(desc.includes('…') || desc.includes('...'), 'Long name should be truncated with ellipsis');
    assert.ok(!desc.includes('SuperExtremelyLongNameThatWouldBreakMobile'), 'Full unconstrained long string should not appear');
  });

  // 9. Modal Submission Interaction Handler
  await asyncTest('handleDiscordInteraction processes type 5 modal submissions for tournaments', async () => {
    const db = getDatabase();
    if (db) {
      // Ensure test user exists in canonical DB for linked user check
      await db.collection('users').updateOne(
        { id: 'modal-user-1' },
        { $set: { id: 'modal-user-1', username: 'HostGladiator', status: 'ACTIVE' } },
        { upsert: true }
      );
    }

    const modalInteraction = {
      type: 5,
      data: {
        custom_id: 'modal_host_tournament',
        components: [
          {
            type: 1,
            components: [
              { type: 4, custom_id: 'modal_tourn_title', value: 'Test Modal Arena Cup' },
            ],
          },
          {
            type: 1,
            components: [
              { type: 4, custom_id: 'modal_tourn_game', value: 'CHESS' },
            ],
          },
          {
            type: 1,
            components: [
              { type: 4, custom_id: 'modal_tourn_max_players', value: '8' },
            ],
          },
          {
            type: 1,
            components: [
              { type: 4, custom_id: 'modal_tourn_prize', value: '1,000 XP' },
            ],
          },
        ],
      },
      member: {
        user: { id: 'modal-user-1', username: 'HostGladiator' },
        permissions: '8', // Administrator
      },
      guild_id: 'guild-test-modal',
      channel_id: 'channel-test-modal',
    };

    const res = await handleDiscordInteraction(modalInteraction);
    assert.ok(res && res.data, 'Modal submission should return data payload');
    assert.ok(res.data.embeds && res.data.embeds[0], 'Should return tournament embed');
    assert.ok(res.data.embeds[0].title.includes('Test Modal Arena Cup'), 'Title should match modal input');
  });

  console.log(`\n========================================`);
  console.log(`SUMMARY: ${passed} / ${total} tests passed (${Math.round((passed / total) * 100)}%)`);
  console.log(`========================================\n`);

  if (passed !== total) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test Suite Failed:', err);
  process.exit(1);
});
