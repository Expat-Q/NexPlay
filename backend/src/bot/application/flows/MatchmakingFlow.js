const { BotFlow, ApplicationResult } = require('./BotFlow');
const { BotEvents } = require('../../core/BotEvents');
const { ValidationError, NotFoundError, ForbiddenError } = require('../../core/BotErrors');
const { defaultMatchmakingService } = require('../services/MatchmakingApplicationService');
const MatchmakingViewModel = require('../viewModels/MatchmakingViewModel');

/**
 * Matchmaking Flow Definition (State Machine)
 */
const MatchmakingFlowDefinition = {
  flow: 'matchmaking',
  name: 'matchmaking',
  initialState: 'idle',
  states: {
    idle: {
      transitions: {
        [BotEvents.OPEN_LIVE]: 'select_game',
        [BotEvents.START_MATCHMAKING]: 'joining_queue',
        [BotEvents.SELECT_GAME]: 'select_game',
        [BotEvents.JOIN_QUEUE]: 'joining_queue',
        [BotEvents.HOME]: 'idle',
      },
    },
    select_game: {
      transitions: {
        [BotEvents.SELECT_GAME]: 'confirm',
        [BotEvents.START_MATCHMAKING]: 'joining_queue',
        [BotEvents.JOIN_QUEUE]: 'joining_queue',
        [BotEvents.BACK]: 'idle',
        [BotEvents.HOME]: 'idle',
      },
    },
    confirm: {
      transitions: {
        [BotEvents.JOIN_QUEUE]: 'joining_queue',
        [BotEvents.CONFIRM]: 'joining_queue',
        [BotEvents.CANCEL]: 'select_game',
        [BotEvents.BACK]: 'select_game',
        [BotEvents.HOME]: 'idle',
      },
    },
    joining_queue: {
      transitions: {
        SUCCESS_QUEUED: 'queued',
        SUCCESS_MATCHED: 'matched',
        [BotEvents.CANCEL_QUEUE]: 'cancelled',
        [BotEvents.CANCEL]: 'cancelled',
        ERROR: 'failed',
      },
    },
    queued: {
      transitions: {
        [BotEvents.REFRESH_QUEUE]: 'queued',
        [BotEvents.REFRESH]: 'queued',
        [BotEvents.CANCEL_QUEUE]: 'cancelled',
        [BotEvents.CANCEL]: 'cancelled',
        MATCH_FOUND: 'matched',
        TIMEOUT: 'expired',
        [BotEvents.HOME]: 'queued',
      },
    },
    matched: {
      transitions: {
        [BotEvents.OPEN_MATCH]: 'starting_match',
        [BotEvents.HOME]: 'idle',
      },
    },
    starting_match: {
      transitions: {
        [BotEvents.HOME]: 'idle',
      },
    },
    cancelled: {
      transitions: {
        [BotEvents.START_MATCHMAKING]: 'select_game',
        [BotEvents.SELECT_GAME]: 'select_game',
        [BotEvents.OPEN_LIVE]: 'select_game',
        [BotEvents.HOME]: 'idle',
      },
    },
    expired: {
      transitions: {
        [BotEvents.START_MATCHMAKING]: 'select_game',
        [BotEvents.SELECT_GAME]: 'select_game',
        [BotEvents.OPEN_LIVE]: 'select_game',
        [BotEvents.HOME]: 'idle',
      },
    },
    failed: {
      transitions: {
        [BotEvents.START_MATCHMAKING]: 'select_game',
        [BotEvents.SELECT_GAME]: 'select_game',
        [BotEvents.OPEN_LIVE]: 'select_game',
        [BotEvents.HOME]: 'idle',
      },
    },
  },
};

/**
 * Platform-Agnostic Live Matchmaking Application Flow
 */
class MatchmakingFlow extends BotFlow {
  constructor({ matchmakingService = defaultMatchmakingService, userService = null } = {}) {
    super({
      name: 'matchmaking',
      isSessionBound: false,
      flowDefinition: MatchmakingFlowDefinition,
    });
    this.flowDefinition = MatchmakingFlowDefinition;
    this.matchmakingService = matchmakingService;
    this.userService = userService;
    this.SUPPORTED_GAMES = ['CHESS', 'CHECKERS', 'LUDO'];
  }

  /**
   * Handle incoming normalized interaction context
   */
  async handle(context, session = null) {
    const event = context.event || BotEvents.OPEN_LIVE;
    const payload = context.payload || {};
    const platformUserId = context.platformUserId;
    const username = context.metadata?.username || 'Gladiator';

    // 1. Navigation overrides
    if (event === BotEvents.CANCEL_QUEUE || event === BotEvents.CANCEL) {
      return this._handleCancel(context, session);
    }

    if (event === BotEvents.REFRESH_QUEUE || event === BotEvents.REFRESH) {
      return this._handleRefresh(context, session);
    }

    // 2. Direct game selection or queue entry
    const gameParam = payload.gameType || payload.game || payload.param || context.metadata?.game;
    const requestedGame = gameParam ? gameParam.toUpperCase() : null;

    if (requestedGame && !this.SUPPORTED_GAMES.includes(requestedGame)) {
      throw new ValidationError(`Game '${requestedGame}' is not supported for live matchmaking. Choose Chess, Checkers, or Ludo.`);
    }

    // If no game selected yet, show Game Selection UI
    if (!requestedGame && !session?.data?.gameType) {
      const vm = new MatchmakingViewModel({
        state: 'select_game',
        game: 'CHESS',
        message: 'Select an arena to enter live ranked matchmaking:',
        guildId: context.guildId,
        channelId: context.channelId,
      });

      if (session) {
        session.state = 'select_game';
      }

      return ApplicationResult.ok(vm, {
        flow: this.name,
        state: 'select_game',
      });
    }

    // 3. User selected game or issued /live <game>
    const activeGame = requestedGame || session?.data?.gameType || 'CHESS';

    if (session) {
      session.data.gameType = activeGame;
      session.data.guildId = context.guildId;
      session.data.channelId = context.channelId;
    }

    // Join Matchmaking Pool
    const queueResult = await this.matchmakingService.joinQueue({
      userId: context.userId,
      platformUserId,
      username,
      platform: context.platform,
      guildId: context.guildId,
      channelId: context.channelId,
      gameType: activeGame,
      timeControl: payload.timeControl || 'RAPID (10m)',
    });

    // Case A: Opponent Found Immediately!
    if (queueResult.matched) {
      const vm = new MatchmakingViewModel({
        state: 'matched',
        game: queueResult.gameType,
        opponent: queueResult.opponent,
        battle: {
          id: queueResult.battleId,
          roomId: queueResult.roomId,
          timeControl: queueResult.timeControl,
        },
        matchUrl: queueResult.matchUrl,
        message: `Opponent found! You have been paired against @${queueResult.opponent.username}.`,
        guildId: context.guildId,
        channelId: context.channelId,
      });

      if (session) {
        session.state = 'matched';
        session.data.battleId = queueResult.battleId;
        session.data.roomId = queueResult.roomId;
        session.data.matchUrl = queueResult.matchUrl;
      }

      const effects = [];
      if (queueResult.opponent && queueResult.opponent.platformUserId) {
        effects.push({
          type: 'SEND_MATCH_FOUND_NOTIFICATION',
          payload: {
            recipientPlatformId: queueResult.opponent.platformUserId,
            opponentUsername: username,
            gameType: queueResult.gameType,
            roomId: queueResult.roomId,
            matchUrl: queueResult.opponentMatchUrl,
            platform: queueResult.opponent.platform,
          },
        });
      }

      return ApplicationResult.ok(vm, {
        flow: this.name,
        state: 'matched',
        effects,
      });
    }

    // Case B: Enqueued / Waiting in Pool
    const vm = new MatchmakingViewModel({
      state: 'queued',
      game: queueResult.gameType,
      queuePosition: queueResult.position || 1,
      estimatedWait: '~30s',
      joinedAt: queueResult.joinedAt,
      message: queueResult.alreadyQueued
        ? `You are already in the ${queueResult.gameType} matchmaking queue.`
        : `Searching for ${queueResult.gameType} opponent...`,
      guildId: context.guildId,
      channelId: context.channelId,
    });

    if (session) {
      session.state = 'queued';
      session.data.joinedAt = queueResult.joinedAt;
    }

    return ApplicationResult.ok(vm, {
      flow: this.name,
      state: 'queued',
    });
  }

  /**
   * Handle Queue Refresh
   */
  async _handleRefresh(context, session) {
    const gameType = session?.data?.gameType || context.payload?.gameType || 'CHESS';
    const status = await this.matchmakingService.getQueueStatus({
      userId: context.userId,
      platformUserId: context.platformUserId,
      gameType,
    });

    const vm = new MatchmakingViewModel({
      state: status.inQueue ? 'queued' : 'idle',
      game: status.gameType || gameType,
      queuePosition: status.position || 1,
      estimatedWait: '~30s',
      joinedAt: status.joinedAt || Date.now(),
      message: status.inQueue
        ? `Queue refreshed: Position #${status.position} (${status.queueLength} in pool).`
        : 'You are not currently in a matchmaking queue.',
      guildId: context.guildId,
      channelId: context.channelId,
    });

    if (session) {
      session.state = status.inQueue ? 'queued' : 'idle';
    }

    return ApplicationResult.ok(vm, {
      flow: this.name,
      state: status.inQueue ? 'queued' : 'idle',
    });
  }

  /**
   * Handle Queue Cancellation
   */
  async _handleCancel(context, session) {
    const gameType = session?.data?.gameType || context.payload?.gameType || null;
    const cancelRes = await this.matchmakingService.cancelQueue({
      userId: context.userId,
      platformUserId: context.platformUserId,
      gameType,
    });

    const vm = new MatchmakingViewModel({
      state: 'cancelled',
      game: cancelRes.gameType || gameType || 'CHESS',
      message: 'You left the matchmaking queue. Select a game to search again anytime!',
      guildId: context.guildId,
      channelId: context.channelId,
    });

    if (session) {
      session.state = 'cancelled';
    }

    return ApplicationResult.ok(vm, {
      flow: this.name,
      state: 'cancelled',
    });
  }
}

module.exports = {
  MatchmakingFlow,
  MatchmakingFlowDefinition,
};
