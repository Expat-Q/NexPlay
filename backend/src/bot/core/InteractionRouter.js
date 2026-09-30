const {
  UnsupportedActionError,
  BotError,
  InvalidInteractionError,
  UnknownFlowError,
  UnknownEventError,
  SessionRequiredError,
} = require('./BotErrors');
const { InteractionContext } = require('./InteractionContext');
const { BotEvents } = require('./BotEvents');
const { defaultSessionManager } = require('./InteractionSessionManager');
const { defaultFlowRegistry } = require('../application/FlowRegistry');
const { ApplicationResult } = require('../application/flows/BotFlow');
const AnalyticsService = require('../analytics/AnalyticsService');
const { AnalyticsEventNames } = require('../analytics/AnalyticsEvents');

/**
 * Canonical Bot Action Types for NexPlay V2 (Backward-Compatibility)
 */
const ActionTypes = Object.freeze({
  // Navigation & Hub
  HOME_OPEN: 'HOME_OPEN',
  HELP_VIEW: 'HELP_VIEW',
  ABOUT_VIEW: 'ABOUT_VIEW',

  // Gameplay & Matchmaking
  PLAY_SELECT_GAME: 'PLAY_SELECT_GAME',
  MATCHMAKING_START: 'MATCHMAKING_START',
  MATCHMAKING_CANCEL: 'MATCHMAKING_CANCEL',

  // 1v1 Duels & Challenges
  CHALLENGE_CREATE: 'CHALLENGE_CREATE',
  CHALLENGE_ACCEPT: 'CHALLENGE_ACCEPT',
  CHALLENGE_DECLINE: 'CHALLENGE_DECLINE',

  // Tournaments
  TOURNAMENT_LIST: 'TOURNAMENT_LIST',
  TOURNAMENT_CREATE: 'TOURNAMENT_CREATE',
  TOURNAMENT_JOIN: 'TOURNAMENT_JOIN',
  TOURNAMENT_BRACKET: 'TOURNAMENT_BRACKET',

  // Profile, Stats & Progression
  PROFILE_VIEW: 'PROFILE_VIEW',
  LEADERBOARD_VIEW: 'LEADERBOARD_VIEW',
  DAILY_CLAIM: 'DAILY_CLAIM',

  // Wallet & Assets
  WALLET_VIEW: 'WALLET_VIEW',
  DEPOSIT_VIEW: 'DEPOSIT_VIEW',
  WITHDRAW_OPEN: 'WITHDRAW_OPEN',

  // Server Admin
  SETUP_VIEW: 'SETUP_VIEW',
  SETUP_SAVE: 'SETUP_SAVE',

  // Semantic Flow Transitions
  FLOW_TRANSITION: 'FLOW_TRANSITION',
  FLOW_CANCEL: 'FLOW_CANCEL',
  FLOW_BACK: 'FLOW_BACK',
  FLOW_HOME: 'FLOW_HOME',
});

/**
 * Platform-Agnostic Interaction Router
 *
 * Central dispatcher connecting normalized interaction contexts with session management,
 * state machines, and application flow orchestrators.
 */
class InteractionRouter {
  /**
   * @param {Object} [options]
   * @param {import('./InteractionSessionManager').InteractionSessionManager} [options.sessionManager]
   * @param {import('../application/FlowRegistry').FlowRegistry} [options.flowRegistry]
   */
  constructor({
    sessionManager = defaultSessionManager,
    flowRegistry = defaultFlowRegistry,
    analyticsService = AnalyticsService,
    registerCompatibilityBridges = true,
  } = {}) {
    this.handlers = new Map();
    this.middlewares = [];
    this.sessionManager = sessionManager;
    this.flowRegistry = flowRegistry;
    this.analyticsService = analyticsService;

    if (registerCompatibilityBridges) {
      this._registerDefaultCompatibilityBridges();
    }
  }

  /**
   * Register default lightweight bridges for unmigrated domain features
   */
  _registerDefaultCompatibilityBridges() {
    // 1. Play / Game Bridge
    const playBridge = async (ctx) => {
      const { GameViewModel } = require('../application/viewModels');
      const gameKey = ctx.payload?.gameType || ctx.payload?.game || 'chess';
      const titles = { chess: 'Chess Masters', checkers: 'Checkers Royale', ludo: 'Ludo Superstars' };
      return new GameViewModel({
        gameKey,
        title: titles[gameKey] || 'Arena Game',
        description: 'Compete in live matches or solo practice on Base.',
        activeQueueCount: 3,
      });
    };
    this.register(BotEvents.OPEN_PLAY, playBridge);
    this.register(BotEvents.SELECT_GAME, playBridge);

    // 2. Profile Bridge
    const profileBridge = async (ctx) => {
      const { ProfileViewModel } = require('../application/viewModels');
      const username = ctx.metadata?.username || 'Gladiator';
      return new ProfileViewModel({
        userId: ctx.userId || ctx.platformUserId || 'demo_user',
        username,
        level: 1,
        xp: 150,
        elo: 1200,
        wins: 5,
        losses: 2,
        winRate: 71.4,
      });
    };
    this.register(BotEvents.OPEN_PROFILE, profileBridge);
    this.register(BotEvents.VIEW_STATS, profileBridge);

    // 3. Tournament Bridge
    const tournamentBridge = async () => {
      const { TournamentViewModel } = require('../application/viewModels');
      return new TournamentViewModel({
        tournamentId: 't_demo_1',
        title: '8-Player Base Community Cup',
        gameType: 'CHESS',
        status: 'OPEN',
        currentParticipants: 4,
        maxParticipants: 8,
        prizePool: 'Free (XP & Roles)',
      });
    };
    this.register(BotEvents.OPEN_TOURNAMENTS, tournamentBridge);
    this.register(BotEvents.LIST_TOURNAMENTS, tournamentBridge);

    // 4. Leaderboard Bridge
    const leaderboardBridge = async (ctx) => {
      const { LeaderboardViewModel } = require('../application/viewModels');
      return new LeaderboardViewModel({
        title: 'Server Power Rankings',
        gameType: 'ALL',
        scope: 'SERVER',
        entries: [
          { rank: 1, username: 'BaseKing', elo: 1650, wins: 42, losses: 10, isCaller: false },
          { rank: 2, username: ctx.metadata?.username || 'Gladiator', elo: 1420, wins: 20, losses: 8, isCaller: true },
        ],
      });
    };
    this.register(BotEvents.OPEN_LEADERBOARD, leaderboardBridge);
    this.register(BotEvents.VIEW_LEADERBOARDS, leaderboardBridge);

    // 5. Daily Checkin Bridge
    const dailyBridge = async (ctx) => {
      const { DailyViewModel } = require('../application/viewModels');
      return new DailyViewModel({
        userId: ctx.userId || ctx.platformUserId || 'demo_user',
        username: ctx.metadata?.username || 'Gladiator',
        success: true,
        rewardXp: 50,
        currentStreak: 2,
        longestStreak: 5,
      });
    };
    this.register(BotEvents.OPEN_DAILY, dailyBridge);
    this.register(BotEvents.CLAIM_DAILY, dailyBridge);

    // 6. Wallet & Register Bridge
    const walletBridge = async (ctx) => {
      const { WalletViewModel } = require('../application/viewModels');
      return new WalletViewModel({
        userId: ctx.userId || ctx.platformUserId || 'demo_user',
        walletAddress: '0x1234567890abcdef1234567890abcdef12345678',
        isLinked: true,
        ethBalance: '0.0500',
        usdcBalance: '10.00',
        points: 250,
      });
    };
    this.register(BotEvents.OPEN_WALLET, walletBridge);
    this.register(BotEvents.VIEW_WALLET, walletBridge);
    this.register(BotEvents.VIEW_DEPOSIT, walletBridge);
    this.register(BotEvents.OPEN_WITHDRAW, walletBridge);
    this.register(BotEvents.OPEN_REGISTER, walletBridge);
    this.register('OPEN_REGISTER', walletBridge);

    // 7. Challenge Bridge
    const challengeBridge = async (ctx) => {
      const { DuelViewModel } = require('../application/viewModels');
      const hasOpponent = Boolean(ctx.payload?.opponentId || ctx.payload?.opponent);
      return new DuelViewModel({
        battleId: 'b_demo_1',
        challengerUsername: ctx.metadata?.username || 'Challenger',
        opponentUsername: ctx.payload?.opponentUsername || 'Opponent',
        gameType: ctx.payload?.gameType || 'CHESS',
        status: hasOpponent ? 'PENDING' : 'SELECT_OPPONENT',
      });
    };
    this.register(BotEvents.CREATE_CHALLENGE, challengeBridge);
    this.register(BotEvents.SELECT_OPPONENT, challengeBridge);
  }

  /**
   * Register a middleware to intercept interaction contexts before handler/flow execution
   * @param {Function} middlewareFn - async (context, next) => result
   */
  use(middlewareFn) {
    if (typeof middlewareFn !== 'function') {
      throw new Error('Middleware must be a function');
    }
    this.middlewares.push(middlewareFn);
    return this;
  }

  /**
   * Register a legacy flow handler for a canonical action
   * @param {string} action - Canonical Action Type
   * @param {Function} handler - async (context) => ViewModel|Object
   */
  register(action, handler) {
    if (typeof handler !== 'function') {
      throw new Error(`Handler for action "${action}" must be a function.`);
    }
    this.handlers.set(action, handler);
    return this;
  }

  /**
   * Check if a legacy handler is registered for a canonical action
   * @param {string} action
   * @returns {boolean}
   */
  has(action) {
    if (!action) return false;
    return this.handlers.has(action)
      || this.handlers.has(String(action).toLowerCase())
      || this.handlers.has(String(action).toUpperCase());
  }

  /**
   * Retrieve legacy handler for an action
   * @param {string} action
   * @returns {Function|null}
   */
  _getLegacyHandler(action) {
    if (!action) return null;
    return this.handlers.get(action)
      || this.handlers.get(String(action).toLowerCase())
      || this.handlers.get(String(action).toUpperCase())
      || null;
  }

  /**
   * Unregister an action handler
   * @param {string} action
   */
  unregister(action) {
    return this.handlers.delete(action)
      || this.handlers.delete(String(action).toLowerCase())
      || this.handlers.delete(String(action).toUpperCase());
  }

  /**
   * Clear all registered handlers & middlewares
   */
  clear() {
    this.handlers.clear();
    this.middlewares = [];
  }

  /**
   * Central Pipeline: Process and dispatch normalized or raw interaction into application flows
   *
   * @param {InteractionContext|Object} contextOrRaw - Normalized InteractionContext or raw platform payload
   * @param {Object} [options]
   * @param {'discord'|'telegram'} [options.platform]
   * @param {string} [options.userId=null]
   * @returns {Promise<ApplicationResult>} Normalized ApplicationResult
   */
  async handle(contextOrRaw, options = {}) {
    let context;

    try {
      // 1. Normalize Context
      if (contextOrRaw instanceof InteractionContext) {
        context = contextOrRaw;
      } else {
        context = this._normalizeRawPayload(contextOrRaw, options);
      }

      // 2. Validate Context
      if (!context || !context.platform || (!context.platformUserId && !context.userId)) {
        throw new InvalidInteractionError('InteractionContext lacks required platform or user identity.');
      }

      // Non-blocking telemetry: interaction dispatched
      if (this.analyticsService?.track) {
        await this.analyticsService.track(AnalyticsEventNames.INTERACTION_DISPATCHED, {
          userId: context.userId || context.platformUserId,
          platform: context.platform,
          feature: context.flow || 'system',
          action: context.action || context.event,
          metadata: {
            guildId: context.guildId,
            channelId: context.channelId,
            sessionId: context.sessionId,
            event: context.event,
          },
        }).catch(() => {});
      }

      // 3. Execute Middleware Chain
      let index = 0;
      const executePipeline = async (ctx) => {
        if (index < this.middlewares.length) {
          const mw = this.middlewares[index++];
          return await mw(ctx, () => executePipeline(ctx));
        }
        return await this._dispatchToFlowOrHandler(ctx);
      };

      const result = await executePipeline(context);

      // Non-blocking telemetry: interaction succeeded
      if (this.analyticsService?.track) {
        await this.analyticsService.track(AnalyticsEventNames.INTERACTION_SUCCEEDED, {
          userId: context.userId || context.platformUserId,
          platform: context.platform,
          feature: context.flow || 'system',
          action: context.action || context.event,
          metadata: {
            state: result instanceof ApplicationResult ? result.state : (context.session?.state || 'complete'),
            flow: context.flow,
          },
        }).catch(() => {});
      }

      // Wrap raw return values into ApplicationResult if needed
      if (result instanceof ApplicationResult) {
        return result;
      }

      return ApplicationResult.success({
        flow: context.flow || 'default',
        state: context.session?.state || 'complete',
        session: context.session,
        viewModel: result,
      });
    } catch (err) {
      // Non-blocking telemetry: interaction failed
      if (this.analyticsService?.track) {
        await this.analyticsService.track(AnalyticsEventNames.INTERACTION_FAILED, {
          userId: context?.userId || context?.platformUserId,
          platform: context?.platform || options.platform || 'unknown',
          feature: context?.flow || 'system',
          action: context?.action || context?.event || 'unknown',
          metadata: {
            errorName: err.name,
            errorMessage: err.message,
            errorCode: err.code || 500,
          },
        }).catch(() => {});
      }

      return ApplicationResult.error(err, {
        flow: context?.flow,
        session: context?.session,
      });
    }
  }

  /**
   * Dispatch context to flow or registered legacy handler
   */
  async _dispatchToFlowOrHandler(context) {
    const event = context.event;

    // Direct legacy action or explicit FLOW_TRANSITION handler
    if (this.has(event) && event === ActionTypes.FLOW_TRANSITION) {
      const legacyHandler = this._getLegacyHandler(event);
      if (legacyHandler) {
        return await legacyHandler(context);
      }
    }

    let targetFlowName = context.flow || this.flowRegistry.getFlowForEvent(event);

    if (!targetFlowName && (event === 'REFRESH' || event === 'HOME' || event === 'OPEN_HOME')) {
      targetFlowName = 'home';
    }

    // If explicit BotFlow registered in FlowRegistry
    if (targetFlowName && this.flowRegistry.hasFlow(targetFlowName)) {
      const flow = this.flowRegistry.getFlow(targetFlowName);
      context.flow = flow.name;

      // If flow has a FlowDefinition, ensure stateMachine has it registered
      if (flow.flowDefinition && this.sessionManager?.stateMachine) {
        this.sessionManager.stateMachine.registerFlow(flow.flowDefinition);
      }

      let session = null;

      // Handle Session Resolution if flow is session-bound or session ID present
      if (flow.isSessionBound || context.sessionId) {
        if (context.sessionId) {
          session = await this.sessionManager.getSession(context.sessionId);
          if (!session) {
            throw new SessionRequiredError(event, `Session "${context.sessionId}" not found or expired.`);
          }

          // Validate ownership
          this.sessionManager._validateOwnership({
            session,
            userId: context.userId,
            platform: context.platform,
            platformUserId: context.platformUserId,
          });

          // If event is not an entry-point opener, execute guarded transition
          if (event && typeof event === 'string' && !event.startsWith('OPEN_')) {
            const trans = await this.sessionManager.transition({
              sessionId: session.id,
              userId: context.userId,
              platform: context.platform,
              platformUserId: context.platformUserId,
              interactionId: context.interactionId,
              expectedVersion: context.payload?.expectedVersion,
              event,
              payload: context.payload,
              context,
            });

            session = trans.session;
            context.session = session;
            context.transitionResult = trans;
          } else {
            context.session = session;
          }
        } else if (flow.isSessionBound && !event.startsWith('OPEN_')) {
          // Check for existing active session by user
          session = context.userId
            ? await this.sessionManager.getActiveSession(context.userId, flow.name)
            : await this.sessionManager.getActiveSessionByPlatformUser(context.platform, context.platformUserId, flow.name);

          if (!session) {
            // Create initial session for flow
            session = await this.sessionManager.createSession({
              userId: context.userId,
              platform: context.platform,
              platformUserId: context.platformUserId,
              flow: flow.name,
              initialState: 'idle',
              initialData: context.payload,
            });
          }

          // Execute transition on active session
          const trans = await this.sessionManager.transition({
            sessionId: session.id,
            userId: context.userId,
            platform: context.platform,
            platformUserId: context.platformUserId,
            interactionId: context.interactionId,
            event,
            payload: context.payload,
            context,
          });

          session = trans.session;
          context.session = session;
          context.transitionResult = trans;
        }
      }

      return await flow.handle(context, session);
    }

    // Legacy ActionTypes handler fallback
    const legacyHandler = this._getLegacyHandler(event) || this._getLegacyHandler(context.action);
    if (legacyHandler) {
      const legacyResult = await legacyHandler(context);
      return legacyResult;
    }

    // No matching flow or handler
    throw new UnknownEventError(event, `No registered flow or handler found for event "${event}".`);
  }

  /**
   * Helper to normalize raw transport payload using adapters
   */
  _normalizeRawPayload(rawPayload, options = {}) {
    const isTg = options.platform === 'telegram' || rawPayload.callback_query || rawPayload.update_id || (rawPayload.message && rawPayload.message.chat);
    if (isTg) {
      const { TelegramAdapter } = require('../adapters/telegram/TelegramAdapter');
      return TelegramAdapter.normalize(rawPayload, options);
    }

    const { DiscordAdapter } = require('../adapters/discord/DiscordAdapter');
    return DiscordAdapter.normalize(rawPayload, options);
  }

  /**
   * Legacy dispatch method (Phase 1 & 2 backwards compatibility)
   */
  async dispatch(actionOrContext, maybeContext = {}) {
    let action;
    let context;

    if (actionOrContext instanceof InteractionContext) {
      action = actionOrContext.action || actionOrContext.event;
      context = actionOrContext;
    } else if (typeof actionOrContext === 'object' && actionOrContext !== null) {
      action = actionOrContext.action || actionOrContext.event;
      context = actionOrContext;
    } else {
      action = actionOrContext;
      context = maybeContext;
    }

    if (!action || (!this.has(action) && !this.flowRegistry.hasFlow(this.flowRegistry.getFlowForEvent(action)))) {
      throw new UnsupportedActionError(action || 'UNKNOWN', `No registered handler found for action "${action}".`);
    }

    const enrichedContext = context instanceof InteractionContext
      ? context
      : new InteractionContext({
          platform: context.platform,
          userId: context.userId,
          platformUserId: context.platformUserId,
          guildId: context.guildId,
          channelId: context.channelId,
          interactionId: context.interactionId,
          sessionId: context.sessionId || context.session?.id,
          event: action,
          action,
          payload: context.params || context.payload || {},
          metadata: context.metadata || {},
          session: context.session || null,
          transitionResult: context.transitionResult || null,
          rawInteraction: context.rawInteraction || null,
        });

    let index = 0;
    const executePipeline = async (ctx) => {
      if (index < this.middlewares.length) {
        const mw = this.middlewares[index++];
        return await mw(ctx, () => executePipeline(ctx));
      }
      return await this._dispatchToFlowOrHandler(ctx);
    };

    try {
      return await executePipeline(enrichedContext);
    } catch (err) {
      if (err instanceof BotError) {
        throw err;
      }
      throw new BotError('INTERNAL_ERROR', 'An unexpected error occurred processing your request.', err.message, 500, err);
    }
  }

  /**
   * Dispatch session transition and delegate result to flow handler
   */
  async dispatchSessionTransition({
    sessionId,
    event,
    payload = {},
    context,
    expectedVersion = null,
  }) {
    const transitionResult = await this.sessionManager.transition({
      sessionId,
      userId: context.userId,
      platform: context.platform,
      platformUserId: context.platformUserId,
      interactionId: context.interactionId,
      expectedVersion,
      event,
      payload,
      context,
    });

    if (this.has(ActionTypes.FLOW_TRANSITION)) {
      const enriched = new InteractionContext({
        platform: context.platform,
        userId: context.userId,
        platformUserId: context.platformUserId,
        guildId: context.guildId,
        channelId: context.channelId,
        interactionId: context.interactionId,
        sessionId: transitionResult.session.id,
        event: ActionTypes.FLOW_TRANSITION,
        payload,
        metadata: context.metadata,
        session: transitionResult.session,
        transitionResult,
        rawInteraction: context.rawInteraction,
      });

      return this.dispatch(ActionTypes.FLOW_TRANSITION, enriched);
    }

    return transitionResult;
  }
}

const defaultRouter = new InteractionRouter();

module.exports = {
  ActionTypes,
  InteractionRouter,
  defaultRouter,
};
