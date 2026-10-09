const { getDatabase } = require('../config/database.config');
const { finalizeMatch } = require('./matchFinalizer');
const ChessEngine = require('../games/chess/ChessEngine');
const CheckersEngine = require('../games/checkers/CheckersEngine');
const LudoEngine = require('../games/ludo/LudoEngine');

class RoomManager {
  constructor() {
    this.activeRooms = new Map(); // roomId -> RoomState
    this.pendingCreations = new Map(); // roomId -> Promise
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
    if (this.pendingCreations.has(roomId)) {
      return this.pendingCreations.get(roomId);
    }

    const creationPromise = (async () => {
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

      // Sides are fixed per game type. For Ludo, 1v1 live matches use 2 players (BLUE, RED)
      const isFourPlayerLudo = session?.maxPlayers === 4 || roomId.toLowerCase().includes('4p');
      const gameSides =
        gameType === 'CHECKERS' 
          ? ['LIGHT', 'DARK'] 
          : gameType === 'LUDO' 
            ? (isFourPlayerLudo ? ['BLUE', 'RED', 'GREEN', 'YELLOW'] : ['BLUE', 'RED']) 
            : ['WHITE', 'BLACK'];

      const dbPlayers = await db.collection('game_players').find({ gameId: roomId }).toArray();
      const rawState = session?.state || engine.createInitialState(gameSides);
      
      // Guarantee all 4 quadrant sides are properly initialized in state.players
      if (gameType === 'LUDO' && rawState && rawState.players) {
        const allQuadrantSides = ['GREEN', 'YELLOW', 'BLUE', 'RED'];
        allQuadrantSides.forEach((side) => {
          if (!rawState.players[side]) {
            rawState.players[side] = {
              tokens: [
                { id: 1, state: 'YARD', position: 0 },
                { id: 2, state: 'YARD', position: 0 },
                { id: 3, state: 'YARD', position: 0 },
                { id: 4, state: 'YARD', position: 0 },
              ],
              finishedCount: 0,
            };
          }
        });
        rawState.turnOrder = gameSides;
      }

      const roomState = {
        roomId,
        gameType,
        engine,
        gameSides,
        state: rawState,
        status: session?.status || 'LIVE',
        isFinalized: session?.status === 'COMPLETED' || session?.status === 'FORFEITED',
        forfeitedUserId: session?.loserUserId || session?.forfeitedUserId || null,
        winnerUserId: session?.winnerUserId || null,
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
        turnCountdown: 45, // 45s fair per-turn countdown
        turn: gameSides[0],
        lastMoveTimestamp: Date.now(),
      };

      // Guarantee game_sessions document exists in MongoDB for match conclusion and Elo persistence
      if (!session) {
        db.collection('game_sessions').updateOne(
          { id: roomId },
          {
            $setOnInsert: {
              id: roomId,
              gameType,
              mode: 'RANKED',
              status: 'LIVE',
              state: roomState.state,
              createdAt: new Date(),
              startedAt: new Date(),
            },
            $set: {
              updatedAt: new Date(),
            },
          },
          { upsert: true }
        ).catch((err) => console.error(`[RoomManager] Error persisting session ${roomId}:`, err.message));
      }

      this.activeRooms.set(roomId, roomState);
      this.ensureTicker(io);

      return roomState;
    })();

    this.pendingCreations.set(roomId, creationPromise);
    try {
      return await creationPromise;
    } finally {
      this.pendingCreations.delete(roomId);
    }
  }

  /**
   * Resolve player record owning the given turn side (handles 1v1 paired quadrants in Ludo)
   */
  getPlayerForSide(room, turnSide) {
    if (!room || !room.players) return null;
    const players = Object.values(room.players).filter((p) => p && !p.isSpectator);
    const direct = players.find((p) => p.side === turnSide);
    if (direct) return direct;

    if (room.gameType === 'LUDO') {
      const pair = LudoEngine.QUADRANT_PAIRS[turnSide] || [];
      const paired = players.find((p) => pair.includes(p.side));
      if (paired) return paired;
    }

    return null;
  }

  /**
   * 1-Second Authoritative Server Timer Ticker
   */
  ensureTicker(io) {
    if (this.tickerStarted) return;
    this.tickerStarted = true;

    setInterval(async () => {
      // Snapshot the entries before iterating. Rooms are removed when they end, and
      // deleting from a Map that is being iterated skipped the next room on every
      // tick — so a match ending in room A could freeze room B's clock for a second.
      const rooms = Array.from(this.activeRooms.entries());
      const finishedRoomIds = [];

      for (const [roomId, room] of rooms) {
        if (room.status === 'COMPLETED') {
          finishedRoomIds.push(roomId);
          continue;
        }
        if (room.status !== 'LIVE') continue;

        // 2. Disconnect Grace Period Check (30s ranked / 45s tournament)
        for (const player of Object.values(room.players)) {
          if (!player.isDisconnected || player.eliminated || player.isEliminated) continue;

          player.reconnectTime -= 1;
          io.to(roomId).emit('game:disconnect-tick', {
            roomId,
            userId: player.userId,
            remainingSecs: Math.max(0, player.reconnectTime),
          });

          if (player.reconnectTime <= 0) {
            console.log(`[Disconnect] Grace period expired in room ${roomId} for player ${player.username}`);

            const activePlayers = Object.values(room.players).filter((p) => !p.eliminated && !p.isEliminated);
            if (activePlayers.length > 2) {
              player.eliminated = true;
              player.isEliminated = true;

              io.to(roomId).emit('game:player-eliminated', {
                roomId,
                userId: player.userId,
                side: player.side,
                reason: 'DISCONNECT_TIMEOUT',
              });

              if (room.state && room.state.turnOrder) {
                const currentIndex = room.state.turnOrder.indexOf(player.side);
                if (currentIndex !== -1) {
                  room.state.turnOrder = room.state.turnOrder.filter((s) => s !== player.side);
                  if (room.state.turn === player.side || room.turn === player.side) {
                    const nextTurn = room.state.turnOrder[currentIndex % room.state.turnOrder.length];
                    room.state.turn = nextTurn;
                    room.turn = nextTurn;
                    room.state.hasRolledDice = false;
                    room.state.dice = null;

                    const seatedSockets = new Set();
                    for (const p of Object.values(room.players || {})) {
                      if (p.socketId) {
                        seatedSockets.add(p.socketId);
                        io.to(p.socketId).emit('game:state', {
                          roomId,
                          state: room.state,
                          turn: room.state.turn,
                          timers: room.timers,
                          assignedSide: p.side || null,
                        });
                      }
                    }
                    const roomSocketIds = io.sockets?.adapter?.rooms?.get(roomId) || io.of?.('/').adapter?.rooms?.get(roomId);
                    if (roomSocketIds) {
                      for (const sId of roomSocketIds) {
                        if (!seatedSockets.has(sId)) {
                          io.to(sId).emit('game:state', {
                            roomId,
                            state: room.state,
                            turn: room.state.turn,
                            timers: room.timers,
                            assignedSide: null,
                          });
                        }
                      }
                    } else if (room.spectators) {
                      for (const specId of room.spectators) {
                        if (!seatedSockets.has(specId)) {
                          io.to(specId).emit('game:state', {
                            roomId,
                            state: room.state,
                            turn: room.state.turn,
                            timers: room.timers,
                            assignedSide: null,
                          });
                        }
                      }
                    }
                  }
                }
              }
              continue;
            }

            const winnerP = Object.values(room.players).find((p) => p.userId !== player.userId && !p.eliminated && !p.isEliminated);
            const winnerSide = winnerP?.side || (player.side === 'WHITE' ? 'BLACK' : player.side === 'LIGHT' ? 'DARK' : 'BLUE');

            io.to(roomId).emit('game:forfeit', {
              roomId,
              forfeitedUser: player.userId,
              winnerUserId: winnerP?.userId || null,
              winnerSide,
              reason: 'DISCONNECT_TIMEOUT',
            });

            // Persist disconnect forfeit to database
            finalizeMatch(io, roomId, room, {
              winnerUserId: winnerP?.userId || null,
              loserUserId: player.userId,
              resultType: 'WIN',
              reason: 'DISCONNECT_TIMEOUT',
            }).catch((err) => console.error('[Disconnect] Finalize error:', err.message));

            finishedRoomIds.push(roomId);
            break;
          }
        }

        // Clocks only tick down once at least 2 active players are seated in the match.
        const activePlayerCount = Object.values(room.players || {}).filter((p) => !p.isDisconnected && !p.eliminated && !p.isEliminated).length;
        if (activePlayerCount < 2) continue;

        const currentTurnSide = room.state.turn || room.turn;
        if (room.timers[currentTurnSide] !== undefined) {
          room.timers[currentTurnSide] -= 1;
        }

        if (room.turnCountdown === undefined || room.turnCountdown === null) {
          room.turnCountdown = 45;
        }
        room.turnCountdown -= 1;

        // Broadcast 1-second clock tick with fair turnCountdown
        io.to(roomId).emit('game:timer', {
          roomId,
          timers: room.timers,
          turn: currentTurnSide,
          turnCountdown: Math.max(0, room.turnCountdown),
        });

        // 1. Timeout Check
        if (room.timers[currentTurnSide] <= 0 || room.turnCountdown <= 0) {
          console.log(`[Timer] Timeout in room ${roomId}. Turn side ${currentTurnSide} timed out.`);

          // Authoritatively map timed-out turn side to player session
          const timedOutPlayer = this.getPlayerForSide(room, currentTurnSide) ||
            Object.values(room.players).find((p) => p.side === currentTurnSide);

          // Opponent player is awarded victory
          const winnerPlayer = Object.values(room.players).find((p) => p && !p.isSpectator && p.userId !== timedOutPlayer?.userId) ||
            Object.values(room.players).find((p) => p.socketId !== timedOutPlayer?.socketId);

          const winnerSide = winnerPlayer?.side || (currentTurnSide === 'WHITE' ? 'BLACK' : currentTurnSide === 'LIGHT' ? 'DARK' : 'BLUE');

          io.to(roomId).emit('game:finished', {
            roomId,
            winnerSide,
            winnerUserId: winnerPlayer?.userId || null,
            loserUserId: timedOutPlayer?.userId || null,
            reason: 'TIMEOUT',
          });

          // Persist timeout result to database
          finalizeMatch(io, roomId, room, {
            winnerUserId: winnerPlayer?.userId || null,
            loserUserId: timedOutPlayer?.userId || null,
            resultType: 'WIN',
            reason: 'TIMEOUT',
          }).catch((err) => console.error('[Timer] Finalize error:', err.message));

          finishedRoomIds.push(roomId);
          continue;
        }
      }

      // Reap ended rooms after the sweep, never during it.
      for (const roomId of finishedRoomIds) {
        this.activeRooms.delete(roomId);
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
