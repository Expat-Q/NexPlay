const { NotificationType } = require('../NotificationEvents');

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://www.nexplaygame.xyz';

/**
 * Escape markdown v2 special characters
 */
function escapeTg(str) {
  if (!str) return '';
  return String(str).replace(/([_*[\]()~`>#+\-=|{}.!\\])/g, '\\$1');
}

/**
 * TelegramNotificationAdapter
 * Formats and delivers normalized notification events to Telegram chats/users.
 */
class TelegramNotificationAdapter {
  constructor({ bot = null, logger = console } = {}) {
    this.bot = bot;
    this.logger = logger;
  }

  setBot(bot) {
    this.bot = bot;
  }

  /**
   * Dispatches a notification to Telegram
   *
   * @param {Object} event - Normalized Notification Event
   * @param {Object} [recipientInfo] - { telegramId, chatId }
   * @returns {Promise<{ success: boolean, messageId?: string|number, error?: string }>}
   */
  async deliver(event, recipientInfo = {}) {
    try {
      const chatId = event.platformUserId || recipientInfo.telegramId || recipientInfo.chatId;

      if (!this.bot) {
        this.logger.warn?.('[TelegramNotificationAdapter] Telegram bot not initialized, suppressing delivery.');
        return { success: false, error: 'Telegram bot not initialized' };
      }

      if (!chatId) {
        return { success: false, error: 'No valid telegramId or chatId target provided' };
      }

      const payload = this.buildTelegramPayload(event);
      const sent = await this.bot.sendMessage(chatId, payload.text, {
        parse_mode: payload.parse_mode || 'MarkdownV2',
        reply_markup: payload.reply_markup,
        disable_web_page_preview: true,
      });

      return { success: true, messageId: sent.message_id || sent.id };
    } catch (err) {
      // Catch 403 Forbidden (bot blocked by user), 400 Chat not found, etc.
      this.logger.warn?.(`[TelegramNotificationAdapter] Failed to send notification: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  /**
   * Formats Telegram MarkdownV2 message and InlineKeyboard based on NotificationType
   * @param {Object} event
   * @returns {Object} { text, parse_mode, reply_markup }
   */
  buildTelegramPayload(event) {
    const { type, payload = {} } = event;
    const lines = [];
    const inline_keyboard = [];

    switch (type) {
      case NotificationType.MATCH_FOUND: {
        const game = payload.game || 'Game';
        const opponent = payload.opponentName || 'an opponent';
        const roomId = payload.roomId || '';
        const playUrl = payload.playUrl || `${APP_URL}/game/${game.toLowerCase()}?room=${roomId}&tgWebAppPlatform=weba`;

        lines.push(`*Match Found\\! — ${escapeTg(game)}*`);
        lines.push('');
        lines.push(`You have been paired against *${escapeTg(opponent)}*\\!`);
        lines.push(`Your match arena is ready\\. Enter now to begin\\.`);

        inline_keyboard.push([
          { text: 'Enter Match', web_app: { url: playUrl } },
        ]);
        break;
      }

      case NotificationType.MATCH_STARTED: {
        const game = payload.game || 'Game';
        const opponent = payload.opponentName || 'Opponent';
        lines.push(`*Match Started — ${escapeTg(game)}*`);
        lines.push('');
        lines.push(`The battle against *${escapeTg(opponent)}* is now underway\\! Good luck\\!`);
        break;
      }

      case NotificationType.MATCH_COMPLETED: {
        const { game = 'Match', result = 'COMPLETED', eloChange = 0, pointsAwarded = 0, opponentName } = payload;
        const won = result.toUpperCase() === 'WIN' || result.toUpperCase() === 'WON';
        lines.push(won ? `*Victory in ${escapeTg(game)}\\!*` : `*${escapeTg(game)} Concluded*`);
        lines.push('');
        lines.push(`• *Opponent:* ${escapeTg(opponentName || 'Unknown')}`);
        lines.push(`• *Outcome:* ${won ? 'Victory' : result === 'DRAW' ? 'Draw' : 'Defeat'}`);
        if (eloChange) {
          lines.push(`• *Rating:* ${eloChange > 0 ? `+${eloChange}` : eloChange} Elo`);
        }
        if (pointsAwarded) {
          lines.push(`• *Rewards:* \\+${pointsAwarded} XP`);
        }
        break;
      }

      case NotificationType.CHALLENGE_RECEIVED: {
        const challenger = payload.challengerName || 'A Player';
        const game = payload.game || 'Game';
        const wager = payload.wager ? `${payload.wager} USDC` : 'Casual';
        const challengeId = payload.challengeId || '';

        lines.push(`*Challenge Received\\!*`);
        lines.push('');
        lines.push(`*${escapeTg(challenger)}* challenged you to *${escapeTg(game)}*\\.`);
        lines.push(`*Wager:* ${escapeTg(wager)}`);

        inline_keyboard.push([
          { text: 'Accept', callback_data: `nx:chal:acc:${challengeId}` },
          { text: 'Decline', callback_data: `nx:chal:dec:${challengeId}` },
        ]);
        break;
      }

      case NotificationType.CHALLENGE_ACCEPTED: {
        const opponent = payload.opponentName || 'Opponent';
        const game = payload.game || 'Game';
        const roomId = payload.roomId || '';
        const playUrl = payload.playUrl || `${APP_URL}/game/${game.toLowerCase()}?room=${roomId}&tgWebAppPlatform=weba`;

        lines.push(`*Challenge Accepted\\!*`);
        lines.push('');
        lines.push(`*${escapeTg(opponent)}* accepted your challenge for *${escapeTg(game)}*\\.`);
        lines.push(`Your match room is ready\\.`);

        inline_keyboard.push([
          { text: 'Enter Room', web_app: { url: playUrl } },
        ]);
        break;
      }

      case NotificationType.CHALLENGE_DECLINED: {
        const opponent = payload.opponentName || 'Opponent';
        lines.push(`*Challenge Declined*`);
        lines.push('');
        lines.push(`*${escapeTg(opponent)}* declined your challenge request\\.`);
        break;
      }

      case NotificationType.CHALLENGE_EXPIRED: {
        const opponent = payload.opponentName || 'Opponent';
        lines.push(`*Challenge Expired*`);
        lines.push('');
        lines.push(`The challenge with *${escapeTg(opponent)}* has expired\\.`);
        break;
      }

      case NotificationType.TOURNAMENT_JOINED: {
        const tournamentName = payload.tournamentName || 'Tournament';
        lines.push(`*Tournament Registration Confirmed\\!*`);
        lines.push('');
        lines.push(`You have joined *${escapeTg(tournamentName)}*\\.`);
        lines.push(`Stay tuned for bracket announcements\\.`);
        break;
      }

      case NotificationType.TOURNAMENT_STARTING: {
        const tournamentName = payload.tournamentName || 'Tournament';
        const timeRemaining = payload.timeRemaining || 'soon';
        lines.push(`*Tournament Starting Soon*`);
        lines.push('');
        lines.push(`*${escapeTg(tournamentName)}* begins in *${escapeTg(timeRemaining)}*\\.`);
        break;
      }

      case NotificationType.TOURNAMENT_STARTED: {
        const tournamentName = payload.tournamentName || 'Tournament';
        const tournamentId = payload.tournamentId || '';
        lines.push(`*Tournament In Progress*`);
        lines.push('');
        lines.push(`*${escapeTg(tournamentName)}* has officially started\\!`);

        if (tournamentId) {
          inline_keyboard.push([
            { text: 'View Bracket', callback_data: `nx:tr:bracket:${tournamentId}` },
          ]);
        }
        break;
      }

      case NotificationType.TOURNAMENT_MATCH_READY: {
        const { tournamentName = 'Tournament', round = 1, opponentName = 'Opponent', matchUrl = APP_URL } = payload;
        lines.push(`*Tournament Match Ready — Round ${round}*`);
        lines.push('');
        lines.push(`Your matchup in *${escapeTg(tournamentName)}* vs *${escapeTg(opponentName)}* is live\\!`);

        inline_keyboard.push([
          { text: 'Enter Match', web_app: { url: matchUrl } },
        ]);
        break;
      }

      case NotificationType.TOURNAMENT_ADVANCED: {
        const { tournamentName = 'Tournament', nextRound = 2 } = payload;
        lines.push(`*Round Victory\\!*`);
        lines.push('');
        lines.push(`You advanced to *Round ${nextRound}* in *${escapeTg(tournamentName)}*\\!`);
        break;
      }

      case NotificationType.TOURNAMENT_ELIMINATED: {
        const { tournamentName = 'Tournament' } = payload;
        lines.push(`*Tournament Elimination*`);
        lines.push('');
        lines.push(`You were eliminated from *${escapeTg(tournamentName)}*\\. Good match\\!`);
        break;
      }

      case NotificationType.TOURNAMENT_COMPLETED: {
        const { tournamentName = 'Tournament', winnerName = 'Champion', prize = '' } = payload;
        lines.push(`*Tournament Completed\\!*`);
        lines.push('');
        lines.push(`*Tournament:* ${escapeTg(tournamentName)}`);
        lines.push(`*Champion:* *${escapeTg(winnerName)}*`);
        if (prize) {
          lines.push(`*Prize Pool:* ${escapeTg(prize)}`);
        }
        break;
      }

      case NotificationType.DAILY_AVAILABLE: {
        const streak = payload.streak || 1;
        const rewardXp = payload.rewardXp || 50;
        lines.push(`*Daily Rewards Ready\\!*`);
        lines.push('');
        lines.push(`Your daily check\\-in is available\\!`);
        lines.push(`• Streak: ${streak} Days`);
        lines.push(`• Reward: \\+${rewardXp} XP`);

        inline_keyboard.push([
          { text: 'Claim Daily (+50 XP)', callback_data: 'nx:daily:claim' },
        ]);
        break;
      }

      default: {
        lines.push(`*NexPlay Notification*`);
        lines.push('');
        lines.push(escapeTg(payload.message || payload.text || 'New update available on NexPlay.'));
        break;
      }
    }

    const result = {
      text: lines.join('\n'),
      parse_mode: 'MarkdownV2',
    };

    if (inline_keyboard.length > 0) {
      result.reply_markup = { inline_keyboard };
    }

    return result;
  }
}

module.exports = { TelegramNotificationAdapter };
