const { Chess } = require('chess.js');
const GameEngineInterface = require('../core/GameEngineInterface');

/**
 * Authoritative Canonical FIDE Chess Engine
 * 
 * Ruleset:
 * 1. 8x8 Board (64 squares), 16 pieces per player:
 *    - 1 King, 1 Queen, 2 Rooks, 2 Bishops, 2 Knights, 8 Pawns.
 * 2. Piece Movements:
 *    - King: 1 square in any direction. Cannot move into check or adjacent to enemy King.
 *    - Queen: Any number of unobstructed squares horizontally, vertically, or diagonally.
 *    - Rook: Any number of unobstructed squares horizontally or vertically.
 *    - Bishop: Any number of unobstructed squares diagonally (stays on single square color).
 *    - Knight: L-shaped (2 squares in one direction, 1 square perpendicular). Can jump over pieces.
 *    - Pawn: 1 square forward (or 2 squares forward from starting rank if both squares are empty).
 *      Captures 1 square diagonally forward.
 * 3. Special Rules:
 *    - Castling (Kingside O-O, Queenside O-O-O): King and Rook must not have moved; intervening squares empty;
 *      King cannot castle out of check, through check, or into check.
 *    - En Passant: Immediate next-turn capture of an opponent pawn that advanced 2 squares past the player's pawn.
 *    - Pawn Promotion: Mandatory promotion upon reaching 8th rank (White) or 1st rank (Black) to Q, R, B, or N.
 * 4. Check & King Safety:
 *    - King in check must escape (move king, capture attacker, or block attack).
 *    - Absolute pins: Pieces pinned to the King cannot move in ways that expose the King to check.
 * 5. Game Over / Win Conditions:
 *    - Checkmate: King is in check with 0 legal escapes (Opponent wins).
 *    - Resignation: Player forfeits (Opponent wins).
 *    - Timeout: Player clock reaches zero (Opponent wins if sufficient material).
 * 6. Draw Conditions:
 *    - Stalemate: Player on turn is NOT in check but has NO legal moves.
 *    - Insufficient Material: K vs K, K+B vs K, K+N vs K, K+B vs K+B (same colored bishops).
 *    - Threefold Repetition: Exact same position, side to move, castling rights, and en passant 3 times.
 *    - Fifty-Move Rule: 50 full moves (100 half-moves) without a pawn move or capture.
 */
class ChessEngine extends GameEngineInterface {
  /**
   * Create initial canonical FEN state
   */
  createInitialState() {
    const chess = new Chess();
    return {
      fen: chess.fen(),
      turn: 'WHITE',
      moveNumber: 1,
      isCheck: false,
      isCheckmate: false,
      isDraw: false,
      drawReason: null,
      halfmoveClock: 0,
      fullmoveNumber: 1,
      history: [],
      moveHistory: [],
      isGameOver: false,
      winner: null,
      loser: null,
    };
  }

  /**
   * Validates if a proposed move is legal according to FIDE chess rules
   */
  validateMove(state, playerId, move) {
    if (!state || !state.fen) {
      return { isValid: false, reason: 'INVALID_GAME_STATE' };
    }

    if (state.isGameOver) {
      return { isValid: false, reason: 'GAME_ALREADY_FINISHED' };
    }

    if (!move || !move.from || !move.to) {
      return { isValid: false, reason: 'INVALID_MOVE_PAYLOAD' };
    }

    const chess = new Chess(state.fen);

    // Verify turn side
    const currentTurn = chess.turn() === 'w' ? 'WHITE' : 'BLACK';
    if (state.turn && state.turn !== currentTurn) {
      return { isValid: false, reason: 'NOT_YOUR_TURN' };
    }

    try {
      // Validate promotion piece choice (q, r, b, n)
      const promotionPiece = move.promotion ? move.promotion.toLowerCase() : 'q';
      if (!['q', 'r', 'b', 'n'].includes(promotionPiece)) {
        return { isValid: false, reason: 'INVALID_PROMOTION_PIECE' };
      }

      const validMove = chess.move({
        from: move.from.toLowerCase(),
        to: move.to.toLowerCase(),
        promotion: promotionPiece,
      });

      if (!validMove) {
        return { isValid: false, reason: 'ILLEGAL_CHESS_MOVE' };
      }

      return { isValid: true, validMove };
    } catch (e) {
      return { isValid: false, reason: 'ILLEGAL_CHESS_MOVE' };
    }
  }

  /**
   * Applies a validated move and returns the updated state
   */
  applyMove(state, move) {
    let chess;
    if (state.moveHistory && state.moveHistory.length > 0) {
      chess = new Chess();
      state.moveHistory.forEach(m => chess.move(m));
    } else {
      chess = new Chess(state.fen);
    }
    const promotionPiece = move.promotion ? move.promotion.toLowerCase() : 'q';

    const appliedMove = chess.move({
      from: move.from.toLowerCase(),
      to: move.to.toLowerCase(),
      promotion: promotionPiece,
    });

    if (!appliedMove) {
      throw new Error('Cannot apply illegal chess move');
    }

    const isCheck = chess.isCheck ? chess.isCheck() : chess.in_check ? chess.in_check() : false;
    const isCheckmate = chess.isGameOver ? (chess.isGameOver() && chess.isCheckmate()) : chess.in_checkmate ? chess.in_checkmate() : false;
    
    // Draw conditions
    const isStalemate = chess.isStalemate ? chess.isStalemate() : chess.in_stalemate ? chess.in_stalemate() : false;
    const isThreefold = chess.isThreefoldRepetition ? chess.isThreefoldRepetition() : chess.in_threefold_repetition ? chess.in_threefold_repetition() : false;
    const isInsufficient = chess.isInsufficientMaterial ? chess.isInsufficientMaterial() : chess.insufficient_material ? chess.insufficient_material() : false;
    const isDraw = chess.isDraw ? chess.isDraw() : chess.in_draw ? chess.in_draw() : (isStalemate || isThreefold || isInsufficient);

    let drawReason = null;
    if (isStalemate) drawReason = 'STALEMATE';
    else if (isThreefold) drawReason = 'THREEFOLD_REPETITION';
    else if (isInsufficient) drawReason = 'INSUFFICIENT_MATERIAL';
    else if (isDraw) drawReason = '50_MOVE_RULE';

    const newHistory = [
      ...(state.history || []),
      {
        from: appliedMove.from,
        to: appliedMove.to,
        piece: appliedMove.piece,
        color: appliedMove.color === 'w' ? 'WHITE' : 'BLACK',
        san: appliedMove.san,
        captured: appliedMove.captured || null,
        didCapture: !!appliedMove.captured,
        promotion: appliedMove.promotion || null,
        flags: appliedMove.flags,
        fen: chess.fen(),
        timestamp: Date.now(),
      },
    ];

    const nextTurn = chess.turn() === 'w' ? 'WHITE' : 'BLACK';

    let winner = null;
    let loser = null;
    let isGameOver = false;

    if (isCheckmate) {
      isGameOver = true;
      // If current turn player is checkmated, the opponent delivered checkmate and wins
      winner = nextTurn === 'WHITE' ? 'BLACK' : 'WHITE';
      loser = nextTurn;
    } else if (isDraw) {
      isGameOver = true;
      winner = null;
      loser = null;
    }

    return {
      fen: chess.fen(),
      turn: nextTurn,
      moveNumber: Math.floor(newHistory.length / 2) + 1,
      isCheck,
      isCheckmate,
      isDraw,
      drawReason,
      isGameOver,
      winner,
      loser,
      history: newHistory,
      moveHistory: [...(state.moveHistory || []), appliedMove.san],
      lastMove: {
        from: appliedMove.from,
        to: appliedMove.to,
        piece: appliedMove.piece,
        san: appliedMove.san,
        captured: appliedMove.captured || null,
        didCapture: !!appliedMove.captured,
        promotion: appliedMove.promotion || null,
        flags: appliedMove.flags,
      },
    };
  }

  /**
   * Get all legal moves in current state
   */
  getAvailableMoves(state, playerId = null) {
    if (!state || !state.fen) return [];
    const chess = new Chess(state.fen);
    return chess.moves({ verbose: true });
  }

  /**
   * Evaluates if game is over and determines winner
   */
  isGameOver(state) {
    if (!state || !state.fen) return null;
    let chess;
    if (state.moveHistory && state.moveHistory.length > 0) {
      chess = new Chess();
      state.moveHistory.forEach(m => chess.move(m));
    } else {
      chess = new Chess(state.fen);
    }

    const isCheckmate = chess.isGameOver ? (chess.isGameOver() && chess.isCheckmate()) : chess.in_checkmate ? chess.in_checkmate() : false;
    const isStalemate = chess.isStalemate ? chess.isStalemate() : chess.in_stalemate ? chess.in_stalemate() : false;
    const isThreefold = chess.isThreefoldRepetition ? chess.isThreefoldRepetition() : chess.in_threefold_repetition ? chess.in_threefold_repetition() : false;
    const isInsufficient = chess.isInsufficientMaterial ? chess.isInsufficientMaterial() : chess.insufficient_material ? chess.insufficient_material() : false;
    const isDraw = chess.isDraw ? chess.isDraw() : chess.in_draw ? chess.in_draw() : (isStalemate || isThreefold || isInsufficient);

    if (isCheckmate) {
      const winnerSide = chess.turn() === 'w' ? 'BLACK' : 'WHITE';
      return { isOver: true, winnerSide, reason: 'CHECKMATE' };
    }

    if (isStalemate) {
      return { isOver: true, winnerSide: null, reason: 'STALEMATE' };
    }

    if (isThreefold) {
      return { isOver: true, winnerSide: null, reason: 'THREEFOLD_REPETITION' };
    }

    if (isInsufficient) {
      return { isOver: true, winnerSide: null, reason: 'INSUFFICIENT_MATERIAL' };
    }

    if (isDraw) {
      return { isOver: true, winnerSide: null, reason: '50_MOVE_RULE' };
    }

    return null;
  }
}

module.exports = new ChessEngine();
