const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../../../config/database.config');
const { BrandConfig } = require('../designSystem');

/**
 * Platform-Agnostic Matchmaking Application Service
 * Manages live matchmaking queues, atomic player pairing, and match creation.
 * Connects both Discord and Telegram interfaces to the canonical NexPlay matchmaking pool.
 */
class MatchmakingApplicationService {
  constructor({ db = null, appUrl = null } = {}) {
    this.db = db;
    this.appUrl = appUrl || process.env.FRONTEND_URL || BrandConfig.APP_URL || 'https://www.nexplaygame.xyz';
    // Active Live Queues: gameKey -> Array<{ userId, platformUserId, username, platform, guildId, channelId, joinedAt, rating }>
    this.queues = new Map();
    this.QUEUE_TTL_MS = 120000; // 2 minutes queue expiry
  }

  _getDb() {
    if (this.db) return this.db;
    try {
      return getDatabase();
    } catch (_) {
      return null;
    }
  }

  _getQueueKey(gameType, guildId = null) {
    const cleanGame = (gameType || 'chess').toLowerCase();
    return cleanGame;
  }

  _purgeStale(cleanGame) {
    const now = Date.now();
    if (!this.queues.has(cleanGame)) {
      this.queues.set(cleanGame, []);
      return [];
    }
    const current = this.queues.get(cleanGame);
    const active = current.filter((entry) => now - entry.joinedAt < this.QUEUE_TTL_MS);
    this.queues.set(cleanGame, active);
    return active;
  }

  /**
   * Join Matchmaking Queue
   */
  async joinQueue({
    userId,
    platformUserId = null,
    username = 'Gladiator',
    platform = 'discord',
    guildId = null,
    channelId = null,
    gameType = 'chess',
    timeControl = 'RAPID (10m)',
  } = {}) {
    const cleanGame = (gameType || 'chess').toLowerCase();
    const effectiveUserId = userId || platformUserId;
    const now = Date.now();

    const activeQueue = this._purgeStale(cleanGame);

    // 1. Check if user is already queued (duplicate queue protection)
    const existingIndex = activeQueue.findIndex(
      (e) => (userId && e.userId === userId) || (platformUserId && e.platformUserId === platformUserId)
    );

    if (existingIndex !== -1) {
      return {
        matched: false,
        alreadyQueued: true,
        position: existingIndex + 1,
        queueLength: activeQueue.length,
        joinedAt: activeQueue[existingIndex].joinedAt,
        gameType: cleanGame.toUpperCase(),
      };
    }

    const userEntry = {
      userId: effectiveUserId,
      platformUserId: platformUserId || userId,
      username: username || 'Gladiator',
      platform: platform || 'discord',
      guildId: guildId || null,
      channelId: channelId || null,
      joinedAt: now,
      timeControl,
    };

    // 2. Check if an opponent is waiting in the queue
    if (activeQueue.length > 0) {
      const opponentEntry = activeQueue.shift(); // Longest-waiting opponent
      this.queues.set(cleanGame, activeQueue);

      const battleId = uuidv4();
      const roomId = `${cleanGame}-${battleId.slice(0, 8)}`;
      const timeLimitSecs = timeControl && timeControl.includes('BLITZ') ? 180 : 600;

      const db = this._getDb();
      if (db) {
        try {
          await db.collection('battles').insertOne({
            id: battleId,
            battle_id: battleId,
            roomId,
            platform: userEntry.platform,
            guildId: userEntry.guildId || opponentEntry.guildId || null,
            channelId: userEntry.channelId || opponentEntry.channelId || null,
            challengerId: userEntry.userId,
            challengerDiscordId: userEntry.platform === 'discord' ? userEntry.platformUserId : null,
            challengerTelegramId: userEntry.platform === 'telegram' ? userEntry.platformUserId : null,
            challengerUsername: userEntry.username,
            opponentId: opponentEntry.userId,
            opponentDiscordId: opponentEntry.platform === 'discord' ? opponentEntry.platformUserId : null,
            opponentTelegramId: opponentEntry.platform === 'telegram' ? opponentEntry.platformUserId : null,
            opponentUsername: opponentEntry.username,
            gameType: cleanGame.toUpperCase(),
            timeControl: timeControl || 'RAPID (10m)',
            timeLimitSecs,
            status: 'ACCEPTED',
            createdAt: new Date(),
            acceptedAt: new Date(),
          });

          await db.collection('game_sessions').updateOne(
            { id: roomId },
            {
              $set: {
                id: roomId,
                gameType: cleanGame.toUpperCase(),
                mode: 'RANKED',
                battleId,
                status: 'WAITING',
                timeLimitSecs,
                createdBy: userEntry.userId,
                createdAt: new Date(),
                updatedAt: new Date(),
              },
            },
            { upsert: true }
          );
        } catch (dbErr) {
          console.warn('[MatchmakingService DB Notice]:', dbErr.message);
        }
      }

      const p1Url = `${this.appUrl}/game/${cleanGame}/play?mode=live&matchId=${roomId}&side=WHITE&opponent=${encodeURIComponent(opponentEntry.username)}&platform=${userEntry.platform}`;
      const p2Url = `${this.appUrl}/game/${cleanGame}/play?mode=live&matchId=${roomId}&side=BLACK&opponent=${encodeURIComponent(userEntry.username)}&platform=${opponentEntry.platform}`;

      return {
        matched: true,
        alreadyQueued: false,
        battleId,
        roomId,
        gameType: cleanGame.toUpperCase(),
        timeControl,
        side: 'WHITE',
        matchUrl: p1Url,
        opponentMatchUrl: p2Url,
        user: userEntry,
        opponent: {
          id: opponentEntry.userId,
          platformUserId: opponentEntry.platformUserId,
          username: opponentEntry.username,
          platform: opponentEntry.platform,
        },
      };
    }

    // 3. No opponent waiting -> Add to queue
    activeQueue.push(userEntry);
    this.queues.set(cleanGame, activeQueue);

    return {
      matched: false,
      alreadyQueued: false,
      position: activeQueue.length,
      queueLength: activeQueue.length,
      joinedAt: now,
      gameType: cleanGame.toUpperCase(),
    };
  }

  /**
   * Cancel Matchmaking Queue
   */
  async cancelQueue({ userId, platformUserId = null, gameType = null } = {}) {
    const effectiveUserId = userId || platformUserId;
    let anyCancelled = false;

    if (gameType) {
      const cleanGame = gameType.toLowerCase();
      if (this.queues.has(cleanGame)) {
        const queue = this.queues.get(cleanGame);
        const originalLen = queue.length;
        const filtered = queue.filter(
          (e) => (userId && e.userId !== userId) && (platformUserId && e.platformUserId !== platformUserId)
        );
        this.queues.set(cleanGame, filtered);
        anyCancelled = filtered.length < originalLen;
      }
    } else {
      // Check all queues
      for (const [key, queue] of this.queues.entries()) {
        const originalLen = queue.length;
        const filtered = queue.filter(
          (e) => (userId && e.userId !== userId) && (platformUserId && e.platformUserId !== platformUserId)
        );
        this.queues.set(key, filtered);
        if (filtered.length < originalLen) anyCancelled = true;
      }
    }

    return {
      cancelled: anyCancelled,
      gameType: gameType ? gameType.toUpperCase() : null,
    };
  }

  /**
   * Get Queue Status
   */
  async getQueueStatus({ userId, platformUserId = null, gameType = 'chess' } = {}) {
    const cleanGame = (gameType || 'chess').toLowerCase();
    const activeQueue = this._purgeStale(cleanGame);

    const index = activeQueue.findIndex(
      (e) => (userId && e.userId === userId) || (platformUserId && e.platformUserId === platformUserId)
    );

    if (index === -1) {
      return {
        inQueue: false,
        position: 0,
        queueLength: activeQueue.length,
        gameType: cleanGame.toUpperCase(),
      };
    }

    return {
      inQueue: true,
      position: index + 1,
      queueLength: activeQueue.length,
      joinedAt: activeQueue[index].joinedAt,
      gameType: cleanGame.toUpperCase(),
    };
  }

  /**
   * Reset / Clear in-memory queues (testing)
   */
  clear() {
    this.queues.clear();
  }
}

// Default singleton instance
const defaultMatchmakingService = new MatchmakingApplicationService();

module.exports = {
  MatchmakingApplicationService,
  defaultMatchmakingService,
};
