const assert = require('assert');
const LudoEngine = require('../src/games/ludo/LudoEngine');
const RoomManager = require('../src/sockets/roomManager');

console.log('🧪 Starting Paired Adjacent Ludo Engine & Socket Verification Test Suite...\n');

// 1. Verify 1v1 Initial State has all 4 quadrants initialized
console.log('Test 1: Initializing 1v1 state with BLUE & RED turnOrder...');
const state = LudoEngine.createInitialState(['BLUE', 'RED']);
assert.strictEqual(state.turn, 'BLUE');
assert.strictEqual(state.turnOrder.length, 2);
assert.deepStrictEqual(state.turnOrder, ['BLUE', 'RED']);
['GREEN', 'YELLOW', 'BLUE', 'RED'].forEach((color) => {
  assert(state.players[color], `Color ${color} must exist in state.players`);
  assert.strictEqual(state.players[color].tokens.length, 4, `${color} must have 4 tokens`);
  assert(state.players[color].tokens.every((t) => t.state === 'YARD'), `${color} tokens must all be in YARD`);
});
console.log('  ✓ PASSED: All 4 quadrants (GREEN, YELLOW, BLUE, RED) fully initialized in 1v1 state.\n');

// 2. Test Player 1 moving YELLOW token (secondary color) out of yard on 6
console.log('Test 2: Player 1 (BLUE) moving YELLOW token out of yard on rolling [6, 4]...');
const stateRolled = LudoEngine.rollDice(state, 'BLUE', [6, 4]);
assert.strictEqual(stateRolled.turn, 'BLUE');
assert.strictEqual(stateRolled.hasRolledDice, true);
assert.deepStrictEqual(stateRolled.remainingDice, [6, 4]);

// Move Yellow Token 1 out of yard with die 6
const moveYellow = { side: 'YELLOW', tokenId: 1, dieValue: 6 };
const valYellow = LudoEngine.validateMove(stateRolled, 'user1', moveYellow);
assert.strictEqual(valYellow.isValid, true, `Validation failed: ${valYellow.reason}`);
assert.strictEqual(valYellow.dieValue, 6);

const stateAfterYellowLaunch = LudoEngine.applyMove(stateRolled, moveYellow);
assert.strictEqual(stateAfterYellowLaunch.players.YELLOW.tokens[0].state, 'TRACK');
assert.strictEqual(stateAfterYellowLaunch.players.YELLOW.tokens[0].position, 1);
assert.deepStrictEqual(stateAfterYellowLaunch.remainingDice, [4]);
assert.strictEqual(stateAfterYellowLaunch.turn, 'BLUE', 'Turn must remain BLUE for remaining die 4');
console.log('  ✓ PASSED: Player 1 successfully launched YELLOW token onto track with die 6.\n');

// 3. Test Player 1 advancing YELLOW token by 4
console.log('Test 3: Player 1 advancing YELLOW token by 4 to complete turn...');
const moveYellowAdv = { side: 'YELLOW', tokenId: 1, dieValue: 4 };
const valYellowAdv = LudoEngine.validateMove(stateAfterYellowLaunch, 'user1', moveYellowAdv);
assert.strictEqual(valYellowAdv.isValid, true);

const stateAfterYellowAdv = LudoEngine.applyMove(stateAfterYellowLaunch, moveYellowAdv);
assert.strictEqual(stateAfterYellowAdv.players.YELLOW.tokens[0].position, 5);
assert.deepStrictEqual(stateAfterYellowAdv.remainingDice, []);
assert.strictEqual(stateAfterYellowAdv.turn, 'RED', 'Turn must rotate to RED after spending both dice');
console.log('  ✓ PASSED: Player 1 advanced YELLOW token to position 5, turn rotated to RED.\n');

// 4. Test Player 2 (RED) moving GREEN token out of yard on 6
console.log('Test 4: Player 2 (RED) moving GREEN token out of yard on rolling [6, 2]...');
const stateRedRoll = LudoEngine.rollDice(stateAfterYellowAdv, 'RED', [6, 2]);
assert.strictEqual(stateRedRoll.turn, 'RED');

const moveGreen = { side: 'GREEN', tokenId: 1, dieValue: 6 };
const valGreen = LudoEngine.validateMove(stateRedRoll, 'user2', moveGreen);
assert.strictEqual(valGreen.isValid, true, `Validation failed: ${valGreen.reason}`);

const stateAfterGreenLaunch = LudoEngine.applyMove(stateRedRoll, moveGreen);
assert.strictEqual(stateAfterGreenLaunch.players.GREEN.tokens[0].state, 'TRACK');
assert.strictEqual(stateAfterGreenLaunch.players.GREEN.tokens[0].position, 1);
assert.deepStrictEqual(stateAfterGreenLaunch.remainingDice, [2]);

const moveGreenAdv = { side: 'GREEN', tokenId: 1, dieValue: 2 };
const stateAfterGreenAdv = LudoEngine.applyMove(stateAfterGreenLaunch, moveGreenAdv);
assert.strictEqual(stateAfterGreenAdv.players.GREEN.tokens[0].position, 3);
assert.strictEqual(stateAfterGreenAdv.turn, 'BLUE', 'Turn rotated back to BLUE');
console.log('  ✓ PASSED: Player 2 launched and moved GREEN token, turn rotated to BLUE.\n');

// 5. Test Secondary Color Victory Mapping (YELLOW finishes 4 tokens -> Winner is BLUE)
console.log('Test 5: Win evaluation when secondary quadrant finishes 4 tokens...');
const winStateYellow = JSON.parse(JSON.stringify(state));
winStateYellow.players.YELLOW.finishedCount = 4;
const winResult = LudoEngine.isGameOver(winStateYellow);
assert(winResult && winResult.isOver, 'Game should be over');
assert.strictEqual(winResult.winnerSide, 'BLUE', 'Winner side must be BLUE when YELLOW finishes');
console.log('  ✓ PASSED: YELLOW finishing 4 tokens attributes victory to BLUE player.\n');

const winStateGreen = JSON.parse(JSON.stringify(state));
winStateGreen.players.GREEN.finishedCount = 4;
const winResultGreen = LudoEngine.isGameOver(winStateGreen);
assert(winResultGreen && winResultGreen.isOver, 'Game should be over');
assert.strictEqual(winResultGreen.winnerSide, 'RED', 'Winner side must be RED when GREEN finishes');
console.log('  ✓ PASSED: GREEN finishing 4 tokens attributes victory to RED player.\n');

console.log('====================================================');
console.log('🎉 ALL PAIRED ADJACENT LUDO ENGINE TESTS PASSED 100%!');
console.log('====================================================\n');
