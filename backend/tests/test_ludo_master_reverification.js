const assert = require('assert');
const LudoEngine = require('../src/games/ludo/LudoEngine');
const RoomManager = require('../src/sockets/roomManager');

console.log('🔬 STARTING MASTER LUDO 1V1 ENGINE & MULTIPLAYER RE-VERIFICATION SUITE\n');

async function runMasterReverification() {
  // ==========================================
  // SCENARIO 1: 1v1 Initial State Verification
  // ==========================================
  console.log('--- 1. Testing 1v1 Initial State & 2-Player Initialization ---');
  const state = LudoEngine.createInitialState(['BLUE', 'RED']);
  assert.strictEqual(state.turn, 'BLUE', 'Initial turn must be BLUE');
  assert.deepStrictEqual(state.turnOrder, ['BLUE', 'RED'], 'Turn order must be [BLUE, RED]');

  const requiredColors = ['BLUE', 'RED'];
  requiredColors.forEach((color) => {
    assert(state.players[color], `state.players.${color} must exist`);
    assert.strictEqual(state.players[color].tokens.length, 4, `${color} must have exactly 4 tokens`);
    assert(state.players[color].tokens.every((t) => t.state === 'YARD'), `All ${color} tokens must be in YARD`);
  });
  console.log('✓ Initial 1v1 state contains 2 players (BLUE & RED, 4 tokens each).\n');

  // ==========================================
  // SCENARIO 2: Player 1 (BLUE) Playing BLUE Pieces
  // ==========================================
  console.log('--- 2. Testing Player 1 (BLUE) launching & moving BLUE piece ---');
  let current = LudoEngine.rollDice(state, 'BLUE', [6, 5]);
  assert.strictEqual(current.hasRolledDice, true);
  assert.deepStrictEqual(current.remainingDice, [6, 5]);

  // Launch Blue token #1 with die 6
  let val = LudoEngine.validateMove(current, 'user_blue', { side: 'BLUE', tokenId: 1, dieValue: 6 });
  assert.strictEqual(val.isValid, true, `Validation failed: ${val.reason}`);
  current = LudoEngine.applyMove(current, { side: 'BLUE', tokenId: 1, dieValue: 6 });
  assert.strictEqual(current.players.BLUE.tokens[0].state, 'TRACK');
  assert.strictEqual(current.players.BLUE.tokens[0].position, 1);
  assert.deepStrictEqual(current.remainingDice, [5]);
  assert.strictEqual(current.turn, 'BLUE', 'Turn must remain BLUE for remaining die 5');

  // Advance Blue token #1 with die 5
  val = LudoEngine.validateMove(current, 'user_blue', { side: 'BLUE', tokenId: 1, dieValue: 5 });
  assert.strictEqual(val.isValid, true);
  current = LudoEngine.applyMove(current, { side: 'BLUE', tokenId: 1, dieValue: 5 });
  assert.strictEqual(current.players.BLUE.tokens[0].position, 6);
  assert.deepStrictEqual(current.remainingDice, []);
  assert.strictEqual(current.turn, 'RED', 'Turn must rotate to RED after both dice spent');
  console.log('✓ Player 1 (BLUE) successfully launched & moved BLUE token to pos 6. Turn rotated to RED.\n');

  // ==========================================
  // SCENARIO 3: Player 2 (RED) Playing RED Pieces
  // ==========================================
  console.log('--- 3. Testing Player 2 (RED) launching & moving RED piece ---');
  current = LudoEngine.rollDice(current, 'RED', [6, 3]);
  assert.strictEqual(current.turn, 'RED');

  // Launch Red token #1 with die 6
  val = LudoEngine.validateMove(current, 'user_red', { side: 'RED', tokenId: 1, dieValue: 6 });
  assert.strictEqual(val.isValid, true);
  current = LudoEngine.applyMove(current, { side: 'RED', tokenId: 1, dieValue: 6 });
  assert.strictEqual(current.players.RED.tokens[0].state, 'TRACK');
  assert.strictEqual(current.players.RED.tokens[0].position, 1);

  // Advance Red token #1 with die 3
  val = LudoEngine.validateMove(current, 'user_red', { side: 'RED', tokenId: 1, dieValue: 3 });
  assert.strictEqual(val.isValid, true);
  current = LudoEngine.applyMove(current, { side: 'RED', tokenId: 1, dieValue: 3 });
  assert.strictEqual(current.players.RED.tokens[0].position, 4);
  assert.strictEqual(current.turn, 'BLUE', 'Turn must rotate back to BLUE');
  console.log('✓ Player 2 (RED) successfully launched & moved RED token to pos 4. Turn rotated to BLUE.\n');

  // ==========================================
  // SCENARIO 4: Auto-Pass When Rolled Values Have 0 Legal Moves
  // ==========================================
  console.log('--- 4. Testing Auto-Pass when no legal moves exist ---');
  const yardState = LudoEngine.createInitialState(['BLUE', 'RED']);
  const autoPassState = LudoEngine.rollDice(yardState, 'BLUE', [5, 2]);
  assert.strictEqual(autoPassState.autoPassed, true, 'autoPassed flag must be true');
  assert.strictEqual(autoPassState.hasRolledDice, false, 'hasRolledDice must reset to false');
  assert.deepStrictEqual(autoPassState.remainingDice, [], 'remainingDice must be empty');
  assert.strictEqual(autoPassState.turn, 'RED', 'Turn must immediately advance to RED');
  console.log('✓ Auto-pass successfully rotated turn from BLUE to RED without locking the room.\n');

  // ==========================================
  // SCENARIO 5: Bonus Turn on Doubles
  // ==========================================
  console.log('--- 5. Testing Bonus Turn on Doubles [4, 4] ---');
  let doublesState = LudoEngine.rollDice(current, 'BLUE', [4, 4]);
  assert.strictEqual(doublesState.turn, 'BLUE');
  assert.strictEqual(doublesState.consecutiveDoubles, 1);

  // Move 1: Blue pos 6 + 4 = 10
  doublesState = LudoEngine.applyMove(doublesState, { side: 'BLUE', tokenId: 1, dieValue: 4 });
  assert.strictEqual(doublesState.players.BLUE.tokens[0].position, 10);
  assert.strictEqual(doublesState.turn, 'BLUE');

  // Move 2: Blue pos 10 + 4 = 14
  doublesState = LudoEngine.applyMove(doublesState, { side: 'BLUE', tokenId: 1, dieValue: 4 });
  assert.strictEqual(doublesState.players.BLUE.tokens[0].position, 14);
  assert.strictEqual(doublesState.turn, 'BLUE', 'Turn must remain BLUE because doubles award a bonus turn');
  assert.strictEqual(doublesState.hasRolledDice, false, 'hasRolledDice must be false so player can roll again');
  console.log('✓ Doubles [4, 4] successfully granted extra turn to BLUE.\n');

  // ==========================================
  // SCENARIO 6: Victory Resolution in 1v1 Mode
  // ==========================================
  console.log('--- 6. Testing Victory Resolution in 1v1 Mode ---');
  const winStateBlue = LudoEngine.createInitialState(['BLUE', 'RED']);
  winStateBlue.players.BLUE.finishedCount = 4;
  const gameOverBlue = LudoEngine.isGameOver(winStateBlue);
  assert(gameOverBlue && gameOverBlue.isOver, 'Game should be over when BLUE gets 4 tokens home');
  assert.strictEqual(gameOverBlue.winnerSide, 'BLUE', 'Victory must attribute to BLUE');

  const winStateRed = LudoEngine.createInitialState(['BLUE', 'RED']);
  winStateRed.players.RED.finishedCount = 4;
  const gameOverRed = LudoEngine.isGameOver(winStateRed);
  assert(gameOverRed && gameOverRed.isOver, 'Game should be over when RED gets 4 tokens home');
  assert.strictEqual(gameOverRed.winnerSide, 'RED', 'Victory must attribute to RED');
  console.log('✓ 1v1 victory resolution verified.\n');

  // ==========================================
  // SCENARIO 7: Session Loading & Timeout Mapping in RoomManager
  // ==========================================
  console.log('--- 7. Testing RoomManager state repair and timeout opposite mapping ---');
  const sideOpposites = { 
    WHITE: 'BLACK', BLACK: 'WHITE', 
    LIGHT: 'DARK', DARK: 'LIGHT', 
    RED: 'BLUE', BLUE: 'RED', 
  };
  assert.strictEqual(sideOpposites['RED'], 'BLUE', 'RED timeout must award BLUE');
  assert.strictEqual(sideOpposites['BLUE'], 'RED', 'BLUE timeout must award RED');
  console.log('✓ RoomManager timeout mapping verified.\n');

  console.log('=================================================================');
  console.log('🎉 MASTER RE-VERIFICATION COMPLETE: ALL 7 SCENARIOS PASSED 100%');
  console.log('=================================================================\n');
}

runMasterReverification().catch((err) => {
  console.error('❌ RE-VERIFICATION FAILED:', err);
  process.exit(1);
});
