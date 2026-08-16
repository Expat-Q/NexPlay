const assert = require('assert');
const CheckersEngine = require('../src/games/checkers/CheckersEngine');

function runTests() {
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

  // 1. Initial State & Board Setup
  test('Initial state: 12 Light pieces on rows 5-7, 12 Dark pieces on rows 0-2 on dark squares only', () => {
    const state = CheckersEngine.createInitialState();
    assert.strictEqual(state.turn, 'LIGHT');
    assert.strictEqual(state.lightPiecesRemaining, 12);
    assert.strictEqual(state.darkPiecesRemaining, 12);
    assert.strictEqual(state.isMultiJumpActive, false);
    assert.strictEqual(state.activePiece, null);

    let lightCount = 0;
    let darkCount = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = state.board[r][c];
        if (piece) {
          assert.strictEqual((r + c) % 2, 1, `Piece at (${r}, ${c}) must be on a dark square`);
          if (piece.color === 'LIGHT') lightCount++;
          if (piece.color === 'DARK') darkCount++;
        }
      }
    }
    assert.strictEqual(lightCount, 12);
    assert.strictEqual(darkCount, 12);
  });

  // 2. Normal Forward Movement
  test('Normal movement: Light moves forward (-1 row) diagonally to an empty dark square', () => {
    const state = CheckersEngine.createInitialState();
    const move = { from: [5, 0], to: [4, 1] };
    const val = CheckersEngine.validateMove(state, 'p1', move);
    assert.strictEqual(val.isValid, true);
    assert.strictEqual(val.isCapture, false);

    const nextState = CheckersEngine.applyMove(state, move);
    assert.strictEqual(nextState.turn, 'DARK');
    assert.strictEqual(nextState.board[4][1].color, 'LIGHT');
    assert.strictEqual(nextState.board[5][0], null);
  });

  // 3. Illegal Movements
  test('Illegal movement: Non-dark square, horizontal, backward step for normal piece, occupied destination', () => {
    const state = CheckersEngine.createInitialState();

    // Move to light square
    const lightSquareMove = { from: [5, 0], to: [4, 0] };
    assert.strictEqual(CheckersEngine.validateMove(state, 'p1', lightSquareMove).isValid, false);

    // Horizontal move
    const horizMove = { from: [5, 0], to: [5, 2] };
    assert.strictEqual(CheckersEngine.validateMove(state, 'p1', horizMove).isValid, false);

    // Backward step with normal piece (Light moving down +1)
    const backMove = { from: [5, 0], to: [6, 1] };
    assert.strictEqual(CheckersEngine.validateMove(state, 'p1', backMove).isValid, false);

    // Move to occupied square (row 6 is occupied by light pieces)
    const occupiedMove = { from: [7, 0], to: [6, 1] };
    assert.strictEqual(CheckersEngine.validateMove(state, 'p1', occupiedMove).isValid, false);
  });

  // 4. Capture & Mandatory Capture Rule
  test('Mandatory capture: When a jump is available, simple 1-step moves are rejected', () => {
    const state = CheckersEngine.createInitialState();
    // Setup a board where Light at [4, 3] can jump Dark at [3, 2] to [2, 1]
    state.board = Array(8).fill(null).map(() => Array(8).fill(null));
    state.board[4][3] = { color: 'LIGHT', isKing: false };
    state.board[3][2] = { color: 'DARK', isKing: false };
    state.board[5][6] = { color: 'LIGHT', isKing: false }; // Another piece that could do a regular step
    state.lightPiecesRemaining = 2;
    state.darkPiecesRemaining = 1;

    // Attempt simple step with [5, 6] -> [4, 5] (Should be REJECTED because capture exists)
    const simpleMove = { from: [5, 6], to: [4, 5] };
    const simpleVal = CheckersEngine.validateMove(state, 'p1', simpleMove);
    assert.strictEqual(simpleVal.isValid, false);
    assert.strictEqual(simpleVal.reason, 'MANDATORY_CAPTURE_REQUIRED');

    // Attempt legal jump [4, 3] -> [2, 1] (Should be ACCEPTED)
    const jumpMove = { from: [4, 3], to: [2, 1] };
    const jumpVal = CheckersEngine.validateMove(state, 'p1', jumpMove);
    assert.strictEqual(jumpVal.isValid, true);
    assert.strictEqual(jumpVal.isCapture, true);

    const nextState = CheckersEngine.applyMove(state, jumpMove);
    assert.strictEqual(nextState.board[3][2], null, 'Jumped enemy piece must be removed');
    assert.strictEqual(nextState.board[2][1].color, 'LIGHT');
    assert.strictEqual(nextState.darkPiecesRemaining, 0);
  });

  // 5. Chain Multi-Jump Enforcement & Piece Locking
  test('Multi-jump: Chain capture locks active piece and prevents switching pieces mid-combo', () => {
    const state = CheckersEngine.createInitialState();
    // Setup double jump for Light at [6, 1] -> jump [5, 2] to [4, 3] -> jump [3, 4] to [2, 5]
    state.board = Array(8).fill(null).map(() => Array(8).fill(null));
    state.board[6][1] = { color: 'LIGHT', isKing: false };
    state.board[5][2] = { color: 'DARK', isKing: false };
    state.board[3][4] = { color: 'DARK', isKing: false };
    state.board[5][6] = { color: 'LIGHT', isKing: false }; // Unrelated piece
    state.lightPiecesRemaining = 2;
    state.darkPiecesRemaining = 2;

    // First Jump [6, 1] -> [4, 3]
    const firstJump = { from: [6, 1], to: [4, 3] };
    const stateAfter1 = CheckersEngine.applyMove(state, firstJump);
    assert.strictEqual(stateAfter1.isMultiJumpActive, true);
    assert.deepStrictEqual(stateAfter1.activePiece, [4, 3]);
    assert.strictEqual(stateAfter1.turn, 'LIGHT', 'Turn must remain LIGHT for multi-jump completion');

    // Attempting to move the other light piece [5, 6] should be REJECTED
    const illegalOtherPieceMove = { from: [5, 6], to: [4, 5] };
    const valIllegal = CheckersEngine.validateMove(stateAfter1, 'p1', illegalOtherPieceMove);
    assert.strictEqual(valIllegal.isValid, false);
    assert.strictEqual(valIllegal.reason, 'MUST_CONTINUE_MULTI_JUMP_WITH_SAME_PIECE');

    // Completing second jump [4, 3] -> [2, 5]
    const secondJump = { from: [4, 3], to: [2, 5] };
    const stateAfter2 = CheckersEngine.applyMove(stateAfter1, secondJump);
    assert.strictEqual(stateAfter2.isMultiJumpActive, false);
    assert.strictEqual(stateAfter2.activePiece, null);
    assert.strictEqual(stateAfter2.turn, 'DARK', 'Turn switches to DARK after combo ends');
    assert.strictEqual(stateAfter2.darkPiecesRemaining, 0);
  });

  // 6. King Crowning & Promotion Stopping Rule
  test('King crowning: Reaching row 0 crowns Light; crowning during jump immediately ends the turn', () => {
    const state = CheckersEngine.createInitialState();
    // Setup piece at row 1 jumping into row 0
    state.board = Array(8).fill(null).map(() => Array(8).fill(null));
    state.board[2][1] = { color: 'LIGHT', isKing: false };
    state.board[1][2] = { color: 'DARK', isKing: false };
    // Place another dark piece at [1, 4] that a king could jump backward to [2, 5] if allowed
    state.board[1][4] = { color: 'DARK', isKing: false };
    state.lightPiecesRemaining = 1;
    state.darkPiecesRemaining = 2;

    const crowningJump = { from: [2, 1], to: [0, 3] };
    const crownedState = CheckersEngine.applyMove(state, crowningJump);

    assert.strictEqual(crownedState.board[0][3].isKing, true, 'Piece must become King upon reaching row 0');
    assert.strictEqual(crownedState.isMultiJumpActive, false, 'Crowning must stop multi-jump immediately per American/English rules');
    assert.strictEqual(crownedState.turn, 'DARK', 'Turn must end immediately upon crowning');
  });

  // 7. King Movement & Captures (All 4 Directions)
  test('King movement & captures: King can move and jump forward and backward', () => {
    const state = CheckersEngine.createInitialState();
    state.board = Array(8).fill(null).map(() => Array(8).fill(null));
    state.board[4][3] = { color: 'LIGHT', isKing: true };
    state.board[5][4] = { color: 'DARK', isKing: false }; // Dark piece behind Light King
    state.lightPiecesRemaining = 1;
    state.darkPiecesRemaining = 1;

    // King backward jump [4, 3] -> [6, 5]
    const kingBackJump = { from: [4, 3], to: [6, 5] };
    const val = CheckersEngine.validateMove(state, 'p1', kingBackJump);
    assert.strictEqual(val.isValid, true);
    assert.strictEqual(val.isCapture, true);

    const nextState = CheckersEngine.applyMove(state, kingBackJump);
    assert.strictEqual(nextState.board[5][4], null);
    assert.strictEqual(nextState.board[6][5].isKing, true);
    assert.strictEqual(nextState.darkPiecesRemaining, 0);
  });

  // 8. Win by Elimination
  test('Win Condition 1: Elimination of all opponent pieces triggers game over and records winner', () => {
    const state = CheckersEngine.createInitialState();
    state.board = Array(8).fill(null).map(() => Array(8).fill(null));
    state.board[2][1] = { color: 'LIGHT', isKing: false };
    state.board[1][2] = { color: 'DARK', isKing: false };
    state.lightPiecesRemaining = 1;
    state.darkPiecesRemaining = 1;

    const finalMove = { from: [2, 1], to: [0, 3] };
    const finalState = CheckersEngine.applyMove(state, finalMove);

    assert.strictEqual(finalState.isGameOver, true);
    assert.strictEqual(finalState.winner, 'LIGHT');
    assert.strictEqual(finalState.loser, 'DARK');
  });

  // 9. Win by Blocking / Immobilization (Stalemate Rule)
  test('Win Condition 2: Blocking opponent (0 legal moves on their turn) results in immediate loss for blocked player', () => {
    const state = CheckersEngine.createInitialState();
    // Trap Dark piece at [0, 1] so it has no legal moves
    state.board = Array(8).fill(null).map(() => Array(8).fill(null));
    state.board[0][1] = { color: 'DARK', isKing: false };
    state.board[1][0] = { color: 'LIGHT', isKing: false };
    state.board[1][2] = { color: 'LIGHT', isKing: false };
    // Behind them place light pieces so Dark cannot jump
    state.board[2][3] = { color: 'LIGHT', isKing: false };
    state.turn = 'DARK';
    state.lightPiecesRemaining = 3;
    state.darkPiecesRemaining = 1;

    const gameOver = CheckersEngine.isGameOver(state);
    assert.notStrictEqual(gameOver, null);
    assert.strictEqual(gameOver.isOver, true);
    assert.strictEqual(gameOver.winnerSide, 'LIGHT');
    assert.strictEqual(gameOver.reason, 'STALEMATE_BLOCKED');
  });

  // 10. Draw: 40-Move Rule (80 half moves without capture)
  test('Draw Condition: 40-move rule without capture triggers draw', () => {
    const state = CheckersEngine.createInitialState();
    state.movesWithoutCapture = 80;
    const gameOver = CheckersEngine.isGameOver(state);
    assert.notStrictEqual(gameOver, null);
    assert.strictEqual(gameOver.isOver, true);
    assert.strictEqual(gameOver.winnerSide, null);
    assert.strictEqual(gameOver.reason, '40_MOVE_RULE_DRAW');
  });

  console.log(`\n==============================================`);
  console.log(`🎉 Automated Checkers Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`==============================================\n`);

  if (failed > 0) process.exit(1);
}

runTests();
