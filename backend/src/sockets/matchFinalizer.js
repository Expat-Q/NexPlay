const SessionManager = require('../games/core/SessionManager');

/**
 * Shared match finalisation for the socket layer.
 *
 * Every path that ends a game (checkmate, resignation, accepted draw, clock timeout,
 * disconnect forfeit) funnels through here so that:
 *
 *   1. The authoritative participant list from the live room is always passed to
 *      concludeMatch — draws have no winner/loser to infer players from, and
 *      `game_players` is not populated for rooms created straight from a socket join.
 *   2. A room can only be finalised once. concludeMatch guards on the persisted
 *      COMPLETED status, but two end conditions firing in the same tick (e.g. a
 *      checkmate landing as the clock hits zero) would both read the pre-write
 *      status and settle twice. The in-memory latch closes that window.
 *   3. Each player is told their own real settlement numbers, rather than the client
 *      inventing Elo/XP deltas for the result screen.
 */

/** Unique userIds of everyone seated in the room. */
function collectParticipantIds(room) {
  if (!room || !room.players) return [];
  const ids = Object.values(room.players)
    .map((p) => p && p.userId)
    .filter((id) => id && id !== 'anonymous');
  return [...new Set(ids)];
}

async function finalizeMatch(io, roomId, room, { winnerUserId = null, loserUserId = null, resultType = 'WIN', reason = 'UNKNOWN' } = {}) {
  if (!room) return null;

  // Latch: first caller wins, everything else is a no-op.
  if (room.isFinalized) return null;
  room.isFinalized = true;
  room.status = 'COMPLETED';

  const participantUserIds = collectParticipantIds(room);

  try {
    const result = await SessionManager.concludeMatch(
      roomId,
      winnerUserId,
      loserUserId,
      resultType,
      reason,
      participantUserIds
    );

    // Send each player only their own settlement.
    const settlements = result?.settlements || {};
    for (const [socketId, player] of Object.entries(room.players || {})) {
      const settlement = player && settlements[player.userId];
      if (!settlement) continue;
      // Per-player outcome. The client must not infer this from the sign of eloDelta:
      // a draw against a much stronger opponent yields a positive delta, and a win
      // against a much weaker one can round to zero.
      let outcome = 'loss';
      if (resultType === 'DRAW') outcome = 'draw';
      else if (winnerUserId && player.userId === winnerUserId) outcome = 'win';
      io.to(socketId).emit('game:settled', {
        roomId,
        resultType,
        reason,
        outcome,
        oldElo: settlement.oldElo,
        newElo: settlement.newElo,
        eloDelta: settlement.eloDelta,
        xpGained: settlement.xpGained,
        currentXp: settlement.currentXp,
        currentLevel: settlement.currentLevel,
        currentStreak: settlement.currentStreak,
        highestStreak: settlement.highestStreak,
        isLevelUp: settlement.isLevelUp,
      });
    }

    return result;
  } catch (err) {
    console.error(`[MatchFinalizer] Failed to conclude ${roomId}:`, err.message);
    // Allow a retry if persistence failed outright, so a crashed write does not
    // permanently strand the match as unsettled.
    room.isFinalized = false;
    return null;
  }
}

module.exports = { finalizeMatch, collectParticipantIds };
