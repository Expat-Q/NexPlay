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
 * POST /api/v1/telegram/webhook
 * Handles incoming Telegram bot webhook messages and inline queries
 */
router.post('/webhook', async (req, res) => {
  const update = req.body;
  if (!update) return res.sendStatus(200);

  try {
    const message = update.message;
    const inlineQuery = update.inline_query;
    const callbackQuery = update.callback_query;

    if (message && message.text) {
      const text = message.text.trim();
      const chatId = message.chat.id;

      if (text.startsWith('/start') || text.startsWith('/play') || text.startsWith('/game')) {
        const parts = text.split(' ');
        const startParam = parts.length > 1 ? parts[1] : '';
        const playUrl = startParam ? `${WEBAPP_URL}?tgWebAppPlatform=weba&startapp=${startParam}` : `${WEBAPP_URL}?tgWebAppPlatform=weba`;

        const replyPayload = {
          chat_id: chatId,
          text: `🎮 *Welcome to NexPlay Gaming on Base!*\n\nPlay live multiplayer Chess, Checkers, and Ludo, enter tournaments, and win on-chain prizes with zero friction.\n\nTap below to launch NexPlay:`,
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [
                { text: '⚔️ Launch Game Arcade', web_app: { url: playUrl } }
              ],
              [
                { text: '🏆 Tournaments', web_app: { url: `${WEBAPP_URL}/tournaments` } },
                { text: '📊 Leaderboard', web_app: { url: `${WEBAPP_URL}/leaderboard` } }
              ]
            ]
          }
        };

        if (TELEGRAM_BOT_TOKEN) {
          fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(replyPayload),
          }).catch(console.error);
        }
      }
    }

    if (inlineQuery) {
      const results = [
        {
          type: 'article',
          id: '1',
          title: '⚔️ Challenge Friend to Chess (NexPlay)',
          description: 'Play a live game of Chess on Base inside Telegram',
          thumb_url: `${WEBAPP_URL}/icons/game_chess.png`,
          input_message_content: {
            message_text: `⚔️ *I challenge you to a game of Chess on NexPlay!*\n\nClick the button below to join the match:`,
            parse_mode: 'Markdown',
          },
          reply_markup: {
            inline_keyboard: [
              [{ text: '👑 Accept Chess Duel', web_app: { url: `${WEBAPP_URL}/game/chess` } }]
            ]
          }
        },
        {
          type: 'article',
          id: '2',
          title: '🔴 Challenge Friend to Checkers (NexPlay)',
          description: 'Play a fast-paced game of Checkers on Base inside Telegram',
          thumb_url: `${WEBAPP_URL}/icons/game_checkers.png`,
          input_message_content: {
            message_text: `🔴 *I challenge you to a game of Checkers on NexPlay!*\n\nClick the button below to join the match:`,
            parse_mode: 'Markdown',
          },
          reply_markup: {
            inline_keyboard: [
              [{ text: '🎯 Accept Checkers Duel', web_app: { url: `${WEBAPP_URL}/game/checkers` } }]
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
