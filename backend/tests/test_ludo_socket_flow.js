const io = require('socket.io-client');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

// Test the actual socket gateway and room manager
const setupGameGateway = require('../src/sockets/gameGateway');
const RoomManager = require('../src/sockets/roomManager');
const { setupMatchmaking } = require('../src/sockets/matchmakingQueue');
const jwt = require('jsonwebtoken');

const TEST_SECRET = 'bsf_dev_jwt_secret_change_in_production_32char_minimum';
process.env.JWT_SECRET = TEST_SECRET;

function generateTestToken(userId) {
  return jwt.sign({ userId, role: 'user', verified: true }, TEST_SECRET, { expiresIn: '1h' });
}

async function runSocketTest() {
  console.log('🔌 Running Ludo Multiplayer Socket Integration Test...');

  const app = express();
  const server = http.createServer(app);
  const ioServer = new Server(server, {
    cors: { origin: '*' }
  });

  ioServer.on('connection', (socket) => {
    setupGameGateway(ioServer, socket);
    setupMatchmaking(ioServer, socket);
  });

  await new Promise((resolve) => server.listen(8089, resolve));
  console.log('Test Socket Server running on port 8089');

  const token1 = generateTestToken('user_blue_1');
  const token2 = generateTestToken('user_red_2');

  const socket1 = io('http://localhost:8089', { auth: { token: token1 } });
  const socket2 = io('http://localhost:8089', { auth: { token: token2 } });

  await new Promise((resolve) => {
    let connected = 0;
    const check = () => {
      connected++;
      if (connected === 2) resolve();
    };
    socket1.on('connect', check);
    socket2.on('connect', check);
  });
  console.log('✓ Both test clients connected to socket server');

  const { connectToDatabase } = require('../src/config/database.config');
  await connectToDatabase();

  const roomId = `ludo-test-${Date.now()}`;

  // Listen for state
  const statePromise1 = new Promise((resolve) => socket1.on('game:state', resolve));
  const statePromise2 = new Promise((resolve) => socket2.on('game:state', resolve));

  // Join room
  socket1.emit('game:join', {
    roomId,
    gameType: 'LUDO',
    side: 'BLUE',
    token: token1,
    username: 'Alice (Blue)',
  });

  socket2.emit('game:join', {
    roomId,
    gameType: 'LUDO',
    side: 'RED',
    token: token2,
    username: 'Bob (Red)',
  });

  await Promise.all([statePromise1, statePromise2]);

  const room = RoomManager.getRoom(roomId);
  if (!room) throw new Error('Room was not created in RoomManager');
  console.log('✓ Room created with sides:', room.gameSides, 'Initial turn:', room.state.turn);

  // Force a specific roll for deterministic test: [6, 4]
  room.state.dice = [6, 4];
  room.state.remainingDice = [6, 4];
  room.state.hasRolledDice = true;

  console.log('Simulating Client 1 (BLUE) rolling [6, 4]...');

  // Client 1 moves yard piece out with 6
  console.log('Client 1 moves token 1 out of yard with die 6...');
  socket1.emit('game:move', {
    roomId,
    clientEventId: 'evt-1',
    move: {
      side: 'BLUE',
      tokenId: 1,
      dieValue: 6,
    },
  });

  await new Promise((resolve) => setTimeout(resolve, 200));

  console.log('State after Move 1:', {
    turn: room.state.turn,
    remainingDice: room.state.remainingDice,
    token1Position: room.state.players.BLUE.tokens[0].position,
    token1State: room.state.players.BLUE.tokens[0].state,
  });

  if (room.state.players.BLUE.tokens[0].position !== 1 || room.state.players.BLUE.tokens[0].state !== 'TRACK') {
    throw new Error('Token 1 should be on track at position 1');
  }
  if (room.state.remainingDice.length !== 1 || room.state.remainingDice[0] !== 4) {
    throw new Error('Remaining dice should be [4]');
  }
  if (room.state.turn !== 'BLUE') {
    throw new Error('Turn should still be BLUE because die 4 is remaining');
  }
  console.log('✓ Move 1 (6 from Yard) verified! Remaining dice: [4], Turn: BLUE');

  // Client 1 moves token 1 on track with remaining die 4
  console.log('Client 1 moves token 1 along track with remaining die 4...');
  socket1.emit('game:move', {
    roomId,
    clientEventId: 'evt-2',
    move: {
      side: 'BLUE',
      tokenId: 1,
      dieValue: 4,
    },
  });

  await new Promise((resolve) => setTimeout(resolve, 200));

  console.log('State after Move 2:', {
    turn: room.state.turn,
    remainingDice: room.state.remainingDice,
    token1Position: room.state.players.BLUE.tokens[0].position,
    token1State: room.state.players.BLUE.tokens[0].state,
  });

  if (room.state.players.BLUE.tokens[0].position !== 5) {
    throw new Error('Token 1 should be at position 5 (1 + 4)');
  }
  if (room.state.remainingDice.length !== 0) {
    throw new Error('Remaining dice should be empty []');
  }
  if (room.state.turn !== 'RED') {
    throw new Error('Turn should now transition to RED');
  }
  console.log('✓ Move 2 (advance 4) verified! Turn successfully switched to RED!');

  socket1.disconnect();
  socket2.disconnect();
  server.close();
  console.log('🎉 Socket test PASSED with flying colors!');
  process.exit(0);
}

runSocketTest().catch((err) => {
  console.error('❌ Socket Test Failed:', err);
  process.exit(1);
});
