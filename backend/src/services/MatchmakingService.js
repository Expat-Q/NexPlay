const { v4: uuidv4 } = require('uuid');
const { redisClient } = require('../config/redis.config');
const SessionManager = require('../games/core/SessionManager');

class MatchmakingService {
  constructor() {
    this.queues = new Map(); // key -> Array of { userId, username, rating, joinedAt, socketId }
    this.pollInterval = null;
  }

  /**
   * Add a player to the matchmaking queue
   */
  async joinQueue(gameType, mode = 'RANKED', userId, username, rating = 1200, socketId = null) {
    const queueKey = `matchmaking:${gameType.toLowerCase()}:${mode.toLowerCase()}`;
    if (!this.queues.has(queueKey)) {
      this.queues.set(queueKey, []);
    }

    const queue = this.queues.get(queueKey);

    // Prevent duplicate entries
    const existingIndex = queue.findIndex((p) => p.userId === userId);
    if (existingIndex !== -1) {
      queue.splice(existingIndex, 1);
    }

    const playerEntry = {
      userId,
      username,
      rating,
      socketId,
      joinedAt: Date.now(),
    };

    queue.push(playerEntry);
    console.log(`[Matchmaking] ${username} (${rating} Elo) joined ${queueKey}. Queue size: ${queue.length}`);

    // Try finding an immediate match
    return this.findMatch(queueKey, gameType, mode);
  }

  /**
   * Remove a player from queue
   */
  leaveQueue(gameType, mode, userId) {
    const queueKey = `matchmaking:${gameType.toLowerCase()}:${mode.toLowerCase()}`;
    if (!this.queues.has(queueKey)) return false;

    const queue = this.queues.get(queueKey);
    const index = queue.findIndex((p) => p.userId === userId);
    if (index !== -1) {
      queue.splice(index, 1);
      return true;
    }
    return false;
  }

  /**
   * Match finding algorithm with dynamic Elo expansion
   * Rating range expands ±50 for every 5 seconds spent in queue
   */
  async findMatch(queueKey, gameType, mode) {
    const queue = this.queues.get(queueKey);
    if (!queue || queue.length < 2) return null;

    const now = Date.now();

    for (let i = 0; i < queue.length; i++) {
      const p1 = queue[i];
      const waitTimeSecs = Math.floor((now - p1.joinedAt) / 1000);
      const allowedEloDiff = 50 + Math.floor(waitTimeSecs / 5) * 50;

      for (let j = i + 1; j < queue.length; j++) {
        const p2 = queue[j];
        const eloDiff = Math.abs(p1.rating - p2.rating);

        if (eloDiff <= allowedEloDiff || waitTimeSecs >= 30) {
          // Match Found! Remove both from queue
          queue.splice(j, 1);
          queue.splice(i, 1);

          console.log(`[Matchmaking] Match found: ${p1.username} vs ${p2.username} (Diff: ${eloDiff})`);

          // Create Game Session
          const session = await SessionManager.createSession(gameType, mode, 'MATCHMAKING');
          await SessionManager.addPlayer(session.id, p1.userId, 'WHITE');
          await SessionManager.addPlayer(session.id, p2.userId, 'BLACK');
          await SessionManager.startMatch(session.id);

          return {
            roomId: session.id,
            gameType,
            mode,
            player1: p1,
            player2: p2,
          };
        }
      }
    }

    return null;
  }
}

module.exports = new MatchmakingService();
