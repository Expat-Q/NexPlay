const assert = require('assert');
const {
  NotificationType,
  NotificationCategory,
  createNotificationEvent,
  NotificationPolicy,
  DiscordNotificationAdapter,
  TelegramNotificationAdapter,
  BotNotificationService,
} = require('../src/bot/notifications');

console.log('====================================================');
console.log('  TEST SUITE 19: UNIFIED BOT NOTIFICATIONS (PHASE 11)');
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
  // 1. Notification Event Factory & Type Validation
  runTest('createNotificationEvent validates type and creates standard normalized payload', () => {
    const event = createNotificationEvent({
      type: NotificationType.MATCH_FOUND,
      userId: 'user_100',
      payload: { game: 'CHESS', roomId: 'rm_777', opponentName: 'Bob' },
    });

    assert.strictEqual(event.type, 'MATCH_FOUND');
    assert.strictEqual(event.category, 'matches');
    assert.strictEqual(event.userId, 'user_100');
    assert.strictEqual(event.payload.game, 'CHESS');
    assert.ok(event.eventId.startsWith('ev_'));
    assert.ok(event.metadata.createdAt);

    // Invalid type throws validation error
    assert.throws(() => {
      createNotificationEvent({ type: 'INVALID_UNKNOWN_TYPE' });
    }, /Invalid or unsupported NotificationType/);
  });

  // 2. NotificationPolicy - User Preference Filtering
  runTest('NotificationPolicy evaluates user category and channel preferences accurately', () => {
    const policy = new NotificationPolicy();

    // Default: Allowed if user has no explicit preferences
    const defaultRes = policy.evaluateUserPreferences(
      { type: NotificationType.MATCH_FOUND, category: 'matches' },
      { id: 'u_1' }
    );
    assert.strictEqual(defaultRes.allowed, true);

    // Global mute / disable
    const mutedRes = policy.evaluateUserPreferences(
      { type: NotificationType.MATCH_FOUND, category: 'matches' },
      { id: 'u_2', notificationPreferences: { enabled: false } }
    );
    assert.strictEqual(mutedRes.allowed, false);

    // Specific category toggle (matches: false, challenges: true)
    const catDisabledRes = policy.evaluateUserPreferences(
      { type: NotificationType.MATCH_FOUND, category: 'matches' },
      { id: 'u_3', notificationPreferences: { enabled: true, matches: false, challenges: true } }
    );
    assert.strictEqual(catDisabledRes.allowed, false);

    const catEnabledRes = policy.evaluateUserPreferences(
      { type: NotificationType.CHALLENGE_RECEIVED, category: 'challenges' },
      { id: 'u_3', notificationPreferences: { enabled: true, matches: false, challenges: true } }
    );
    assert.strictEqual(catEnabledRes.allowed, true);

    // Direct Messages toggle check
    const dmDisabledRes = policy.evaluateUserPreferences(
      { type: NotificationType.DAILY_AVAILABLE, category: 'daily', isCommunity: false },
      { id: 'u_4', notificationPreferences: { directMessages: false } }
    );
    assert.strictEqual(dmDisabledRes.allowed, false);
  });

  // 3. NotificationPolicy - Idempotency & Deduplication
  runTest('NotificationPolicy detects duplicates and enforces TTL expiration window', () => {
    const policy = new NotificationPolicy({ dedupeTtlMs: 50 });
    const event = { eventId: 'ev_dedupe_123', type: NotificationType.MATCH_FOUND };

    assert.strictEqual(policy.isDuplicate(event, 'recipient_1'), false);
    // Second check within TTL window should be flagged duplicate
    assert.strictEqual(policy.isDuplicate(event, 'recipient_1'), true);

    // Different recipient for same event should not be duplicate
    assert.strictEqual(policy.isDuplicate(event, 'recipient_2'), false);
  });

  // 4. DiscordNotificationAdapter Payload Construction
  runTest('DiscordNotificationAdapter builds rich embeds and action rows for all event types', () => {
    const adapter = new DiscordNotificationAdapter();

    // MATCH_FOUND
    const matchFound = adapter.buildDiscordPayload({
      type: NotificationType.MATCH_FOUND,
      payload: { game: 'CHESS', opponentName: 'Kasparov', roomId: 'r1' },
    });
    assert.ok(matchFound.embeds[0].title.includes('Match Found'));
    assert.ok(matchFound.components[0].components[0].label.includes('Launch Game'));

    // CHALLENGE_RECEIVED
    const challenge = adapter.buildDiscordPayload({
      type: NotificationType.CHALLENGE_RECEIVED,
      payload: { challengerName: 'Alice', game: 'CHECKERS', wager: '5', challengeId: 'chal_1' },
    });
    assert.ok(challenge.embeds[0].title.includes('Alice'));
    assert.strictEqual(challenge.components[0].components.length, 2); // Accept and Decline buttons

    // TOURNAMENT_MATCH_READY
    const trMatch = adapter.buildDiscordPayload({
      type: NotificationType.TOURNAMENT_MATCH_READY,
      payload: { tournamentName: 'Base Open', round: 2, opponentName: 'Bob' },
    });
    assert.ok(trMatch.embeds[0].title.includes('Round 2'));
    assert.ok(trMatch.embeds[0].description.includes('Bob'));

    // DAILY_AVAILABLE
    const daily = adapter.buildDiscordPayload({
      type: NotificationType.DAILY_AVAILABLE,
      payload: { streak: 5, rewardXp: 100 },
    });
    assert.ok(daily.embeds[0].title.includes('Daily Rewards'));
    assert.ok(daily.embeds[0].description.includes('5 Days'));
  });

  // 5. DiscordNotificationAdapter Delivery & Safe Fallback
  await runAsyncTest('DiscordNotificationAdapter handles client DM / channel delivery and catches errors gracefully', async () => {
    const sentMessages = [];
    const mockDiscordClient = {
      users: {
        fetch: async (userId) => {
          if (userId === 'err_user') throw new Error('Cannot send messages to this user (50007)');
          return {
            id: userId,
            send: async (payload) => {
              sentMessages.push({ target: userId, ...payload });
              return { id: `msg_${Date.now()}` };
            },
          };
        },
      },
      channels: {
        fetch: async (channelId) => {
          return {
            id: channelId,
            isTextBased: () => true,
            send: async (payload) => {
              sentMessages.push({ channelId, ...payload });
              return { id: `chan_msg_${Date.now()}` };
            },
          };
        },
      },
    };

    const adapter = new DiscordNotificationAdapter({ client: mockDiscordClient });

    // Successful DM delivery
    const res1 = await adapter.deliver(
      { type: NotificationType.MATCH_FOUND, payload: { game: 'CHESS' } },
      { discordId: 'disc_user_good' }
    );
    assert.strictEqual(res1.success, true);
    assert.ok(res1.messageId);

    // Channel broadcast delivery
    const res2 = await adapter.deliver(
      { type: NotificationType.TOURNAMENT_STARTED, isCommunity: true, channelId: 'chan_announcements', payload: { tournamentName: 'Arena' } },
      { channelId: 'chan_announcements' }
    );
    assert.strictEqual(res2.success, true);

    // Error handling on blocked user DM
    const resErr = await adapter.deliver(
      { type: NotificationType.MATCH_FOUND, payload: { game: 'CHESS' } },
      { discordId: 'err_user' }
    );
    assert.strictEqual(resErr.success, false);
    assert.ok(resErr.error.includes('50007'));
  });

  // 6. TelegramNotificationAdapter Payload Construction
  runTest('TelegramNotificationAdapter formats MarkdownV2 and InlineKeyboards for all event types', () => {
    const adapter = new TelegramNotificationAdapter();

    // MATCH_FOUND
    const matchFound = adapter.buildTelegramPayload({
      type: NotificationType.MATCH_FOUND,
      payload: { game: 'CHESS', opponentName: 'Alice', roomId: 'r2' },
    });
    assert.strictEqual(matchFound.parse_mode, 'MarkdownV2');
    assert.ok(matchFound.text.includes('Match Found'));
    assert.ok(matchFound.reply_markup.inline_keyboard[0][0].web_app);

    // CHALLENGE_RECEIVED
    const chal = adapter.buildTelegramPayload({
      type: NotificationType.CHALLENGE_RECEIVED,
      payload: { challengerName: 'Charlie', game: 'LUDO', wager: '10', challengeId: 'c_99' },
    });
    assert.ok(chal.text.includes('Challenge Received'));
    assert.strictEqual(chal.reply_markup.inline_keyboard[0].length, 2);

    // DAILY_AVAILABLE
    const daily = adapter.buildTelegramPayload({
      type: NotificationType.DAILY_AVAILABLE,
      payload: { streak: 3, rewardXp: 50 },
    });
    assert.ok(daily.text.includes('Daily Rewards'));
    assert.strictEqual(daily.reply_markup.inline_keyboard[0][0].callback_data, 'nx:daily:claim');
  });

  // 7. TelegramNotificationAdapter Delivery & Safe Fallback
  await runAsyncTest('TelegramNotificationAdapter delivers messages and catches errors safely', async () => {
    const sentTelegram = [];
    const mockTelegramBot = {
      sendMessage: async (chatId, text, opts) => {
        if (chatId === 'blocked_chat') throw new Error('Forbidden: bot was blocked by the user (403)');
        sentTelegram.push({ chatId, text, opts });
        return { message_id: 12345 };
      },
    };

    const adapter = new TelegramNotificationAdapter({ bot: mockTelegramBot });

    // Success delivery
    const res = await adapter.deliver(
      { type: NotificationType.MATCH_FOUND, payload: { game: 'LUDO' } },
      { telegramId: 'tg_chat_1' }
    );
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.messageId, 12345);

    // Error delivery catch
    const errRes = await adapter.deliver(
      { type: NotificationType.MATCH_FOUND, payload: { game: 'LUDO' } },
      { telegramId: 'blocked_chat' }
    );
    assert.strictEqual(errRes.success, false);
    assert.ok(errRes.error.includes('blocked'));
  });

  // 8. BotNotificationService Hub & User Resolution
  await runAsyncTest('BotNotificationService resolves linked user identities and multi-platform dispatches', async () => {
    const mockUsers = [
      {
        id: 'u_alpha',
        username: 'AlphaGladiator',
        discordId: 'disc_alpha_1',
        telegramId: 'tg_alpha_1',
        notificationPreferences: { enabled: true, matches: true, challenges: true, tournaments: true, daily: true },
      },
      {
        id: 'u_beta',
        username: 'BetaGladiator',
        discordId: 'disc_beta_1',
        notificationPreferences: { enabled: true, matches: false }, // matches disabled
      },
    ];

    const mockUserService = {
      getUserById: async (id) => mockUsers.find((u) => u.id === id) || null,
    };

    const discordDelivered = [];
    const telegramDelivered = [];

    const mockDiscordAdapter = {
      deliver: async (event, recipient) => {
        discordDelivered.push({ event, recipient });
        return { success: true, messageId: 'd_msg_1' };
      },
    };

    const mockTelegramAdapter = {
      deliver: async (event, recipient) => {
        telegramDelivered.push({ event, recipient });
        return { success: true, messageId: 't_msg_1' };
      },
    };

    const service = new BotNotificationService({
      userService: mockUserService,
    });
    service.registerAdapter('discord', mockDiscordAdapter);
    service.registerAdapter('telegram', mockTelegramAdapter);

    // 8a. Dispatch to user with both Discord and Telegram connected
    const res1 = await service.dispatch({
      type: NotificationType.CHALLENGE_RECEIVED,
      userId: 'u_alpha',
      payload: { challengerName: 'Opponent', game: 'CHESS' },
    });

    assert.strictEqual(res1.delivered, true);
    assert.strictEqual(discordDelivered.length, 1);
    assert.strictEqual(telegramDelivered.length, 1);

    // 8b. Dispatch to user with matches category disabled in preferences
    const res2 = await service.dispatch({
      type: NotificationType.MATCH_FOUND,
      userId: 'u_beta',
      payload: { game: 'CHESS' },
    });

    assert.strictEqual(res2.delivered, false);
    assert.ok(res2.reason.includes('disabled in user preferences'));

    // 8c. Idempotent dispatch suppression
    const dupEvent = createNotificationEvent({
      eventId: 'ev_idempotency_fixed',
      type: NotificationType.DAILY_AVAILABLE,
      userId: 'u_alpha',
      payload: { streak: 1 },
    });

    const firstRun = await service.dispatch(dupEvent);
    assert.strictEqual(firstRun.delivered, true);

    const secondRun = await service.dispatch(dupEvent);
    assert.strictEqual(secondRun.delivered, false); // All targets were duplicates
  });

  // 9. High-Level Domain Helpers & Metrics
  await runAsyncTest('BotNotificationService high-level domain helpers dispatch seamlessly and update metrics', async () => {
    const service = new BotNotificationService();
    let directDispatched = 0;

    service.registerAdapter('discord', {
      deliver: async () => {
        directDispatched++;
        return { success: true, messageId: 'ok' };
      },
    });

    // Match Found helper
    await service.notifyMatchFound({
      player1Id: null,
      player2Id: null,
    });

    // Direct platform dispatch
    await service.dispatch({
      type: NotificationType.DAILY_AVAILABLE,
      platform: 'discord',
      platformUserId: 'disc_direct_1',
      payload: { streak: 7, rewardXp: 150 },
    });

    assert.strictEqual(directDispatched, 1);

    const metrics = service.getMetrics();
    assert.ok(metrics.sent >= 1);
    assert.ok(metrics.byType[NotificationType.DAILY_AVAILABLE] >= 1);
  });

  console.log('\n====================================================');
  console.log(`  PHASE 11 NOTIFICATIONS SUITE: ${passedTests}/${totalTests} Passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log('====================================================\n');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runAll().catch((e) => {
  console.error('Test Suite Failed:', e);
  process.exit(1);
});
