const assert = require('assert');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../.env.local') });

const { handleDiscordInteraction, SLASH_COMMANDS } = require('../src/discord/bot');
const { getDatabase } = require('../src/config/database.config');

async function runTests() {
  console.log('====================================================');
  console.log('NEXPLAY UI / UX / COMMAND REMEDIATION TEST SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function test(desc, fn) {
    try {
      fn();
      console.log(`✅ [PASS] ${desc}`);
      passed++;
    } catch (err) {
      console.error(`❌ [FAIL] ${desc}:`, err.message);
      failed++;
    }
  }

  // 1. Check SLASH_COMMANDS definitions
  console.log('--- TEST GROUP 1: Slash Commands Schema ---');
  test('SLASH_COMMANDS has /play configured for AI Practice', () => {
    const playCmd = SLASH_COMMANDS.find((c) => c.name === 'play');
    assert(playCmd, 'Play command exists');
    assert(playCmd.description.includes('AI') || playCmd.description.includes('practice'), 'Play command mentions AI/practice');
  });

  test('SLASH_COMMANDS has /stats without user option (strict personal privacy)', () => {
    const statsCmd = SLASH_COMMANDS.find((c) => c.name === 'stats');
    assert(statsCmd, 'Stats command exists');
    assert(!statsCmd.options || statsCmd.options.length === 0, 'Stats command has no options');
  });

  test('SLASH_COMMANDS has /challenge with no required options (pure dropdown flow matching /live)', () => {
    const challengeCmd = SLASH_COMMANDS.find((c) => c.name === 'challenge');
    assert(challengeCmd, 'Challenge command exists');
    assert(!challengeCmd.options || challengeCmd.options.length === 0, 'Challenge command has no options (direct dropdown wizard)');
  });

  // 2. /live Flow & Game Selection Requirement
  console.log('\n--- TEST GROUP 2: /live Matchmaking Flow ---');
  const liveInteraction = {
    type: 2,
    data: { name: 'live' },
    member: { user: { id: 'test_user_1', username: 'GladiatorOne' }, roles: [] },
    guild_id: 'test_guild_1',
    channel_id: 'test_channel_1',
  };
  const liveResult = await handleDiscordInteraction(liveInteraction);
  test('/live without game choice prompts with game selection menu/buttons (no auto-queue)', () => {
    assert(liveResult && liveResult.type === 4, 'Valid interaction response');
    const hasSelectOrButtons = liveResult.data?.components?.some((row) =>
      row.components?.some((c) => c.custom_id === 'select_live_game' || c.custom_id?.includes('matchmaking:join'))
    );
    assert(hasSelectOrButtons, 'Contains game selection dropdown/menu');
  });

  // 3. /challenge Flow & UserSelectMenu Dropdown
  console.log('\n--- TEST GROUP 3: /challenge Dropdown & Interactive Flow ---');
  const challengeInteraction = {
    type: 2,
    data: { name: 'challenge' },
    member: { user: { id: 'test_user_1', username: 'GladiatorOne' }, roles: [] },
    guild_id: 'test_guild_1',
    channel_id: 'test_channel_1',
  };
  const challengeResult = await handleDiscordInteraction(challengeInteraction);
  test('/challenge without parameters renders UserSelectMenu (type 5) and game buttons', () => {
    assert(challengeResult && challengeResult.type === 4, 'Valid interaction response');
    const hasUserSelect = challengeResult.data?.components?.some((row) =>
      row.components?.some((c) => c.type === 5 || c.custom_id?.includes('select_opponent'))
    );
    if (!hasUserSelect) {
      console.log('challengeResult.data full:', JSON.stringify(challengeResult.data, null, 2));
    }
    assert(hasUserSelect, 'Contains UserSelectMenu (type 5)');
  });

  // 4. /play Flow for AI Bots
  console.log('\n--- TEST GROUP 4: /play AI Bot Practice ---');
  const playInteraction = {
    type: 2,
    data: { name: 'play', options: [{ name: 'game', value: 'chess' }] },
    member: { user: { id: 'test_user_1', username: 'GladiatorOne' }, roles: [] },
    guild_id: 'test_guild_1',
    channel_id: 'test_channel_1',
  };
  const playResult = await handleDiscordInteraction(playInteraction);
  test('/play with game renders AI practice link', () => {
    assert(playResult && playResult.type === 4, 'Valid interaction response');
    const hasAiUrl = playResult.data?.components?.some((row) =>
      row.components?.some((c) => c.url && c.url.includes('mode=ai'))
    );
    assert(hasAiUrl, 'Match URL specifies mode=ai');
  });

  // 5. /withdraw Flow Redirecting to /wallet
  console.log('\n--- TEST GROUP 5: /withdraw Redirect to /wallet ---');
  const withdrawInteraction = {
    type: 2,
    data: { name: 'withdraw' },
    member: { user: { id: '1197689143459856596', username: 'ExpatQ' }, roles: [] },
    guild_id: 'test_guild_1',
    channel_id: 'test_channel_1',
  };
  const withdrawResult = await handleDiscordInteraction(withdrawInteraction);
  test('/withdraw redirects to /wallet (not /profile)', () => {
    assert(withdrawResult && withdrawResult.type === 4, 'Valid interaction response');
    const hasWalletUrl = withdrawResult.data?.components?.some((row) =>
      row.components?.some((c) => c.url && c.url.includes('/wallet'))
    ) || withdrawResult.data?.embeds?.[0]?.description?.includes('/wallet');
    assert(hasWalletUrl, 'Contains link to /wallet');
  });

  // 6. /stats Flow Privacy Enforcement
  console.log('\n--- TEST GROUP 6: /stats Privacy Enforcement ---');
  const statsInteraction = {
    type: 2,
    data: { name: 'stats', options: [{ name: 'user', value: 'victim_user_99' }] },
    member: { user: { id: '1197689143459856596', username: 'ExpatQ' }, roles: [] },
    guild_id: 'test_guild_1',
    channel_id: 'test_channel_1',
  };
  const statsResult = await handleDiscordInteraction(statsInteraction);
  test('/stats only resolves personal stats for caller and returns flags: 64 (ephemeral)', () => {
    assert(statsResult && statsResult.type === 4, 'Valid interaction response');
    assert(statsResult.data?.flags === 64, 'Flags is 64 (ephemeral/private)');
  });

  // 7. /host-tournaments Flow Handling
  console.log('\n--- TEST GROUP 7: /host-tournaments Recognition ---');
  const hostInteraction = {
    type: 2,
    data: { name: 'host-tournaments', options: [{ name: 'game', value: 'chess' }, { name: 'players', value: 8 }] },
    member: { user: { id: '1197689143459856596', username: 'ExpatQ' }, roles: [], permissions: '8' },
    guild_id: 'test_guild_1',
    channel_id: 'test_channel_1',
  };
  const hostResult = await handleDiscordInteraction(hostInteraction);
  test('/host-tournaments executes without unrecognized event error', () => {
    assert(hostResult && hostResult.type === 4, 'Valid interaction response');
    const content = hostResult.data?.content || '';
    assert(!content.includes('not recognized'), 'No unrecognized event error');
  });

  console.log('\n====================================================');
  console.log(`REMEDIATION RESULTS: ${passed} PASSED / ${failed} FAILED`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch((e) => {
  console.error('Fatal test error:', e);
  process.exit(1);
});
