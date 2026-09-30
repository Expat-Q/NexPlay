const EventEmitter = require('events');
const { NotificationType, NotificationCategory, createNotificationEvent } = require('./NotificationEvents');
const { NotificationPolicy } = require('./NotificationPolicy');
const { DiscordNotificationAdapter } = require('./adapters/DiscordNotificationAdapter');
const { TelegramNotificationAdapter } = require('./adapters/TelegramNotificationAdapter');

/**
 * BotNotificationService
 * Unified, event-driven notification hub connecting NexPlay core domain events
 * to Discord and Telegram bot delivery channels.
 */
class BotNotificationService extends EventEmitter {
  /**
   * @param {Object} options
   * @param {Object} [options.userService] - UserService instance for identity resolution
   * @param {Object} [options.db] - MongoDB database handle
   * @param {Object} [options.logger] - Logger instance
   * @param {NotificationPolicy} [options.policy] - Notification policy instance
   */
  constructor({
    userService = null,
    db = null,
    logger = console,
    policy = null,
  } = {}) {
    super();
    this.userService = userService;
    this.db = db;
    this.logger = logger;
    this.policy = policy || new NotificationPolicy();

    this.adapters = new Map();
    this.stats = {
      sent: 0,
      failed: 0,
      suppressed: 0,
      byType: {},
      byCategory: {},
    };

    // Default built-in adapters
    this.registerAdapter('discord', new DiscordNotificationAdapter({ logger: this.logger }));
    this.registerAdapter('telegram', new TelegramNotificationAdapter({ logger: this.logger }));
  }

  /**
   * Registers a platform notification delivery adapter
   * @param {'discord'|'telegram'|string} platform
   * @param {Object} adapter
   */
  registerAdapter(platform, adapter) {
    if (!platform || !adapter) return;
    this.adapters.set(String(platform).toLowerCase(), adapter);
  }

  /**
   * Retrieves an adapter by platform
   * @param {string} platform
   * @returns {Object|null}
   */
  getAdapter(platform) {
    return this.adapters.get(String(platform).toLowerCase()) || null;
  }

  /**
   * Injects or updates the Discord client
   * @param {Object} discordClient
   */
  setDiscordClient(discordClient) {
    const adapter = this.getAdapter('discord');
    if (adapter && typeof adapter.setClient === 'function') {
      adapter.setClient(discordClient);
    }
  }

  /**
   * Injects or updates the Telegram bot instance
   * @param {Object} telegramBot
   */
  setTelegramBot(telegramBot) {
    const adapter = this.getAdapter('telegram');
    if (adapter && typeof adapter.setBot === 'function') {
      adapter.setBot(telegramBot);
    }
  }

  /**
   * Resolves a user's canonical identity and connected platform IDs
   * @param {string} userId
   * @returns {Promise<Object|null>}
   */
  async resolveUser(userId) {
    if (!userId) return null;
    try {
      if (this.userService && typeof this.userService.getUserById === 'function') {
        const u = await this.userService.getUserById(userId);
        if (u) return u;
      }
      if (this.db) {
        const { ObjectId } = require('mongodb');
        let query = { _id: userId };
        if (ObjectId.isValid(userId) && String(userId).length === 24) {
          query = { $or: [{ _id: new ObjectId(userId) }, { _id: userId }, { userId: userId }] };
        }
        const u = await this.db.collection('users').findOne(query);
        if (u) return u;
      }
    } catch (err) {
      this.logger.warn?.(`[BotNotificationService] Failed to resolve user ${userId}: ${err.message}`);
    }
    return null;
  }

  /**
   * Core dispatch method. Evaluates policy, checks deduplication, and routes to platform adapters.
   * NEVER throws an unhandled error to callers.
   *
   * @param {Object} rawEvent - Raw or normalized notification event
   * @returns {Promise<{ delivered: boolean, results: Array<Object>, reason?: string }>}
   */
  async dispatch(rawEvent) {
    try {
      const event = rawEvent?.eventId ? rawEvent : createNotificationEvent(rawEvent);
      const category = event.category || NotificationCategory[event.type] || 'general';

      this._incrementStat(event.type, category);

      // If this is a direct community/channel announcement
      if (event.isCommunity && event.channelId) {
        return await this._dispatchCommunity(event);
      }

      // If targeted to a specific platform user ID without needing user resolution
      if (event.platform && event.platformUserId) {
        return await this._dispatchDirectPlatform(event);
      }

      // If targeted to a canonical NexPlay userId
      if (event.userId) {
        return await this._dispatchToUserId(event);
      }

      this.logger.warn?.(`[BotNotificationService] Notification event lacks target: ${event.eventId}`);
      this.stats.suppressed++;
      return { delivered: false, results: [], reason: 'No destination recipient specified' };
    } catch (err) {
      this.logger.error?.(`[BotNotificationService] Unexpected error in dispatch: ${err.message}`, err);
      this.stats.failed++;
      return { delivered: false, results: [], reason: err.message };
    }
  }

  /**
   * Dispatches to a canonical userId across all connected platforms
   * @private
   */
  async _dispatchToUserId(event) {
    const user = await this.resolveUser(event.userId);

    // Policy check for preferences
    const policyResult = this.policy.evaluateUserPreferences(event, user);
    if (!policyResult.allowed) {
      this.stats.suppressed++;
      this.emit('notification:suppressed', { event, reason: policyResult.reason });
      return { delivered: false, results: [], reason: policyResult.reason };
    }

    const targets = [];
    const discordId = event.platformUserId || user?.discordId || user?.authProviders?.discord?.id;
    const telegramId = user?.telegramId || user?.telegramChatId || user?.authProviders?.telegram?.id;

    if (event.platform === 'discord' && discordId) {
      targets.push({ platform: 'discord', platformUserId: discordId });
    } else if (event.platform === 'telegram' && telegramId) {
      targets.push({ platform: 'telegram', platformUserId: telegramId });
    } else {
      if (discordId) targets.push({ platform: 'discord', platformUserId: discordId });
      if (telegramId) targets.push({ platform: 'telegram', platformUserId: telegramId });
    }

    if (targets.length === 0) {
      this.stats.suppressed++;
      return { delivered: false, results: [], reason: `User ${event.userId} has no linked Discord or Telegram account` };
    }

    const results = [];
    let atLeastOneDelivered = false;

    for (const target of targets) {
      // Deduplication check per recipient
      if (this.policy.isDuplicate(event, target.platformUserId)) {
        this.stats.suppressed++;
        this.emit('notification:suppressed', { event, target, reason: 'Duplicate event suppressed' });
        results.push({ platform: target.platform, success: false, reason: 'Duplicate event' });
        continue;
      }

      const adapter = this.getAdapter(target.platform);
      if (!adapter) {
        results.push({ platform: target.platform, success: false, error: 'Adapter not found' });
        continue;
      }

      const res = await adapter.deliver(event, {
        discordId: target.platform === 'discord' ? target.platformUserId : undefined,
        telegramId: target.platform === 'telegram' ? target.platformUserId : undefined,
      });

      results.push({ platform: target.platform, ...res });
      if (res.success) {
        atLeastOneDelivered = true;
        this.stats.sent++;
        this.emit('notification:sent', { event, target, result: res });
      } else {
        this.stats.failed++;
        this.emit('notification:failed', { event, target, error: res.error });
      }
    }

    return { delivered: atLeastOneDelivered, results };
  }

  /**
   * Dispatches directly to a platform + platformUserId
   * @private
   */
  async _dispatchDirectPlatform(event) {
    if (this.policy.isDuplicate(event, event.platformUserId)) {
      this.stats.suppressed++;
      return { delivered: false, results: [], reason: 'Duplicate event' };
    }

    const adapter = this.getAdapter(event.platform);
    if (!adapter) {
      return { delivered: false, results: [], reason: `Adapter for "${event.platform}" not registered` };
    }

    const res = await adapter.deliver(event, {
      discordId: event.platform === 'discord' ? event.platformUserId : undefined,
      telegramId: event.platform === 'telegram' ? event.platformUserId : undefined,
    });

    if (res.success) {
      this.stats.sent++;
      this.emit('notification:sent', { event, result: res });
    } else {
      this.stats.failed++;
      this.emit('notification:failed', { event, error: res.error });
    }

    return { delivered: res.success, results: [{ platform: event.platform, ...res }] };
  }

  /**
   * Dispatches community broadcast
   * @private
   */
  async _dispatchCommunity(event) {
    if (this.policy.isDuplicate(event, event.channelId)) {
      this.stats.suppressed++;
      return { delivered: false, results: [], reason: 'Duplicate community announcement' };
    }

    const platform = event.platform || 'discord';
    const adapter = this.getAdapter(platform);
    if (!adapter) {
      return { delivered: false, results: [], reason: `Adapter for "${platform}" not registered` };
    }

    const res = await adapter.deliver(event, { channelId: event.channelId, guildId: event.guildId });
    if (res.success) {
      this.stats.sent++;
      this.emit('notification:sent', { event, result: res });
    } else {
      this.stats.failed++;
      this.emit('notification:failed', { event, error: res.error });
    }

    return { delivered: res.success, results: [{ platform, ...res }] };
  }

  // -------------------------------------------------------------
  // High-Level Domain Notification Conveniences
  // -------------------------------------------------------------

  /**
   * Dispatches matchmaking pairing notification to both players
   */
  async notifyMatchFound({ player1Id, player2Id, player1Name, player2Name, game, roomId, playUrl = null }) {
    const promises = [];

    if (player1Id) {
      promises.push(
        this.dispatch({
          type: NotificationType.MATCH_FOUND,
          userId: player1Id,
          payload: {
            game,
            roomId,
            opponentName: player2Name || 'Opponent',
            playUrl,
          },
        })
      );
    }

    if (player2Id) {
      promises.push(
        this.dispatch({
          type: NotificationType.MATCH_FOUND,
          userId: player2Id,
          payload: {
            game,
            roomId,
            opponentName: player1Name || 'Opponent',
            playUrl,
          },
        })
      );
    }

    return Promise.all(promises);
  }

  /**
   * Dispatches challenge received notification
   */
  async notifyChallengeReceived({ challengerId, challengerName, challengedId, game, wager, challengeId }) {
    return this.dispatch({
      type: NotificationType.CHALLENGE_RECEIVED,
      userId: challengedId,
      payload: {
        challengerName: challengerName || 'A Player',
        game,
        wager,
        challengeId,
      },
    });
  }

  /**
   * Dispatches tournament match ready notification
   */
  async notifyTournamentMatchReady({ tournamentId, tournamentName, round, player1Id, player2Id, p1Name, p2Name, matchUrl }) {
    const promises = [];
    if (player1Id) {
      promises.push(
        this.dispatch({
          type: NotificationType.TOURNAMENT_MATCH_READY,
          userId: player1Id,
          payload: {
            tournamentId,
            tournamentName,
            round,
            opponentName: p2Name || 'Opponent',
            matchUrl,
          },
        })
      );
    }
    if (player2Id) {
      promises.push(
        this.dispatch({
          type: NotificationType.TOURNAMENT_MATCH_READY,
          userId: player2Id,
          payload: {
            tournamentId,
            tournamentName,
            round,
            opponentName: p1Name || 'Opponent',
            matchUrl,
          },
        })
      );
    }
    return Promise.all(promises);
  }

  /**
   * Broadcasts tournament start to guild or participants
   */
  async notifyTournamentStarted({ tournamentId, tournamentName, participantUserIds = [], channelId = null, guildId = null }) {
    const promises = [];

    if (channelId) {
      promises.push(
        this.dispatch({
          type: NotificationType.TOURNAMENT_STARTED,
          platform: 'discord',
          isCommunity: true,
          channelId,
          guildId,
          payload: { tournamentId, tournamentName },
        })
      );
    }

    for (const userId of participantUserIds) {
      promises.push(
        this.dispatch({
          type: NotificationType.TOURNAMENT_STARTED,
          userId,
          payload: { tournamentId, tournamentName },
        })
      );
    }

    return Promise.all(promises);
  }

  /**
   * Dispatches daily rewards reminder
   */
  async notifyDailyAvailable({ userId, streak = 1, rewardXp = 50 }) {
    return this.dispatch({
      type: NotificationType.DAILY_AVAILABLE,
      userId,
      payload: { streak, rewardXp },
    });
  }

  /**
   * Returns current notification metrics
   */
  getMetrics() {
    return { ...this.stats };
  }

  _incrementStat(type, category) {
    this.stats.byType[type] = (this.stats.byType[type] || 0) + 1;
    this.stats.byCategory[category] = (this.stats.byCategory[category] || 0) + 1;
  }
}

// Singleton helper instance
let defaultNotificationService = null;

function getBotNotificationService(options = {}) {
  if (!defaultNotificationService) {
    defaultNotificationService = new BotNotificationService(options);
  }
  return defaultNotificationService;
}

function setBotNotificationService(instance) {
  defaultNotificationService = instance;
}

module.exports = {
  BotNotificationService,
  getBotNotificationService,
  setBotNotificationService,
};
