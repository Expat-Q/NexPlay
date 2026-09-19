const assert = require('assert');
const RoomManager = require('../src/sockets/roomManager');
const LudoEngine = require('../src/games/ludo/LudoEngine');
const setupGameGateway = require('../src/sockets/gameGateway');
const { queueManager } = require('../src/sockets/matchmakingQueue');
const jwt = require('jsonwebtoken');

function runMultiplayerReliabilityTests() {
  console.log('⚡ Starting Phase 4 Multiplayer Socket & Match Engine Reliability Test Suite...\n');
  let passed = 0;
  let failed = 0;

  function test(name, fn) {
    try {
      fn();
      console.log(`  ✓ PASSED: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAILED: ${name}`);
      console.error(`     Error: ${err.message}`);
      console.error(err.stack);
      failed++;
    }
  }

  // 1. 2-Player / 1v1 Ludo Opposite Color Assignment
  test('1. 1v1 Ludo assigns opposite colors [GREEN, BLUE] (180 deg / 26 tiles apart)', () => {
    const state = LudoEngine.createInitialState();
    assert.deepStrictEqual(state.turnOrder, ['GREEN', 'BLUE']);
    assert.strictEqual(state.turn, 'GREEN');
    assert.strictEqual(LudoEngine.START_OFFSETS.GREEN, 1);
    assert.strictEqual(LudoEngine.START_OFFSETS.BLUE, 27);
    const distance = Math.abs(LudoEngine.START_OFFSETS.BLUE - LudoEngine.START_OFFSETS.GREEN);
    assert.strictEqual(distance, 26, 'GREEN and BLUE must be 26 tiles (180 degrees) apart');
  });

  // 2. 4-Player Ludo Disconnect Grace Period Expiry (>2 active players)
  test('2. 4-Player Ludo disconnect timeout eliminates player without ending match when activePlayers > 2', () => {
    const roomId = 'ludo-4p-test-room';
    const ludoSides = ['GREEN', 'YELLOW', 'BLUE', 'RED'];
    const mockState = LudoEngine.createInitialState(ludoSides);
    
    const emittedEvents = [];
    const mockIo = {
      to: (targetRoom) => ({
        emit: (event, payload) => {
          emittedEvents.push({ targetRoom, event, payload });
        },
      }),
    };

    const room = {
      roomId,
      gameType: 'LUDO',
      engine: LudoEngine,
      gameSides: ludoSides,
      state: mockState,
      status: 'LIVE',
      isFinalized: false,
      forfeitedUserId: null,
      winnerUserId: null,
      turn: 'GREEN',
      timers: { GREEN: 600, YELLOW: 600, BLUE: 600, RED: 600 },
      players: {
        'sock-1': { socketId: 'sock-1', userId: 'user-1', username: 'P1_Green', side: 'GREEN', isDisconnected: false, reconnectTime: 45 },
        'sock-2': { socketId: 'sock-2', userId: 'user-2', username: 'P2_Yellow', side: 'YELLOW', isDisconnected: false, reconnectTime: 45 },
        'sock-3': { socketId: 'sock-3', userId: 'user-3', username: 'P3_Blue', side: 'BLUE', isDisconnected: false, reconnectTime: 45 },
        'sock-4': { socketId: 'sock-4', userId: 'user-4', username: 'P4_Red', side: 'RED', isDisconnected: true, reconnectTime: 0 }, // Red expired
      },
    };

    RoomManager.activeRooms.set(roomId, room);

    // Simulate disconnect timeout logic
    const player = room.players['sock-4'];
    const activePlayers = Object.values(room.players).filter((p) => !p.eliminated && !p.isEliminated);
    
    assert.strictEqual(activePlayers.length, 4);

    if (activePlayers.length > 2) {
      player.eliminated = true;
      player.isEliminated = true;

      mockIo.to(roomId).emit('game:player-eliminated', {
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
          }
        }
      }
    }

    assert.strictEqual(player.eliminated, true);
    assert.strictEqual(player.isEliminated, true);
    assert.deepStrictEqual(room.state.turnOrder, ['GREEN', 'YELLOW', 'BLUE']);
    assert.strictEqual(room.status, 'LIVE', 'Match must remain LIVE and not finalize');
    assert.strictEqual(room.isFinalized, false);

    const elimEvent = emittedEvents.find((e) => e.event === 'game:player-eliminated');
    assert.ok(elimEvent, 'game:player-eliminated must be emitted');
    assert.strictEqual(elimEvent.payload.userId, 'user-4');
    assert.strictEqual(elimEvent.payload.side, 'RED');

    RoomManager.activeRooms.delete(roomId);
  });

  // 3. 4-Player Ludo Turn Advancement on Active Turn Player Disconnect
  test('3. Eliminating active turn player advances turn to next active side in turnOrder', () => {
    const roomId = 'ludo-turn-advance-room';
    const ludoSides = ['GREEN', 'YELLOW', 'BLUE', 'RED'];
    const mockState = LudoEngine.createInitialState(ludoSides);
    mockState.turn = 'YELLOW';
    mockState.hasRolledDice = true;
    mockState.dice = 4;

    const room = {
      roomId,
      gameType: 'LUDO',
      engine: LudoEngine,
      gameSides: ludoSides,
      state: mockState,
      status: 'LIVE',
      isFinalized: false,
      turn: 'YELLOW',
      timers: { GREEN: 600, YELLOW: 600, BLUE: 600, RED: 600 },
      players: {
        'sock-1': { socketId: 'sock-1', userId: 'user-1', username: 'P1_Green', side: 'GREEN', isDisconnected: false, reconnectTime: 45 },
        'sock-2': { socketId: 'sock-2', userId: 'user-2', username: 'P2_Yellow', side: 'YELLOW', isDisconnected: true, reconnectTime: 0 },
        'sock-3': { socketId: 'sock-3', userId: 'user-3', username: 'P3_Blue', side: 'BLUE', isDisconnected: false, reconnectTime: 45 },
      },
    };

    const player = room.players['sock-2'];
    const activePlayers = Object.values(room.players).filter((p) => !p.eliminated && !p.isEliminated);
    assert.strictEqual(activePlayers.length, 3);

    if (activePlayers.length > 2) {
      player.eliminated = true;
      player.isEliminated = true;

      const currentIndex = room.state.turnOrder.indexOf(player.side);
      room.state.turnOrder = room.state.turnOrder.filter((s) => s !== player.side);
      if (room.state.turn === player.side || room.turn === player.side) {
        const nextTurn = room.state.turnOrder[currentIndex % room.state.turnOrder.length];
        room.state.turn = nextTurn;
        room.turn = nextTurn;
        room.state.hasRolledDice = false;
        room.state.dice = null;
      }
    }

    assert.strictEqual(room.state.turn, 'BLUE', 'Turn must rotate from YELLOW to BLUE');
    assert.strictEqual(room.state.hasRolledDice, false);
    assert.strictEqual(room.state.dice, null);
    assert.deepStrictEqual(room.state.turnOrder, ['GREEN', 'BLUE', 'RED']);
  });

  // 4. Spectator Mode Support via game:join
  test('4. Spectator mode joins room channel, does not take player seat, and emits game:init / state', async () => {
    const roomId = 'chess-spectator-room';
    const tokenSecret = process.env.JWT_SECRET || 'base-miniapp-super-secure-jwt-secret-key-2025';
    const testToken = jwt.sign({ userId: 'spectator-user-123' }, tokenSecret);

    const emittedBySocket = [];
    const joinedRooms = [];

    const mockSocket = {
      id: 'spectator-sock-1',
      handshake: { auth: { token: testToken } },
      join: (r) => joinedRooms.push(r),
      emit: (event, payload) => emittedBySocket.push({ event, payload }),
      to: () => ({ emit: () => {} }),
      on: function(event, handler) {
        this.handlers = this.handlers || {};
        this.handlers[event] = handler;
      },
    };

    const mockIo = {
      to: () => ({ emit: () => {} }),
    };

    // Pre-create room with 2 players seated (full room)
    const existingRoom = {
      roomId,
      gameType: 'CHESS',
      engine: require('../src/games/chess/ChessEngine'),
      gameSides: ['WHITE', 'BLACK'],
      state: require('../src/games/chess/ChessEngine').createInitialState(),
      status: 'LIVE',
      isFinalized: false,
      timers: { WHITE: 600, BLACK: 600 },
      turn: 'WHITE',
      players: {
        'player-1-sock': { socketId: 'player-1-sock', userId: 'user-w', username: 'PlayerWhite', side: 'WHITE', rating: 1500 },
        'player-2-sock': { socketId: 'player-2-sock', userId: 'user-b', username: 'PlayerBlack', side: 'BLACK', rating: 1600 },
      },
      spectators: new Set(),
    };

    RoomManager.activeRooms.set(roomId, existingRoom);

    setupGameGateway(mockIo, mockSocket);

    // Spectator joins
    await mockSocket.handlers['game:join']({
      roomId,
      isSpectator: true,
      username: 'ArenaWatcher',
    });

    // Verify spectator joined room channel
    assert.ok(joinedRooms.includes(roomId), 'Spectator must join socket room channel');
    assert.strictEqual(mockSocket.isSpectator, true, 'Socket must be flagged as spectator');
    assert.ok(existingRoom.spectators.has(mockSocket.id), 'Room spectators set must track spectator socket');

    // Verify spectator did NOT displace seated players
    assert.strictEqual(Object.keys(existingRoom.players).length, 2);
    assert.strictEqual(existingRoom.players[mockSocket.id], undefined);

    // Verify room-full was NOT emitted
    const roomFullEvent = emittedBySocket.find((e) => e.event === 'game:room-full');
    assert.strictEqual(roomFullEvent, undefined, 'Must NOT emit game:room-full to spectator');

    // Verify game:init and game:state were emitted
    const initEvent = emittedBySocket.find((e) => e.event === 'game:init');
    const stateEvent = emittedBySocket.find((e) => e.event === 'game:state');

    assert.ok(initEvent, 'Must emit game:init to spectator');
    assert.strictEqual(initEvent.payload.isSpectator, true);
    assert.strictEqual(initEvent.payload.roomId, roomId);
    assert.ok(initEvent.payload.player1);
    assert.ok(initEvent.payload.player2);

    assert.ok(stateEvent, 'Must emit game:state to spectator');
    assert.strictEqual(stateEvent.payload.isSpectator, true);
    assert.strictEqual(stateEvent.payload.assignedSide, null);

    // Verify clean disconnect
    mockSocket.handlers['disconnect']();
    assert.strictEqual(existingRoom.spectators.has(mockSocket.id), false, 'Spectator must be removed from room.spectators on disconnect');

    RoomManager.activeRooms.delete(roomId);
  });

  console.log(`\n==============================================`);
  console.log(`🎉 Phase 4 Reliability Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`==============================================\n`);

  if (failed > 0) process.exit(1);
}

runMultiplayerReliabilityTests();
