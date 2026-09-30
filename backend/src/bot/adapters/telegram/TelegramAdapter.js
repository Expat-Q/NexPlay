const { InteractionContext } = require('../../core/InteractionContext');
const { InteractionTypes, BotEvents } = require('../../core/BotEvents');
const { SessionIdentifier } = require('../../core/SessionIdentifier');
const { InvalidInteractionError } = require('../../core/BotErrors');

/**
 * Telegram Transport Adapter
 *
 * Normalizes Telegram Webhook updates (Commands, Callback Queries, WebApp events)
 * into platform-agnostic InteractionContext.
 */
class TelegramAdapter {
  static normalizeInteraction(rawUpdate, options = {}) {
    return TelegramAdapter.normalize(rawUpdate, options);
  }

  /**
   * Normalize an incoming Telegram update payload
   *
   * @param {Object} rawUpdate
   * @param {Object} [options]
   * @param {string} [options.userId=null] - Pre-authenticated/linked canonical NexPlay user ID
   * @returns {InteractionContext}
   */
  static normalize(rawUpdate, { userId = null } = {}) {
    if (!rawUpdate || typeof rawUpdate !== 'object') {
      throw new InvalidInteractionError('Missing or malformed Telegram update payload.');
    }

    const callbackQuery = rawUpdate.callback_query;
    const message = rawUpdate.message || (callbackQuery && callbackQuery.message);
    const from = (callbackQuery && callbackQuery.from) || (message && message.from) || {};
    const platformUserId = from.id ? String(from.id) : null;
    const chatId = message && message.chat ? String(message.chat.id) : null;
    const interactionId = callbackQuery ? String(callbackQuery.id) : (rawUpdate.update_id ? `tg_${rawUpdate.update_id}` : `tg_${Date.now()}`);
    const locale = from.language_code || 'en';

    // 1. Callback Query Update
    if (callbackQuery) {
      return TelegramAdapter._normalizeCallbackQuery({
        rawUpdate,
        callbackQuery,
        userId,
        platformUserId,
        interactionId,
        chatId,
        from,
        locale,
      });
    }

    // 2. Message / Command Update
    if (message && message.text) {
      return TelegramAdapter._normalizeTextMessage({
        rawUpdate,
        message,
        userId,
        platformUserId,
        interactionId,
        chatId,
        from,
        locale,
      });
    }

    // Fallback for non-text / generic updates
    return new InteractionContext({
      platform: 'telegram',
      type: InteractionTypes.COMMAND,
      userId,
      platformUserId,
      interactionId,
      guildId: chatId,
      channelId: chatId,
      metadata: {
        username: from.username,
        firstName: from.first_name,
      },
      rawInteraction: rawUpdate,
    });
  }

  /**
   * Normalize Callback Query
   */
  static _normalizeCallbackQuery({
    rawUpdate,
    callbackQuery,
    userId,
    platformUserId,
    interactionId,
    chatId,
    from,
    locale,
  }) {
    const data = callbackQuery.data || '';
    let type = InteractionTypes.CALLBACK;
    let event = BotEvents.SELECT;
    let flow = null;
    let sessionId = null;
    const payload = {};

    // Check compact session ID codec (e.g. nx:s:challenge:d29b1397:sel:ludo)
    const sessionParsed = SessionIdentifier.parse(data);
    if (sessionParsed.isSessionInteraction) {
      flow = sessionParsed.flow;
      sessionId = sessionParsed.shortId;
      event = TelegramAdapter._mapActionToSemanticEvent(sessionParsed.action);
      if (sessionParsed.param) {
        payload.param = sessionParsed.param;
        payload.gameType = sessionParsed.param;
      }
    }
    // Check standard navigation (e.g. nx:nav:back, nx:nav:home)
    else if (data.startsWith('nx:nav:')) {
      const navAction = data.replace('nx:nav:', '').toLowerCase();
      event = TelegramAdapter._mapActionToSemanticEvent(navAction);
      if (navAction === 'home') flow = 'home';
    }
    // Check nx: semantic feature callbacks (e.g. nx:daily:claim, nx:profile:view)
    else if (data.startsWith('nx:')) {
      const parts = data.split(':');
      const domain = parts[1];
      const action = parts[2];
      if (domain === 'daily') {
        event = BotEvents.CLAIM_DAILY;
        flow = 'daily';
      } else if (domain === 'profile') {
        event = BotEvents.OPEN_PROFILE;
        flow = 'profile';
      } else if (domain === 'tourn' || domain === 'tournament' || domain === 'tr') {
        flow = 'tournament';
        if (action === 'join') {
          event = BotEvents.JOIN_TOURNAMENT;
          if (parts[3]) payload.tournamentId = parts[3];
        } else if (action === 'leave') {
          event = BotEvents.LEAVE_TOURNAMENT;
          if (parts[3]) payload.tournamentId = parts[3];
        } else if (action === 'bracket' || action === 'brk') {
          event = BotEvents.VIEW_BRACKET;
          if (parts[3]) payload.tournamentId = parts[3];
        } else if (action === 'details' || action === 'view') {
          event = BotEvents.VIEW_TOURNAMENT_DETAILS;
          if (parts[3]) payload.tournamentId = parts[3];
        } else if (action === 'create') {
          event = BotEvents.CREATE_TOURNAMENT;
        } else {
          event = BotEvents.OPEN_TOURNAMENTS;
        }
      } else if (domain === 'lb' || domain === 'leaderboard') {
        event = BotEvents.OPEN_LEADERBOARD;
        flow = 'leaderboard';
      } else if (domain === 'wallet') {
        event = BotEvents.OPEN_WALLET;
        flow = 'wallet';
      } else if (domain === 'home') {
        event = BotEvents.OPEN_HOME;
        flow = 'home';
      } else if (domain === 'play') {
        event = action ? BotEvents.SELECT_GAME : BotEvents.OPEN_PLAY;
        flow = 'play';
        if (action) payload.gameType = action;
      } else if (domain === 'game') {
        event = BotEvents.SELECT_GAME;
        flow = 'play';
        payload.gameType = action;
      } else if (domain === 'live' || domain === 'matchmaking' || domain === 'queue') {
        flow = 'matchmaking';
        if (action === 'cancel') {
          event = BotEvents.CANCEL_QUEUE;
          if (parts[3]) payload.gameType = parts[3];
        } else if (action === 'refresh') {
          event = BotEvents.REFRESH_QUEUE;
          if (parts[3]) payload.gameType = parts[3];
        } else if (action === 'select_game' || action === 'join') {
          event = BotEvents.START_MATCHMAKING;
          if (parts[3]) payload.gameType = parts[3];
        } else if (action && !['open', 'hub'].includes(action)) {
          event = BotEvents.START_MATCHMAKING;
          payload.gameType = action;
        } else {
          event = BotEvents.OPEN_LIVE;
        }
      } else if (domain === 'duel' || domain === 'challenge') {
        flow = 'challenge';
        if (action === 'accept') {
          event = BotEvents.ACCEPT_CHALLENGE;
          if (parts[3]) payload.battleId = parts[3];
        } else if (action === 'decline') {
          event = BotEvents.DECLINE_CHALLENGE;
          if (parts[3]) payload.battleId = parts[3];
        } else if (action === 'cancel') {
          event = BotEvents.CANCEL_CHALLENGE;
          if (parts[3]) payload.battleId = parts[3];
        } else {
          event = BotEvents.CREATE_CHALLENGE;
        }
      } else if (domain === 'noop') {
        event = 'NOOP';
      } else {
        event = action ? action.toUpperCase() : domain.toUpperCase();
        flow = domain;
      }
    }
    // Check colon/pipe delimited callbacks (e.g. SELECT_GAME:ludo or START_MATCHMAKING:chess)
    else if (data.includes(':') || data.includes('|')) {
      const parts = data.split(/[:|]/);
      const actionKey = parts[0].toUpperCase();
      event = actionKey;
      if (parts[1]) {
        payload.gameType = parts[1];
        payload.value = parts[1];
      }
    }
    // Raw event name fallback
    else {
      event = data.toUpperCase();
    }

    return new InteractionContext({
      platform: 'telegram',
      type,
      userId,
      platformUserId,
      interactionId,
      sessionId,
      flow,
      event,
      payload,
      locale,
      guildId: chatId,
      channelId: chatId,
      metadata: {
        username: from.username,
        firstName: from.first_name,
        lastName: from.last_name,
        callbackData: data,
      },
      rawInteraction: rawUpdate,
    });
  }

  /**
   * Normalize Text Command Message
   */
  static _normalizeTextMessage({
    rawUpdate,
    message,
    userId,
    platformUserId,
    interactionId,
    chatId,
    from,
    locale,
  }) {
    const text = (message.text || '').trim();
    const parts = text.split(/\s+/);
    const rawCmd = parts[0].toLowerCase().replace('/', '').split('@')[0]; // Remove leading / and bot handle
    const args = parts.slice(1);
    const payload = {};

    let event = BotEvents.OPEN_HOME;
    let flow = null;

    switch (rawCmd) {
      case 'start':
      case 'home':
      case 'nexplay':
        event = BotEvents.OPEN_HOME;
        flow = 'home';
        break;
      case 'play':
      case 'game':
      case 'arcade':
        if (args[0]) {
          payload.gameType = args[0].toLowerCase();
          event = BotEvents.SELECT_GAME;
          flow = 'play';
        } else {
          event = BotEvents.OPEN_PLAY;
          flow = 'play';
        }
        break;
      case 'live':
      case 'matchmaking':
        if (args[0]) {
          payload.gameType = args[0].toLowerCase();
          event = BotEvents.START_MATCHMAKING;
          flow = 'matchmaking';
        } else {
          event = BotEvents.OPEN_LIVE;
          flow = 'matchmaking';
        }
        break;
      case 'daily':
        event = BotEvents.CLAIM_DAILY;
        flow = 'daily';
        break;
      case 'profile':
      case 'stats':
        event = BotEvents.OPEN_PROFILE;
        flow = 'profile';
        break;
      case 'leaderboard':
      case 'leaderboards':
        event = BotEvents.OPEN_LEADERBOARD;
        flow = 'leaderboard';
        break;
      case 'tournaments':
      case 'tournament':
      case 'tourn':
      case 'bracket':
        if (args[0] === 'create') {
          event = BotEvents.CREATE_TOURNAMENT;
          flow = 'tournament';
        } else if (args[0] === 'join' && args[1]) {
          event = BotEvents.JOIN_TOURNAMENT;
          flow = 'tournament';
          payload.tournamentId = args[1];
        } else if (args[0] === 'bracket' && args[1]) {
          event = BotEvents.VIEW_BRACKET;
          flow = 'tournament';
          payload.tournamentId = args[1];
        } else if (args[0]) {
          event = BotEvents.VIEW_TOURNAMENT_DETAILS;
          flow = 'tournament';
          payload.tournamentId = args[0];
        } else {
          event = BotEvents.OPEN_TOURNAMENTS;
          flow = 'tournament';
        }
        break;
      case 'challenge':
      case 'duel':
        event = BotEvents.CREATE_CHALLENGE;
        flow = 'challenge';
        if (args[0]) payload.opponentId = args[0];
        if (args[1]) payload.gameType = args[1];
        break;
      case 'wallet':
      case 'balance':
        event = BotEvents.OPEN_WALLET;
        flow = 'wallet';
        break;
      case 'help':
        event = BotEvents.OPEN_HELP;
        flow = 'help';
        break;
      default:
        event = rawCmd.toUpperCase();
        flow = rawCmd;
        break;
    }

    return new InteractionContext({
      platform: 'telegram',
      type: InteractionTypes.COMMAND,
      userId,
      platformUserId,
      interactionId,
      flow,
      event,
      payload,
      locale,
      guildId: chatId,
      channelId: chatId,
      metadata: {
        username: from.username,
        firstName: from.first_name,
        lastName: from.last_name,
        commandText: text,
      },
      rawInteraction: rawUpdate,
    });
  }

  /**
   * Translate action tokens into canonical BotEvents
   */
  static _mapActionToSemanticEvent(action) {
    if (!action) return BotEvents.SELECT;
    const lower = action.toLowerCase();
    switch (lower) {
      case 'home':
        return BotEvents.HOME;
      case 'back':
        return BotEvents.BACK;
      case 'cancel':
        return BotEvents.CANCEL;
      case 'refresh':
        return BotEvents.REFRESH;
      case 'confirm':
      case 'cfm':
        return BotEvents.CONFIRM;
      case 'select':
      case 'sel':
        return BotEvents.SELECT_GAME;
      case 'submit':
      case 'sub':
        return BotEvents.SUBMIT;
      default:
        return action.toUpperCase();
    }
  }
}

module.exports = {
  TelegramAdapter,
};
