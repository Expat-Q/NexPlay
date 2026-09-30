const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { getDatabase } = require('../../config/database.config');
const { autoProvisionDiscordUser } = require('../../discord/gatingEngine');

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const WEBAPP_URL = process.env.NEXT_PUBLIC_APP_URL || process.env.FRONTEND_URL || 'https://www.nexplaygame.xyz';

/**
 * Validates Telegram WebApp initData string using secret key derived from bot token (HMAC-SHA256).
 */
function verifyTelegramWebAppData(initDataString) {
  if (!TELEGRAM_BOT_TOKEN || !initDataString) {
    // In dev mode or test without token, allow mock
    return { valid: process.env.NODE_ENV !== 'production', data: {} };
  }

  try {
    const urlParams = new URLSearchParams(initDataString);
    const hash = urlParams.get('hash');
    urlParams.delete('hash');

    const params = Array.from(urlParams.entries())
      .map(([k, v]) => `${k}=${v}`)
      .sort()
      .join('\n');

    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(TELEGRAM_BOT_TOKEN).digest();
    const calculatedHash = crypto.createHmac('sha256', secretKey).update(params).digest('hex');

    if (calculatedHash === hash) {
      const userStr = urlParams.get('user');
      const user = userStr ? JSON.parse(userStr) : null;
      return { valid: true, user, authDate: urlParams.get('auth_date') };
    }
    return { valid: false };
  } catch (err) {
    console.error('[Telegram Auth Error]', err);
    return { valid: false };
  }
}

/**
 * POST /api/v1/telegram/auth
 * Validates Telegram initData and returns or creates user profile
 */
router.post('/auth', async (req, res) => {
  try {
    const { initData } = req.body;
    if (!initData) {
      return res.status(400).json({ error: 'initData is required' });
    }

    const { valid, user } = verifyTelegramWebAppData(initData);
    if (!valid && process.env.NODE_ENV === 'production') {
      return res.status(401).json({ error: 'Invalid Telegram hash signature' });
    }

    const db = await getDatabase();
    if (db && user) {
      const tgIdStr = String(user.id);
      let existingUser = await db.collection('users').findOne({
        $or: [{ telegramId: tgIdStr }, { telegramId: user.id }]
      });

      if (!existingUser) {
        const username = user.username ? `@${user.username}` : `${user.first_name || 'TG'}_${user.id}`;
        const newUser = {
          telegramId: tgIdStr,
          username,
          displayName: `${user.first_name || ''} ${user.last_name || ''}`.trim() || username,
          avatar: user.photo_url || `https://api.dicebear.com/7.x/identicon/svg?seed=${user.id}`,
          isTelegramUser: true,
          points: 100,
          elo: { chess: 1200, checkers: 1200, ludo: 1200 },
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        const result = await db.collection('users').insertOne(newUser);
        existingUser = { ...newUser, _id: result.insertedId };
      }

      return res.json({ success: true, user: existingUser });
    }

    return res.json({
      success: true,
      user: {
        telegramId: user?.id || 'demo_tg',
        username: user?.username || 'TelegramPlayer',
      }
    });
  } catch (err) {
    console.error('[Telegram /auth error]:', err);
    return res.status(500).json({ error: 'Failed to authenticate Telegram user' });
  }
});

/**
 * Helper to render Bot V2 ApplicationResult into Telegram message payload
 */
function renderTelegramV2Result(result) {
  if (!result) return null;
  const { TelegramFeatureRenderer } = require('../../bot/adapters/telegram/renderer/TelegramFeatureRenderer');
  const { TelegramMarkdown } = require('../../bot/adapters/telegram/renderer/TelegramMarkdown');
  const { createInlineKeyboard, createCallbackButton } = require('../../bot/adapters/telegram/renderer/TelegramKeyboardBuilder');

  if (!result.ok && result.error) {
    const errorMsg = result.error.message || result.error.developerMessage || 'An unexpected error occurred.';
    return {
      text: `*Notice*\n\n${TelegramMarkdown.escape(errorMsg)}`,
      parse_mode: 'MarkdownV2',
      reply_markup: createInlineKeyboard([
        [createCallbackButton('Main Menu', 'nx:nav:home')],
      ]),
    };
  }

  if (!result.viewModel) return null;
  const vm = result.viewModel;

  switch (vm.type) {
    case 'home':
      return TelegramFeatureRenderer.renderHome(vm);
    case 'play':
      return TelegramFeatureRenderer.renderPlay(vm);
    case 'game':
      return TelegramFeatureRenderer.renderGame(vm);
    case 'matchmaking':
      return TelegramFeatureRenderer.renderMatchmaking(vm);
    case 'duel':
      return TelegramFeatureRenderer.renderDuel(vm);
    case 'profile':
      return TelegramFeatureRenderer.renderProfile(vm);
    case 'daily':
      return TelegramFeatureRenderer.renderDaily(vm);
    case 'leaderboard':
      return TelegramFeatureRenderer.renderLeaderboard(vm);
    case 'tournament':
      return TelegramFeatureRenderer.renderTournament(vm);
    case 'wallet':
      return TelegramFeatureRenderer.renderWallet(vm);
    default:
      return null;
  }
}

/**
 * Process Side Effects for Telegram interactions
 */
async function processTelegramV2Effects(effects = []) {
  if (!Array.isArray(effects) || effects.length === 0 || !TELEGRAM_BOT_TOKEN) return;
  for (const effect of effects) {
    if (effect.type === 'SEND_CHALLENGE_NOTIFICATION') {
      const { recipientPlatformId, challengerUsername, gameType, battleId } = effect.payload || {};
      if (recipientPlatformId) {
        const payload = {
          chat_id: recipientPlatformId,
          text: `*You have been challenged to a duel!*\n\n*${challengerUsername || 'A gladiator'}* wants to play *${(gameType || 'CHESS').toUpperCase()}* on NexPlay!\n\nClick below to respond:`,
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [
                { text: 'Accept Duel', callback_data: `nx:duel:accept:${battleId}` },
                { text: 'Decline', callback_data: `nx:duel:decline:${battleId}` },
              ],
            ],
          },
        };
        fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch(console.error);
      }
    } else if (effect.type === 'SEND_MATCH_FOUND_NOTIFICATION') {
      const { recipientPlatformId, opponentUsername, gameType, roomId, matchUrl } = effect.payload || {};
      if (recipientPlatformId) {
        const payload = {
          chat_id: recipientPlatformId,
          text: `*Match Found! • [${(gameType || 'CHESS').toUpperCase()}]*\n\nYou have been paired against *@${opponentUsername || 'Opponent'}*!\n\nRoom: \`#${roomId}\`\nTime Control: RAPID (10m)\n\nTap below to enter immediately:`,
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Enter Live Match', web_app: { url: matchUrl } }],
            ],
          },
        };
        fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch(console.error);
      }
    }
  }
}

/**
 * POST /api/v1/telegram/webhook
 * Handles incoming Telegram bot webhook messages and callback queries
 */
router.post('/webhook', async (req, res) => {
  const update = req.body;
  if (!update) return res.sendStatus(200);

  try {
    const message = update.message;
    const inlineQuery = update.inline_query;
    const callbackQuery = update.callback_query;
    const db = await getDatabase();

    // 1. Handle Callback Query Interaction
    if (callbackQuery) {
      const chatId = callbackQuery.message?.chat?.id;
      const messageId = callbackQuery.message?.message_id;
      const fromId = callbackQuery.from?.id ? String(callbackQuery.from.id) : null;

      // Immediately answer callback query to dismiss client spinner
      if (TELEGRAM_BOT_TOKEN && callbackQuery.id) {
        fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/answerCallbackQuery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ callback_query_id: callbackQuery.id }),
        }).catch(() => {});
      }

      // Resolve canonical userId
      let canonicalUserId = null;
      if (db && fromId) {
        const userDoc = await db.collection('users').findOne({
          $or: [{ telegramId: fromId }, { telegramId: Number(fromId) }],
        });
        if (userDoc) canonicalUserId = userDoc.id || userDoc._id?.toString();
      }

      try {
        const { defaultRouter } = require('../../bot/core/InteractionRouter');
        const result = await defaultRouter.handle(update, { userId: canonicalUserId });
        if (result) {
          if (result.effects) {
            await processTelegramV2Effects(result.effects);
          }
          const rendered = renderTelegramV2Result(result);
          if (rendered && TELEGRAM_BOT_TOKEN && chatId && messageId) {
            // Edit the current bot message
            await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/editMessageText`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: chatId,
                message_id: messageId,
                text: rendered.text,
                parse_mode: rendered.parse_mode,
                reply_markup: rendered.reply_markup,
              }),
            }).catch(async (editErr) => {
              // If editing fails (e.g. message text identical or too old), send new message
              await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  chat_id: chatId,
                  text: rendered.text,
                  parse_mode: rendered.parse_mode,
                  reply_markup: rendered.reply_markup,
                }),
              }).catch(console.error);
            });
          }
        }
      } catch (cbErr) {
        console.warn('[Telegram Callback Router Notice]:', cbErr.message);
      }

      return res.status(200).json({ ok: true });
    }

    // 2. Handle Text Command Message
    if (message && message.text) {
      const text = message.text.trim();
      const chatId = message.chat.id;
      const fromId = message.from?.id ? String(message.from.id) : null;

      // Resolve canonical userId
      let canonicalUserId = null;
      if (db && fromId) {
        const userDoc = await db.collection('users').findOne({
          $or: [{ telegramId: fromId }, { telegramId: Number(fromId) }],
        });
        if (userDoc) canonicalUserId = userDoc.id || userDoc._id?.toString();
      }

      let replyPayload = null;

      try {
        const { defaultRouter } = require('../../bot/core/InteractionRouter');
        const result = await defaultRouter.handle(update, { userId: canonicalUserId });
        if (result) {
          if (result.effects) {
            await processTelegramV2Effects(result.effects);
          }
          const rendered = renderTelegramV2Result(result);
          if (rendered) {
            replyPayload = {
              chat_id: chatId,
              text: rendered.text,
              parse_mode: rendered.parse_mode,
              reply_markup: rendered.reply_markup,
            };
          }
        }
      } catch (routerErr) {
        console.warn('[Telegram Command Router Notice]:', routerErr.message);
      }

      // Fallback default message if router did not produce rendered payload
      if (!replyPayload && (text.startsWith('/start') || text.startsWith('/home') || text.startsWith('/nexplay'))) {
        const parts = text.split(' ');
        const startParam = parts.length > 1 ? parts[1] : '';
        const playUrl = startParam ? `${WEBAPP_URL}?tgWebAppPlatform=weba&startapp=${startParam}` : `${WEBAPP_URL}?tgWebAppPlatform=weba`;

        replyPayload = {
          chat_id: chatId,
          text: `*Welcome to NexPlay Gaming on Base!*\n\nPlay live multiplayer Chess, Checkers, and Ludo, enter tournaments, and win on-chain prizes with zero friction.\n\nTap below to launch NexPlay:`,
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [
                { text: 'Launch Game Arcade', web_app: { url: playUrl } }
              ],
              [
                { text: 'Tournaments', web_app: { url: `${WEBAPP_URL}/tournaments` } },
                { text: 'Leaderboard', web_app: { url: `${WEBAPP_URL}/leaderboard` } }
              ]
            ]
          }
        };
      }

      if (replyPayload && TELEGRAM_BOT_TOKEN) {
        fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(replyPayload),
        }).catch(console.error);
      }
    }

    if (inlineQuery) {
      const results = [
        {
          type: 'article',
          id: '1',
          title: 'Challenge Friend to Chess (NexPlay)',
          description: 'Play a live game of Chess on Base inside Telegram',
          thumb_url: `${WEBAPP_URL}/icons/game_chess.png`,
          input_message_content: {
            message_text: `*I challenge you to a game of Chess on NexPlay!*\n\nClick the button below to join the match:`,
            parse_mode: 'Markdown',
          },
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Accept Chess Duel', web_app: { url: `${WEBAPP_URL}/game/chess` } }]
            ]
          }
        },
        {
          type: 'article',
          id: '2',
          title: 'Challenge Friend to Checkers (NexPlay)',
          description: 'Play a fast-paced game of Checkers on Base inside Telegram',
          thumb_url: `${WEBAPP_URL}/icons/game_checkers.png`,
          input_message_content: {
            message_text: `*I challenge you to a game of Checkers on NexPlay!*\n\nClick the button below to join the match:`,
            parse_mode: 'Markdown',
          },
          reply_markup: {
            inline_keyboard: [
              [{ text: 'Accept Checkers Duel', web_app: { url: `${WEBAPP_URL}/game/checkers` } }]
            ]
          }
        }
      ];

      if (TELEGRAM_BOT_TOKEN) {
        fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/answerInlineQuery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            inline_query_id: inlineQuery.id,
            results,
            cache_time: 10,
          }),
        }).catch(console.error);
      }
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error('[Telegram Webhook Error]', err);
    return res.status(200).json({ ok: true });
  }
});

/**
 * GET /api/v1/telegram/config
 */
router.get('/config', (req, res) => {
  res.json({
    botUsername: process.env.TELEGRAM_BOT_USERNAME || 'NexPlayGameBot',
    webAppUrl: WEBAPP_URL,
    configured: Boolean(TELEGRAM_BOT_TOKEN),
  });
});

module.exports = router;
