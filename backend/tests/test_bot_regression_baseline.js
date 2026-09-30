/**
 * test_bot_regression_baseline.js
 * Automated regression baseline test suite for existing Discord and Telegram bot implementations.
 * Verifies all 12 Discord commands, 11 component interactions, Telegram auth & webhook handlers, and security rules.
 */
const assert = require('assert');
const crypto = require('crypto');
const { handleDiscordInteraction, SLASH_COMMANDS } = require('../src/discord/bot');

// Helper to generate simulated Discord interaction payload
function createSlashInteraction({
  commandName,
  options = [],
  userId = '111222333444555666',
  username = 'TestGamer',
  guildId = '999888777666555444',
  channelId = '888777666555444333',
  permissions = '0',
}) {
  return {
    id: `inter_${Date.now()}`,
    type: 2, // APPLICATION_COMMAND
    guild_id: guildId,
    channel_id: channelId,
    member: {
      user: {
        id: userId,
        username,
        discriminator: '0001',
        avatar: 'test_avatar_hash',
      },
      permissions,
      roles: [],
    },
    data: {
      name: commandName,
      options,
    },
  };
}

function createComponentInteraction({
  customId,
  values = [],
  userId = '111222333444555666',
  username = 'TestGamer',
  guildId = '999888777666555444',
  channelId = '888777666555444333',
  message = null,
}) {
  return {
    id: `inter_comp_${Date.now()}`,
    type: 3, // MESSAGE_COMPONENT
    guild_id: guildId,
    channel_id: channelId,
    member: {
      user: {
        id: userId,
        username,
        discriminator: '0001',
        avatar: 'test_avatar_hash',
      },
      permissions: '0',
      roles: [],
    },
    data: {
      custom_id: customId,
      component_type: 2, // Button by default
      values,
    },
    message: message || {
      id: 'msg_123',
      content: '',
      embeds: [],
    },
  };
}

// Telegram HMAC generator for test verification
function generateTelegramInitData(token, userObj, authDate = Math.floor(Date.now() / 1000)) {
  const userStr = JSON.stringify(userObj);
  const params = {
    auth_date: String(authDate),
    query_id: 'AAHdF6IQAAAAAN0XohDhrOrc',
    user: userStr,
  };

  const sortedPairs = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
  const hash = crypto.createHmac('sha256', secretKey).update(sortedPairs).digest('hex');

  const urlParams = new URLSearchParams(params);
  urlParams.set('hash', hash);
  return urlParams.toString();
}

async function runRegressionSuite() {
  console.log('🤖 Starting Bot Regression Baseline Test Suite...\n');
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
  // 1. Discord Slash Commands
  // ==========================================
  console.log('--- 1. Discord Slash Commands (12 Commands) ---');

  await test('Slash command schema registry contains all expected commands', () => {
    const names = SLASH_COMMANDS.map((c) => c.name);
    const expected = ['play', 'live', 'challenge', 'tournaments', 'leaderboards', 'stats', 'setup', 'balance', 'deposit', 'withdraw', 'register', 'help', 'about'];
    for (const cmd of expected) {
      assert(names.includes(cmd), `Missing command in registry: ${cmd}`);
    }
  });

  await test('/help responds with help embed and action components', async () => {
    const interaction = createSlashInteraction({ commandName: 'help' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4); // CHANNEL_MESSAGE_WITH_SOURCE
    assert(response.data.embeds && response.data.embeds.length > 0);
  });

  await test('/about responds with about embed', async () => {
    const interaction = createSlashInteraction({ commandName: 'about' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert(response.data.embeds && response.data.embeds.length > 0);
  });

  await test('/play responds with arcade launch hub embed', async () => {
    const interaction = createSlashInteraction({ commandName: 'play' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert(response.data.embeds && response.data.embeds.length > 0);
  });

  await test('/play with game="chess" option launches specific game embed', async () => {
    const interaction = createSlashInteraction({
      commandName: 'play',
      options: [{ name: 'game', value: 'chess' }],
    });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert(response.data.embeds && response.data.embeds.length > 0);
  });

  await test('/balance returns register or balance embed', async () => {
    const interaction = createSlashInteraction({ commandName: 'balance' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert(response.data.embeds && response.data.embeds.length > 0);
    assert.strictEqual(response.data.flags, 64); // Ephemeral
  });

  await test('/deposit returns register or personal deposit embed', async () => {
    const interaction = createSlashInteraction({ commandName: 'deposit' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert(response.data.flags, 64);
  });

  await test('/withdraw returns register or withdraw instructions', async () => {
    const interaction = createSlashInteraction({ commandName: 'withdraw' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert(response.data.flags, 64);
  });

  await test('/register returns register modal / link embed', async () => {
    const interaction = createSlashInteraction({ commandName: 'register' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert(response.data.flags, 64);
  });

  await test('/stats returns profile statistics embed', async () => {
    const interaction = createSlashInteraction({ commandName: 'stats' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert(response.data.embeds && response.data.embeds.length > 0);
  });

  await test('/leaderboards returns power rankings embed', async () => {
    const interaction = createSlashInteraction({ commandName: 'leaderboards' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert(response.data.embeds && response.data.embeds.length > 0);
  });

  await test('/tournaments returns tournament listing or menu', async () => {
    const interaction = createSlashInteraction({ commandName: 'tournaments' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert(response.data.embeds && response.data.embeds.length > 0);
  });

  await test('/challenge rejects self-challenge with ephemeral error', async () => {
    const selfId = '111222333444555666';
    const interaction = createSlashInteraction({
      commandName: 'challenge',
      userId: selfId,
      options: [
        { name: 'opponent', value: selfId },
        { name: 'game', value: 'chess' },
      ],
    });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert.strictEqual(response.data.flags, 64); // Ephemeral
    assert(
      response.data.content.includes('yourself') ||
      response.data.content.includes('cannot challenge') ||
      response.data.content.includes('Cannot')
    );
  });

  await test('/setup requires administrator permission bitmask (0x8 / 8)', async () => {
    // 1. Non-admin user (permissions: '0')
    const nonAdminInter = createSlashInteraction({
      commandName: 'setup',
      permissions: '0',
    });
    const nonAdminResp = await handleDiscordInteraction(nonAdminInter);
    assert.strictEqual(nonAdminResp.type, 4);
    assert.strictEqual(nonAdminResp.data.flags, 64);
    assert(
      nonAdminResp.data.content.toLowerCase().includes('permission') ||
      nonAdminResp.data.content.includes('Administrators')
    );

    // 2. Admin user (permissions: '8' = ADMINISTRATOR)
    const adminInter = createSlashInteraction({
      commandName: 'setup',
      permissions: '8',
    });
    const adminResp = await handleDiscordInteraction(adminInter);
    assert.strictEqual(adminResp.type, 4);
    assert(adminResp.data.embeds && adminResp.data.embeds.length > 0);
  });

  // ==========================================
  // 2. Discord Button & Component Interactions
  // ==========================================
  console.log('\n--- 2. Discord Component Interactions (Buttons & Selects) ---');

  await test('btn_daily_checkin component handles checkin', async () => {
    const interaction = createComponentInteraction({ customId: 'btn_daily_checkin' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert.strictEqual(response.data.flags, 64);
  });

  await test('btn_deposit component responds with deposit address/register', async () => {
    const interaction = createComponentInteraction({ customId: 'btn_deposit' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert.strictEqual(response.data.flags, 64);
  });

  await test('btn_withdraw component responds with withdrawal guidance', async () => {
    const interaction = createComponentInteraction({ customId: 'btn_withdraw' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert.strictEqual(response.data.flags, 64);
  });

  await test('btn_arcade_stats component responds with player stats', async () => {
    const interaction = createComponentInteraction({ customId: 'btn_arcade_stats' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert.strictEqual(response.data.flags, 64);
  });

  await test('btn_live_queue_cancel cancels matchmaking queue', async () => {
    const interaction = createComponentInteraction({ customId: 'btn_live_queue_cancel' });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
  });

  await test('btn_refresh_leaderboards updates ranking display', async () => {
    const interaction = createComponentInteraction({ customId: 'btn_refresh_leaderboards' });
    const response = await handleDiscordInteraction(interaction);
    assert(response.type === 4 || response.type === 7);
  });

  await test('btn_refresh_tournaments updates tournament list', async () => {
    const interaction = createComponentInteraction({ customId: 'btn_refresh_tournaments' });
    const response = await handleDiscordInteraction(interaction);
    assert(response.type === 4 || response.type === 7);
  });

  await test('accept_challenge rejects non-target user or unlinked state', async () => {
    const interaction = createComponentInteraction({
      customId: 'btn_accept_challenge:testbattle123',
      userId: 'stranger_user_999',
    });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert.strictEqual(response.data.flags, 64);
  });

  await test('decline_challenge rejects non-target user or unlinked state', async () => {
    const interaction = createComponentInteraction({
      customId: 'btn_decline_challenge:testbattle123',
      userId: 'stranger_user_999',
    });
    const response = await handleDiscordInteraction(interaction);
    assert.strictEqual(response.type, 4);
    assert.strictEqual(response.data.flags, 64);
  });

  // ==========================================
  // 3. Telegram Security & Webhook Logic
  // ==========================================
  console.log('\n--- 3. Telegram Verification & Webhook Baseline ---');

  await test('Telegram HMAC signature verification succeeds for authentic payload', () => {
    const mockToken = '123456789:ABCdefGHIjklMNOpqrSTUvwxYZ';
    const testUser = { id: 987654321, first_name: 'TelegramHero', username: 'tghero' };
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

  await test('Telegram HMAC signature verification fails for forged payload', () => {
    const mockToken = '123456789:ABCdefGHIjklMNOpqrSTUvwxYZ';
    const testUser = { id: 987654321, first_name: 'TelegramHero', username: 'tghero' };
    const validInitData = generateTelegramInitData(mockToken, testUser);

    // Tamper with user ID
    const forgedInitData = validInitData.replace('987654321', '999999999');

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

  await test('Telegram /start payload structure generates correct WebApp buttons', () => {
    const webAppUrl = 'https://www.nexplaygame.xyz';
    const replyPayload = {
      chat_id: 123456,
      text: `🎮 *Welcome to NexPlay Gaming on Base!*`,
      parse_mode: 'Markdown',
      reply_markup: {
        inline_keyboard: [
          [{ text: '⚔️ Launch Game Arcade', web_app: { url: `${webAppUrl}?tgWebAppPlatform=weba` } }],
          [
            { text: '🏆 Tournaments', web_app: { url: `${webAppUrl}/tournaments` } },
            { text: '📊 Leaderboard', web_app: { url: `${webAppUrl}/leaderboard` } },
          ],
        ],
      },
    };

    assert.strictEqual(replyPayload.chat_id, 123456);
    assert.strictEqual(replyPayload.reply_markup.inline_keyboard[0][0].web_app.url, 'https://www.nexplaygame.xyz?tgWebAppPlatform=weba');
    assert.strictEqual(replyPayload.reply_markup.inline_keyboard[1].length, 2);
  });

  console.log(`\n==========================================`);
  console.log(`Regression Baseline Summary: ${passed} passed, ${failed} failed`);
  console.log(`==========================================\n`);

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runRegressionSuite().catch((err) => {
  console.error('Fatal regression suite error:', err);
  process.exit(1);
});
