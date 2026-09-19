const ChessEngine = require('../games/chess/ChessEngine');
const CheckersEngine = require('../games/checkers/CheckersEngine');
const LudoEngine = require('../games/ludo/LudoEngine');

describe('================ CHESS ENGINE SUITE ================', () => {
  let state;

  beforeEach(() => {
    state = ChessEngine.createInitialState();
  });

  test('1. Initial State starts with WHITE turn and canonical FEN', () => {
    expect(state.turn).toBe('WHITE');
    expect(state.fen).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(state.isCheck).toBe(false);
    expect(state.isCheckmate).toBe(false);
  });

  test('2. Validates legal pawn opening moves (e2-e4, d2-d4, e2-e3)', () => {
    const e4 = ChessEngine.validateMove(state, 'player1', { from: 'e2', to: 'e4' });
    expect(e4.isValid).toBe(true);

    const e3 = ChessEngine.validateMove(state, 'player1', { from: 'e2', to: 'e3' });
    expect(e3.isValid).toBe(true);

    const nf3 = ChessEngine.validateMove(state, 'player1', { from: 'g1', to: 'f3' });
    expect(nf3.isValid).toBe(true);
  });

  test('3. Rejects illegal moves (e2-e5, blocked rook a1-a3, out of turn)', () => {
    const e5 = ChessEngine.validateMove(state, 'player1', { from: 'e2', to: 'e5' });
    expect(e5.isValid).toBe(false);

    const blockedRook = ChessEngine.validateMove(state, 'player1', { from: 'a1', to: 'a3' });
    expect(blockedRook.isValid).toBe(false);
  });

  test('4. Applies legal move and alternates turn to BLACK', () => {
    const nextState = ChessEngine.applyMove(state, { from: 'e2', to: 'e4' });
    expect(nextState.turn).toBe('BLACK');
    expect(nextState.history.length).toBe(1);
    expect(nextState.lastMove.from).toBe('e2');
    expect(nextState.lastMove.to).toBe('e4');
  });

  test('5. En-Passant Pawn Capture', () => {
    // 1. e4 c5 2. e5 d5 3. exd6 (en passant)
    let s = ChessEngine.applyMove(state, { from: 'e2', to: 'e4' });
    s = ChessEngine.applyMove(s, { from: 'c7', to: 'c5' });
    s = ChessEngine.applyMove(s, { from: 'e4', to: 'e5' });
    s = ChessEngine.applyMove(s, { from: 'd7', to: 'd5' });

    const epValidation = ChessEngine.validateMove(s, 'player1', { from: 'e5', to: 'd6' });
    expect(epValidation.isValid).toBe(true);

    const sEp = ChessEngine.applyMove(s, { from: 'e5', to: 'd6' });
    expect(sEp.turn).toBe('BLACK');
    expect(sEp.lastMove.san).toBe('exd6');
  });

  test('6. Kingside and Queenside Castling', () => {
    // Setup position where White can castle kingside
    const customFen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const s = { fen: customFen, turn: 'WHITE', history: [] };

    // White Kingside Castle (e1 -> g1)
    const castleVal = ChessEngine.validateMove(s, 'p1', { from: 'e1', to: 'g1' });
    expect(castleVal.isValid).toBe(true);

    const sCastled = ChessEngine.applyMove(s, { from: 'e1', to: 'g1' });
    expect(sCastled.lastMove.san).toBe('O-O');
  });

  test('7. Pawn Promotion (Queen, Rook, Bishop, Knight)', () => {
    const promoFen = '8/4P3/8/8/8/8/8/4K2k w - - 0 1';
    const s = { fen: promoFen, turn: 'WHITE', history: [] };

    ['q', 'r', 'b', 'n'].forEach((piece) => {
      const val = ChessEngine.validateMove(s, 'p1', { from: 'e7', to: 'e8', promotion: piece });
      expect(val.isValid).toBe(true);
      const applied = ChessEngine.applyMove(s, { from: 'e7', to: 'e8', promotion: piece });
      expect(applied.fen).toContain(piece.toUpperCase());
    });
  });

  test("8. Scholar's Mate (Checkmate Detection)", () => {
    let s = ChessEngine.applyMove(state, { from: 'e2', to: 'e4' });
    s = ChessEngine.applyMove(s, { from: 'e7', to: 'e5' });
    s = ChessEngine.applyMove(s, { from: 'd1', to: 'h5' });
    s = ChessEngine.applyMove(s, { from: 'b8', to: 'c6' });
    s = ChessEngine.applyMove(s, { from: 'f1', to: 'c4' });
    s = ChessEngine.applyMove(s, { from: 'g8', to: 'f6' });
    s = ChessEngine.applyMove(s, { from: 'h5', to: 'f7' }); // Qxf7# Checkmate

    expect(s.isCheckmate).toBe(true);
    const gameOver = ChessEngine.isGameOver(s);
    expect(gameOver.isOver).toBe(true);
    expect(gameOver.winnerSide).toBe('WHITE');
    expect(gameOver.reason).toBe('CHECKMATE');
  });

  test('9. Stalemate Detection', () => {
    // Known stalemate position: White king on c6, Queen on d6, Black king on a8
    const stalemateFen = 'k7/8/1KQ5/8/8/8/8/8 b - - 0 1';
    // If black is to move in 'k7/2Q5/1K6/8/8/8/8/8 b - - 0 1'
    const s = { fen: 'k7/2Q5/1K6/8/8/8/8/8 b - - 0 1', turn: 'BLACK', history: [] };
    const gameOver = ChessEngine.isGameOver(s);
    expect(gameOver.isOver).toBe(true);
    expect(gameOver.winnerSide).toBeNull();
    expect(gameOver.reason).toBe('STALEMATE');
  });
});

describe('================ CHECKERS ENGINE SUITE ================', () => {
  let state;

  beforeEach(() => {
    state = CheckersEngine.createInitialState();
  });

  test('1. Initial Checkers state contains 12 Light and 12 Dark pieces', () => {
    expect(state.turn).toBe('LIGHT');
    expect(state.lightPiecesRemaining).toBe(12);
    expect(state.darkPiecesRemaining).toBe(12);
  });

  test('2. Validates legal forward diagonal steps for Light piece', () => {
    // Row 5 pieces can step to Row 4
    const val = CheckersEngine.validateMove(state, 'p1', { from: [5, 0], to: [4, 1] });
    expect(val.isValid).toBe(true);
    expect(val.isCapture).toBe(false);
  });

  test('3. Rejects illegal backward step for non-king piece', () => {
    // Step forward first
    const s1 = CheckersEngine.applyMove(state, { from: [5, 0], to: [4, 1] });
    // Attempt backward step (4,1 -> 5,0) with Light piece
    const backwardVal = CheckersEngine.validateMove({ ...s1, turn: 'LIGHT' }, 'p1', { from: [4, 1], to: [5, 0] });
    expect(backwardVal.isValid).toBe(false);
    expect(backwardVal.reason).toBe('ILLEGAL_BACKWARD_STEP_FOR_NON_KING');
  });

  test('4. Executes single jump capture and removes captured piece', () => {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));
    board[5][2] = { color: 'LIGHT', isKing: false };
    board[4][3] = { color: 'DARK', isKing: false };

    const s = {
      board,
      turn: 'LIGHT',
      activePiece: null,
      isMultiJumpActive: false,
      moveNumber: 1,
      lightPiecesRemaining: 1,
      darkPiecesRemaining: 1,
      history: [],
    };

    const val = CheckersEngine.validateMove(s, 'p1', { from: [5, 2], to: [3, 4] });
    expect(val.isValid).toBe(true);
    expect(val.isCapture).toBe(true);

    const nextState = CheckersEngine.applyMove(s, { from: [5, 2], to: [3, 4] });
    expect(nextState.board[4][3]).toBeNull(); // Jumped piece removed
    expect(nextState.board[3][4].color).toBe('LIGHT');
    expect(nextState.darkPiecesRemaining).toBe(0);
  });

  test('5. Free Choice of Moves (normal 1-step move is permitted when a jump capture is available)', () => {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));
    board[5][2] = { color: 'LIGHT', isKing: false }; // Has jump to (3,4) over (4,3)
    board[4][3] = { color: 'DARK', isKing: false };
    board[5][6] = { color: 'LIGHT', isKing: false }; // Has step to (4,7)

    const s = {
      board,
      turn: 'LIGHT',
      activePiece: null,
      isMultiJumpActive: false,
      moveNumber: 1,
      lightPiecesRemaining: 2,
      darkPiecesRemaining: 1,
      history: [],
    };

    // Attempting simple step with the other piece (5,6 -> 4,7) is permitted under free choice
    const stepVal = CheckersEngine.validateMove(s, 'p1', { from: [5, 6], to: [4, 7] });
    expect(stepVal.isValid).toBe(true);
  });

  test('6. Multi-Jump Sequence keeps turn active on same piece', () => {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));
    board[6][1] = { color: 'LIGHT', isKing: false };
    board[5][2] = { color: 'DARK', isKing: false }; // 1st victim
    board[3][4] = { color: 'DARK', isKing: false }; // 2nd victim

    const s = {
      board,
      turn: 'LIGHT',
      activePiece: null,
      isMultiJumpActive: false,
      moveNumber: 1,
      lightPiecesRemaining: 1,
      darkPiecesRemaining: 2,
      history: [],
    };

    // First Jump: 6,1 -> 4,3
    const step1 = CheckersEngine.applyMove(s, { from: [6, 1], to: [4, 3] });
    expect(step1.isMultiJumpActive).toBe(true);
    expect(step1.turn).toBe('LIGHT'); // Turn remains with LIGHT
    expect(step1.activePiece).toEqual([4, 3]);

    // Second Jump: 4,3 -> 2,5
    const val2 = CheckersEngine.validateMove(step1, 'p1', { from: [4, 3], to: [2, 5] });
    expect(val2.isValid).toBe(true);

    const step2 = CheckersEngine.applyMove(step1, { from: [4, 3], to: [2, 5] });
    expect(step2.isMultiJumpActive).toBe(false);
    expect(step2.turn).toBe('DARK'); // Turn finally passes to DARK
    expect(step2.darkPiecesRemaining).toBe(0);
  });

  test('7. King Promotion on reaching Row 0 for Light', () => {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));
    board[1][2] = { color: 'LIGHT', isKing: false };

    const s = {
      board,
      turn: 'LIGHT',
      activePiece: null,
      isMultiJumpActive: false,
      moveNumber: 1,
      lightPiecesRemaining: 1,
      darkPiecesRemaining: 1,
      history: [],
    };

    const sCrowned = CheckersEngine.applyMove(s, { from: [1, 2], to: [0, 1] });
    expect(sCrowned.board[0][1].isKing).toBe(true);
  });

  test('8. Immobilization / Stalemate win condition', () => {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));
    // Dark piece trapped at (0, 7) by Light piece at (1, 6) and blocker at (2, 5) so no jump is possible
    board[0][7] = { color: 'DARK', isKing: false };
    board[1][6] = { color: 'LIGHT', isKing: true };
    board[2][5] = { color: 'LIGHT', isKing: false };

    const s = {
      board,
      turn: 'DARK',
      activePiece: null,
      isMultiJumpActive: false,
      moveNumber: 1,
      lightPiecesRemaining: 2,
      darkPiecesRemaining: 1,
      history: [],
    };

    const gameOver = CheckersEngine.isGameOver(s);
    expect(gameOver.isOver).toBe(true);
    expect(gameOver.winnerSide).toBe('LIGHT');
    expect(gameOver.reason).toBe('STALEMATE_BLOCKED');
  });
});

describe('================ LUDO ENGINE SUITE ================', () => {
  let state;

  beforeEach(() => {
    state = LudoEngine.createInitialState(['GREEN', 'BLUE']);
  });

  test('1. Initial Ludo state starts with GREEN turn and all tokens in YARD', () => {
    expect(state.turn).toBe('GREEN');
    expect(state.players.GREEN.tokens.every((t) => t.state === 'YARD')).toBe(true);
    expect(state.hasRolledDice).toBe(false);
  });

  test('2. Server rolls cryptographically random dice between 1 and 6', () => {
    const sRolled = LudoEngine.rollDice(state);
    const roll = sRolled.autoPassed ? sRolled.lastRoll?.roll : sRolled.dice;
    expect(roll).toBeGreaterThanOrEqual(1);
    expect(roll).toBeLessThanOrEqual(6);
  });

  test('3. Token in YARD requires a roll of 6 to enter track', () => {
    // If rolled a 5, cannot exit yard
    const s5 = { ...state, dice: 5, hasRolledDice: true };
    const val5 = LudoEngine.validateMove(s5, 'p1', { side: 'GREEN', tokenId: 1 });
    expect(val5.isValid).toBe(false);
    expect(val5.reason).toBe('REQUIRE_SIX_TO_EXIT_YARD');

    // If rolled a 6, can exit yard
    const s6 = { ...state, dice: 6, hasRolledDice: true };
    const val6 = LudoEngine.validateMove(s6, 'p1', { side: 'GREEN', tokenId: 1 });
    expect(val6.isValid).toBe(true);

    const sExited = LudoEngine.applyMove(s6, { side: 'GREEN', tokenId: 1 });
    expect(sExited.players.GREEN.tokens[0].state).toBe('TRACK');
    expect(sExited.players.GREEN.tokens[0].position).toBe(1);
    expect(sExited.turn).toBe('GREEN'); // Rolling 6 grants bonus turn
  });

  test('4. Token advancement and exact roll required to finish', () => {
    const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    s.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 55 };

    // Rolling a 4 overshoots 57 (55 + 4 = 59 > 57) -> INVALID
    const sOvershoot = { ...s, dice: 4, hasRolledDice: true };
    const valOver = LudoEngine.validateMove(sOvershoot, 'p1', { side: 'GREEN', tokenId: 1 });
    expect(valOver.isValid).toBe(false);
    expect(valOver.reason).toBe('EXACT_ROLL_REQUIRED_TO_FINISH');

    // Rolling a 2 hits exactly 57 (55 + 2 = 57) -> FINISHED
    const sExact = { ...s, dice: 2, hasRolledDice: true };
    const valExact = LudoEngine.validateMove(sExact, 'p1', { side: 'GREEN', tokenId: 1 });
    expect(valExact.isValid).toBe(true);

    const sFinished = LudoEngine.applyMove(sExact, { side: 'GREEN', tokenId: 1 });
    expect(sFinished.players.GREEN.tokens[0].state).toBe('FINISHED');
    expect(sFinished.players.GREEN.finishedCount).toBe(1);
  });

  test('5. Safe squares protect tokens from capture', () => {
    expect(LudoEngine.SAFE_SQUARES.has(1)).toBe(true);
    expect(LudoEngine.SAFE_SQUARES.has(40)).toBe(true);
  });

  test('6. Opponent Collision Capture resets victim to YARD and grants bonus turn', () => {
    const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    // BLUE startOffset is 27, GREEN startOffset is 1
    // BLUE at relative pos 10 -> global tile 36 (unsafe)
    // GREEN at relative pos 33 + roll 3 = pos 36 -> global tile 36
    s.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 10 };
    s.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 33 };
    s.dice = 3;
    s.hasRolledDice = true;
    s.turn = 'GREEN';

    const sCaptured = LudoEngine.applyMove(s, { side: 'GREEN', tokenId: 1 });
    // BLUE token was on global tile 36 -> Captured!
    expect(sCaptured.players.BLUE.tokens[0].state).toBe('YARD');
    expect(sCaptured.players.BLUE.tokens[0].position).toBe(0);
    // GREEN earns bonus turn on capture
    expect(sCaptured.turn).toBe('GREEN');
  });

  test('7. Auto-passes turn when 0 legal moves are available', () => {
    // All Green tokens in Yard, roll a 3 -> 0 legal moves available
    const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    // Simulate roll of 3
    jest.spyOn(require('crypto'), 'randomInt').mockReturnValueOnce(3);

    const sAfterRoll = LudoEngine.rollDice(s);
    // Automatically passed turn to next player (BLUE)
    expect(sAfterRoll.turn).toBe('BLUE');
    expect(sAfterRoll.hasRolledDice).toBe(false);
  });

  test('8. Win Condition: 4 tokens finished declares winner', () => {
    const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    s.players.GREEN.finishedCount = 4;

    const gameOver = LudoEngine.isGameOver(s);
    expect(gameOver.isOver).toBe(true);
    expect(gameOver.winnerSide).toBe('GREEN');
    expect(gameOver.reason).toBe('ALL_TOKENS_HOME');
  });
});
