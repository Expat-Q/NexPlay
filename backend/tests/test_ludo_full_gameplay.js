const { io } = require('socket.io-client');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const LudoEngine = require('../src/games/ludo/LudoEngine');
const RoomManager = require('../src/sockets/roomManager');

async function runFullGameplayTest() {
  console.log('🧪 Starting Deep Multi-Turn Ludo Socket Gameplay Test...');

  const app = express();
  const server = http.createServer(app);
  const serverIo = new Server(server, { cors: { origin: '*' } });
  const PORT = 8092;

  // Setup mock server
  serverIo.on('connection', (socket) => {
    socket.on('game:join', ({ roomId, username, side }) => {
      let room = RoomManager.getRoom(roomId);
      if (!room) {
        room = {
          roomId,
          gameType: 'LUDO',
          engine: LudoEngine,
          state: LudoEngine.createInitialState(['BLUE', 'RED']),
          status: 'LIVE',
          players: {},
          timers: { BLUE: 600, RED: 600 },
          turn: 'BLUE',
        };
        RoomManager.activeRooms.set(roomId, room);
      }

      room.players[socket.id] = {
        socketId: socket.id,
        userId: username,
        username,
        side,
      };
      socket.join(roomId);

      socket.emit('game:state', {
        roomId,
        state: room.state,
        turn: room.state.turn,
        assignedSide: side,
      });

      socket.to(roomId).emit('game:player-joined', { username, side });
    });

    socket.on('game:roll-dice', ({ roomId, forcedRoll }) => {
      const room = RoomManager.getRoom(roomId);
      const player = room.players[socket.id];
      if (!player) return socket.emit('game:error', { message: 'Not player' });

      if (String(room.state.turn).toUpperCase() !== String(player.side).toUpperCase()) {
        return socket.emit('game:error', { message: `Not your turn to roll! Current turn: ${room.state.turn}` });
      }

      const rolledState = room.engine.rollDice(room.state, player.side, forcedRoll);
      room.state = rolledState;
      room.turn = rolledState.turn;

      serverIo.to(roomId).emit('game:dice-rolled', {
        dice: rolledState.dice,
        remainingDice: rolledState.remainingDice,
        turn: rolledState.turn,
        rollerSide: player.side,
        autoPassed: !!rolledState.autoPassed,
      });

      serverIo.to(roomId).emit('game:state', {
        roomId,
        state: rolledState,
        turn: rolledState.turn,
      });
    });

    socket.on('game:move', ({ roomId, move }) => {
      const room = RoomManager.getRoom(roomId);
      const player = room.players[socket.id];
      if (!player) return socket.emit('game:error', { message: 'Not player' });

      const currentTurn = String(room.state.turn).toUpperCase();
      const playerSide = String(player.side).toUpperCase();

      if (currentTurn !== playerSide) {
        return socket.emit('game:move-rejected', {
          reason: 'NOT_YOUR_TURN',
          message: `It is currently ${room.state.turn}'s turn.`,
        });
      }

      const validation = room.engine.validateMove(room.state, player.userId, move);
      if (!validation.isValid) {
        return socket.emit('game:move-rejected', { reason: validation.reason });
      }

      const newState = room.engine.applyMove(room.state, move);
      room.state = newState;
      room.turn = newState.turn;

      serverIo.to(roomId).emit('game:state', {
        roomId,
        state: newState,
        lastMove: move,
        turn: newState.turn,
      });
    });
  });

  await new Promise((resolve) => server.listen(PORT, resolve));

  const client1 = io(`http://localhost:${PORT}`);
  const client2 = io(`http://localhost:${PORT}`);
  const ROOM = `test-deep-ludo-${Date.now()}`;

  let c1State = null;
  let c2State = null;
  let c1Dice = null;
  let c2Dice = null;

  client1.on('game:state', (d) => { c1State = d; });
  client2.on('game:state', (d) => { c2State = d; });
  client1.on('game:dice-rolled', (d) => { c1Dice = d; });
  client2.on('game:dice-rolled', (d) => { c2Dice = d; });

  await new Promise((r) => setTimeout(r, 200));

  // 1. Join Room
  client1.emit('game:join', { roomId: ROOM, username: 'Player1', side: 'BLUE' });
  client2.emit('game:join', { roomId: ROOM, username: 'Player2', side: 'RED' });
  await new Promise((r) => setTimeout(r, 300));

  console.log('✓ Both players joined. Initial turn:', c1State?.turn);
  if (c1State?.turn !== 'BLUE') throw new Error('Expected initial turn BLUE');

  // TURN 1: BLUE rolls [6, 4]
  console.log('\n--- Turn 1: BLUE rolls [6, 4] ---');
  client1.emit('game:roll-dice', { roomId: ROOM, forcedRoll: [6, 4] });
  await new Promise((r) => setTimeout(r, 200));
  console.log('Blue rolled:', c1Dice.dice, 'remaining:', c1Dice.remainingDice, 'turn:', c1Dice.turn);

  // Move 1: Yard Launch (die 6)
  client1.emit('game:move', { roomId: ROOM, move: { side: 'BLUE', tokenId: 1, dieValue: 6 } });
  await new Promise((r) => setTimeout(r, 200));
  console.log('After Yard Launch -> Turn:', c1State.turn, 'remainingDice:', c1State.state.remainingDice, 'pos:', c1State.state.players.BLUE.tokens[0].position);

  // Move 2: Advance (die 4)
  client1.emit('game:move', { roomId: ROOM, move: { side: 'BLUE', tokenId: 1, dieValue: 4 } });
  await new Promise((r) => setTimeout(r, 200));
  console.log('After Advance 4 -> Turn:', c1State.turn, 'remainingDice:', c1State.state.remainingDice, 'pos:', c1State.state.players.BLUE.tokens[0].position);

  if (c1State.turn !== 'RED') throw new Error(`Expected turn RED after spending both dice, got ${c1State.turn}`);

  // TURN 2: RED rolls [6, 2]
  console.log('\n--- Turn 2: RED rolls [6, 2] ---');
  client2.emit('game:roll-dice', { roomId: ROOM, forcedRoll: [6, 2] });
  await new Promise((r) => setTimeout(r, 200));
  console.log('Red rolled:', c2Dice.dice, 'remaining:', c2Dice.remainingDice, 'turn:', c2Dice.turn);

  // Red Move 1: Yard Launch (die 6)
  client2.emit('game:move', { roomId: ROOM, move: { side: 'RED', tokenId: 1, dieValue: 6 } });
  await new Promise((r) => setTimeout(r, 200));

  // Red Move 2: Advance (die 2)
  client2.emit('game:move', { roomId: ROOM, move: { side: 'RED', tokenId: 1, dieValue: 2 } });
  await new Promise((r) => setTimeout(r, 200));
  console.log('After Red Moves -> Turn:', c1State.turn, 'Red pos:', c1State.state.players.RED.tokens[0].position);

  if (c1State.turn !== 'BLUE') throw new Error(`Expected turn BLUE, got ${c1State.turn}`);

  // TURN 3: BLUE rolls [3, 5] (with piece already out on track!)
  console.log('\n--- Turn 3: BLUE rolls [3, 5] (Piece on track at position 5) ---');
  client1.emit('game:roll-dice', { roomId: ROOM, forcedRoll: [3, 5] });
  await new Promise((r) => setTimeout(r, 200));
  console.log('Blue rolled:', c1Dice.dice, 'remaining:', c1Dice.remainingDice, 'turn:', c1Dice.turn, 'autoPassed:', c1Dice.autoPassed);

  if (c1Dice.autoPassed) throw new Error('FAIL: AutoPassed was falsely triggered on valid track piece!');
  if (c1Dice.turn !== 'BLUE') throw new Error(`Expected turn to stay BLUE for moving piece, got ${c1Dice.turn}`);

  // Move 1: Advance Token 1 with die 3 (pos 5 -> 8)
  client1.emit('game:move', { roomId: ROOM, move: { side: 'BLUE', tokenId: 1, dieValue: 3 } });
  await new Promise((r) => setTimeout(r, 200));
  console.log('After Advance 3 -> Turn:', c1State.turn, 'remainingDice:', c1State.state.remainingDice, 'pos:', c1State.state.players.BLUE.tokens[0].position);

  if (c1State.turn !== 'BLUE') throw new Error(`Expected turn BLUE with 1 die remaining, got ${c1State.turn}`);

  // Move 2: Advance Token 1 with die 5 (pos 8 -> 13)
  client1.emit('game:move', { roomId: ROOM, move: { side: 'BLUE', tokenId: 1, dieValue: 5 } });
  await new Promise((r) => setTimeout(r, 200));
  console.log('After Advance 5 -> Turn:', c1State.turn, 'remainingDice:', c1State.state.remainingDice, 'pos:', c1State.state.players.BLUE.tokens[0].position);

  if (c1State.turn !== 'RED') throw new Error(`Expected turn RED after both dice spent, got ${c1State.turn}`);

  console.log('\n🎉 ALL DEEP MULTI-TURN SOCKET TESTS PASSED FLAWLESSLY!');

  client1.disconnect();
  client2.disconnect();
  server.close();
  process.exit(0);
}

runFullGameplayTest().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
