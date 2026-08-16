const assert = require('assert');
const LudoEngine = require('../src/games/ludo/LudoEngine');

function runLudoTests() {
  console.log('🎲 Starting Automated Ludo Rules Engine Test Suite...\n');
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
      failed++;
    }
  }

  // 1. Initial State Setup
  test('Initial state: 4 tokens per player in YARD, BLUE starts first', () => {
    const state = LudoEngine.createInitialState(['BLUE', 'RED']);
    assert.strictEqual(state.turn, 'BLUE');
    assert.strictEqual(state.hasRolledDice, false);
    assert.strictEqual(state.dice, null);
    assert.strictEqual(state.consecutiveSixes, 0);
    assert.strictEqual(state.players.BLUE.tokens.length, 4);
    assert.strictEqual(state.players.RED.tokens.length, 4);
    assert.strictEqual(state.players.BLUE.finishedCount, 0);

    state.players.BLUE.tokens.forEach((t) => {
      assert.strictEqual(t.state, 'YARD');
      assert.strictEqual(t.position, 0);
    });
  });

  // 2. Cryptographically Secure Dice Rolling & Turn Validation
  test('Dice roll: Generates 1-6, rejects double roll, and rejects rolling out of turn', () => {
    const state = LudoEngine.createInitialState(['BLUE', 'RED']);

    // Attempting roll by RED when it is BLUE's turn must fail
    assert.throws(() => {
      LudoEngine.rollDice(state, 'RED');
    }, /NOT_YOUR_TURN/);

    const rolledState = LudoEngine.rollDice(state, 'BLUE');
    assert.ok(rolledState.dice >= 1 && rolledState.dice <= 6);

    if (!rolledState.autoPassed) {
      assert.strictEqual(rolledState.hasRolledDice, true);
      // Double rolling on same turn must throw
      assert.throws(() => {
        LudoEngine.rollDice(rolledState, 'BLUE');
      }, /DICE_ALREADY_ROLLED/);
    }
  });

  // 3. Leaving Home / Yard on 6
  test('Leaving Yard: Requires roll of 6 to bring token to Start Square (position 1)', () => {
    const state = LudoEngine.createInitialState(['BLUE', 'RED']);
    state.hasRolledDice = true;
    state.dice = 5; // Roll is 5 (Not 6)

    // Move with roll 5 from yard must fail
    const val5 = LudoEngine.validateMove(state, 'p1', { side: 'BLUE', tokenId: 1 });
    assert.strictEqual(val5.isValid, false);
    assert.strictEqual(val5.reason, 'REQUIRE_SIX_TO_EXIT_YARD');

    // Move with roll 6 from yard must succeed
    state.dice = 6;
    const val6 = LudoEngine.validateMove(state, 'p1', { side: 'BLUE', tokenId: 1 });
    assert.strictEqual(val6.isValid, true);
    assert.strictEqual(val6.action, 'ENTER_TRACK');

    const nextState = LudoEngine.applyMove(state, { side: 'BLUE', tokenId: 1 });
    assert.strictEqual(nextState.players.BLUE.tokens[0].state, 'TRACK');
    assert.strictEqual(nextState.players.BLUE.tokens[0].position, 1);
    assert.strictEqual(nextState.turn, 'BLUE', 'Rolling 6 must grant an extra turn');
  });

  // 4. Normal Movement Along Circuit
  test('Normal movement: Advances token forward along track by exact roll', () => {
    const state = LudoEngine.createInitialState(['BLUE', 'RED']);
    state.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 10 };
    state.hasRolledDice = true;
    state.dice = 4;

    const val = LudoEngine.validateMove(state, 'p1', { side: 'BLUE', tokenId: 1 });
    assert.strictEqual(val.isValid, true);
    assert.strictEqual(val.newPosition, 14);

    const nextState = LudoEngine.applyMove(state, { side: 'BLUE', tokenId: 1 });
    assert.strictEqual(nextState.players.BLUE.tokens[0].position, 14);
    assert.strictEqual(nextState.turn, 'RED', 'Turn passes to RED when roll is not 6 and no capture');
  });

  // 5. Captures on Common Track & Extra Turn Award
  test('Captures: Landing on opponent on non-safe square captures opponent token and awards bonus turn', () => {
    const state = LudoEngine.createInitialState(['BLUE', 'RED']);
    // RED startOffset is 1, BLUE startOffset is 40
    // If RED is at relative position 10 -> global tile 10 (Non-safe tile: safe tiles are 1,9,14,22,27,35,40,48)
    // For BLUE to land on global tile 10: (40 - 1 + (pos - 1)) % 52 + 1 = 10 -> pos = 23
    state.players.RED.tokens[0] = { id: 1, state: 'TRACK', position: 10 }; // Global tile 10
    state.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 20 }; // Currently at global tile 7
    state.hasRolledDice = true;
    state.dice = 3; // 20 + 3 = 23 -> Global tile 10

    const nextState = LudoEngine.applyMove(state, { side: 'BLUE', tokenId: 1 });
    assert.strictEqual(nextState.players.RED.tokens[0].state, 'YARD', 'Captured token must return to YARD');
    assert.strictEqual(nextState.players.RED.tokens[0].position, 0);
    assert.strictEqual(nextState.turn, 'BLUE', 'Capturing opponent token must grant an extra turn');
  });

  // 6. Safe Squares Protect Tokens from Capture
  test('Safe Squares: Tokens on safe squares (e.g. tile 9, 14, 27, 40) are protected from capture', () => {
    const state = LudoEngine.createInitialState(['BLUE', 'RED']);
    // Global tile 9 is a universal safe square
    // RED at relative pos 9 -> global tile 9
    // BLUE lands on global tile 9 (relative pos 22)
    state.players.RED.tokens[0] = { id: 1, state: 'TRACK', position: 9 };
    state.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 18 };
    state.hasRolledDice = true;
    state.dice = 4; // 18 + 4 = 22 -> Global tile 9

    const nextState = LudoEngine.applyMove(state, { side: 'BLUE', tokenId: 1 });
    assert.strictEqual(nextState.players.RED.tokens[0].state, 'TRACK', 'Token on safe square must NOT be captured');
    assert.strictEqual(nextState.players.RED.tokens[0].position, 9);
  });

  // 7. Exact Home Requirement & Overshoot Prevention
  test('Exact Home Landing: Token reaches position 57; overshooting is strictly rejected', () => {
    const state = LudoEngine.createInitialState(['BLUE', 'RED']);
    state.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 55 };
    state.hasRolledDice = true;

    // Roll 3 -> 55 + 3 = 58 > 57 (Overshoot)
    state.dice = 3;
    const valOvershoot = LudoEngine.validateMove(state, 'p1', { side: 'BLUE', tokenId: 1 });
    assert.strictEqual(valOvershoot.isValid, false);
    assert.strictEqual(valOvershoot.reason, 'EXACT_ROLL_REQUIRED_TO_FINISH');

    // Roll 2 -> 55 + 2 = 57 (Exact landing)
    state.dice = 2;
    const valExact = LudoEngine.validateMove(state, 'p1', { side: 'BLUE', tokenId: 1 });
    assert.strictEqual(valExact.isValid, true);

    const nextState = LudoEngine.applyMove(state, { side: 'BLUE', tokenId: 1 });
    assert.strictEqual(nextState.players.BLUE.tokens[0].state, 'FINISHED');
    assert.strictEqual(nextState.players.BLUE.finishedCount, 1);
    assert.strictEqual(nextState.turn, 'BLUE', 'Reaching home awards a bonus roll');
  });

  // 8. 3 Consecutive Sixes Penalty Rule
  test('3 Consecutive Sixes: 3rd six forfeits turn immediately to prevent infinite turns', () => {
    const state = LudoEngine.createInitialState(['BLUE', 'RED']);
    state.consecutiveSixes = 2; // Already rolled two 6s

    // Mock next roll as 6
    const origRandom = crypto.randomInt;
    crypto.randomInt = () => 6; // Force roll to 6

    const penalState = LudoEngine.rollDice(state, 'BLUE');
    crypto.randomInt = origRandom; // Restore random

    assert.strictEqual(penalState.turn, 'RED', 'Turn must rotate to RED on 3rd consecutive six');
    assert.strictEqual(penalState.hasRolledDice, false, 'Player cannot move on 3-sixes penalty');
    assert.strictEqual(penalState.consecutiveSixes, 0);
  });

  // 9. Auto-Pass on 0 Legal Moves
  test('Auto-Pass: Automatically advances turn when rolled value has 0 valid moves', () => {
    const state = LudoEngine.createInitialState(['BLUE', 'RED']);
    // All tokens are in YARD

    // Mock next roll as 3 (Cannot leave yard)
    const origRandom = crypto.randomInt;
    crypto.randomInt = () => 3;

    const rolledState = LudoEngine.rollDice(state, 'BLUE');
    crypto.randomInt = origRandom; // Restore random

    assert.strictEqual(rolledState.autoPassed, true);
    assert.strictEqual(rolledState.turn, 'RED', 'Turn must pass to RED when BLUE has 0 legal moves');
    assert.strictEqual(rolledState.hasRolledDice, false);
  });

  // 10. Win Condition (All 4 Tokens Finished)
  test('Win Condition: First player with 4 finished tokens triggers game over and records victory', () => {
    const state = LudoEngine.createInitialState(['BLUE', 'RED']);
    state.players.BLUE.finishedCount = 3;
    state.players.BLUE.tokens[0] = { id: 1, state: 'FINISHED', position: 57 };
    state.players.BLUE.tokens[1] = { id: 2, state: 'FINISHED', position: 57 };
    state.players.BLUE.tokens[2] = { id: 3, state: 'FINISHED', position: 57 };
    state.players.BLUE.tokens[3] = { id: 4, state: 'TRACK', position: 56 }; // Needs 1 to finish
    state.hasRolledDice = true;
    state.dice = 1;

    const finalState = LudoEngine.applyMove(state, { side: 'BLUE', tokenId: 4 });
    assert.strictEqual(finalState.isGameOver, true);
    assert.strictEqual(finalState.winner, 'BLUE');
    assert.strictEqual(finalState.loser, 'RED');
    assert.strictEqual(finalState.players.BLUE.finishedCount, 4);

    const gameOverCheck = LudoEngine.isGameOver(finalState);
    assert.notStrictEqual(gameOverCheck, null);
    assert.strictEqual(gameOverCheck.isOver, true);
    assert.strictEqual(gameOverCheck.winnerSide, 'BLUE');
  });

  console.log(`\n==============================================`);
  console.log(`🎉 Automated Ludo Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`==============================================\n`);

  if (failed > 0) process.exit(1);
}

runLudoTests();
