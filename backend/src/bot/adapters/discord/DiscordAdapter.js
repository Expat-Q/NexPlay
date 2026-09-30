const { InteractionContext } = require('../../core/InteractionContext');
const { InteractionTypes, BotEvents } = require('../../core/BotEvents');
const { SessionIdentifier } = require('../../core/SessionIdentifier');
const { InvalidInteractionError } = require('../../core/BotErrors');

/**
 * Discord Transport Adapter
 *
 * Normalizes Discord Gateway and Webhook interaction payloads into platform-agnostic InteractionContext.
 */
class DiscordAdapter {
  static normalizeInteraction(rawInteraction, options = {}) {
    return DiscordAdapter.normalize(rawInteraction, options);
  }

  /**
   * Normalize an incoming Discord interaction payload
   *
   * @param {Object} rawInteraction
   * @param {Object} [options]
   * @param {string} [options.userId=null] - Pre-authenticated/linked canonical NexPlay user ID
   * @returns {InteractionContext}
   */
  static normalize(rawInteraction, { userId = null } = {}) {
    if (!rawInteraction || typeof rawInteraction !== 'object') {
      throw new InvalidInteractionError('Missing or malformed Discord interaction payload.');
    }

    const { id, type, data, guild_id, channel_id, member, user, locale } = rawInteraction;
    const caller = member?.user || user || {};
    const platformUserId = caller.id ? String(caller.id) : null;
    const interactionId = id ? String(id) : `disc_${Date.now()}`;
    const guildId = guild_id ? String(guild_id) : null;
    const channelId = channel_id ? String(channel_id) : null;

    // Type 2: Application Command (Slash Command)
    if (type === 2) {
      return DiscordAdapter._normalizeSlashCommand({
        rawInteraction,
        data,
        userId,
        platformUserId,
        interactionId,
        guildId,
        channelId,
        caller,
        locale,
      });
    }

    // Type 3: Message Component (Button, Select Menu)
    if (type === 3) {
      return DiscordAdapter._normalizeMessageComponent({
        rawInteraction,
        data,
        userId,
        platformUserId,
        interactionId,
        guildId,
        channelId,
        caller,
        locale,
      });
    }

    // Fallback for generic interactions
    return new InteractionContext({
      platform: 'discord',
      type: InteractionTypes.COMMAND,
      userId,
      platformUserId,
      interactionId,
      guildId,
      channelId,
      metadata: {
        username: caller.username,
        discriminator: caller.discriminator,
        rawType: type,
      },
      rawInteraction,
    });
  }

  /**
   * Normalize Slash Command (Type 2)
   */
  static _normalizeSlashCommand({
    rawInteraction,
    data,
    userId,
    platformUserId,
    interactionId,
    guildId,
    channelId,
    caller,
    locale,
  }) {
    const commandName = data?.name?.toLowerCase();
    const optionsArray = data?.options || [];
    const payload = {};

    // Unpack options array into dictionary
    for (const opt of optionsArray) {
      payload[opt.name] = opt.value;
    }

    // Extract gameType alias if game option is provided
    if (payload.game) {
      payload.gameType = payload.game;
    }

    let event = BotEvents.OPEN_HOME;
    let flow = null;

    switch (commandName) {
      case 'nexplay':
      case 'home':
        event = BotEvents.OPEN_HOME;
        flow = 'home';
        break;
      case 'play':
      case 'arcade':
        event = payload.gameType ? BotEvents.SELECT_GAME : BotEvents.OPEN_PLAY;
        flow = 'play';
        break;
      case 'live':
      case 'matchmaking':
        event = payload.gameType ? BotEvents.START_MATCHMAKING : BotEvents.OPEN_LIVE;
        flow = 'matchmaking';
        break;
      case 'stats':
      case 'profile':
        event = BotEvents.OPEN_PROFILE;
        flow = 'profile';
        // Enforce privacy: ignore any user param so only personal stats are queried
        delete payload.user;
        delete payload.userId;
        break;
      case 'leaderboards':
      case 'leaderboard':
        event = BotEvents.OPEN_LEADERBOARD;
        flow = 'leaderboard';
        break;
      case 'tournaments':
      case 'tournament':
        event = BotEvents.OPEN_TOURNAMENTS;
        flow = 'tournament';
        break;
      case 'host-tournaments':
      case 'host-tournament':
        event = BotEvents.OPEN_HOST_TOURNAMENTS;
        flow = 'tournament';
        break;
      case 'challenge':
      case 'duel':
        if (payload.opponent) {
          event = BotEvents.CREATE_CHALLENGE;
          payload.opponentId = payload.opponent;
        } else {
          event = BotEvents.SELECT_OPPONENT;
        }
        flow = 'challenge';
        break;
      case 'register':
        event = BotEvents.OPEN_REGISTER;
        flow = 'wallet';
        break;
      case 'balance':
      case 'wallet':
        event = BotEvents.OPEN_WALLET;
        flow = 'wallet';
        break;
      case 'deposit':
        event = BotEvents.VIEW_DEPOSIT;
        flow = 'wallet';
        break;
      case 'withdraw':
        event = BotEvents.OPEN_WITHDRAW;
        flow = 'wallet';
        break;
      case 'daily':
        event = BotEvents.CLAIM_DAILY;
        flow = 'daily';
        break;
      case 'setup':
        event = BotEvents.OPEN_SETUP;
        flow = 'setup';
        break;
      case 'help':
        event = BotEvents.OPEN_HELP;
        flow = 'help';
        break;
      case 'about':
        event = BotEvents.OPEN_ABOUT;
        flow = 'about';
        break;
      default:
        event = String(commandName).toUpperCase();
        flow = commandName;
        break;
    }

    return new InteractionContext({
      platform: 'discord',
      type: InteractionTypes.COMMAND,
      userId,
      platformUserId,
      interactionId,
      flow,
      event,
      payload,
      locale: locale || 'en',
      guildId,
      channelId,
      metadata: {
        username: caller.username,
        discriminator: caller.discriminator,
        commandName,
      },
      rawInteraction,
    });
  }

  /**
   * Normalize Message Component (Type 3 - Buttons & Selects)
   */
  static _normalizeMessageComponent({
    rawInteraction,
    data,
    userId,
    platformUserId,
    interactionId,
    guildId,
    channelId,
    caller,
    locale,
  }) {
    const customId = data?.custom_id || '';
    const componentType = data?.component_type; // 2: Button, 3: String Select
    const values = data?.values || [];
    const isSelect = componentType === 3 || values.length > 0;

    let type = isSelect ? InteractionTypes.SELECT : InteractionTypes.BUTTON;
    let event = BotEvents.SELECT;
    let flow = null;
    let sessionId = null;
    const payload = {};

    if (isSelect) {
      payload.values = values;
      payload.selected = values[0] || null;
      if (values[0]) {
        payload.gameType = values[0];
      }
    }

    // 1. Check compact session identifier codec (e.g. nx:s:challenge:d29b1397:sel:ludo)
    const sessionParsed = SessionIdentifier.parse(customId);
    if (sessionParsed.isSessionInteraction) {
      flow = sessionParsed.flow;
      sessionId = sessionParsed.shortId;
      event = DiscordAdapter._mapActionToSemanticEvent(sessionParsed.action);
      if (sessionParsed.param) {
        payload.param = sessionParsed.param;
        payload.gameType = sessionParsed.param;
      }
    }
    // 2. Check standard navigation identifier (e.g. nx:nav:back, nx:nav:home)
    else if (customId.startsWith('nx:nav:')) {
      const navAction = customId.replace('nx:nav:', '').toLowerCase();
      event = DiscordAdapter._mapActionToSemanticEvent(navAction);
    }
    // 3. Check semantic action custom IDs (e.g. act:home:select_game, act:daily:claim)
    else if (customId.startsWith('act:')) {
      const parts = customId.split(':');
      const domain = parts[1];
      const action = parts[2];
      if (domain === 'home') {
        if (action === 'select_game') {
          event = BotEvents.SELECT_GAME;
          flow = 'play';
        } else {
          event = BotEvents.OPEN_HOME;
          flow = 'home';
        }
      } else if (domain === 'duel' || domain === 'challenge') {
        if (action === 'accept') {
          event = BotEvents.ACCEPT_CHALLENGE;
          flow = 'challenge';
          if (parts[3]) payload.battleId = parts[3];
        } else if (action === 'decline') {
          event = BotEvents.DECLINE_CHALLENGE;
          flow = 'challenge';
          if (parts[3]) payload.battleId = parts[3];
        } else if (action === 'cancel') {
          event = BotEvents.CANCEL_CHALLENGE;
          flow = 'challenge';
          if (parts[3]) payload.battleId = parts[3];
        } else {
          event = action.toUpperCase();
          flow = 'challenge';
        }
      } else if (domain === 'play') {
        if (action === 'select_game') {
          event = BotEvents.SELECT_GAME;
          flow = 'play';
          if (parts[3]) payload.gameType = parts[3];
        } else {
          event = BotEvents.OPEN_HOME;
          flow = 'play';
        }
      } else if (domain === 'daily') {
        event = BotEvents.CLAIM_DAILY;
        flow = 'daily';
      } else if (domain === 'profile') {
        event = BotEvents.OPEN_PROFILE;
        flow = 'profile';
        if (parts[3]) payload.targetUserId = parts[3];
      } else if (domain === 'tournament' || domain === 'tourn') {
        if (action === 'join') {
          event = BotEvents.JOIN_TOURNAMENT;
          flow = 'tournament';
          if (parts[3]) payload.tournamentId = parts[3];
        } else if (action === 'bracket') {
          event = BotEvents.VIEW_BRACKET;
          flow = 'tournament';
          if (parts[3]) payload.tournamentId = parts[3];
        } else {
          event = BotEvents.OPEN_TOURNAMENTS;
          flow = 'tournament';
        }
      } else if (domain === 'lb' || domain === 'leaderboard') {
        event = BotEvents.OPEN_LEADERBOARD;
        flow = 'leaderboard';
        if (parts[2] === 'scope' && parts[3]) payload.scope = parts[3];
        if (parts[2] === 'page') {
          if (parts[3]) payload.scope = parts[3];
          if (parts[4]) payload.game = parts[4];
          if (parts[5]) payload.page = parseInt(parts[5], 10);
        }
      } else if (domain === 'wallet') {
        if (action === 'deposit') {
          event = BotEvents.VIEW_DEPOSIT;
          flow = 'wallet';
        } else if (action === 'withdraw') {
          event = BotEvents.OPEN_WITHDRAW;
          flow = 'wallet';
        } else {
          event = BotEvents.OPEN_WALLET;
          flow = 'wallet';
        }
      } else if (domain === 'live' || domain === 'matchmaking' || domain === 'queue') {
        if (action === 'cancel') {
          event = BotEvents.CANCEL_QUEUE;
          flow = 'matchmaking';
          if (parts[3]) payload.gameType = parts[3];
        } else if (action === 'refresh') {
          event = BotEvents.REFRESH_QUEUE;
          flow = 'matchmaking';
          if (parts[3]) payload.gameType = parts[3];
        } else if (action === 'select_game' || action === 'join') {
          event = BotEvents.START_MATCHMAKING;
          flow = 'matchmaking';
          if (parts[3]) payload.gameType = parts[3];
        }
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
        } else if (action === 'select_game_format') {
          event = BotEvents.SELECT_GAME;
          flow = 'tournament';
          const val = values[0] || payload.selected || '';
          if (val.includes('chess')) payload.gameType = 'CHESS';
          else if (val.includes('checkers')) payload.gameType = 'CHECKERS';
          else if (val.includes('ludo')) payload.gameType = 'LUDO';
        } else if (action === 'select_bracket_size') {
          event = BotEvents.CONFIGURE_TOURNAMENT;
          flow = 'tournament';
          const val = values[0] || payload.selected || '';
          if (val.includes('4')) payload.maxPlayers = 4;
          else if (val.includes('8')) payload.maxPlayers = 8;
          else if (val.includes('16')) payload.maxPlayers = 16;
          else if (val.includes('32')) payload.maxPlayers = 32;
        } else if (action === 'configure') {
          event = BotEvents.CONFIGURE_TOURNAMENT;
          flow = 'tournament';
          if (parts[3]) payload.gameType = parts[3].toUpperCase();
          if (parts[4]) payload.maxPlayers = parseInt(parts[4], 10);
        } else if (action === 'create') {
          event = BotEvents.OPEN_HOST_TOURNAMENTS;
          flow = 'tournament';
        } else {
          event = BotEvents.OPEN_TOURNAMENTS;
          flow = 'tournament';
        }
      } else if (domain === 'setup') {
        flow = 'setup';
        if (action === 'select_game_channel') {
          event = 'CONFIGURE_SETUP';
          payload.gameChannelId = values[0] || payload.selected;
        } else if (action === 'select_announcement_channel') {
          event = 'CONFIGURE_SETUP';
          payload.announcementChannelId = values[0] || payload.selected;
        } else if (action === 'select_host_role') {
          event = 'CONFIGURE_SETUP';
          payload.hostRoleId = values[0] || payload.selected;
        } else if (action === 'verify_nft') {
          event = 'VERIFY_NFT';
        } else {
          event = 'VIEW_SETUP';
        }
      } else {
        event = action ? action.toUpperCase() : domain.toUpperCase();
        flow = domain;
      }
    }
    // 4. Check legacy & parameterized button custom IDs
    else {
      if (customId.startsWith('btn_accept_challenge:') || customId.startsWith('accept_challenge:')) {
        event = BotEvents.ACCEPT_CHALLENGE;
        flow = 'challenge';
        payload.battleId = customId.split(':')[1];
      } else if (customId.startsWith('btn_decline_challenge:') || customId.startsWith('decline_challenge:')) {
        event = BotEvents.DECLINE_CHALLENGE;
        flow = 'challenge';
        payload.battleId = customId.split(':')[1];
      } else if (customId.startsWith('btn_cancel_challenge:') || customId.startsWith('cancel_challenge:')) {
        event = BotEvents.CANCEL_CHALLENGE;
        flow = 'challenge';
        payload.battleId = customId.split(':')[1];
      } else if (customId.startsWith('btn_join_tournament:') || customId.startsWith('join_tournament:')) {
        event = BotEvents.JOIN_TOURNAMENT;
        flow = 'tournament';
        payload.tournamentId = customId.split(':')[1];
      } else if (customId.startsWith('btn_view_bracket:') || customId.startsWith('view_bracket:')) {
        event = BotEvents.VIEW_BRACKET;
        flow = 'tournament';
        payload.tournamentId = customId.split(':')[1];
      } else if (customId.startsWith('btn_tournament_details:')) {
        event = BotEvents.VIEW_TOURNAMENT_DETAILS;
        flow = 'tournament';
        payload.tournamentId = customId.split(':')[1];
      } else if (customId.startsWith('btn_cancel_live_queue')) {
        event = BotEvents.CANCEL_QUEUE;
        flow = 'matchmaking';
        payload.gameType = customId.split(':')[1] || 'chess';
      } else {
        switch (customId) {
          case 'btn_arcade_tournaments':
            event = BotEvents.OPEN_TOURNAMENTS;
            flow = 'tournament';
            break;
          case 'select_tournament_action':
            flow = 'tournament';
            {
              const selVal = values[0] || '';
              if (selVal.startsWith('quick_create_')) {
                event = BotEvents.CREATE_TOURNAMENT;
                payload.gameType = selVal.replace('quick_create_', '').replace('_16', '');
                payload.maxPlayers = selVal.includes('16') ? 16 : 8;
              } else {
                event = BotEvents.OPEN_TOURNAMENTS;
              }
            }
            break;
          case 'btn_arcade_live':
            event = BotEvents.OPEN_LIVE;
            flow = 'matchmaking';
            break;
          case 'btn_daily_checkin':
            event = BotEvents.CLAIM_DAILY;
            flow = 'daily';
            break;
          case 'btn_deposit':
            event = BotEvents.VIEW_DEPOSIT;
            flow = 'wallet';
            break;
          case 'btn_withdraw':
            event = BotEvents.OPEN_WITHDRAW;
            flow = 'wallet';
            break;
          case 'btn_arcade_stats':
            event = BotEvents.OPEN_PROFILE;
            flow = 'profile';
            break;
          case 'btn_arcade_leaderboards':
          case 'btn_refresh_leaderboards':
            event = BotEvents.OPEN_LEADERBOARD;
            flow = 'leaderboard';
            break;
          case 'select_leaderboard_view':
            flow = 'leaderboard';
            event = BotEvents.OPEN_LEADERBOARD;
            {
              const selVal = values[0] || '';
              if (selVal === 'VIEW_GLOBAL') {
                payload.viewMode = 'GLOBAL';
                payload.scope = 'GLOBAL';
                payload.game = 'ALL';
              } else if (selVal === 'VIEW_SERVER_ALL') {
                payload.viewMode = 'SERVER';
                payload.scope = 'SERVER';
                payload.game = 'ALL';
              } else if (selVal === 'VIEW_SERVER_CHESS') {
                payload.viewMode = 'SERVER';
                payload.scope = 'SERVER';
                payload.game = 'CHESS';
              } else if (selVal === 'VIEW_SERVER_CHECKERS') {
                payload.viewMode = 'SERVER';
                payload.scope = 'SERVER';
                payload.game = 'CHECKERS';
              } else if (selVal === 'VIEW_SERVER_LUDO') {
                payload.viewMode = 'SERVER';
                payload.scope = 'SERVER';
                payload.game = 'LUDO';
              }
            }
            break;
          case 'btn_refresh_tournaments':
          case 'btn_arcade_tournaments':
            event = BotEvents.OPEN_TOURNAMENTS;
            flow = 'tournament';
            break;
          case 'btn_live_queue_cancel':
            event = BotEvents.CANCEL_MATCHMAKING;
            flow = 'play';
            break;
          case 'accept_challenge':
            event = BotEvents.ACCEPT_CHALLENGE;
            flow = 'challenge';
            break;
          case 'decline_challenge':
            event = BotEvents.DECLINE_CHALLENGE;
            flow = 'challenge';
            break;
          default:
            event = customId.toUpperCase();
            break;
        }
      }
    }

    return new InteractionContext({
      platform: 'discord',
      type,
      userId,
      platformUserId,
      interactionId,
      sessionId,
      flow,
      event,
      payload,
      locale: locale || 'en',
      guildId,
      channelId,
      metadata: {
        username: caller.username,
        discriminator: caller.discriminator,
        customId,
      },
      rawInteraction,
    });
  }

  /**
   * Translate action verb tokens into canonical BotEvents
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
  DiscordAdapter,
};
