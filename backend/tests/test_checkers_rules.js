const assert = require('assert');
const CheckersEngine = require('../src/games/checkers/CheckersEngine');

function runCheckersTests() {
  console.log('🧪 Starting Automated Checkers Rules Engine Test Suite...\n');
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
  test('Initial state: 12 Light pieces on rows 5-7, 12 Dark pieces on rows 0-2 on dark squares only', () => {
    const state = CheckersEngine.createInitialState();
    assert.strictEqual(state.turn, 'LIGHT');
    assert.strictEqual(state.lightPiecesRemaining, 12);
    assert.strictEqual(state.darkPiecesRemaining, 12);

    let lightCount = 0;
    let darkCount = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = state.board[r][c];
        if (piece) {
          assert.strictEqual((r + c) % 2, 1, `Piece at (${r},${c}) is not on a dark square`);
          if (piece.color === 'LIGHT') lightCount++;
          if (piece.color === 'DARK') darkCount++;
        }
      }
    }
    assert.strictEqual(lightCount, 12);
    assert.strictEqual(darkCount, 12);
  });

  // 2. Normal Movement
  test('Normal movement: Light moves forward (-1 row) diagonally to an empty dark square', () => {
    const state = CheckersEngine.createInitialState();
    const move = { from: [5, 0], to: [4, 1] };
    const validation = CheckersEngine.validateMove(state, 'player1', move);
    assert.strictEqual(validation.isValid, true);
    assert.strictEqual(validation.isCapture, false);

    const nextState = CheckersEngine.applyMove(state, move);
    assert.strictEqual(nextState.board[5][0], null);
    assert.deepStrictEqual(nextState.board[4][1], { color: 'LIGHT', isKing: false });
    assert.strictEqual(nextState.turn, 'DARK');
  });

  // 3. Illegal Movements
  test('Illegal movement: Non-dark square, horizontal, backward step for normal piece, occupied destination', () => {
    const state = CheckersEngine.createInitialState();

    // 1. Non-dark square (5, 0 to 4, 0 is light square)
    assert.strictEqual(
      CheckersEngine.validateMove(state, 'p1', { from: [5, 0], to: [4, 0] }).isValid,
      false
    );

    // 2. Backward step for normal Light piece (5, 2 to 6, 3 is backwards and occupied)
    assert.strictEqual(
      CheckersEngine.validateMove(state, 'p1', { from: [5, 2], to: [6, 3] }).isValid,
      false
    );

    // 3. Destination occupied (5, 0 to 6, 1 is occupied)
    assert.strictEqual(
      CheckersEngine.validateMove(state, 'p1', { from: [5, 0], to: [6, 1] }).isValid,
      false
    );
  });

  // 4. Free Choice of Moves (Mandatory capture removed)
  test('Free choice: Normal 1-step move is permitted even when a jump capture is available', () => {
    const state = CheckersEngine.createInitialState();
    state.board[4][1] = { color: 'DARK', isKing: false };
    state.board[5][0] = { color: 'LIGHT', isKing: false };
    state.board[5][4] = { color: 'LIGHT', isKing: false };

    // Move piece at [5, 4] to [4, 5] (regular step, not the capture at [5, 0])
    const stepMove = { from: [5, 4], to: [4, 5] };
    const validation = CheckersEngine.validateMove(state, 'player1', stepMove);
    assert.strictEqual(validation.isValid, true, 'User is free to take a simple step even if a capture exists');
  });

  // 5. Chain Multi-Jumps
  test('Multi-jump: Chain capture locks active piece and keeps turn with the same player', () => {
    const state = CheckersEngine.createInitialState();
    state.board = Array(8).fill(null).map(() => Array(8).fill(null));
    state.board[5][0] = { color: 'LIGHT', isKing: false };
    state.board[4][1] = { color: 'DARK', isKing: false };
    state.board[2][3] = { color: 'DARK', isKing: false };
    state.lightPiecesRemaining = 1;
    state.darkPiecesRemaining = 2;

    // First jump: [5, 0] to [3, 2] jumping [4, 1]
    const jump1 = { from: [5, 0], to: [3, 2] };
    const stateAfterJump1 = CheckersEngine.applyMove(state, jump1);

    assert.strictEqual(stateAfterJump1.isMultiJumpActive, true);
    assert.deepStrictEqual(stateAfterJump1.activePiece, [3, 2]);
    assert.strictEqual(stateAfterJump1.turn, 'LIGHT', 'Turn must stay with LIGHT during multi-jump');
    assert.strictEqual(stateAfterJump1.board[4][1], null, 'Jumped dark piece at (4,1) must be removed');

    // Second jump: [3, 2] to [1, 4] jumping [2, 3]
    const jump2 = { from: [3, 2], to: [1, 4] };
    const stateAfterJump2 = CheckersEngine.applyMove(stateAfterJump1, jump2);

    assert.strictEqual(stateAfterJump2.isMultiJumpActive, false);
    assert.strictEqual(stateAfterJump2.activePiece, null);
    assert.strictEqual(stateAfterJump2.board[2][3], null, 'Second jumped piece at (2,3) must be removed');
  });

  // 6. King Crowning & Immediate Turn End
  test('King crowning: Reaching row 0 crowns Light; crowning during jump immediately ends the turn', () => {
    const state = CheckersEngine.createInitialState();
    state.board = Array(8).fill(null).map(() => Array(8).fill(null));
    state.board[2][1] = { color: 'LIGHT', isKing: false };
    state.board[1][2] = { color: 'DARK', isKing: false };
    state.lightPiecesRemaining = 1;
    state.darkPiecesRemaining = 1;

    // Jump from [2, 1] to [0, 3] reaches back row (0) -> crowned King!
    const crowningJump = { from: [2, 1], to: [0, 3] };
    const nextState = CheckersEngine.applyMove(state, crowningJump);

    assert.strictEqual(nextState.board[0][3].isKing, true, 'Piece must be crowned King');
    assert.strictEqual(nextState.turn, 'DARK', 'Crowning must immediately end turn');
    assert.strictEqual(nextState.isMultiJumpActive, false);
  });

  // 7. King Movement & Captures in 4 Directions
  test('King movement & captures: King can move and jump forward and backward', () => {
    const state = CheckersEngine.createInitialState();
    state.board = Array(8).fill(null).map(() => Array(8).fill(null));
    state.board[4][3] = { color: 'LIGHT', isKing: true };
    state.board[5][4] = { color: 'DARK', isKing: false }; // Behind Light King

    // King backward jump: [4, 3] to [6, 5] over [5, 4]
    const backwardJump = { from: [4, 3], to: [6, 5] };
    const validation = CheckersEngine.validateMove(state, 'p1', backwardJump);
    assert.strictEqual(validation.isValid, true);
    assert.strictEqual(validation.isCapture, true);

    const nextState = CheckersEngine.applyMove(state, backwardJump);
    assert.strictEqual(nextState.board[5][4], null);
    assert.strictEqual(nextState.board[6][5].isKing, true);
  });

  // 8. Win Condition 1: Elimination
  test('Win Condition 1: Elimination of all opponent pieces triggers game over and records winner', () => {
    const state = CheckersEngine.createInitialState();
    state.board = Array(8).fill(null).map(() => Array(8).fill(null));
    state.board[2][1] = { color: 'LIGHT', isKing: false };
    state.board[1][2] = { color: 'DARK', isKing: false };
    state.lightPiecesRemaining = 1;
    state.darkPiecesRemaining = 1;

    const finalJump = { from: [2, 1], to: [0, 3] };
    const finalState = CheckersEngine.applyMove(state, finalJump);

    assert.strictEqual(finalState.isGameOver, true);
    assert.strictEqual(finalState.winner, 'LIGHT');
    assert.strictEqual(finalState.darkPiecesRemaining, 0);
  });

  // 9. Win Condition 2: Blocking / Immobilization
  test('Win Condition 2: Blocking opponent (0 legal moves on their turn) results in immediate loss for blocked player', () => {
    const state = CheckersEngine.createInitialState();
    state.board = Array(8).fill(null).map(() => Array(8).fill(null));
    // Dark piece at (0, 7) trapped by Light pieces at (1, 6) and (2, 5)
    state.board[0][7] = { color: 'DARK', isKing: false };
    state.board[1][6] = { color: 'LIGHT', isKing: false };
    state.board[2][5] = { color: 'LIGHT', isKing: false }; // Blocks jump landing
    state.turn = 'DARK';
    state.darkPiecesRemaining = 1;
    state.lightPiecesRemaining = 2;

    const gameOverCheck = CheckersEngine.isGameOver(state);
    assert.notStrictEqual(gameOverCheck, null);
    assert.strictEqual(gameOverCheck.isOver, true);
    assert.strictEqual(gameOverCheck.winnerSide, 'LIGHT');
  });

  // 10. Draw Condition: 40-Move Rule
  test('Draw Condition: 40-move rule without capture triggers draw', () => {
    const state = CheckersEngine.createInitialState();
    state.movesWithoutCapture = 80;

    const gameOverCheck = CheckersEngine.isGameOver(state);
    assert.notStrictEqual(gameOverCheck, null);
    assert.strictEqual(gameOverCheck.isOver, true);
    assert.strictEqual(gameOverCheck.winnerSide, null);
    assert.strictEqual(gameOverCheck.reason, '40_MOVE_RULE_DRAW');
  });

  console.log(`\n==============================================`);
  console.log(`🎉 Automated Checkers Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`==============================================\n`);

  if (failed > 0) process.exit(1);
}

runCheckersTests();
