const assert = require('assert');
const LudoEngine = require('../src/games/ludo/LudoEngine');

function runLudoTests() {
  console.log('🎲 Starting Automated Dual-Dice Ludo Rules Engine Test Suite...\n');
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
    assert.deepStrictEqual(state.remainingDice, []);
    assert.strictEqual(state.players.GREEN.tokens.length, 4);
    assert.strictEqual(state.players.BLUE.tokens.length, 4);
    assert.strictEqual(state.players.GREEN.finishedCount, 0);

    state.players.GREEN.tokens.forEach((t) => {
      assert.strictEqual(t.state, 'YARD');
      assert.strictEqual(t.position, 0);
    });
  });

  // 2. Cryptographically Secure Dual-Dice Rolling & Turn Validation
  test('Dual Dice roll: Generates [1-6, 1-6], rejects double roll, and rejects rolling out of turn', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);

    // Attempting roll by BLUE when it is GREEN's turn must fail
    assert.throws(() => {
      LudoEngine.rollDice(state, 'BLUE');
    }, /NOT_YOUR_TURN/);

    const rolledState = LudoEngine.rollDice(state, 'GREEN');
    const rollVal = rolledState.autoPassed ? rolledState.lastRoll?.roll : rolledState.dice;
    assert.ok(Array.isArray(rollVal) && rollVal.length === 2);
    assert.ok(rollVal[0] >= 1 && rollVal[0] <= 6);
    assert.ok(rollVal[1] >= 1 && rollVal[1] <= 6);

    if (!rolledState.autoPassed) {
      assert.strictEqual(rolledState.hasRolledDice, true);
      // Double rolling on same turn before playing dice must throw
      assert.throws(() => {
        LudoEngine.rollDice(rolledState, 'GREEN');
      }, /DICE_ALREADY_ROLLED/);
    }
  });

  // 3. Leaving Home / Yard on 6
  test('Leaving Yard: Requires roll of 6 to bring token to Start Square (position 1)', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.hasRolledDice = true;
    state.dice = [5, 3];
    state.remainingDice = [5, 3];

    // Move with 5 from yard must fail
    const val5 = LudoEngine.validateMove(state, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 5 });
    assert.strictEqual(val5.isValid, false);
    assert.strictEqual(val5.reason, 'REQUIRE_SIX_TO_EXIT_YARD');

    // Move with 6 from yard must succeed
    state.dice = [6, 2];
    state.remainingDice = [6, 2];
    const val6 = LudoEngine.validateMove(state, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 6 });
    assert.strictEqual(val6.isValid, true);
    assert.strictEqual(val6.action, 'ENTER_TRACK');

    const nextState = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 1, dieValue: 6 });
    assert.strictEqual(nextState.players.GREEN.tokens[0].state, 'TRACK');
    assert.strictEqual(nextState.players.GREEN.tokens[0].position, 1);
    assert.deepStrictEqual(nextState.remainingDice, [2], 'Die 2 remains unspent');
    assert.strictEqual(nextState.turn, 'GREEN', 'Same player must play remaining die 2');
  });

  // 4. Normal Movement Along Circuit & Spending Both Dice
  test('Normal movement: Advances token forward along track and completes turn after both dice', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 10 };
    state.hasRolledDice = true;
    state.dice = [4, 3];
    state.remainingDice = [4, 3];

    // Move 1st die (4)
    const val = LudoEngine.validateMove(state, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 4 });
    assert.strictEqual(val.isValid, true);
    assert.strictEqual(val.newPosition, 14);

    const step1State = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 1, dieValue: 4 });
    assert.strictEqual(step1State.players.GREEN.tokens[0].position, 14);
    assert.deepStrictEqual(step1State.remainingDice, [3]);
    assert.strictEqual(step1State.turn, 'GREEN');

    // Move 2nd die (3)
    const step2State = LudoEngine.applyMove(step1State, { side: 'GREEN', tokenId: 1, dieValue: 3 });
    assert.strictEqual(step2State.players.GREEN.tokens[0].position, 17);
    assert.deepStrictEqual(step2State.remainingDice, []);
    assert.strictEqual(step2State.turn, 'BLUE', 'Turn rotates to BLUE after both dice spent without doubles/capture');
  });

  // 5. Doubles Bonus Turn
  test('Doubles Bonus: Rolling doubles (e.g. [4, 4]) awards an extra turn after spending both dice', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 10 };
    state.hasRolledDice = true;
    state.dice = [4, 4];
    state.remainingDice = [4, 4];

    const s1 = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 1, dieValue: 4 });
    const s2 = LudoEngine.applyMove(s1, { side: 'GREEN', tokenId: 1, dieValue: 4 });
    assert.strictEqual(s2.turn, 'GREEN', 'Doubles must award a bonus turn to GREEN');
    assert.strictEqual(s2.hasRolledDice, false, 'Player must roll again for bonus turn');
  });

  // 6. Captures on Common Track
  test('Captures: Landing on opponent on non-safe square captures opponent token and awards bonus turn', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 10 }; // Global tile 36
    state.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 33 }; // Currently at global tile 33
    state.hasRolledDice = true;
    state.dice = [3, 1];
    state.remainingDice = [3, 1];

    const s1 = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 1, dieValue: 3 });
    assert.strictEqual(s1.players.BLUE.tokens[0].state, 'YARD', 'Captured token must return to YARD');
    assert.strictEqual(s1.players.BLUE.tokens[0].position, 0);

    const s2 = LudoEngine.applyMove(s1, { side: 'GREEN', tokenId: 1, dieValue: 1 });
    assert.strictEqual(s2.turn, 'GREEN', 'Capturing opponent token must grant an extra turn after round');
  });

  // 7. Safe Squares Protect Tokens from Capture
  test('Safe Squares: Tokens on safe squares (e.g. tile 35) are protected from capture', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 9 }; // Global tile 35
    state.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 31 }; // Global tile 31
    state.hasRolledDice = true;
    state.dice = [4, 2];
    state.remainingDice = [4, 2];

    const nextState = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 1, dieValue: 4 });
    assert.strictEqual(nextState.players.BLUE.tokens[0].state, 'TRACK', 'Token on safe square must NOT be captured');
    assert.strictEqual(nextState.players.BLUE.tokens[0].position, 9);
  });

  // 8. Exact Home Requirement & Overshoot Prevention
  test('Exact Home Landing: Token reaches position 57; overshooting is strictly rejected', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 55 };
    state.hasRolledDice = true;
    state.dice = [3, 2];
    state.remainingDice = [3, 2];

    // Die 3 -> 55 + 3 = 58 > 57 (Overshoot)
    const valOvershoot = LudoEngine.validateMove(state, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 3 });
    assert.strictEqual(valOvershoot.isValid, false);
    assert.strictEqual(valOvershoot.reason, 'EXACT_ROLL_REQUIRED_TO_FINISH');

    // Die 2 -> 55 + 2 = 57 (Exact landing)
    const valExact = LudoEngine.validateMove(state, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 2 });
    assert.strictEqual(valExact.isValid, true);

    const nextState = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 1, dieValue: 2 });
    assert.strictEqual(nextState.players.GREEN.tokens[0].state, 'FINISHED');
    assert.strictEqual(nextState.players.GREEN.finishedCount, 1);
  });

  // 9. 3 Consecutive Doubles Penalty Rule
  test('3 Consecutive Doubles: 3rd doubles forfeits turn immediately to prevent infinite turns', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.consecutiveDoubles = 2;

    const penalState = LudoEngine.rollDice(state, 'GREEN', [6, 6]);

    assert.strictEqual(penalState.turn, 'BLUE', 'Turn must rotate to BLUE on 3rd consecutive doubles');
    assert.strictEqual(penalState.hasRolledDice, false, 'Player cannot move on 3-doubles penalty');
    assert.strictEqual(penalState.consecutiveDoubles, 0);
  });

  // 10. Auto-Pass on 0 Legal Moves
  test('Auto-Pass: Automatically advances turn when rolled values have 0 valid moves', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    // All tokens are in YARD, roll [3, 5] (neither is 6)
    const rolledState = LudoEngine.rollDice(state, 'GREEN', [3, 5]);

    assert.strictEqual(rolledState.autoPassed, true);
    assert.strictEqual(rolledState.turn, 'BLUE', 'Turn must pass to BLUE when GREEN has 0 legal moves');
    assert.strictEqual(rolledState.hasRolledDice, false);
  });

  // 11. Win Condition (All 4 Tokens Finished)
  test('Win Condition: First player with 4 finished tokens triggers game over and records victory', () => {
    const state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    state.players.GREEN.finishedCount = 3;
    state.players.GREEN.tokens[0] = { id: 1, state: 'FINISHED', position: 57 };
    state.players.GREEN.tokens[1] = { id: 2, state: 'FINISHED', position: 57 };
    state.players.GREEN.tokens[2] = { id: 3, state: 'FINISHED', position: 57 };
    state.players.GREEN.tokens[3] = { id: 4, state: 'TRACK', position: 56 }; // Needs 1 to finish
    state.hasRolledDice = true;
    state.dice = [1, 4];
    state.remainingDice = [1, 4];

    const finalState = LudoEngine.applyMove(state, { side: 'GREEN', tokenId: 4, dieValue: 1 });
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

