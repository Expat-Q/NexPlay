const RoomManager = require('./roomManager');
const SessionManager = require('../games/core/SessionManager');
const { finalizeMatch } = require('./matchFinalizer');
const { verifySocketToken } = require('../middleware/authMiddleware');

/**
 * Simple per-socket sliding-window rate limiter.
 *
 * Chat and emotes are broadcast to the whole room with no cost to the sender, so an
 * unthrottled client could flood an opponent off the screen (or drive the server's
 * outbound bandwidth) with a trivial loop.
 */
const RATE_LIMITS = {
  chat: { windowMs: 10000, max: 8 },
  emote: { windowMs: 10000, max: 12 },
  dice: { windowMs: 2000, max: 6 },
};

const rateBuckets = new Map(); // socketId -> { [key]: number[] }

function isRateLimited(socketId, key) {
  const limit = RATE_LIMITS[key];
  if (!limit) return false;

  let buckets = rateBuckets.get(socketId);
  if (!buckets) {
    buckets = {};
    rateBuckets.set(socketId, buckets);
  }

  const now = Date.now();
  const hits = (buckets[key] || []).filter((t) => now - t < limit.windowMs);
  if (hits.length >= limit.max) {
    buckets[key] = hits;
    return true;
  }

  hits.push(now);
  buckets[key] = hits;
  return false;
}

/**
 * Resolve the caller's verified identity.
 *
 * The socket layer is server-authoritative, so identity must come from a signed JWT.
 * It used to come from `data.userId`, which meant anyone could claim any account:
 * join as another player, resign on their behalf, or take over their seat mid-match
 * via game:reconnect. The token is read from the handshake (preferred) or from an
 * explicit `token` field, because the socket may connect before wallet sign-in
 * completes and reconnect logic should not depend on the connection's age.
 */
function authenticate(socket, data) {
  const decoded = verifySocketToken(socket, data && data.token);
  if (!decoded || !decoded.userId) return null;
  return decoded;
}

function broadcastGameState(io, room, extra = {}) {
  const roomId = room.roomId;
  const baseData = {
    roomId,
    gameType: room.gameType,
    state: room.state,
    turn: room.state?.turn || room.turn,
    timers: room.timers,
    turnCountdown: room.turnCountdown,
    ...extra,
  };

  const seatedSockets = new Set();
  for (const p of Object.values(room.players || {})) {
    if (p && p.socketId) {
      seatedSockets.add(p.socketId);
      io.to(p.socketId).emit('game:state', {
        ...baseData,
        assignedSide: p.side || null,
      });
    }
  }

  // Spectators or any other clients in the room
  const roomSocketIds = io.sockets?.adapter?.rooms?.get(roomId) || io.of?.('/').adapter?.rooms?.get(roomId);
  if (roomSocketIds) {
    for (const sId of roomSocketIds) {
      if (!seatedSockets.has(sId)) {
        io.to(sId).emit('game:state', {
          ...baseData,
          assignedSide: null,
        });
      }
    }
  } else if (room.spectators) {
    for (const specId of room.spectators) {
      if (!seatedSockets.has(specId)) {
        io.to(specId).emit('game:state', {
          ...baseData,
          assignedSide: null,
        });
      }
    }
  }
}

function setupGameGateway(io, socket) {
  console.log(`[Socket] Client connected: ${socket.id}`);

  /**
   * 1. JOIN GAME ROOM
   */
  socket.on('game:join', async (data) => {
    try {
      const { roomId, side, gameType } = data || {};
      if (!roomId) return socket.emit('game:error', { message: 'Missing roomId' });

      const auth = authenticate(socket, data);
      if (!auth) {
        return socket.emit('game:auth-required', {
          message: 'A verified wallet session is required to join a live match.',
        });
      }

      const userId = auth.userId;
      // Display fields are cosmetic, so a client-supplied value is acceptable —
      // but it is bounded and never used for authorization decisions.
      const username = typeof data.username === 'string' ? data.username.trim().slice(0, 32) || 'Player' : 'Player';
      const avatar = typeof data.avatar === 'string' ? data.avatar.slice(0, 512) : null;
      const rating = Number.isFinite(Number(data.rating)) ? Math.max(0, Math.min(4000, Number(data.rating))) : 0;

      const isTournament = Boolean(data?.tournamentId || roomId.startsWith('tourney_'));

      // Server-side Tournament Player Lock: Prevent joining non-tournament live games during tournament check-in/match phase
      if (!isTournament) {
        const TournamentService = require('../services/TournamentService');
        const lockStatus = await TournamentService.isPlayerLockedByActiveTournament(userId);
        if (lockStatus.isLocked) {
          return socket.emit('game:error', {
            reason: 'TOURNAMENT_LOCKED',
            message: lockStatus.message,
          });
        }
      }

      const room = await RoomManager.getOrCreateRoom(roomId, io, gameType);

      if (isTournament) {
        room.tournamentId = data?.tournamentId || roomId.split('_')[1] || null;
        room.matchId = data?.matchId || roomId.split('_').slice(2).join('_') || null;
      }

      const gracePeriodSecs = isTournament ? 45 : 30; // 45s tournament / 30s ranked 1v1

      if (room.status === 'COMPLETED') {
        socket.emit('game:forfeit', {
          roomId,
          forfeitedUser: room.forfeitedUserId || userId,
          reason: 'MATCH_COMPLETED',
        });
        return socket.emit('game:error', { message: 'This match has already finished' });
      }

      const isSpectator = data?.isSpectator === true || data?.mode === 'spectate';

      if (isSpectator) {
        socket.join(roomId);
        if (!room.spectators) {
          room.spectators = new Set();
        }
        room.spectators.add(socket.id);
        socket.isSpectator = true;

        const seatedPlayers = Object.values(room.players || {});
        const player1 = seatedPlayers[0] || null;
        const player2 = seatedPlayers[1] || null;

        // Emit game:init and current game:state to spectator
        socket.emit('game:init', {
          roomId,
          gameType: room.gameType,
          state: room.state,
          timers: room.timers,
          turn: room.state?.turn || room.turn,
          isSpectator: true,
          players: room.players,
          player1: player1 ? { userId: player1.userId, username: player1.username, side: player1.side, avatar: player1.avatar, rating: player1.rating } : null,
          player2: player2 ? { userId: player2.userId, username: player2.username, side: player2.side, avatar: player2.avatar, rating: player2.rating } : null,
        });

        socket.emit('game:state', {
          roomId,
          gameType: room.gameType,
          state: room.state,
          timers: room.timers,
          turn: room.state?.turn || room.turn,
          assignedSide: null,
          isSpectator: true,
          players: room.players,
        });

        console.log(`[Socket] Spectator ${username} (${userId}) joined room ${roomId}`);
        return;
      }

      const gameSides = room.gameSides || (room.gameType === 'CHECKERS'
        ? ['LIGHT', 'DARK']
        : room.gameType === 'LUDO'
        ? ['BLUE', 'RED']
        : ['WHITE', 'BLACK']);

      const requestedSide = side ? String(side).toUpperCase() : null;
      const takenSides = Object.values(room.players)
        .filter((p) => p.socketId !== socket.id)
        .map((p) => p.side);

      // Is this seat already held by this specific socket or an actually-disconnected player reconnecting?
      const existingEntry = Object.entries(room.players).find(
        ([oldSock, p]) => oldSock === socket.id || (p.userId === userId && p.isDisconnected)
      );

      let assignedSide;
      if (existingEntry) {
        const [oldSocketId, existingPlayer] = existingEntry;
        if (oldSocketId !== socket.id) delete room.players[oldSocketId];
        existingPlayer.socketId = socket.id;
        existingPlayer.isDisconnected = false;
        existingPlayer.reconnectTime = gracePeriodSecs;
        assignedSide = existingPlayer.side;
      } else {
        if (requestedSide && gameSides.includes(requestedSide) && !takenSides.includes(requestedSide)) {
          assignedSide = requestedSide;
        } else {
          assignedSide = gameSides.find((s) => !takenSides.includes(s)) || null;
        }

        // Seat capacity guard
        if (!assignedSide) {
          return socket.emit('game:room-full', {
            roomId,
            message: 'This match already has a full roster.',
          });
        }
      }

      socket.join(roomId);

      const otherPlayers = Object.values(room.players).filter((p) => p.socketId !== socket.id);

      // Generate distinct user identifier for second seat if testing in multi-tab with same session
      const effectiveUserId = existingEntry && existingEntry[0] === socket.id
        ? userId
        : (Object.values(room.players).some((p) => p.userId === userId && p.socketId !== socket.id) ? `${userId}_2` : userId);

      // Register player
      room.players[socket.id] = {
        socketId: socket.id,
        userId: effectiveUserId,
        username,
        side: assignedSide,
        avatar: avatar || null,
        rating,
        isDisconnected: false,
        reconnectTime: gracePeriodSecs, // 45s tournament / 30s ranked grace period
      };

      console.log(`[Socket] User ${username} (${assignedSide}) joined room ${roomId} [${room.gameType}]`);

      // Persist the roster so draws, forfeits and session lookups have a player list
      // even if the process restarts or the room is rebuilt from the database.
      SessionManager.addPlayer(roomId, userId, assignedSide).catch((err) =>
        console.error(`[Socket] Could not persist player ${userId} in ${roomId}:`, err.message)
      );

      // Find first existing opponent to send in initial state
      const opponent = otherPlayers[0]
        ? {
            userId: otherPlayers[0].userId,
            username: otherPlayers[0].username,
            side: otherPlayers[0].side,
            avatar: otherPlayers[0].avatar,
            rating: otherPlayers[0].rating,
          }
        : null;

      // Send initial state to joining player
      socket.emit('game:state', {
        roomId,
        gameType: room.gameType,
        state: room.state,
        timers: room.timers,
        turn: room.state.turn || room.turn,
        assignedSide,
        opponent,
      });

      // Notify others in room of new opponent joining
      socket.to(roomId).emit('game:player-joined', {
        roomId,
        userId: effectiveUserId,
        username,
        side: assignedSide,
        avatar: avatar || null,
        rating,
      });

      // Bidirectional state synchronization: Ensure already seated players also receive this joining player's data
      const newPlayerInfo = {
        userId: effectiveUserId,
        username,
        side: assignedSide,
        avatar: avatar || null,
        rating,
      };

      for (const [sId, p] of Object.entries(room.players)) {
        if (sId !== socket.id && p && p.socketId) {
          io.to(p.socketId).emit('game:state', {
            roomId,
            gameType: room.gameType,
            state: room.state,
            timers: room.timers,
            turn: room.state.turn || room.turn,
            assignedSide: p.side,
            opponent: newPlayerInfo,
          });
        }
      }

      if (existingEntry) {
        socket.to(roomId).emit('game:opponent-reconnected', {
          roomId,
          userId: effectiveUserId,
          username,
          side: assignedSide,
        });
      }
    } catch (err) {
      console.error('[Socket] Error in game:join:', err.message);
      socket.emit('game:error', { message: err.message });
    }
  });

  /**
   * 1A. STATE RE-SYNC REQUEST
   */
  socket.on('game:request-state', async (data) => {
    try {
      const { roomId } = data || {};
      if (!roomId) return;
      const room = RoomManager.getRoom(roomId);
      if (!room || room.status !== 'LIVE') return;
      const player = room.players[socket.id];

      socket.emit('game:state', {
        roomId,
        gameType: room.gameType,
        state: room.state,
        timers: room.timers,
        turn: room.state.turn || room.turn,
        assignedSide: player?.side || null,
      });
    } catch (err) {
      console.error('[Socket] Error in game:request-state:', err.message);
    }
  });

  /**
   * 1B. RECONNECT TO ACTIVE MATCH
   */
  socket.on('game:reconnect', async (data) => {
    try {
      const { roomId } = data || {};
      if (!roomId) return;

      const auth = authenticate(socket, data);
      if (!auth) {
        return socket.emit('game:reconnect-failed', { reason: 'UNAUTHORIZED' });
      }

      const room = RoomManager.activeRooms.get(roomId);
      if (!room || room.status !== 'LIVE') {
        return socket.emit('game:reconnect-failed', { reason: 'ROOM_NOT_ACTIVE' });
      }

      // Identity comes from the token, so this can only ever restore the caller's
      // own seat. It previously matched on a client-supplied userId, which let any
      // client claim an opponent's seat mid-match by naming them.
      const entry = Object.entries(room.players).find(([, p]) => p.userId === auth.userId);
      if (!entry) {
        return socket.emit('game:reconnect-failed', { reason: 'PLAYER_NOT_FOUND' });
      }

      const [oldSocketId, player] = entry;

      // Only a seat that actually dropped may be reclaimed on a different socket.
      // Otherwise a second live connection could evict the player's own active session.
      if (!player.isDisconnected && oldSocketId !== socket.id) {
        return socket.emit('game:reconnect-failed', { reason: 'SEAT_STILL_CONNECTED' });
      }

      socket.join(roomId);

      if (oldSocketId !== socket.id) delete room.players[oldSocketId];
      player.socketId = socket.id;
      player.isDisconnected = false;
      player.reconnectTime = 45;
      room.players[socket.id] = player;

      console.log(`[Socket] Player ${player.username} reconnected to room ${roomId}`);

      socket.emit('game:reconnected', {
        roomId,
        gameType: room.gameType,
        state: room.state,
        timers: room.timers,
        turn: room.state.turn || room.turn,
        side: player.side,
      });

      socket.to(roomId).emit('game:opponent-reconnected', {
        userId: player.userId,
        username: player.username,
      });
    } catch (err) {
      console.error('[Socket] Error in game:reconnect:', err.message);
    }
  });

  /**
   * 2. SERVER-AUTHORITATIVE MOVE HANDLER
   */
  socket.on('game:move', async (data) => {
    try {
      const { roomId, clientEventId, move } = data || {};
      if (!roomId || !move) return;

      // Idempotency check for mobile networks
      if (RoomManager.isDuplicateEvent(clientEventId)) {
        console.log(`[Idempotency] Ignoring duplicate event: ${clientEventId}`);
        return;
      }

      const room = RoomManager.getRoom(roomId);
      if (!room || room.status !== 'LIVE') {
        return socket.emit('game:error', { message: 'Game room not found or not active' });
      }
      const player = room.players[socket.id];
      if (!player) {
        return socket.emit('game:error', { message: 'You are not in this game' });
      }
      const engine = room.engine;

      // 1. Authoritative Turn & Side Validation
      //
      // Exact comparison, and a missing turn is a hard reject. The previous check
      // used prefix matching and skipped entirely when `state.turn` was falsy, so
      // a state without a turn field let either player move at will, and any side
      // sharing a prefix with the active side passed (e.g. 'BLUE' vs 'BLUE_2').
      const currentTurn = room.state?.turn ? String(room.state.turn).toUpperCase() : null;
      const playerSide = player.side ? String(player.side).toUpperCase() : null;

      if (!currentTurn || !playerSide) {
        return socket.emit('game:move-rejected', {
          reason: 'TURN_UNRESOLVED',
          message: 'Server could not determine the active turn.',
        });
      }
      if (currentTurn !== playerSide) {
        const allowedSides = engine.getPlayerSides ? engine.getPlayerSides(currentTurn, room.state?.turnOrder) : [currentTurn];
        const playerSides = engine.getPlayerSides ? engine.getPlayerSides(playerSide, room.state?.turnOrder) : [playerSide];
        const isAllowedTurn = playerSides.includes(currentTurn) || allowedSides.includes(playerSide);

        if (!isAllowedTurn) {
          return socket.emit('game:move-rejected', {
            reason: 'NOT_YOUR_TURN',
            message: `It is currently ${room.state.turn}'s turn.`,
          });
        }
      }

      // 2. Validate Move Legality with Rules Engine
      //
      // `playerSide` is passed so the engine can check token *ownership*, not just whose
      // turn it is. In paired-quadrant Ludo the active seat drives two colors, and the
      // turn check above cannot tell those two players' colors apart on its own.
      const validation = engine.validateMove(room.state, player.userId, move, playerSide);
      if (!validation.isValid) {
        return socket.emit('game:move-rejected', {
          reason: validation.reason || 'ILLEGAL_MOVE',
        });
      }

      // 3. Apply move
      const newState = engine.applyMove(room.state, move);
      room.state = newState;
      room.turn = newState.turn;
      room.turnCountdown = 45;
      room.lastMoveTimestamp = Date.now();
      room.pendingDrawFrom = null;

      // Update Database Session Asynchronously
      SessionManager.updateState(roomId, newState, player.userId, 'MOVE_MADE', move).catch(console.error);

      // Build unified lastMove payload
      const lastMovePayload = {
        ...(typeof move === 'object' ? move : {}),
        ...(newState.lastMove || {}),
      };
      if (lastMovePayload.didCapture || lastMovePayload.isCapture || lastMovePayload.captured) {
        lastMovePayload.didCapture = true;
        if (!lastMovePayload.captured) {
          lastMovePayload.captured = room.gameType === 'LUDO' ? 'Ludo Token' : (room.gameType === 'CHECKERS' ? 'Checker Piece' : 'Piece');
        }
      }

      // Broadcast new state to all room participants
      broadcastGameState(io, room, {
        state: newState,
        lastMove: lastMovePayload,
        turn: newState.turn,
        timers: room.timers,
        turnCountdown: room.turnCountdown,
      });

      // Check Game Over
      const gameOver = engine.isGameOver(newState);
      if (gameOver && gameOver.isOver) {
        io.to(roomId).emit('game:finished', {
          winnerSide: gameOver.winnerSide,
          reason: gameOver.reason,
        });

        const isDraw = ['STALEMATE', 'DRAW', 'THREEFOLD_REPETITION', 'INSUFFICIENT_MATERIAL', '50_MOVE_RULE', '40_MOVE_RULE_DRAW'].includes(gameOver.reason);

        if (isDraw) {
          await finalizeMatch(io, roomId, room, { resultType: 'DRAW', reason: gameOver.reason });
        } else {
          // Attribute the win by the side the engine declared, not by who moved last:
          // in checkers an immobilised player loses on their own turn, so "last mover
          // wins" is not universally true.
          const seated = Object.values(room.players);
          const winnerPlayer = gameOver.winnerSide
            ? seated.find((p) => String(p.side).toUpperCase() === String(gameOver.winnerSide).toUpperCase())
            : null;
          const winnerUserId = winnerPlayer?.userId || player.userId;
          const loserPlayer = seated.find((p) => p.userId !== winnerUserId);

          await finalizeMatch(io, roomId, room, {
            winnerUserId,
            loserUserId: loserPlayer?.userId || null,
            resultType: 'WIN',
            reason: gameOver.reason,
          });
        }
      }
    } catch (err) {
      console.error('[Socket] Error in game:move:', err.message);
      socket.emit('game:error', { message: err.message });
    }
  });

  /**
   * 3. SECURE SERVER LUDO DICE ROLL
   */
  socket.on('game:roll-dice', async (data) => {
    try {
      const { roomId } = data || {};
      const room = RoomManager.getRoom(roomId);
      if (!room || room.status !== 'LIVE') {
        return socket.emit('game:error', { message: 'Game room not found or not active' });
      }

      if (room.gameType !== 'LUDO') return;

      const player = room.players[socket.id];
      if (!player) {
        return socket.emit('game:error', { message: 'You are not in this game' });
      }

      if (isRateLimited(socket.id, 'dice')) {
        return socket.emit('game:error', { message: 'Slow down — too many dice requests.' });
      }

      const playerSide = String(player.side || '').toUpperCase();
      const currentTurn = String(room.state.turn || room.turn || '').toUpperCase();

      const allowedSides = room.engine.getPlayerSides ? room.engine.getPlayerSides(currentTurn, room.state?.turnOrder) : [currentTurn];
      const playerSides = room.engine.getPlayerSides ? room.engine.getPlayerSides(playerSide, room.state?.turnOrder) : [playerSide];
      const isAllowedTurn = playerSide === currentTurn || playerSides.includes(currentTurn) || allowedSides.includes(playerSide);

      if (!isAllowedTurn) {
        return socket.emit('game:error', { message: 'Not your turn to roll the dice!' });
      }

      // Guard against re-rolling before the pending roll has been played out.
      // If remainingDice has 0 legal moves on current board, auto-clear hasRolledDice to avoid permanent deadlock.
      if (room.state.hasRolledDice) {
        if (room.engine.getAvailableMoves) {
          const validMoves = room.engine.getAvailableMoves(room.state, currentTurn);
          if (validMoves.length === 0) {
            room.state.hasRolledDice = false;
            room.state.remainingDice = [];
          } else {
            return socket.emit('game:error', { message: 'You have already rolled — play your move first.' });
          }
        } else {
          return socket.emit('game:error', { message: 'You have already rolled — play your move first.' });
        }
      }

      const rolledState = room.engine.rollDice(room.state, playerSide);
      room.state = rolledState;
      room.turn = rolledState.turn;
      room.turnCountdown = 45;
      const actualRoll = rolledState.lastRoll?.roll || rolledState.dice || [1, 1];
      SessionManager.updateState(roomId, rolledState, player.userId, 'DICE_ROLLED', { dice: actualRoll }).catch(console.error);

      io.to(roomId).emit('game:dice-rolled', {
        dice: actualRoll,
        remainingDice: rolledState.remainingDice || [],
        turn: rolledState.turn,
        rollerSide: playerSide,
        autoPassed: !!rolledState.autoPassed,
        penalty: rolledState.lastRoll?.penalty || null,
        turnCountdown: room.turnCountdown,
      });

      // Broadcast state update to all players
      broadcastGameState(io, room, {
        state: rolledState,
        turn: rolledState.turn,
        timers: room.timers,
        turnCountdown: room.turnCountdown,
      });
    } catch (err) {
      socket.emit('game:error', { message: err.message });
    }
  });

  /**
   * 4. RESIGN / FORFEIT
   */
  socket.on('game:resign', async (data) => {
    try {
      const { roomId } = data || {};
      const room = RoomManager.getRoom(roomId);
      if (!room || room.status !== 'LIVE') return;
      const player = room.players[socket.id];
      if (!player) {
        return socket.emit('game:error', { message: 'You are not a player in this match' });
      }

      const activePlayers = Object.values(room.players).filter((p) => !p.isEliminated);
      if (activePlayers.length > 2) {
        player.isEliminated = true;
        
        io.to(roomId).emit('game:player-eliminated', {
          userId: player.userId,
          side: player.side,
          reason: 'RESIGNATION'
        });

        if (room.state && room.state.turnOrder) {
          const currentIndex = room.state.turnOrder.indexOf(player.side);
          if (currentIndex !== -1) {
            room.state.turnOrder = room.state.turnOrder.filter(s => s !== player.side);
            if (room.state.turn === player.side) {
              room.state.turn = room.state.turnOrder[currentIndex % room.state.turnOrder.length];
              room.state.hasRolledDice = false;
              room.state.dice = null;
              broadcastGameState(io, room, {
                state: room.state,
                turn: room.state.turn,
                timers: room.timers,
              });
            }
          }
        }
        return;
      }

      const winnerPlayer = Object.values(room.players).find((p) => p && !p.isSpectator && p.userId !== player.userId && !p.isEliminated);
      const winnerSide = winnerPlayer?.side || (player.side === 'WHITE' ? 'BLACK' : player.side === 'LIGHT' ? 'DARK' : 'BLUE');

      io.to(roomId).emit('game:finished', {
        roomId,
        forfeitedUser: player.userId,
        winnerSide,
        winnerUserId: winnerPlayer?.userId || null,
        loserUserId: player.userId,
        reason: 'RESIGNATION',
      });

      // Persist resignation to database
      await finalizeMatch(io, roomId, room, {
        winnerUserId: winnerPlayer?.userId || null,
        loserUserId: player.userId,
        resultType: 'WIN',
        reason: 'RESIGNATION',
      });
    } catch (err) {
      socket.emit('game:error', { message: err.message });
    }
  });

  /**
   * 5. DRAW OFFERS
   */
  socket.on('game:offer-draw', (data) => {
    const { roomId } = data || {};
    const room = RoomManager.getRoom(roomId);
    const player = room?.players[socket.id];
    if (!room || !player) return;
    room.pendingDrawFrom = player.userId;
    socket.to(roomId).emit('game:draw-offered');
  });

  socket.on('game:accept-draw', async (data) => {
    const { roomId } = data || {};
    const room = RoomManager.getRoom(roomId);
    const player = room?.players[socket.id];
    if (!room || room.status !== 'LIVE' || !player) return;

    // A draw needs two parties: an offer must exist, and the acceptor cannot be the
    // player who offered it. Without this, one client could end any match as a draw
    // by emitting accept-draw on its own.
    if (!room.pendingDrawFrom || room.pendingDrawFrom === player.userId) {
      return socket.emit('game:error', { message: 'No draw offer from your opponent to accept.' });
    }
    room.pendingDrawFrom = null;

    io.to(roomId).emit('game:finished', {
      winnerSide: null,
      reason: 'DRAW_ACCEPTED',
    });
    // Persist draw to database
    await finalizeMatch(io, roomId, room, { resultType: 'DRAW', reason: 'DRAW_ACCEPTED' });
  });

  socket.on('game:reject-draw', (data) => {
    const { roomId } = data || {};
    const room = RoomManager.getRoom(roomId);
    if (!room || !room.players[socket.id]) return;
    room.pendingDrawFrom = null;
    socket.to(roomId).emit('game:draw-rejected');
  });

  /**
   * 6. REACTION EMOTES
   */
  socket.on('game:send-emote', (data) => {
    const { roomId, emoji } = data || {};
    const room = RoomManager.getRoom(roomId);
    const player = room?.players[socket.id];
    if (!room || !player || !emoji) return;
    if (isRateLimited(socket.id, 'emote')) return;

    socket.to(roomId).emit('game:receive-emote', {
      emoji: String(emoji).slice(0, 8),
      sender: player.username,
    });
  });

  /**
   * 7. IN-GAME TEXT CHAT
   */
  socket.on('game:send-chat', (data) => {
    const { roomId, message } = data || {};
    const room = RoomManager.getRoom(roomId);
    const player = room?.players[socket.id];
    if (!room || !player || !message) return;
    if (isRateLimited(socket.id, 'chat')) {
      return socket.emit('game:chat-throttled', { message: 'You are sending messages too quickly.' });
    }

    // Sanitize and limit text
    const cleanMessage = String(message).trim().slice(0, 160);
    if (!cleanMessage) return;

    io.to(roomId).emit('game:receive-chat', {
      sender: player.username || 'Player',
      message: cleanMessage,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * 8. REAL-TIME WEBRTC VOICE CHAT SIGNALING
   */
  socket.on('game:voice-signal', (data) => {
    const { roomId, signal } = data || {};
    if (!roomId || !signal) return;
    socket.to(roomId).emit('game:voice-signal', {
      signal,
      sender: socket.id,
    });
  });

  /**
   * 9. LATENCY PING
   */
  socket.on('game:ping', () => {
    socket.emit('game:pong', { timestamp: Date.now() });
  });

  /**
   * 10. DISCONNECT HANDLING (45s Grace Period)
   */
  socket.on('disconnect', () => {
    console.log(`[Socket] Client disconnected: ${socket.id}`);
    rateBuckets.delete(socket.id);

    for (const [roomId, room] of RoomManager.activeRooms.entries()) {
      if (room.spectators && room.spectators.has(socket.id)) {
        room.spectators.delete(socket.id);
      }
      const player = room.players[socket.id];
      if (player) {
        player.isDisconnected = true;
        player.reconnectTime = 45; // 45s timer

        socket.to(roomId).emit('game:player-disconnected', {
          userId: player.userId,
          username: player.username,
          gracePeriodSecs: 45,
        });
      }
    }
  });
}

module.exports = setupGameGateway;
