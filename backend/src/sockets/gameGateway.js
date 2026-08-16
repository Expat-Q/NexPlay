const RoomManager = require('./roomManager');
const SessionManager = require('../games/core/SessionManager');

function setupGameGateway(io, socket) {
  console.log(`[Socket] Client connected: ${socket.id}`);

  /**
   * 1. JOIN GAME ROOM
   */
  socket.on('game:join', async (data) => {
    try {
      const { roomId, userId, username, side, gameType, avatar, rating } = data;
      if (!roomId) return socket.emit('game:error', { message: 'Missing roomId' });

      socket.join(roomId);
      const room = await RoomManager.getOrCreateRoom(roomId, io, gameType);

      // Determine valid sides for this game type
      const gameSides = room.gameType === 'CHECKERS'
        ? ['LIGHT', 'DARK']
        : room.gameType === 'LUDO'
        ? ['BLUE', 'RED', 'GREEN', 'YELLOW']
        : ['WHITE', 'BLACK'];

      // Check existing players to find assigned or available side
      const existingPlayers = Object.values(room.players).filter((p) => p.socketId !== socket.id);
      const takenSides = existingPlayers.map((p) => p.side);

      let assignedSide = side ? side.toUpperCase() : null;
      // If requested side is invalid for this gameType or already taken by another player
      if (!assignedSide || !gameSides.includes(assignedSide) || takenSides.includes(assignedSide)) {
        assignedSide = gameSides.find((s) => !takenSides.includes(s)) || gameSides[0];
      }

      // Register player
      room.players[socket.id] = {
        socketId: socket.id,
        userId: userId || 'anonymous',
        username: username || 'Player',
        side: assignedSide,
        avatar: avatar || null,
        rating: rating || 0,
        isDisconnected: false,
        reconnectTime: 45, // 45s grace period
      };

      console.log(`[Socket] User ${username || 'Player'} (${assignedSide}) joined room ${roomId} [${room.gameType}]`);

      // Find first existing opponent to send in initial state
      const opponent = existingPlayers[0] ? {
        userId: existingPlayers[0].userId,
        username: existingPlayers[0].username,
        side: existingPlayers[0].side,
        avatar: existingPlayers[0].avatar,
        rating: existingPlayers[0].rating,
      } : null;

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

      // Notify others in room
      socket.to(roomId).emit('game:player-joined', {
        userId,
        username: username || 'Player',
        side: assignedSide,
        avatar: avatar || null,
        rating: rating || 0,
      });
    } catch (err) {
      console.error('[Socket] Error in game:join:', err.message);
      socket.emit('game:error', { message: err.message });
    }
  });

  /**
   * 1B. RECONNECT TO ACTIVE MATCH
   */
  socket.on('game:reconnect', async (data) => {
    try {
      const { roomId, userId, username } = data;
      if (!roomId) return;

      const room = RoomManager.activeRooms.get(roomId);
      if (!room || room.status !== 'LIVE') {
        return socket.emit('game:reconnect-failed', { reason: 'ROOM_NOT_ACTIVE' });
      }

      socket.join(roomId);

      let player = Object.values(room.players).find((p) => p.userId === userId);
      if (player) {
        delete room.players[player.socketId];
        player.socketId = socket.id;
        player.isDisconnected = false;
        player.reconnectTime = 45;
        room.players[socket.id] = player;
      } else {
        return socket.emit('game:reconnect-failed', { reason: 'PLAYER_NOT_FOUND' });
      }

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
      const { roomId, clientEventId, move } = data;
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

      // Validate move
      const validation = engine.validateMove(room.state, player?.userId, move);
      if (!validation.isValid) {
        return socket.emit('game:move-rejected', {
          reason: validation.reason || 'ILLEGAL_MOVE',
        });
      }

      // Apply move
      const newState = engine.applyMove(room.state, move);
      room.state = newState;
      room.lastMoveTimestamp = Date.now();

      // Update Database Session Asynchronously
      SessionManager.updateState(roomId, newState, player?.userId || 'PLAYER', 'MOVE_MADE', move).catch(console.error);

      // Broadcast new state to all room participants
      io.to(roomId).emit('game:state', {
        roomId,
        state: newState,
        lastMove: move,
        turn: newState.turn,
        timers: room.timers,
      });

      // Check Game Over
      const gameOver = engine.isGameOver(newState);
      if (gameOver && gameOver.isOver) {
        room.status = 'COMPLETED';
        io.to(roomId).emit('game:finished', {
          winnerSide: gameOver.winnerSide,
          reason: gameOver.reason,
        });

        // Finalize match in database
        // Find the loser (the other player)
        const loserPlayer = Object.values(room.players).find(p => p.userId !== player?.userId);
        SessionManager.concludeMatch(roomId, player?.userId, loserPlayer?.userId || null, 'WIN', gameOver.reason).catch(console.error);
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
      const { roomId } = data;
      const room = RoomManager.getRoom(roomId);
      if (!room || room.status !== 'LIVE') {
        return socket.emit('game:error', { message: 'Game room not found or not active' });
      }

      if (room.gameType !== 'LUDO') return;

      const player = room.players[socket.id];
      if (!player) {
        return socket.emit('game:error', { message: 'You are not in this game' });
      }
      const playerSide = player.side;

      if (room.state.turn !== playerSide) {
        return socket.emit('game:error', { message: 'Not your turn to roll the dice!' });
      }

      const rolledState = room.engine.rollDice(room.state, playerSide);
      room.state = rolledState;

      io.to(roomId).emit('game:dice-rolled', {
        dice: rolledState.dice,
        turn: rolledState.turn,
        autoPassed: !!rolledState.autoPassed,
        penalty: rolledState.lastRoll?.penalty || null,
      });

      // If turn auto-passed due to 0 legal moves or 3-sixes penalty, broadcast state update
      if (rolledState.autoPassed || rolledState.lastRoll?.penalty) {
        io.to(roomId).emit('game:state', {
          roomId,
          state: rolledState,
          turn: rolledState.turn,
          timers: room.timers,
        });
      }
    } catch (err) {
      socket.emit('game:error', { message: err.message });
    }
  });

  /**
   * 4. RESIGN / FORFEIT
   */
  socket.on('game:resign', async (data) => {
    try {
      const { roomId } = data;
      const room = RoomManager.getRoom(roomId);
      if (!room) return;
      const player = room.players[socket.id];

      room.status = 'COMPLETED';
      io.to(roomId).emit('game:finished', {
        forfeitedUser: player?.userId,
        reason: 'RESIGNATION',
      });

      // Persist resignation to database
      const winnerPlayer = Object.values(room.players).find(p => p.userId !== player?.userId);
      SessionManager.concludeMatch(roomId, winnerPlayer?.userId || null, player?.userId || null, 'WIN', 'RESIGNATION').catch(console.error);
    } catch (err) {
      socket.emit('game:error', { message: err.message });
    }
  });

  /**
   * 5. DRAW OFFERS
   */
  socket.on('game:offer-draw', (data) => {
    const { roomId } = data;
    socket.to(roomId).emit('game:draw-offered');
  });

  socket.on('game:accept-draw', (data) => {
    const { roomId } = data;
    const room = RoomManager.getRoom(roomId);
    if (!room) return;
    room.status = 'COMPLETED';
    io.to(roomId).emit('game:finished', {
      winnerSide: null,
      reason: 'DRAW_ACCEPTED',
    });
    // Persist draw to database
    SessionManager.concludeMatch(roomId, null, null, 'DRAW', 'DRAW_ACCEPTED').catch(console.error);
  });

  socket.on('game:reject-draw', (data) => {
    const { roomId } = data;
    socket.to(roomId).emit('game:draw-rejected');
  });

  /**
   * 6. REACTION EMOTES
   */
  socket.on('game:send-emote', (data) => {
    const { roomId, emoji, sender } = data;
    socket.to(roomId).emit('game:receive-emote', { emoji, sender });
  });

  /**
   * 7. IN-GAME TEXT CHAT
   */
  socket.on('game:send-chat', (data) => {
    const { roomId, message, sender } = data;
    if (!roomId || !message) return;
    io.to(roomId).emit('game:receive-chat', {
      sender: sender || 'Opponent',
      message: message.slice(0, 200), // Protect against spam length
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * 8. REAL-TIME WEBRTC VOICE CHAT SIGNALING
   */
  socket.on('game:voice-signal', (data) => {
    const { roomId, signal, target } = data;
    if (!roomId || !signal) return;
    socket.to(roomId).emit('game:voice-signal', {
      signal,
      sender: socket.id,
    });
  });

  /**
   * 9. LATENCY PING
   */
  socket.on('game:ping', (data) => {
    socket.emit('game:pong', { timestamp: Date.now() });
  });

  /**
   * 8. DISCONNECT HANDLING (30-60s Grace Period)
   */
  socket.on('disconnect', () => {
    console.log(`[Socket] Client disconnected: ${socket.id}`);

    for (const [roomId, room] of RoomManager.activeRooms.entries()) {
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
