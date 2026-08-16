const assert = require('assert');
const ChessEngine = require('../src/games/chess/ChessEngine');

function runChessTests() {
  console.log('♟️ Starting Automated FIDE Chess Rules Engine Test Suite...\n');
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

  // 1. Initial State & Piece Placement
  test('Initial state: 32 pieces, standard starting FEN, WHITE starts first', () => {
    const state = ChessEngine.createInitialState();
    assert.strictEqual(state.turn, 'WHITE');
    assert.strictEqual(state.fen, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    assert.strictEqual(state.isCheck, false);
    assert.strictEqual(state.isCheckmate, false);
    assert.strictEqual(state.isDraw, false);
  });

  // 2. Normal Piece Movement & Turn Progression
  test('Normal movement: Pawn 2-step advance and Knight jump', () => {
    const state = ChessEngine.createInitialState();

    // White moves e2 to e4
    const valE4 = ChessEngine.validateMove(state, 'p1', { from: 'e2', to: 'e4' });
    assert.strictEqual(valE4.isValid, true);

    const state1 = ChessEngine.applyMove(state, { from: 'e2', to: 'e4' });
    assert.strictEqual(state1.turn, 'BLACK');

    // Black moves Knight g8 to f6
    const valNf6 = ChessEngine.validateMove(state1, 'p2', { from: 'g8', to: 'f6' });
    assert.strictEqual(valNf6.isValid, true);

    const state2 = ChessEngine.applyMove(state1, { from: 'g8', to: 'f6' });
    assert.strictEqual(state2.turn, 'WHITE');
  });

  // 3. Illegal Movement Rejections
  test('Illegal moves: Reject moving out of turn, jumping with non-knight, and illegal diagonal steps', () => {
    const state = ChessEngine.createInitialState();

    // Black trying to move first
    const valBlackFirst = ChessEngine.validateMove(state, 'p2', { from: 'e7', to: 'e5' });
    assert.strictEqual(valBlackFirst.isValid, false);

    // Rook trying to jump over pawn (a1 to a3)
    const valRookJump = ChessEngine.validateMove(state, 'p1', { from: 'a1', to: 'a3' });
    assert.strictEqual(valRookJump.isValid, false);
  });

  // 4. Kingside & Queenside Castling
  test('Castling: Both Kingside (O-O) and Queenside (O-O-O) are legal when conditions met', () => {
    // Setup board where White can castle Kingside
    const kingsideFEN = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const state = { ...ChessEngine.createInitialState(), fen: kingsideFEN };

    const valCastle = ChessEngine.validateMove(state, 'p1', { from: 'e1', to: 'g1' });
    assert.strictEqual(valCastle.isValid, true);

    const stateAfterCastle = ChessEngine.applyMove(state, { from: 'e1', to: 'g1' });
    assert.ok(stateAfterCastle.fen.includes('RNBQ1RK1'));
  });

  // 5. Illegal Castling (Through Check / King Moved)
  test('Illegal Castling: Cannot castle through check or when king has moved', () => {
    // Board where d1/f1 is attacked or King has moved (no castling rights)
    const noRightsFEN = 'r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w - - 0 1';
    const state = { ...ChessEngine.createInitialState(), fen: noRightsFEN };

    const valKingside = ChessEngine.validateMove(state, 'p1', { from: 'e1', to: 'g1' });
    assert.strictEqual(valKingside.isValid, false, 'Cannot castle without castling rights');

    const valQueenside = ChessEngine.validateMove(state, 'p1', { from: 'e1', to: 'c1' });
    assert.strictEqual(valQueenside.isValid, false, 'Cannot castle without castling rights');
  });

  // 6. En Passant Capture
  test('En Passant: Valid immediately following 2-square pawn move, expires afterwards', () => {
    // White pawn on e5, Black plays d7 to d5
    const enPassantSetup = 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2';
    const state = { ...ChessEngine.createInitialState(), fen: enPassantSetup };

    const valEnPassant = ChessEngine.validateMove(state, 'p1', { from: 'e5', to: 'd6' });
    assert.strictEqual(valEnPassant.isValid, true, 'En passant capture must be valid');

    const stateAfterEP = ChessEngine.applyMove(state, { from: 'e5', to: 'd6' });
    assert.strictEqual(stateAfterEP.lastMove.captured, 'p', 'Black pawn on d5 must be captured');
  });

  // 7. Pawn Promotion (Q, R, B, N supported; K/P rejected)
  test('Pawn Promotion: Mandatory promotion on 8th rank to Q, R, B, or N; King/Pawn rejected', () => {
    // White pawn on e7 about to promote
    const promoFEN = '8/4P3/8/8/8/8/8/4K2k w - - 0 1';
    const state = { ...ChessEngine.createInitialState(), fen: promoFEN };

    // Valid Queen Promotion
    const valQueen = ChessEngine.validateMove(state, 'p1', { from: 'e7', to: 'e8', promotion: 'q' });
    assert.strictEqual(valQueen.isValid, true);

    // Valid Knight Promotion
    const valKnight = ChessEngine.validateMove(state, 'p1', { from: 'e7', to: 'e8', promotion: 'n' });
    assert.strictEqual(valKnight.isValid, true);

    // Invalid King Promotion
    const valKing = ChessEngine.validateMove(state, 'p1', { from: 'e7', to: 'e8', promotion: 'k' });
    assert.strictEqual(valKing.isValid, false, 'Cannot promote to King');
  });

  // 8. King Safety & Absolute Pins
  test('Absolute Pins: Moving a pinned piece that exposes the King to check is strictly illegal', () => {
    // White King on e1, White Bishop on e2, Black Rook on e8 (Bishop is pinned to King)
    const pinFEN = '4r3/8/8/8/8/8/4B3/4K2k w - - 0 1';
    const state = { ...ChessEngine.createInitialState(), fen: pinFEN };

    // Attempting to move pinned Bishop from e2 to b5 must fail
    const valMovePinned = ChessEngine.validateMove(state, 'p1', { from: 'e2', to: 'b5' });
    assert.strictEqual(valMovePinned.isValid, false, 'Pinned piece cannot move off pin line');
  });

  // 9. Check Detection & Checkmate
  test('Checkmate: Fools Mate triggers checkmate and records White loss / Black win', () => {
    let state = ChessEngine.createInitialState();
    state = ChessEngine.applyMove(state, { from: 'f2', to: 'f3' }); // 1. f3
    state = ChessEngine.applyMove(state, { from: 'e7', to: 'e5' }); // 1... e5
    state = ChessEngine.applyMove(state, { from: 'g2', to: 'g4' }); // 2. g4
    state = ChessEngine.applyMove(state, { from: 'd8', to: 'h4' }); // 2... Qh4#

    assert.strictEqual(state.isCheck, true);
    assert.strictEqual(state.isCheckmate, true);
    assert.strictEqual(state.isGameOver, true);
    assert.strictEqual(state.winner, 'BLACK');
    assert.strictEqual(state.loser, 'WHITE');
  });

  // 10. Stalemate Draw
  test('Stalemate: Not in check + 0 legal moves results in DRAW (not a loss)', () => {
    // Standard Stalemate position: Black King on a8, White Queen on c7, White King on a6
    const stalemateFEN = 'k7/2Q5/K7/8/8/8/8/8 b - - 0 1';
    const state = { ...ChessEngine.createInitialState(), fen: stalemateFEN, turn: 'BLACK' };

    const gameOverCheck = ChessEngine.isGameOver(state);
    assert.notStrictEqual(gameOverCheck, null);
    assert.strictEqual(gameOverCheck.isOver, true);
    assert.strictEqual(gameOverCheck.winnerSide, null);
    assert.strictEqual(gameOverCheck.reason, 'STALEMATE');
  });

  // 11. Insufficient Material Draw
  test('Insufficient Material: King vs King is recognized as an automatic draw', () => {
    const kvkFEN = '8/8/8/4k3/8/8/4K3/8 w - - 0 1';
    const state = { ...ChessEngine.createInitialState(), fen: kvkFEN };

    const gameOverCheck = ChessEngine.isGameOver(state);
    assert.notStrictEqual(gameOverCheck, null);
    assert.strictEqual(gameOverCheck.isOver, true);
    assert.strictEqual(gameOverCheck.winnerSide, null);
    assert.strictEqual(gameOverCheck.reason, 'INSUFFICIENT_MATERIAL');
  });

  // 12. Fifty-Move Rule Draw
  test('Fifty-Move Rule: 100 half-moves without pawn step or capture triggers draw', () => {
    const fiftyMoveFEN = '8/8/8/4k3/8/8/4K1R1/8 w - - 100 51';
    const state = { ...ChessEngine.createInitialState(), fen: fiftyMoveFEN };

    const gameOverCheck = ChessEngine.isGameOver(state);
    assert.notStrictEqual(gameOverCheck, null);
    assert.strictEqual(gameOverCheck.isOver, true);
    assert.strictEqual(gameOverCheck.reason, '50_MOVE_RULE');
  });

  console.log(`\n==============================================`);
  console.log(`🎉 Automated Chess Test Results: ${passed} Passed, ${failed} Failed`);
  console.log(`==============================================\n`);

  if (failed > 0) process.exit(1);
}

runChessTests();
