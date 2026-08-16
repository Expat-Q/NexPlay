const { getDatabase } = require('../config/database.config');
const SessionManager = require('../games/core/SessionManager');
const ChessEngine = require('../games/chess/ChessEngine');
const CheckersEngine = require('../games/checkers/CheckersEngine');
const LudoEngine = require('../games/ludo/LudoEngine');

class RoomManager {
  constructor() {
    this.activeRooms = new Map(); // roomId -> RoomState
    this.processedClientEvents = new Set(); // Idempotency cache
    this.tickerStarted = false;
  }

  getEngine(gameType) {
    if (gameType === 'CHESS') return ChessEngine;
    if (gameType === 'CHECKERS') return CheckersEngine;
    if (gameType === 'LUDO') return LudoEngine;
    return ChessEngine;
  }

  getRoom(roomId) {
    return this.activeRooms.get(roomId) || null;
  }

  /**
   * Get or initialize live room in-memory state
   */
  async getOrCreateRoom(roomId, io, preferredGameType = null) {
    if (this.activeRooms.has(roomId)) {
      return this.activeRooms.get(roomId);
    }

    const db = getDatabase();
    const session = await db.collection('game_sessions').findOne({ id: roomId });
    
    let gameType = session?.gameType;
    if (!gameType && preferredGameType) {
      gameType = preferredGameType.toUpperCase();
    }
    if (!gameType) {
      if (roomId.toLowerCase().includes('checker')) gameType = 'CHECKERS';
      else if (roomId.toLowerCase().includes('ludo')) gameType = 'LUDO';
      else gameType = 'CHESS';
    }

    const engine = this.getEngine(gameType);

    const roomState = {
      roomId,
      gameType,
      engine,
      state: session?.state || engine.createInitialState(),
      status: session?.status || 'LIVE',
      players: {}, // socketId -> { userId, side, username, disconnectedAt, reconnectTime }
      timers: {
        WHITE: 600, // 10 mins
        BLACK: 600,
        LIGHT: 600,
        DARK: 600,
        BLUE: 600,
        RED: 600,
        GREEN: 600,
        YELLOW: 600,
      },
      turn: 'WHITE',
      lastMoveTimestamp: Date.now(),
    };

    this.activeRooms.set(roomId, roomState);
    this.ensureTicker(io);

    return roomState;
  }

  /**
   * 1-Second Authoritative Server Timer Ticker
   */
  ensureTicker(io) {
    if (this.tickerStarted) return;
    this.tickerStarted = true;

    setInterval(async () => {
      for (const [roomId, room] of this.activeRooms.entries()) {
        if (room.status !== 'LIVE') continue;

        const currentTurnSide = room.state.turn || room.turn;
        if (room.timers[currentTurnSide] !== undefined) {
          room.timers[currentTurnSide] -= 1;
        }

        // Broadcast 1-second clock tick
        io.to(roomId).emit('game:timer', {
          timers: room.timers,
          turn: currentTurnSide,
        });

        // 1. Timeout Check
        if (room.timers[currentTurnSide] <= 0) {
          console.log(`[Timer] Timeout in room ${roomId}. Player ${currentTurnSide} timed out.`);
          room.status = 'COMPLETED';

          const sideOpposites = { WHITE: 'BLACK', BLACK: 'WHITE', LIGHT: 'DARK', DARK: 'LIGHT', RED: 'BLUE', BLUE: 'RED', GREEN: 'YELLOW', YELLOW: 'GREEN' };
          const winnerSide = sideOpposites[currentTurnSide] || 'BLACK';
          io.to(roomId).emit('game:finished', {
            winnerSide,
            reason: 'TIMEOUT',
          });

          // Persist timeout result to database
          const timedOutPlayer = Object.values(room.players).find(p => p.side === currentTurnSide);
          const winnerPlayer = Object.values(room.players).find(p => p.side === winnerSide);
          SessionManager.concludeMatch(roomId, winnerPlayer?.userId || null, timedOutPlayer?.userId || null, 'WIN', 'TIMEOUT').catch(console.error);

          this.activeRooms.delete(roomId);
        }

        // 2. Disconnect Grace Period Check (45s)
        for (const [socketId, player] of Object.entries(room.players)) {
          if (player.isDisconnected) {
            player.reconnectTime -= 1;
            io.to(roomId).emit('game:disconnect-tick', {
              userId: player.userId,
              remainingSecs: Math.max(0, player.reconnectTime),
            });

            if (player.reconnectTime <= 0) {
              console.log(`[Disconnect] Grace period expired in room ${roomId} for player ${player.username}`);
              room.status = 'COMPLETED';

              io.to(roomId).emit('game:forfeit', {
                forfeitedUser: player.userId,
                reason: 'DISCONNECT_TIMEOUT',
              });

              // Persist disconnect forfeit to database
              const winnerP = Object.values(room.players).find(p => p.userId !== player.userId);
              SessionManager.concludeMatch(roomId, winnerP?.userId || null, player.userId, 'WIN', 'DISCONNECT_TIMEOUT').catch(console.error);

              this.activeRooms.delete(roomId);
            }
          }
        }
      }
    }, 1000);
  }

  /**
   * Check idempotency to prevent duplicate mobile network requests
   */
  isDuplicateEvent(clientEventId) {
    if (!clientEventId) return false;
    if (this.processedClientEvents.has(clientEventId)) return true;
    this.processedClientEvents.add(clientEventId);

    // Prune cache
    if (this.processedClientEvents.size > 5000) {
      const firstItems = Array.from(this.processedClientEvents).slice(0, 1000);
      firstItems.forEach((id) => this.processedClientEvents.delete(id));
    }

    return false;
  }
}

module.exports = new RoomManager();
