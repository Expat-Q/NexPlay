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
  test('Initial state: 4 tokens per player in YARD, GREEN starts first (1v1 opposite colors GREEN & BLUE)', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    assert.strictEqual(state.turn, 'GREEN');
    assert.strictEqual(state.hasRolledDice, false);
    assert.strictEqual(state.dice, null);
    assert.strictEqual(state.consecutiveSixes, 0);
    assert.strictEqual(state.players.GREEN.tokens.length, 4);
    assert.strictEqual(state.players.BLUE.tokens.length, 4);
    assert.strictEqual(state.players.GREEN.finishedCount, 0);

    state.players.GREEN.tokens.forEach((t) => {
      assert.strictEqual(t.state, 'YARD');
      assert.strictEqual(t.position, 0);
    });
  });

  // 2. Cryptographically Secure Dice Rolling & Turn Validation
  test('Dice roll: Generates 1-6, rejects double roll, and rejects rolling out of turn', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);

    // Attempting roll by BLUE when it is GREEN's turn must fail
    assert.throws(() => {
      LudoEngine.rollDice(state, 'BLUE');
    }, /NOT_YOUR_TURN/);

    const rolledState = LudoEngine.rollDice(state, 'GREEN');
    const rollVal = rolledState.autoPassed ? rolledState.lastRoll?.roll : rolledState.dice;
    assert.ok(rollVal >= 1 && rollVal <= 6);

    if (!rolledState.autoPassed) {
      assert.strictEqual(rolledState.hasRolledDice, true);
      // Double rolling on same turn must throw
      assert.throws(() => {
        LudoEngine.rollDice(rolledState, 'GREEN');
      }, /DICE_ALREADY_ROLLED/);
    }
  });

  // 3. Leaving Home / Yard on 6
  test('Leaving Yard: Requires roll of 6 to bring token to Start Square (position 1)', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.hasRolledDice = true;
    state.dice = 5; // Roll is 5 (Not 6)

    // Move with roll 5 from yard must fail
    const val5 = LudoEngine.validateMove(state, 'p1', { side: 'GREEN', tokenId: 1 });
    assert.strictEqual(val5.isValid, false);
    assert.strictEqual(val5.reason, 'REQUIRE_SIX_TO_EXIT_YARD');

    // Move with roll 6 from yard must succeed
    state.dice = 6;
    const val6 = LudoEngine.validateMove(state, 'p1', { side: 'GREEN', tokenId: 1 });
    assert.strictEqual(val6.isValid, true);
    assert.strictEqual(val6.action, 'ENTER_TRACK');

    const nextState = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 1 });
    assert.strictEqual(nextState.players.GREEN.tokens[0].state, 'TRACK');
    assert.strictEqual(nextState.players.GREEN.tokens[0].position, 1);
    assert.strictEqual(nextState.turn, 'GREEN', 'Rolling 6 must grant an extra turn');
  });

  // 4. Normal Movement Along Circuit
  test('Normal movement: Advances token forward along track by exact roll', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 10 };
    state.hasRolledDice = true;
    state.dice = 4;

    const val = LudoEngine.validateMove(state, 'p1', { side: 'GREEN', tokenId: 1 });
    assert.strictEqual(val.isValid, true);
    assert.strictEqual(val.newPosition, 14);

    const nextState = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 1 });
    assert.strictEqual(nextState.players.GREEN.tokens[0].position, 14);
    assert.strictEqual(nextState.turn, 'BLUE', 'Turn passes to BLUE when roll is not 6 and no capture');
  });

  // 5. Captures on Common Track & Extra Turn Award
  test('Captures: Landing on opponent on non-safe square captures opponent token and awards bonus turn', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    // GREEN startOffset is 1, BLUE startOffset is 27 (180 deg opposite)
    // BLUE at relative pos 10 -> global tile 36 (Non-safe tile)
    // GREEN at relative pos 33 + roll 3 = pos 36 -> global tile 36
    state.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 10 }; // Global tile 36
    state.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 33 }; // Currently at global tile 33
    state.hasRolledDice = true;
    state.dice = 3; // 33 + 3 = 36 -> Global tile 36

    const nextState = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 1 });
    assert.strictEqual(nextState.players.BLUE.tokens[0].state, 'YARD', 'Captured token must return to YARD');
    assert.strictEqual(nextState.players.BLUE.tokens[0].position, 0);
    assert.strictEqual(nextState.turn, 'GREEN', 'Capturing opponent token must grant an extra turn');
  });

  // 6. Safe Squares Protect Tokens from Capture
  test('Safe Squares: Tokens on safe squares (e.g. tile 35) are protected from capture', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    // Global tile 35 is a universal safe square
    // BLUE at relative pos 9 -> global tile 35 (27 + 8 = 35)
    // GREEN at relative pos 31 + roll 4 = pos 35 -> global tile 35 (1 + 34 = 35)
    state.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 9 }; // Global tile 35
    state.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 31 }; // Global tile 31
    state.hasRolledDice = true;
    state.dice = 4; // 31 + 4 = 35 -> Global tile 35

    const nextState = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 1 });
    assert.strictEqual(nextState.players.BLUE.tokens[0].state, 'TRACK', 'Token on safe square must NOT be captured');
    assert.strictEqual(nextState.players.BLUE.tokens[0].position, 9);
  });

  // 7. Exact Home Requirement & Overshoot Prevention
  test('Exact Home Landing: Token reaches position 57; overshooting is strictly rejected', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 55 };
    state.hasRolledDice = true;

    // Roll 3 -> 55 + 3 = 58 > 57 (Overshoot)
    state.dice = 3;
    const valOvershoot = LudoEngine.validateMove(state, 'p1', { side: 'GREEN', tokenId: 1 });
    assert.strictEqual(valOvershoot.isValid, false);
    assert.strictEqual(valOvershoot.reason, 'EXACT_ROLL_REQUIRED_TO_FINISH');

    // Roll 2 -> 55 + 2 = 57 (Exact landing)
    state.dice = 2;
    const valExact = LudoEngine.validateMove(state, 'p1', { side: 'GREEN', tokenId: 1 });
    assert.strictEqual(valExact.isValid, true);

    const nextState = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 1 });
    assert.strictEqual(nextState.players.GREEN.tokens[0].state, 'FINISHED');
    assert.strictEqual(nextState.players.GREEN.finishedCount, 1);
    assert.strictEqual(nextState.turn, 'GREEN', 'Reaching home awards a bonus roll');
  });

  // 8. 3 Consecutive Sixes Penalty Rule
  test('3 Consecutive Sixes: 3rd six forfeits turn immediately to prevent infinite turns', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.consecutiveSixes = 2; // Already rolled two 6s

    const penalState = LudoEngine.rollDice(state, 'GREEN', 6);

    assert.strictEqual(penalState.turn, 'BLUE', 'Turn must rotate to BLUE on 3rd consecutive six');
    assert.strictEqual(penalState.hasRolledDice, false, 'Player cannot move on 3-sixes penalty');
    assert.strictEqual(penalState.consecutiveSixes, 0);
  });

  // 9. Auto-Pass on 0 Legal Moves
  test('Auto-Pass: Automatically advances turn when rolled value has 0 valid moves', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    // All tokens are in YARD

    const rolledState = LudoEngine.rollDice(state, 'GREEN', 3);

    assert.strictEqual(rolledState.autoPassed, true);
    assert.strictEqual(rolledState.turn, 'BLUE', 'Turn must pass to BLUE when GREEN has 0 legal moves');
    assert.strictEqual(rolledState.hasRolledDice, false);
  });

  // 10. Win Condition (All 4 Tokens Finished)
  test('Win Condition: First player with 4 finished tokens triggers game over and records victory', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.players.GREEN.finishedCount = 3;
    state.players.GREEN.tokens[0] = { id: 1, state: 'FINISHED', position: 57 };
    state.players.GREEN.tokens[1] = { id: 2, state: 'FINISHED', position: 57 };
    state.players.GREEN.tokens[2] = { id: 3, state: 'FINISHED', position: 57 };
    state.players.GREEN.tokens[3] = { id: 4, state: 'TRACK', position: 56 }; // Needs 1 to finish
    state.hasRolledDice = true;
    state.dice = 1;

    const finalState = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 4 });
    assert.strictEqual(finalState.isGameOver, true);
    assert.strictEqual(finalState.winner, 'GREEN');
    assert.strictEqual(finalState.loser, 'BLUE');
    assert.strictEqual(finalState.players.GREEN.finishedCount, 4);

    const gameOverCheck = LudoEngine.isGameOver(finalState);
    assert.notStrictEqual(gameOverCheck, null);
    assert.strictEqual(gameOverCheck.isOver, true);
    assert.strictEqual(gameOverCheck.winnerSide, 'GREEN');
  });

  console.log(`\n==============================================`);
  console.log(`🎉 Automated Ludo Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`==============================================\n`);

  if (failed > 0) process.exit(1);
}

runLudoTests();
