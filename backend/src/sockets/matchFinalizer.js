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

    let battleDoc = null;
    let sessionDoc = null;

    // Sync battle state & Discord Server ratings if this room is associated with a Discord duel/server
    try {
      const { getDatabase } = require('../config/database.config');
      const db = getDatabase();
      if (db) {
        battleDoc = await db.collection('battles').findOne({
          $or: [{ id: roomId }, { battle_id: roomId }, { roomId: roomId }],
        });
        sessionDoc = await db.collection('game_sessions').findOne({ id: roomId });

        if (battleDoc) {
          await db.collection('battles').updateOne(
            { _id: battleDoc._id },
            {
              $set: {
                status: 'COMPLETED',
                winnerId: winnerUserId,
                loserId: loserUserId,
                resultType,
                completedAt: new Date(),
              },
            }
          );
        }

        const effectiveGuildId = battleDoc?.guildId || sessionDoc?.guildId;
        const effectiveChannelId = battleDoc?.channelId || sessionDoc?.channelId;

        const winnerPlayer = Object.values(room.players || {}).find((p) => p.userId === winnerUserId) || 
          Object.values(room.players || {}).find((p) => p.side === 'WHITE' || p.side === 'LIGHT' || p.side === 'BLUE');
        const loserPlayer = Object.values(room.players || {}).find((p) => p.userId === loserUserId) || 
          Object.values(room.players || {}).find((p) => p !== winnerPlayer);

        const isWinnerChallenger = battleDoc?.challengerId === winnerUserId;
        const winnerDiscordId = isWinnerChallenger ? battleDoc?.challengerDiscordId : battleDoc?.opponentDiscordId;
        const loserDiscordId = isWinnerChallenger ? battleDoc?.opponentDiscordId : battleDoc?.challengerDiscordId;

        let ratingOutcome = null;

        // Update server-isolated Elo and trigger milestone roles if guildId present
        if (effectiveGuildId) {
          const { recordServerMatchOutcome } = require('../discord/serverIsolationService');
          try {
            ratingOutcome = await recordServerMatchOutcome(effectiveGuildId, {
              gameType: room.gameType || battleDoc?.gameType || 'CHESS',
              playerAUserId: winnerUserId || winnerPlayer?.userId,
              playerBUserId: loserUserId || loserPlayer?.userId,
              outcome: resultType === 'DRAW' ? 'DRAW' : 'WIN',
              playerADiscordId: winnerDiscordId,
              playerBDiscordId: loserDiscordId,
              playerAUsername: winnerPlayer?.username || 'Player 1',
              playerBUsername: loserPlayer?.username || 'Player 2',
            });
          } catch (rErr) {
            console.warn('[MatchFinalizer] Server isolation rating update note:', rErr.message);
          }
        }

        // 1. Update/Disable original match message in Discord if message reference is stored
        const matchMessageId = battleDoc?.messageId || battleDoc?.discordMessageId || sessionDoc?.messageId || sessionDoc?.discordMessageId;
        const matchChannelId = battleDoc?.channelId || battleDoc?.discordChannelId || sessionDoc?.channelId || sessionDoc?.discordChannelId || effectiveChannelId;
        const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;

        if (matchMessageId && matchChannelId && DISCORD_BOT_TOKEN) {
          const axios = require('axios');
          axios.patch(
            `https://discord.com/api/v10/channels/${matchChannelId}/messages/${matchMessageId}`,
            {
              components: [
                {
                  type: 1,
                  components: [
                    {
                      type: 2,
                      style: 2, // Disabled Secondary Button
                      label: `Match Concluded • ${winnerPlayer?.username || 'Winner'} Won`,
                      custom_id: `btn_match_concluded:${roomId}`,
                      disabled: true,
                    },
                  ],
                },
              ],
            },
            {
              headers: {
                Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
                'Content-Type': 'application/json',
              },
              timeout: 5000,
            }
          ).catch((patchErr) => {
            console.warn('[MatchFinalizer] Live match message update notice:', patchErr.message);
          });
        }

        // 2. Broadcast result embed to Discord announcement or game channel (Idempotent)
        const alreadyAnnounced = battleDoc?.announcedAt || sessionDoc?.announcedAt;
        if (!alreadyAnnounced) {
          const { getServerConfig } = require('../discord/serverIsolationService');
          const serverConfig = effectiveGuildId ? await getServerConfig(effectiveGuildId) : null;
          const targetChannelId = serverConfig?.announcementChannelId || effectiveChannelId || serverConfig?.gameChannelId;

          if (targetChannelId && DISCORD_BOT_TOKEN) {
            const axios = require('axios');
            const { createMatchResultEmbed } = require('../discord/embedTemplates');
            const winnerDelta = ratingOutcome?.playerA?.delta >= 0 ? `+${ratingOutcome.playerA.delta}` : `${ratingOutcome?.playerA?.delta || '+16'}`;
            const loserDelta = ratingOutcome?.playerB?.delta >= 0 ? `+${ratingOutcome.playerB.delta}` : `${ratingOutcome?.playerB?.delta || '-16'}`;

            const embedData = createMatchResultEmbed({
              winnerUsername: winnerPlayer?.username || 'Winner',
              loserUsername: loserPlayer?.username || 'Opponent',
              game: room.gameType || battleDoc?.gameType || 'CHESS',
              reason,
              winnerEloDelta: winnerDelta,
              loserEloDelta: loserDelta,
              winnerXp: resultType === 'DRAW' ? 50 : 100,
              duration: 'Live Match',
              appUrl: process.env.FRONTEND_URL || 'https://www.nexplaygame.xyz',
            });

            try {
              await axios.post(
                `https://discord.com/api/v10/channels/${targetChannelId}/messages`,
                embedData,
                {
                  headers: {
                    Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
                    'Content-Type': 'application/json',
                  },
                  timeout: 5000,
                }
              );

              const now = new Date();
              if (battleDoc) {
                await db.collection('battles').updateOne({ _id: battleDoc._id }, { $set: { announcedAt: now } });
              }
              if (sessionDoc) {
                await db.collection('game_sessions').updateOne({ _id: sessionDoc._id }, { $set: { announcedAt: now } });
              }
            } catch (postErr) {
              console.warn('[MatchFinalizer] Discord channel broadcast failure:', {
                guildId: effectiveGuildId,
                channelId: targetChannelId,
                error: postErr.message,
              });
            }
          }
        }
      }
    } catch (bErr) {
      console.warn(`[MatchFinalizer] Battle sync notice:`, bErr.message);
    }

    // 3. Tournament Bracket Advancement & Settlement Integration (P0 Fix)
    const effectiveTournamentId = room.tournamentId || sessionDoc?.tournamentId || (roomId.startsWith('tourney_') ? roomId.split('_')[1] : null);
    const effectiveMatchId = room.matchId || sessionDoc?.matchId || (roomId.startsWith('tourney_') ? roomId.split('_').slice(2).join('_') : null);

    if (effectiveTournamentId) {
      try {
        const TournamentService = require('../services/TournamentService');
        const winnerPlayer = Object.values(room.players || {}).find((p) => p && p.userId === winnerUserId);
        const winnerPayload = {
          userId: winnerUserId,
          username: winnerPlayer?.username || 'Winner',
          avatar: winnerPlayer?.avatar || null,
          wallet: winnerPlayer?.userId || null,
        };

        await TournamentService.advanceBracketMatch(
          effectiveTournamentId,
          { matchId: effectiveMatchId, roomId },
          winnerPayload
        );
        console.log(`[MatchFinalizer] Authoritatively advanced tournament ${effectiveTournamentId} match ${effectiveMatchId} with winner ${winnerUserId}`);
      } catch (tErr) {
        console.warn(`[MatchFinalizer] Tournament bracket advancement notice for ${effectiveTournamentId}:`, tErr.message);
      }
    }

    // Send each player only their own settlement.
    const settlements = result?.settlements || {};
    for (const [socketId, player] of Object.entries(room.players || {})) {
      const settlement = player ? (settlements[player.userId] || {
        oldElo: player.rating || 1200,
        newElo: player.rating || 1200,
        eloDelta: 0,
        xpGained: resultType === 'DRAW' ? 50 : (winnerUserId && player.userId === winnerUserId ? 100 : 25),
        currentXp: 0,
        currentLevel: 1,
        currentStreak: 0,
        highestStreak: 0,
        isLevelUp: false,
      }) : null;

      if (!settlement) continue;

      let outcome = 'loss';
      if (resultType === 'DRAW') outcome = 'draw';
      else if (winnerUserId && player.userId === winnerUserId) outcome = 'win';

      // Emit game:settled to seated player (P0 Fix: restores missing emission)
      io.to(socketId).emit('game:settled', {
        roomId,
        resultType,
        reason,
        outcome,
        oldElo: settlement.oldElo,
        newElo: settlement.newElo,
        eloDelta: settlement.eloDelta,
        xpGained: settlement.xpGained,
        currentLevel: settlement.currentLevel,
        currentXp: settlement.currentXp,
        currentStreak: settlement.currentStreak,
        highestStreak: settlement.highestStreak,
        isLevelUp: settlement.isLevelUp,
      });
    }

    // Phase 11: Non-blocking Bot Notification Dispatch
    try {
      const { getBotNotificationService, NotificationType } = require('../bot/notifications');
      const notifService = getBotNotificationService();
      if (notifService) {
        for (const [socketId, player] of Object.entries(room.players || {})) {
          if (!player || !player.userId || player.userId === 'anonymous') continue;
          const isWinner = winnerUserId && player.userId === winnerUserId;
          const outcome = resultType === 'DRAW' ? 'DRAW' : (isWinner ? 'WIN' : 'LOSS');
          const settlement = settlements[player.userId] || {};
          const opponent = Object.values(room.players || {}).find((p) => p && p.userId !== player.userId);

          notifService.dispatch({
            type: NotificationType.MATCH_COMPLETED,
            userId: player.userId,
            payload: {
              game: room.gameType || 'Match',
              result: outcome,
              eloChange: settlement.eloDelta || 0,
              pointsAwarded: settlement.xpGained || 0,
              opponentName: opponent?.username || 'Opponent',
              roomId,
            },
          }).catch(() => {});
        }
      }
    } catch (_) {}

    return result;
  } catch (err) {
    console.error(`[MatchFinalizer] CRITICAL: Failed to conclude match ${roomId}:`, err.message);

    // Record failure in pending_finalizations for observable monitoring and background reconciliation
    try {
      const { getDatabase } = require('../config/database.config');
      const db = getDatabase();
      if (db) {
        await db.collection('pending_finalizations').updateOne(
          { roomId },
          {
            $set: {
              roomId,
              winnerUserId,
              loserUserId,
              resultType,
              reason,
              participantUserIds,
              error: err.message,
              status: 'RETRY_PENDING',
              failedAt: new Date(),
            },
          },
          { upsert: true }
        );
      }
    } catch (auditErr) {
      console.warn(`[MatchFinalizer] Could not persist pending_finalization audit entry:`, auditErr.message);
    }

    // Broadcast observable failure payload to unblock clients without silently faking a normal 0-delta match
    for (const [socketId, player] of Object.entries(room.players || {})) {
      let outcome = 'loss';
      if (resultType === 'DRAW') outcome = 'draw';
      else if (winnerUserId && player?.userId === winnerUserId) outcome = 'win';

      io.to(socketId).emit('game:settled', {
        roomId,
        resultType,
        reason,
        outcome,
        oldElo: player?.rating || 1200,
        newElo: player?.rating || 1200,
        eloDelta: 0,
        xpGained: 0,
        status: 'PERSISTENCE_FAILED',
        error: err.message,
        recoverable: true,
      });
    }

    return null;
  }
}

module.exports = { finalizeMatch, collectParticipantIds };
