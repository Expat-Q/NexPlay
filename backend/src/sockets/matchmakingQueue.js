const crypto = require('crypto');
const { getDatabase } = require('../config/database.config');
const { verifySocketToken } = require('../middleware/authMiddleware');
const RoomManager = require('./roomManager');

/**
 * Matchmaking queue.
 *
 * Replaces the old battleHandler stack, which was unwired for security reasons and
 * left matchmaking non-functional.
 *
 * Room ids are generated here on the server, so both paired clients receive the
 * same id and the room is guaranteed unique.
 */

const GAME_TYPES = ['CHESS', 'CHECKERS', 'LUDO'];

// Elo window widens the longer a player waits, so a lone high-rated player is not
// stuck queueing forever against an empty bracket.
const BASE_ELO_WINDOW = 150;
const ELO_WINDOW_GROWTH_PER_SEC = 25;
const MAX_ELO_WINDOW = 2000;

class MatchmakingQueue {
  constructor() {
    this.queues = new Map(); // gameType -> Map<socketId, entry>
    for (const type of GAME_TYPES) this.queues.set(type, new Map());
  }

  normalizeGameType(raw) {
    const value = String(raw || 'CHESS').toUpperCase();
    return GAME_TYPES.includes(value) ? value : 'CHESS';
  }

  /** Current rating for this user in this game, defaulting to 1200. */
  async getRating(userId, gameType) {
    try {
      const db = getDatabase();
      if (!db) return 1200;
      const doc = await db.collection('game_ratings').findOne({ userId, gameType });
      return doc?.rating || 1200;
    } catch (err) {
      return 1200;
    }
  }

  /** Remove a socket from every queue (leave, disconnect, or after pairing). */
  remove(socketId) {
    for (const queue of this.queues.values()) queue.delete(socketId);
  }

  isQueued(socketId) {
    for (const queue of this.queues.values()) {
      if (queue.has(socketId)) return true;
    }
    return false;
  }

  size(gameType) {
    return this.queues.get(this.normalizeGameType(gameType))?.size || 0;
  }

  /**
   * Find the closest-rated opponent whose Elo window and ours both accept the match.
   */
  findOpponent(queue, candidate, now) {
    let best = null;
    let bestGap = Infinity;

    for (const [socketId, entry] of queue.entries()) {
      if (socketId === candidate.socketId) continue;

      const gap = Math.abs(entry.rating - candidate.rating);
      const theirWindow = Math.min(
        MAX_ELO_WINDOW,
        BASE_ELO_WINDOW + ((now - entry.queuedAt) / 1000) * ELO_WINDOW_GROWTH_PER_SEC
      );
      const ourWindow = Math.min(
        MAX_ELO_WINDOW,
        BASE_ELO_WINDOW + ((now - candidate.queuedAt) / 1000) * ELO_WINDOW_GROWTH_PER_SEC
      );

      if (gap <= Math.max(theirWindow, ourWindow) && gap < bestGap) {
        best = { socketId, entry };
        bestGap = gap;
      }
    }

    return best;
  }

  /** Server-generated, concise 6-character collision-resistant room id. */
  createRoomId(gameType) {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += chars[bytes[i] % chars.length];
    }
    return `${gameType.toLowerCase()}-${code}`;
  }
}

const queueManager = new MatchmakingQueue();

function sidesFor(gameType) {
  if (gameType === 'CHECKERS') return ['LIGHT', 'DARK'];
  if (gameType === 'LUDO') return ['BLUE', 'RED'];
  return ['WHITE', 'BLACK'];
}

async function pairCandidates(io, gameType, opponent, candidate) {
  // Before deleting or pairing, check if both sockets are still connected
  const opponentSocket = io.sockets.sockets.get(opponent.socketId);
  const candidateSocket = io.sockets.sockets.get(candidate.socketId);

  const opponentConnected = Boolean(opponentSocket && opponentSocket.connected);
  const candidateConnected = Boolean(candidateSocket && candidateSocket.connected);

  if (!opponentConnected || !candidateConnected) {
    queueManager.remove(opponent.socketId);
    queueManager.remove(candidate.socketId);

    const queue = queueManager.queues.get(gameType);
    if (!opponentConnected && candidateConnected) {
      console.warn(`[Matchmaking] Opponent ${opponent.socketId} dropped before pairing. Re-queueing active candidate ${candidate.socketId}.`);
      if (queue) {
        queue.set(candidate.socketId, candidate);
        candidateSocket.emit('matchmaking:queued', {
          gameType,
          rating: candidate.rating,
          queueSize: queue.size,
        });
      }
    } else if (opponentConnected && !candidateConnected) {
      console.warn(`[Matchmaking] Candidate ${candidate.socketId} dropped before pairing. Re-queueing active opponent ${opponent.socketId}.`);
      if (queue) {
        queue.set(opponent.socketId, opponent);
        opponentSocket.emit('matchmaking:queued', {
          gameType,
          rating: opponent.rating,
          queueSize: queue.size,
        });
      }
    } else {
      console.warn(`[Matchmaking] Both sockets ${opponent.socketId} and ${candidate.socketId} dropped before pairing.`);
    }
    return false;
  }

  // Both are connected. Safely remove both from queue before proceeding.
  queueManager.remove(opponent.socketId);
  queueManager.remove(candidate.socketId);

  const roomId = queueManager.createRoomId(gameType);
  const [sideA, sideB] = sidesFor(gameType);

  // In dev / multi-tab mode with same wallet, ensure distinct seat userIds
  const opponentUserId = opponent.userId;
  const candidateUserId = candidate.userId === opponent.userId ? `${candidate.userId}_2` : candidate.userId;

  const payloadFor = (self, other, side, selfUserId, otherUserId) => ({
    roomId,
    gameType,
    side,
    opponent: {
      userId: otherUserId,
      username: other.username,
      avatar: other.avatar,
      rating: other.rating,
    },
    player1: { userId: opponentUserId, username: opponent.username, rating: opponent.rating, avatar: opponent.avatar },
    player2: { userId: candidateUserId, username: candidate.username, rating: candidate.rating, avatar: candidate.avatar },
  });

  console.log(
    `[Matchmaking] Paired @${opponent.username} (${opponent.rating}) vs @${candidate.username} (${candidate.rating}) in ${roomId}`
  );

  const payloadA = payloadFor(opponent, candidate, sideA, opponentUserId, candidateUserId);
  const payloadB = payloadFor(candidate, opponent, sideB, candidateUserId, opponentUserId);

  // Emit both modern matchmaking:matched and legacy match_found immediately rather than waiting for MongoDB
  io.to(opponent.socketId).emit('matchmaking:matched', payloadA);
  io.to(opponent.socketId).emit('match_found', payloadA);

  io.to(candidate.socketId).emit('matchmaking:matched', payloadB);
  io.to(candidate.socketId).emit('match_found', payloadB);

  // Concurrently run session DB upsert and RoomManager initialization
  const dbUpsertPromise = (async () => {
    try {
      const db = getDatabase();
      if (db) {
        await db.collection('game_sessions').updateOne(
          { id: roomId },
          {
            $setOnInsert: {
              id: roomId,
              gameType,
              mode: 'RANKED',
              status: 'LIVE',
              createdBy: 'MATCHMAKING',
              createdAt: new Date(),
              startedAt: new Date(),
            },
            $set: { updatedAt: new Date() },
          },
          { upsert: true }
        );
      }
    } catch (dbErr) {
      console.error('[Matchmaking] Could not pre-create session in DB:', dbErr.message);
    }
  })();

  const roomInitPromise = (async () => {
    try {
      await RoomManager.getOrCreateRoom(roomId, io, gameType);
    } catch (err) {
      console.error('[Matchmaking] Error initializing room:', err.message);
      // If an unhandled error occurs during room initialization, recover and safely restore candidate entries to the queue
      const queue = queueManager.queues.get(gameType);
      if (queue) {
        const stillOpponent = io.sockets.sockets.get(opponent.socketId);
        const stillCandidate = io.sockets.sockets.get(candidate.socketId);
        if (stillOpponent && stillOpponent.connected) {
          queue.set(opponent.socketId, opponent);
          stillOpponent.emit('matchmaking:queued', { gameType, rating: opponent.rating, queueSize: queue.size });
          stillOpponent.emit('matchmaking:error', { reason: 'ROOM_INIT_RETRY', message: 'Room initialization failed, re-queueing.' });
        }
        if (stillCandidate && stillCandidate.connected) {
          queue.set(candidate.socketId, candidate);
          stillCandidate.emit('matchmaking:queued', { gameType, rating: candidate.rating, queueSize: queue.size });
          stillCandidate.emit('matchmaking:error', { reason: 'ROOM_INIT_RETRY', message: 'Room initialization failed, re-queueing.' });
        }
      }
    }
  })();

  // Fire and monitor concurrent background initialization
  Promise.allSettled([dbUpsertPromise, roomInitPromise]);

  return true;
}

let sweepIntervalStarted = false;
function ensureSweepInterval(io) {
  if (sweepIntervalStarted || !io) return;
  sweepIntervalStarted = true;
  setInterval(() => {
    try {
      const now = Date.now();
      for (const gameType of GAME_TYPES) {
        const queue = queueManager.queues.get(gameType);
        if (!queue || queue.size < 2) continue;

        const entries = Array.from(queue.values());
        for (let i = 0; i < entries.length; i++) {
          const candidate = entries[i];
          if (!queue.has(candidate.socketId)) continue; // Already paired

          const match = queueManager.findOpponent(queue, candidate, now);
          if (match) {
            const opponent = match.entry;
            // Double-check both participants are still in the queue before removing
            if (!queue.has(candidate.socketId) || !queue.has(opponent.socketId)) continue;
            pairCandidates(io, gameType, opponent, candidate).catch((err) => {
              console.error('[Matchmaking] Sweep pair error:', err.message);
            });
          }
        }
      }
    } catch (sweepErr) {
      console.warn('[Matchmaking] Sweep iteration notice:', sweepErr.message);
    }
  }, 1000);
}

function setupMatchmaking(io, socket) {
  ensureSweepInterval(io);

  /**
   * Enter the queue.
   */
  socket.on('matchmaking:join', async (data) => {
    try {
      const auth = verifySocketToken(socket, data?.token);
      if (!auth || !auth.userId) {
        return socket.emit('matchmaking:error', {
          reason: 'UNAUTHORIZED',
          message: 'Connect and verify your wallet to enter matchmaking.',
        });
      }

      // Server-side Tournament Player Lock
      const TournamentService = require('../services/TournamentService');
      const lockStatus = await TournamentService.isPlayerLockedByActiveTournament(auth.userId);
      if (lockStatus.isLocked) {
        return socket.emit('matchmaking:error', {
          reason: 'TOURNAMENT_LOCKED',
          message: lockStatus.message,
          tournamentId: lockStatus.tournamentId,
        });
      }

      const gameType = queueManager.normalizeGameType(data?.gameType || data?.gameId);
      const queue = queueManager.queues.get(gameType);

      // Re-queueing replaces any previous entry rather than stacking up.
      queueManager.remove(socket.id);

      const rating = await queueManager.getRating(auth.userId, gameType);
      const now = Date.now();

      const candidate = {
        socketId: socket.id,
        userId: auth.userId,
        username: typeof data?.username === 'string' ? data.username.trim().slice(0, 32) || 'Player' : 'Player',
        avatar: typeof data?.avatar === 'string' ? data.avatar.slice(0, 512) : null,
        rating,
        gameType,
        queuedAt: now,
      };

      const match = queueManager.findOpponent(queue, candidate, now);

      if (!match) {
        queue.set(socket.id, candidate);
        return socket.emit('matchmaking:queued', {
          gameType,
          rating,
          queueSize: queue.size,
        });
      }

      // Pair them immediately.
      const opponent = match.entry;
      await pairCandidates(io, gameType, opponent, candidate);
    } catch (err) {
      console.error('[Matchmaking] join error:', err.message);
      socket.emit('matchmaking:error', { reason: 'INTERNAL', message: err.message });
    }
  });

  socket.on('matchmaking:leave', () => {
    queueManager.remove(socket.id);
    socket.emit('matchmaking:left');
  });

  socket.on('disconnect', () => {
    queueManager.remove(socket.id);
  });
}

module.exports = { setupMatchmaking, queueManager };
