const { io } = require('socket.io-client');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const LudoEngine = require('../src/games/ludo/LudoEngine');
const RoomManager = require('../src/sockets/roomManager');

// Simulates the exact LandscapeLudoBoard client-side React state machine
class ClientLandscapeLudoBoard {
  constructor(side) {
    this.side = side;
    this.isPlayerTurn = side === 'BLUE';
    this.hasRolled = false;
    this.hasRolledRef = false;
    this.activeRolls = [0, 0];
    this.usedDice = [false, false];
    this.selectedDieIndex = null;
    this.tokens = [];
    this.isRolling = false;
  }

  computeUsedDice(rolls, remaining) {
    if (remaining === null || remaining === undefined) return [false, false];
    if (Array.isArray(remaining) && remaining.length === 0) return [true, true];
    const pool = [...remaining];
    const used = [true, true];
    const idx0 = pool.indexOf(rolls[0]);
    if (idx0 !== -1) { used[0] = false; pool.splice(idx0, 1); }
    const idx1 = pool.indexOf(rolls[1]);
    if (idx1 !== -1) { used[1] = false; pool.splice(idx1, 1); }
    return used;
  }

  // Exact reproduction of LandscapeLudoBoard.tsx multiplayer synchronization useEffect
  syncProps({ diceVal, remainingDice, isPlayerTurn, serverTokens }) {
    this.isPlayerTurn = isPlayerTurn;
    if (serverTokens) this.tokens = serverTokens;

    if (diceVal !== undefined && diceVal !== null) {
      const rolls = Array.isArray(diceVal) && diceVal.length >= 2
        ? [diceVal[0], diceVal[1]]
        : typeof diceVal === 'number' && diceVal > 0
        ? [diceVal, 0]
        : [0, 0];
      this.activeRolls = rolls;

      const rem = remainingDice !== undefined && remainingDice !== null
        ? remainingDice
        : (Array.isArray(diceVal) ? diceVal : [diceVal]);

      const computed = this.computeUsedDice(rolls, rem);
      this.usedDice = computed;

      const hasRemaining = Array.isArray(rem) && rem.length > 0;
      const shouldBeRolled = Boolean((isPlayerTurn || hasRemaining) && hasRemaining && (!computed[0] || !computed[1]));
      this.hasRolled = shouldBeRolled;
      this.hasRolledRef = shouldBeRolled;

      if (hasRemaining && (isPlayerTurn || shouldBeRolled)) {
        if (!computed[0]) this.selectedDieIndex = 0;
        else if (!computed[1]) this.selectedDieIndex = 1;
        else this.selectedDieIndex = null;
      } else {
        this.selectedDieIndex = null;
      }
    } else {
      // NEW FIX CONDITION:
      const hasUnspentRemaining = Array.isArray(remainingDice) && remainingDice.length > 0;
      if (!isPlayerTurn || !this.hasRolledRef || !hasUnspentRemaining) {
        this.activeRolls = [0, 0];
        this.hasRolled = false;
        this.hasRolledRef = false;
        this.usedDice = [false, false];
        this.selectedDieIndex = null;
      }
    }
  }

  isRollButtonEligible() {
    return this.isPlayerTurn && !this.hasRolled && !this.isRolling;
  }
}

async function runEndToEndBonusTurnSuite() {
  console.log('🎲 ================================================================');
  console.log('🎲 STARTING COMPLETE 12-STEP MULTIPLAYER BONUS TURN & LIFECYCLE SUITE');
  console.log('🎲 ================================================================');

  const app = express();
  const server = http.createServer(app);
  const serverIo = new Server(server, { cors: { origin: '*' } });
  const PORT = 8093;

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
          turnCountdown: 45,
        };
        RoomManager.activeRooms.set(roomId, room);
      }
      room.players[socket.id] = { socketId: socket.id, username, side, userId: username };
      socket.join(roomId);

      socket.emit('game:state', {
        state: room.state,
        turn: room.state.turn,
        assignedSide: side,
      });
    });

    socket.on('game:roll-dice', ({ roomId, forcedRoll }) => {
      const room = RoomManager.getRoom(roomId);
      if (!room) return;
      const player = room.players[socket.id];
      if (!player || player.side !== room.state.turn) return;

      const nextState = LudoEngine.rollDice(room.state, player.side, forcedRoll);
      room.state = nextState;
      room.turn = nextState.turn;

      serverIo.to(roomId).emit('game:dice-rolled', {
        dice: nextState.dice,
        remainingDice: nextState.remainingDice,
        turn: nextState.turn,
      });

      serverIo.to(roomId).emit('game:state', {
        state: nextState,
        turn: nextState.turn,
      });
    });

    socket.on('game:move', ({ roomId, move }) => {
      const room = RoomManager.getRoom(roomId);
      if (!room) return;
      const player = room.players[socket.id];
      if (!player) return;

      const nextState = LudoEngine.applyMove(room.state, move);
      room.state = nextState;
      room.turn = nextState.turn;

      serverIo.to(roomId).emit('game:state', {
        state: nextState,
        turn: nextState.turn,
        lastMove: nextState.lastMove,
      });
    });
  });

  await new Promise((resolve) => server.listen(PORT, resolve));

  const clientA = io(`http://localhost:${PORT}`);
  const clientB = io(`http://localhost:${PORT}`);
  const boardA = new ClientLandscapeLudoBoard('BLUE');
  const boardB = new ClientLandscapeLudoBoard('RED');

  let latestStateA = null;
  let latestStateB = null;

  clientA.on('game:state', (data) => {
    latestStateA = data;
    boardA.syncProps({
      diceVal: data.state.dice,
      remainingDice: data.state.remainingDice,
      isPlayerTurn: data.turn === 'BLUE',
    });
  });

  clientB.on('game:state', (data) => {
    latestStateB = data;
    boardB.syncProps({
      diceVal: data.state.dice,
      remainingDice: data.state.remainingDice,
      isPlayerTurn: data.turn === 'RED',
    });
  });

  const wait = (ms = 50) => new Promise((r) => setTimeout(r, ms));

  // --- STEP 1: Start 2-Player Online Match ---
  console.log('\n--- Step 1: Connecting Player A (BLUE) & Player B (RED) ---');
  clientA.emit('game:join', { roomId: 'test-room-1', username: 'PlayerA', side: 'BLUE' });
  clientB.emit('game:join', { roomId: 'test-room-1', username: 'PlayerB', side: 'RED' });
  await wait(100);

  console.log('✓ Player A Turn:', boardA.isPlayerTurn, '| Roll Eligible:', boardA.isRollButtonEligible());
  console.log('✓ Player B Turn:', boardB.isPlayerTurn, '| Roll Eligible:', boardB.isRollButtonEligible());
  if (!boardA.isRollButtonEligible() || boardB.isRollButtonEligible()) throw new Error('Step 1 Failed');

  // --- STEP 2: Player A rolls doubles [5, 5] (with a token already launched) ---
  console.log('\n--- Step 2: Player A rolls doubles [5, 5] ---');
  // Set up 1 token on track for Blue
  const room = RoomManager.getRoom('test-room-1');
  room.state.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 5 };
  room.state.players.BLUE.tokens[1] = { id: 2, state: 'TRACK', position: 8 };

  clientA.emit('game:roll-dice', { roomId: 'test-room-1', forcedRoll: [5, 5] });
  await wait(100);
  console.log('✓ Server Rolled:', latestStateA.state.dice, '| remainingDice:', latestStateA.state.remainingDice);
  console.log('✓ Board A activeRolls:', boardA.activeRolls, '| hasRolled:', boardA.hasRolled, '| Roll Button Eligible:', boardA.isRollButtonEligible());
  if (!boardA.hasRolled || boardA.isRollButtonEligible()) throw new Error('Step 2 Failed');

  // --- STEP 3 & 4: Player A uses both dice -> Server keeps turn on Player A ---
  console.log('\n--- Steps 3 & 4: Player A uses Die 1 (5) then Die 2 (5) -> Extra Turn ---');
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 1, dieValue: 5 } });
  await wait(80);
  console.log('  After Die 1: remainingDice =', latestStateA.state.remainingDice, '| Turn =', latestStateA.turn);

  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 2, dieValue: 5 } });
  await wait(80);
  console.log('  After Die 2 (Final): Server Turn =', latestStateA.turn, '| Server dice =', latestStateA.state.dice, '| remainingDice =', latestStateA.state.remainingDice);
  if (latestStateA.turn !== 'BLUE' || latestStateA.state.dice !== null || latestStateA.state.remainingDice.length !== 0) {
    throw new Error('Step 4 Failed: Server did not award extra turn to Player A');
  }

  // --- STEP 5 & 6: Verify Client Clears Old Dice UI & Roll Button is ENABLED ---
  console.log('\n--- Steps 5 & 6: Verify Client Clears Dice UI & Roll Button is ENABLED ---');
  console.log('✓ Board A activeRolls:', boardA.activeRolls, '| usedDice:', boardA.usedDice, '| hasRolled:', boardA.hasRolled);
  console.log('✓ Board A isPlayerTurn:', boardA.isPlayerTurn, '| Roll Button Eligible:', boardA.isRollButtonEligible());
  if (boardA.hasRolled !== false || boardA.activeRolls[0] !== 0 || !boardA.isRollButtonEligible()) {
    throw new Error('Steps 5 & 6 Failed: Client failed to reset roll state for bonus turn');
  }

  // --- STEP 7: Roll the bonus turn ---
  console.log('\n--- Step 7: Player A rolls the earned bonus turn [6, 4] ---');
  clientA.emit('game:roll-dice', { roomId: 'test-room-1', forcedRoll: [6, 4] });
  await wait(80);
  console.log('✓ Board A rolled bonus turn:', boardA.activeRolls, '| hasRolled:', boardA.hasRolled);
  if (!boardA.hasRolled || boardA.activeRolls[0] !== 6 || boardA.activeRolls[1] !== 4) throw new Error('Step 7 Failed');

  // Spend bonus dice
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 1, dieValue: 6 } });
  await wait(60);
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 1, dieValue: 4 } });
  await wait(60);

  // --- STEP 8: Repeat with a CAPTURE BONUS ---
  console.log('\n--- Step 8: Capture Bonus Turn ---');
  // Position Red token on non-safe tile 42 (Red pos 3, Blue pos 16). Position Blue token on pos 12.
  room.state.turn = 'BLUE';
  room.state.dice = null;
  room.state.remainingDice = [];
  room.state.players.RED.tokens[0] = { id: 1, state: 'TRACK', position: 3 };
  room.state.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 12 };
  room.state.players.BLUE.tokens[1] = { id: 2, state: 'TRACK', position: 5 };

  // Roll [4, 2]: Die 1 (4) moves Blue token from 12 to 16 -> CAPTURE!
  clientA.emit('game:roll-dice', { roomId: 'test-room-1', forcedRoll: [4, 2] });
  await wait(80);
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 1, dieValue: 4 } });
  await wait(80);
  // Die 2 (2) advances token 2
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 2, dieValue: 2 } });
  await wait(80);

  console.log('✓ Red Token 1 State:', room.state.players.RED.tokens[0].state, '(Captured to Yard)');
  console.log('✓ Server Turn after Capture:', latestStateA.turn, '| Server Dice:', latestStateA.state.dice);
  console.log('✓ Board A Roll Button Eligible:', boardA.isRollButtonEligible());
  if (latestStateA.turn !== 'BLUE' || !boardA.isRollButtonEligible()) throw new Error('Step 8 Failed: Capture bonus failed');

  // Roll capture bonus turn
  clientA.emit('game:roll-dice', { roomId: 'test-room-1', forcedRoll: [3, 2] });
  await wait(80);
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 2, dieValue: 3 } });
  await wait(60);
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 2, dieValue: 2 } });
  await wait(60);

  // --- STEP 9: Repeat with a TOKEN-REACHING-HOME BONUS ---
  console.log('\n--- Step 9: Token-Reaching-Home Bonus Turn ---');
  room.state.turn = 'BLUE';
  room.state.dice = null;
  room.state.remainingDice = [];
  room.state.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 54 }; // needs 3 to finish
  room.state.players.BLUE.tokens[1] = { id: 2, state: 'TRACK', position: 10 };

  clientA.emit('game:roll-dice', { roomId: 'test-room-1', forcedRoll: [3, 1] });
  await wait(80);
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 1, dieValue: 3 } });
  await wait(80);
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 2, dieValue: 1 } });
  await wait(80);

  console.log('✓ Blue Token 1 State:', room.state.players.BLUE.tokens[0].state, '(Home Finish)');
  console.log('✓ Server Turn after Home Finish:', latestStateA.turn, '| Server Dice:', latestStateA.state.dice);
  console.log('✓ Board A Roll Button Eligible:', boardA.isRollButtonEligible());
  if (latestStateA.turn !== 'BLUE' || !boardA.isRollButtonEligible()) throw new Error('Step 9 Failed: Token finish bonus failed');

  // Roll home finish bonus turn
  clientA.emit('game:roll-dice', { roomId: 'test-room-1', forcedRoll: [2, 4] });
  await wait(80);
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 2, dieValue: 2 } });
  await wait(60);
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 2, dieValue: 4 } });
  await wait(60);

  // --- STEP 10: Normal Non-Bonus Final Die -> Turn Transfers to Player B ---
  console.log('\n--- Step 10: Normal Final Die -> Turn Transfers to Player B ---');
  room.state.turn = 'BLUE';
  room.state.dice = null;
  room.state.remainingDice = [];
  room.state.players.BLUE.tokens[1] = { id: 2, state: 'TRACK', position: 15 };

  clientA.emit('game:roll-dice', { roomId: 'test-room-1', forcedRoll: [4, 2] });
  await wait(80);
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 2, dieValue: 4 } });
  await wait(60);
  clientA.emit('game:move', { roomId: 'test-room-1', move: { side: 'BLUE', tokenId: 2, dieValue: 2 } });
  await wait(80);

  console.log('✓ Server Turn:', latestStateA.turn);
  console.log('✓ Player A Roll Eligible:', boardA.isRollButtonEligible(), '| Player B Roll Eligible:', boardB.isRollButtonEligible());
  if (latestStateA.turn !== 'RED' || boardA.isRollButtonEligible() || !boardB.isRollButtonEligible()) {
    throw new Error('Step 10 Failed: Control did not transfer to Player B');
  }

  // --- STEP 11: Roll with One Remaining Die -> Never visually cleared prematurely ---
  console.log('\n--- Step 11: Roll with Remaining Die (Transient Null Guard Check) ---');
  room.state.players.RED.tokens[0] = { id: 1, state: 'TRACK', position: 5 };
  room.state.players.RED.tokens[1] = { id: 2, state: 'TRACK', position: 8 };

  clientB.emit('game:roll-dice', { roomId: 'test-room-1', forcedRoll: [6, 3] });
  await wait(80);
  // Spend first die (6)
  clientB.emit('game:move', { roomId: 'test-room-1', move: { side: 'RED', tokenId: 1, dieValue: 6 } });
  await wait(80);

  console.log('✓ Player B after Die 1: remainingDice =', latestStateB.state.remainingDice);
  console.log('✓ Board B activeRolls:', boardB.activeRolls, '| usedDice:', boardB.usedDice, '| hasRolled:', boardB.hasRolled);

  // Simulate transient null diceVal with remainingDice=[3]
  boardB.syncProps({ diceVal: null, remainingDice: [3], isPlayerTurn: true });
  console.log('✓ Board B after transient null: activeRolls:', boardB.activeRolls, '| hasRolled:', boardB.hasRolled, '| usedDice:', boardB.usedDice);
  if (!boardB.hasRolled || boardB.usedDice[0] !== true || boardB.usedDice[1] !== false) {
    throw new Error('Step 11 Failed: Die 3 was prematurely cleared during transient null');
  }

  // Spend final die (3)
  clientB.emit('game:move', { roomId: 'test-room-1', move: { side: 'RED', tokenId: 2, dieValue: 3 } });
  await wait(80);

  // --- STEP 12: Refresh / Background-Restore Authoritative Sync ---
  console.log('\n--- Step 12: Refresh / Background Reconnect & Authoritative Sync ---');
  // Reconnect Client A
  const reconnectedClientA = io(`http://localhost:${PORT}`);
  const reconnectedBoardA = new ClientLandscapeLudoBoard('BLUE');

  reconnectedClientA.on('game:state', (data) => {
    reconnectedBoardA.syncProps({
      diceVal: data.state.dice,
      remainingDice: data.state.remainingDice,
      isPlayerTurn: data.turn === 'BLUE',
    });
  });

  reconnectedClientA.emit('game:join', { roomId: 'test-room-1', username: 'PlayerA', side: 'BLUE' });
  await wait(100);

  console.log('✓ Reconnected Board A isPlayerTurn:', reconnectedBoardA.isPlayerTurn);
  console.log('✓ Reconnected Board A activeRolls:', reconnectedBoardA.activeRolls, '| hasRolled:', reconnectedBoardA.hasRolled);
  console.log('✓ Reconnected Board A Roll Eligible:', reconnectedBoardA.isRollButtonEligible());
  if (reconnectedBoardA.isPlayerTurn !== (room.state.turn === 'BLUE') || !reconnectedBoardA.isRollButtonEligible()) {
    throw new Error('Step 12 Failed: Authoritative reconnect state mismatch');
  }

  console.log('\n================================================================');
  console.log('🎉 ALL 12 MULTIPLAYER BONUS TURN & LIFECYCLE STEPS PASSED 100%!');
  console.log('================================================================');

  clientA.disconnect();
  clientB.disconnect();
  reconnectedClientA.disconnect();
  server.close();
}

runEndToEndBonusTurnSuite().catch((err) => {
  console.error('❌ Test Failed:', err);
  process.exit(1);
});
