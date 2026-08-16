const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../../config/database.config');
const EventLogger = require('./EventLogger');
const ProgressionService = require('../../services/ProgressionService');

class SessionManager {
  /**
   * Create a new authoritative game session
   */
  async createSession(gameType, mode = 'RANKED', createdBy = 'SYSTEM', initialState = {}, tournamentId = null, battleId = null) {
    const db = getDatabase();
    const sessionId = uuidv4();

    const sessionDoc = {
      id: sessionId,
      gameType: gameType.toUpperCase(),
      mode: mode.toUpperCase(),
      status: 'WAITING',
      createdBy,
      tournamentId,
      battleId,
      state: initialState,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await db.collection('game_sessions').insertOne(sessionDoc);
    await EventLogger.logEvent(sessionId, createdBy, 'GAME_CREATED', { gameType, mode });

    return sessionDoc;
  }

  /**
   * Add a player to a game session
   */
  async addPlayer(gameId, userId, side, score = 0) {
    const db = getDatabase();

    const playerDoc = {
      id: uuidv4(),
      gameId,
      userId,
      side,
      score,
      joinedAt: new Date(),
    };

    await db.collection('game_players').updateOne(
      { gameId, userId },
      { $set: playerDoc },
      { upsert: true }
    );

    await EventLogger.logEvent(gameId, userId, 'PLAYER_JOINED', { side });

    // Check if session is now ready to start
    const players = await db.collection('game_players').find({ gameId }).toArray();
    const requiredPlayers = 2; // Default 1v1

    if (players.length >= requiredPlayers) {
      await db.collection('game_sessions').updateOne(
        { id: gameId },
        { $set: { status: 'READY', updatedAt: new Date() } }
      );
    }

    return playerDoc;
  }

  /**
   * Start a live match
   */
  async startMatch(gameId) {
    const db = getDatabase();
    await db.collection('game_sessions').updateOne(
      { id: gameId },
      { $set: { status: 'LIVE', startedAt: new Date(), updatedAt: new Date() } }
    );
    await EventLogger.logEvent(gameId, 'SYSTEM', 'GAME_STARTED');
  }

  /**
   * Update canonical game state
   */
  async updateState(gameId, newState, actorPlayerId = 'SYSTEM', eventType = 'MOVE_MADE', payload = {}) {
    const db = getDatabase();
    await db.collection('game_sessions').updateOne(
      { id: gameId },
      { $set: { state: newState, updatedAt: new Date() } }
    );

    await EventLogger.logEvent(gameId, actorPlayerId, eventType, payload);
  }

  /**
   * Conclude a game session and distribute XP / Elo
   */
  async concludeMatch(gameId, winnerUserId, loserUserId, resultType = 'WIN', reason = 'CHECKMATE') {
    const db = getDatabase();
    const now = new Date();

    const session = await db.collection('game_sessions').findOne({ id: gameId });
    if (!session || session.status === 'COMPLETED') return;

    const startedAt = session.startedAt ? new Date(session.startedAt) : now;
    const durationSecs = Math.round((now.getTime() - startedAt.getTime()) / 1000);

    // 1. Mark session complete
    await db.collection('game_sessions').updateOne(
      { id: gameId },
      {
        $set: {
          status: 'COMPLETED',
          winnerId: winnerUserId,
          loserId: loserUserId,
          endedAt: now,
          updatedAt: now,
        },
      }
    );

    // 2. Insert Game Result
    await db.collection('game_results').insertOne({
      id: uuidv4(),
      gameId,
      winnerId: winnerUserId,
      loserId: loserUserId,
      resultType,
      reason,
      duration: durationSecs,
      createdAt: now,
    });

    // 3. Log game finished event
    await EventLogger.logEvent(gameId, winnerUserId || 'SYSTEM', 'GAME_FINISHED', {
      winnerId: winnerUserId,
      loserId: loserUserId,
      reason,
      resultType,
    });

    // 4. Update XP & Elo Ratings
    if (winnerUserId && loserUserId) {
      // Winner: +25 XP
      await ProgressionService.awardXp(winnerUserId, 25, 'GAME_WIN', 'MATCH', gameId);
      // Loser: +10 XP for game completion
      await ProgressionService.awardXp(loserUserId, 10, 'GAME_COMPLETION', 'MATCH', gameId);

      // Elo ratings update if RANKED
      if (session.mode === 'RANKED') {
        await ProgressionService.updateEloRatings(session.gameType, winnerUserId, loserUserId, 1);
      }
    } else if (resultType === 'DRAW') {
      // Draw: Both get +15 XP
      const players = await db.collection('game_players').find({ gameId }).toArray();
      for (const p of players) {
        await ProgressionService.awardXp(p.userId, 15, 'GAME_COMPLETION', 'MATCH', gameId);
      }
      if (players.length >= 2 && session.mode === 'RANKED') {
        await ProgressionService.updateEloRatings(session.gameType, players[0].userId, players[1].userId, 0.5);
      }
    }

    return {
      gameId,
      winnerId: winnerUserId,
      resultType,
      durationSecs,
    };
  }
}

module.exports = new SessionManager();
