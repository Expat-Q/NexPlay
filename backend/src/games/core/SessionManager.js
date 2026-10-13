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
      const session = await db.collection('game_sessions').findOne({ id: gameId });
      if (session && session.status !== 'LIVE') {
        await db.collection('game_sessions').updateOne(
          { id: gameId },
          { $set: { status: 'READY', updatedAt: new Date() } }
        );
      }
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
   * Conclude a game session and distribute XP / Elo.
   *
   * `participantUserIds` is the authoritative player list from the live socket room.
   * It matters for draws (where there is no winner/loser to infer players from) and
   * lets us settle every seated player exactly once.
   *
   * Settlement goes through ProgressionService.settleMatchResult so there is a single
   * code path for ratings, XP, streaks and win/loss counters. (Two divergent paths
   * used to exist — one here awarding 25/10 XP with no streak handling, and one behind
   * the old client-callable settle endpoint awarding 100/25 with streaks. The UI showed
   * the second set of numbers, so the values players saw never matched what was stored.)
   *
   * @returns {Promise<object|undefined>} summary including per-user settlements
   */
  async concludeMatch(gameId, winnerUserId, loserUserId, resultType = 'WIN', reason = 'CHECKMATE', participantUserIds = null) {
    const db = getDatabase();
    if (!db) {
      throw new Error('DATABASE_UNAVAILABLE: Cannot conclude match without database connection');
    }

    const now = new Date();
    let session = await db.collection('game_sessions').findOne({ id: gameId });

    // Idempotency: If already completed, return existing settlement data without double awarding
    if (session && session.status === 'COMPLETED') {
      return {
        alreadyCompleted: true,
        gameId,
        winnerId: session.winnerId || winnerUserId,
        loserId: session.loserId || loserUserId,
        resultType: session.resultType || resultType,
        reason: session.reason || reason,
        settlements: session.settlements || {},
      };
    }

    if (!session) {
      const detectedGameType = gameId.toLowerCase().includes('checker') ? 'CHECKERS' : gameId.toLowerCase().includes('ludo') ? 'LUDO' : 'CHESS';
      session = {
        id: gameId,
        gameType: detectedGameType,
        mode: 'RANKED',
        status: 'LIVE',
        startedAt: now,
        createdAt: now,
        updatedAt: now,
      };
      await db.collection('game_sessions').updateOne(
        { id: gameId },
        { $setOnInsert: session },
        { upsert: true }
      );
    }

    const startedAt = session.startedAt ? new Date(session.startedAt) : now;
    const durationSecs = Math.max(1, Math.round((now.getTime() - startedAt.getTime()) / 1000));

    // 1. Atomic compare-and-swap transition to COMPLETED (prevents concurrent double settlement)
    const transitionResult = await db.collection('game_sessions').findOneAndUpdate(
      { id: gameId, status: { $ne: 'COMPLETED' } },
      {
        $set: {
          status: 'COMPLETED',
          winnerId: winnerUserId,
          loserId: loserUserId,
          resultType,
          reason,
          endedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: 'after' }
    );

    // If another concurrent request completed it in the same tick, return the finalized session
    if (!transitionResult || transitionResult.status !== 'COMPLETED') {
      const refreshedSession = await db.collection('game_sessions').findOne({ id: gameId });
      return {
        alreadyCompleted: true,
        gameId,
        winnerId: refreshedSession?.winnerId || winnerUserId,
        loserId: refreshedSession?.loserId || loserUserId,
        resultType: refreshedSession?.resultType || resultType,
        reason: refreshedSession?.reason || reason,
        settlements: refreshedSession?.settlements || {},
      };
    }

    // 2. Insert Game Result (Exactly Once)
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

    // 4. Resolve who to settle, and with what outcome (1 win / 0.5 draw / 0 loss)
    const outcomes = new Map();

    if (winnerUserId && loserUserId) {
      outcomes.set(winnerUserId, 1);
      outcomes.set(loserUserId, 0);
    } else if (resultType === 'DRAW') {
      // Prefer the participant list supplied by the caller (the live socket room is
      // the source of truth); fall back to game_players for matchmade sessions.
      let drawUserIds = Array.isArray(participantUserIds) ? participantUserIds.filter(Boolean) : [];
      if (drawUserIds.length < 2) {
        const players = await db.collection('game_players').find({ gameId }).toArray();
        drawUserIds = players.map((p) => p.userId).filter(Boolean);
      }
      for (const uid of new Set(drawUserIds)) outcomes.set(uid, 0.5);
    } else if (winnerUserId) {
      // Win with an unknown opponent (e.g. the loser never registered a userId)
      outcomes.set(winnerUserId, 1);
    } else if (loserUserId) {
      outcomes.set(loserUserId, 0);
    }

    // 5. Settle each participant once, using the opponent's real rating for Elo
    const settlements = {};
    const participantIds = [...outcomes.keys()];
    const gameType = (session.gameType || 'CHESS').toUpperCase();
    const mode = (session.mode || 'RANKED').toUpperCase();

    if (participantIds.length > 0) {
      const ratingDocs = await db
        .collection('game_ratings')
        .find({ userId: { $in: participantIds }, gameType })
        .toArray();
      const ratingByUser = new Map(ratingDocs.map((d) => [d.userId, d.rating || 1200]));

      for (const userId of participantIds) {
        const opponentId = participantIds.find((id) => id !== userId) || null;
        const opponentElo = opponentId ? ratingByUser.get(opponentId) || 1200 : 1200;

        try {
          settlements[userId] = await ProgressionService.settleMatchResult({
            userId,
            gameType,
            mode,
            outcome: outcomes.get(userId),
            opponentId,
            opponentElo,
          });
        } catch (settleErr) {
          // One player's settlement failing must not abandon the others.
          console.error(`[SessionManager] Settlement failed for ${userId} in ${gameId}:`, settleErr.message);
        }
      }

      // Persist settlements on session document so subsequent idempotency lookups return exact numbers
      try {
        await db.collection('game_sessions').updateOne(
          { id: gameId },
          { $set: { settlements, settledAt: new Date() } }
        );
      } catch (persistErr) {
        console.warn(`[SessionManager] Failed to cache settlements on session ${gameId}:`, persistErr.message);
      }
    }

    return {
      gameId,
      winnerId: winnerUserId,
      loserId: loserUserId,
      resultType,
      reason,
      durationSecs,
      settlements,
    };
  }
}

module.exports = new SessionManager();
