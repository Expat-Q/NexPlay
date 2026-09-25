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

  test('2. Server rolls two cryptographically random dice between 1 and 6', () => {
    const sRolled = LudoEngine.rollDice(state);
    const roll = sRolled.lastRoll.roll;
    expect(Array.isArray(roll)).toBe(true);
    expect(roll).toHaveLength(2);
    roll.forEach((d) => {
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(6);
    });
  });

  test('3. Token in YARD requires a roll of 6 to enter track', () => {
    // If rolled a 5, cannot exit yard
    const s5 = { ...state, dice: [5, 5], remainingDice: [5, 5], hasRolledDice: true };
    const val5 = LudoEngine.validateMove(s5, 'p1', { side: 'GREEN', tokenId: 1 });
    expect(val5.isValid).toBe(false);
    expect(val5.reason).toBe('REQUIRE_SIX_TO_EXIT_YARD');

    // If rolled a 6, can exit yard
    const s6 = { ...state, dice: [6, 5], remainingDice: [6, 5], hasRolledDice: true };
    const val6 = LudoEngine.validateMove(s6, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 6 });
    expect(val6.isValid).toBe(true);

    const sExited = LudoEngine.applyMove(s6, { side: 'GREEN', tokenId: 1, dieValue: 6 });
    expect(sExited.players.GREEN.tokens[0].state).toBe('TRACK');
    expect(sExited.players.GREEN.tokens[0].position).toBe(1);
    expect(sExited.turn).toBe('GREEN'); // The unspent 5 keeps the turn with GREEN
  });

  test('4. Token advancement and exact roll required to finish', () => {
    const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    s.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 55 };

    // Rolling a 4 overshoots 57 (55 + 4 = 59 > 57) -> INVALID
    const sOvershoot = { ...s, dice: [4, 4], remainingDice: [4, 4], hasRolledDice: true };
    const valOver = LudoEngine.validateMove(sOvershoot, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 4 });
    expect(valOver.isValid).toBe(false);
    expect(valOver.reason).toBe('EXACT_ROLL_REQUIRED_TO_FINISH');

    // Rolling a 2 hits exactly 57 (55 + 2 = 57) -> FINISHED
    const sExact = { ...s, dice: [2, 2], remainingDice: [2, 2], hasRolledDice: true };
    const valExact = LudoEngine.validateMove(sExact, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 2 });
    expect(valExact.isValid).toBe(true);

    const sFinished = LudoEngine.applyMove(sExact, { side: 'GREEN', tokenId: 1, dieValue: 2 });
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
    // The 5 is already spent, so this move completes the turn and the only thing that
    // can keep it with GREEN is the capture bonus.
    s.dice = [3, 5];
    s.remainingDice = [3];
    s.hasRolledDice = true;
    s.turn = 'GREEN';

    const sCaptured = LudoEngine.applyMove(s, { side: 'GREEN', tokenId: 1, dieValue: 3 });
    // BLUE token was on global tile 36 -> Captured!
    expect(sCaptured.players.BLUE.tokens[0].state).toBe('YARD');
    expect(sCaptured.players.BLUE.tokens[0].position).toBe(0);
    expect(sCaptured.lastMove.didCapture).toBe(true);
    // GREEN earns bonus turn on capture
    expect(sCaptured.lastMove.earnedExtraTurn).toBe(true);
    expect(sCaptured.turn).toBe('GREEN');
  });

  test('7. Auto-passes turn when 0 legal moves are available', () => {
    // All tokens in the yard and neither die is a 6 -> 0 legal moves available
    const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);

    const sAfterRoll = LudoEngine.rollDice(s, 'GREEN', [3, 5]);
    // Automatically passed turn to next player (BLUE)
    expect(sAfterRoll.autoPassed).toBe(true);
    expect(sAfterRoll.turn).toBe('BLUE');
    expect(sAfterRoll.hasRolledDice).toBe(false);
    expect(sAfterRoll.remainingDice).toEqual([]);
  });

  test('8. Win Condition: a paired duellist must bring BOTH quadrants home', () => {
    // A 1v1 is played on all four quadrants: GREEN drives GREEN+RED, BLUE drives
    // BLUE+YELLOW. Half the tokens home is not a win.
    const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    s.players.GREEN.finishedCount = 4;
    expect(LudoEngine.isGameOver(s)).toBeNull();

    s.players.RED.finishedCount = 4;
    const gameOver = LudoEngine.isGameOver(s);
    expect(gameOver.isOver).toBe(true);
    expect(gameOver.winnerSide).toBe('GREEN');
    expect(gameOver.reason).toBe('ALL_TOKENS_HOME');
  });

  test('8b. Win Condition: a 4-player seat wins on its own 4 tokens', () => {
    const s = LudoEngine.createInitialState(['BLUE', 'RED', 'GREEN', 'YELLOW']);
    s.players.GREEN.finishedCount = 4;

    const gameOver = LudoEngine.isGameOver(s);
    expect(gameOver.isOver).toBe(true);
    expect(gameOver.winnerSide).toBe('GREEN');
  });

  test('9. Three consecutive doubles forfeits the turn', () => {
    // The doubles counter has to survive the individual moves inside a turn, otherwise
    // a player with legal moves for both dice resets to zero every turn and the penalty
    // is unreachable -- unlimited consecutive doubles with no brake.
    let s = LudoEngine.createInitialState(['BLUE', 'RED']);

    for (let round = 1; round <= 2; round++) {
      s = LudoEngine.rollDice(s, 'BLUE', [6, 6]);
      expect(s.consecutiveDoubles).toBe(round);
      expect(s.turn).toBe('BLUE');
      s = LudoEngine.applyMove(s, { side: 'BLUE', tokenId: round * 2 - 1, dieValue: 6 });
      s = LudoEngine.applyMove(s, { side: 'BLUE', tokenId: round * 2, dieValue: 6 });
      // Doubles grant a bonus turn, and the streak must carry into it.
      expect(s.turn).toBe('BLUE');
      expect(s.consecutiveDoubles).toBe(round);
    }

    s = LudoEngine.rollDice(s, 'BLUE', [6, 6]);
    expect(s.lastRoll.penalty).toBe('THREE_DOUBLES_PENALTY');
    expect(s.turn).toBe('RED');
    expect(s.consecutiveDoubles).toBe(0);
  });

  test('10. A non-doubles bonus turn does not preserve a doubles streak', () => {
    let s = LudoEngine.createInitialState(['BLUE', 'RED']);
    s = LudoEngine.rollDice(s, 'BLUE', [6, 6]);
    expect(s.consecutiveDoubles).toBe(1);
    s = LudoEngine.applyMove(s, { side: 'BLUE', tokenId: 1, dieValue: 6 });
    s = LudoEngine.applyMove(s, { side: 'BLUE', tokenId: 2, dieValue: 6 });

    // A capture-driven bonus turn is not a doubles streak.
    s = LudoEngine.rollDice(s, 'BLUE', [3, 5]);
    expect(s.consecutiveDoubles).toBe(0);
  });

  // GREEN's start offset is 1, so a GREEN relative position equals its global tile --
  // which keeps the blockade arithmetic below readable. BLUE's offset is 27, so BLUE
  // relative 10 sits on global tile 36 (= GREEN relative 36), and RED's offset is 40,
  // so RED relative 49 also sits on global tile 36.
  test('11. A blockade cannot be landed on or passed over', () => {
    const build = (blueTokenCount) => {
      const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);
      for (let i = 0; i < blueTokenCount; i++) {
        s.players.BLUE.tokens[i] = { id: i + 1, state: 'TRACK', position: 10 };
      }
      s.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 33 };
      s.dice = [3, 3];
      s.remainingDice = [3, 3];
      s.hasRolledDice = true;
      s.turn = 'GREEN';
      return s;
    };

    // One opposing token is not a blockade -- it is a capture target.
    const single = LudoEngine.validateMove(build(1), 'p1', { side: 'GREEN', tokenId: 1, dieValue: 3 });
    expect(single.isValid).toBe(true);

    // Two makes it a blockade: landing exactly on it (33 + 3 = 36) is refused.
    const onto = LudoEngine.validateMove(build(2), 'p1', { side: 'GREEN', tokenId: 1, dieValue: 3 });
    expect(onto.isValid).toBe(false);
    expect(onto.reason).toBe('BLOCKED_BY_OPPONENT_BLOCKADE');

    // And so is jumping straight over it (33 + 5 = 38 crosses tile 36).
    const over = build(2);
    over.dice = [5, 5];
    over.remainingDice = [5, 5];
    const past = LudoEngine.validateMove(over, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 5 });
    expect(past.isValid).toBe(false);
    expect(past.reason).toBe('BLOCKED_BY_OPPONENT_BLOCKADE');

    // Stopping short of it is fine.
    const shortOf = build(2);
    shortOf.dice = [2, 2];
    shortOf.remainingDice = [2, 2];
    expect(LudoEngine.validateMove(shortOf, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 2 }).isValid).toBe(true);
  });

  test('11b. A team passes its own blockade freely', () => {
    // GREEN and RED are partners in a 1v1, so a RED pair is GREEN's own blockade.
    const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    s.players.RED.tokens[0] = { id: 1, state: 'TRACK', position: 49 }; // global 36
    s.players.RED.tokens[1] = { id: 2, state: 'TRACK', position: 49 }; // global 36
    s.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 33 };
    s.dice = [5, 5];
    s.remainingDice = [5, 5];
    s.hasRolledDice = true;
    s.turn = 'GREEN';

    expect(LudoEngine.validateMove(s, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 5 }).isValid).toBe(true);
  });

  test('11c. A blockade on the start tile pins tokens in the yard', () => {
    const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    // BLUE relative 27 == global tile 1 == GREEN's start tile.
    s.players.BLUE.tokens[0] = { id: 1, state: 'TRACK', position: 27 };
    s.players.BLUE.tokens[1] = { id: 2, state: 'TRACK', position: 27 };
    s.dice = [6, 6];
    s.remainingDice = [6, 6];
    s.hasRolledDice = true;
    s.turn = 'GREEN';

    const val = LudoEngine.validateMove(s, 'p1', { side: 'GREEN', tokenId: 1, dieValue: 6 });
    expect(val.isValid).toBe(false);
    expect(val.reason).toBe('BLOCKED_BY_OPPONENT_BLOCKADE');

    // getAvailableMoves must agree, otherwise auto-pass would strand the player on a
    // turn the validator refuses to let them play.
    const greenMoves = LudoEngine.getAvailableMoves(s, 'GREEN').filter((m) => m.side === 'GREEN');
    expect(greenMoves).toHaveLength(0);
  });

  test('12. An omitted dieValue is rejected when either die is playable', () => {
    const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    s.players.GREEN.tokens[0] = { id: 1, state: 'TRACK', position: 10 };
    s.dice = [3, 5];
    s.remainingDice = [3, 5];
    s.hasRolledDice = true;

    // Both dice are legal here. Picking one for the player used to silently spend the
    // first match and throw away a real choice.
    const ambiguous = LudoEngine.validateMove(s, 'p1', { side: 'GREEN', tokenId: 1 });
    expect(ambiguous.isValid).toBe(false);
    expect(ambiguous.reason).toBe('DIE_VALUE_REQUIRED');

    // With only one legal die there is nothing to choose, so it still resolves.
    const forced = { ...s, dice: [2, 4], remainingDice: [2, 4] };
    forced.players = { ...s.players, GREEN: { ...s.players.GREEN, tokens: [{ id: 1, state: 'TRACK', position: 55 }] } };
    const unambiguous = LudoEngine.validateMove(forced, 'p1', { side: 'GREEN', tokenId: 1 });
    expect(unambiguous.isValid).toBe(true);
    expect(unambiguous.dieValue).toBe(2);
  });

  test('13. A player cannot move their opponent\'s quadrant', () => {
    const s = LudoEngine.createInitialState(['GREEN', 'BLUE']);
    s.players.RED.tokens[0] = { id: 1, state: 'TRACK', position: 10 };
    s.dice = [3, 5];
    s.remainingDice = [3, 5];
    s.hasRolledDice = true;
    s.turn = 'GREEN';

    const move = { side: 'RED', tokenId: 1, dieValue: 3 };

    // RED belongs to the active turn, so the turn check alone lets this through.
    expect(LudoEngine.validateMove(s, 'p1', move).isValid).toBe(true);
    // GREEN drives RED, so GREEN may play it.
    expect(LudoEngine.validateMove(s, 'p1', move, 'GREEN').isValid).toBe(true);
    // BLUE may not, even though it is RED's team's turn.
    const stolen = LudoEngine.validateMove(s, 'p1', move, 'BLUE');
    expect(stolen.isValid).toBe(false);
    expect(stolen.reason).toBe('NOT_YOUR_TOKEN');
  });
});
