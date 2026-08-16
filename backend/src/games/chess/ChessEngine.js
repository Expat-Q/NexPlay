const { Chess } = require('chess.js');
const GameEngineInterface = require('../core/GameEngineInterface');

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
      history: [],
    };
  }

  /**
   * Validates if a proposed move is legal according to FIDE chess rules
   * @param {Object} state
   * @param {string} playerId
   * @param {Object} move - { from: 'e2', to: 'e4', promotion: 'q' }
   */
  validateMove(state, playerId, move) {
    if (!state || !state.fen) {
      return { isValid: false, reason: 'INVALID_GAME_STATE' };
    }

    if (!move || !move.from || !move.to) {
      return { isValid: false, reason: 'INVALID_MOVE_PAYLOAD' };
    }

    const chess = new Chess(state.fen);

    // Verify turn side
    const currentTurn = chess.turn() === 'w' ? 'WHITE' : 'BLACK';
    if (state.turn && state.turn !== currentTurn) {
      return { isValid: false, reason: 'TURN_MISMATCH' };
    }

    try {
      // Validate promotion piece choice (q, r, b, n)
      const promotionPiece = move.promotion ? move.promotion.toLowerCase() : 'q';
      if (!['q', 'r', 'b', 'n'].includes(promotionPiece)) {
        return { isValid: false, reason: 'INVALID_PROMOTION_PIECE' };
      }

      const validMove = chess.move({
        from: move.from,
        to: move.to,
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
    const chess = new Chess(state.fen);
    const promotionPiece = move.promotion ? move.promotion.toLowerCase() : 'q';

    const appliedMove = chess.move({
      from: move.from,
      to: move.to,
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

    const newHistory = [...(state.history || []), {
      from: appliedMove.from,
      to: appliedMove.to,
      piece: appliedMove.piece,
      color: appliedMove.color === 'w' ? 'WHITE' : 'BLACK',
      san: appliedMove.san,
      captured: appliedMove.captured || null,
      flags: appliedMove.flags,
      timestamp: Date.now(),
    }];

    return {
      fen: chess.fen(),
      turn: chess.turn() === 'w' ? 'WHITE' : 'BLACK',
      moveNumber: Math.floor(newHistory.length / 2) + 1,
      isCheck,
      isCheckmate,
      isDraw,
      drawReason,
      history: newHistory,
      lastMove: {
        from: appliedMove.from,
        to: appliedMove.to,
        piece: appliedMove.piece,
        san: appliedMove.san,
        captured: appliedMove.captured || null,
      },
    };
  }

  /**
   * Get all legal moves in current state
   */
  getAvailableMoves(state, playerId) {
    if (!state || !state.fen) return [];
    const chess = new Chess(state.fen);
    return chess.moves({ verbose: true });
  }

  /**
   * Evaluates if game is over and determines winner
   */
  isGameOver(state) {
    if (!state || !state.fen) return null;
    const chess = new Chess(state.fen);

    const isCheckmate = chess.isGameOver ? (chess.isGameOver() && chess.isCheckmate()) : chess.in_checkmate ? chess.in_checkmate() : false;
    const isStalemate = chess.isStalemate ? chess.isStalemate() : chess.in_stalemate ? chess.in_stalemate() : false;
    const isThreefold = chess.isThreefoldRepetition ? chess.isThreefoldRepetition() : chess.in_threefold_repetition ? chess.in_threefold_repetition() : false;
    const isInsufficient = chess.isInsufficientMaterial ? chess.isInsufficientMaterial() : chess.insufficient_material ? chess.insufficient_material() : false;
    const isDraw = chess.isDraw ? chess.isDraw() : chess.in_draw ? chess.in_draw() : (isStalemate || isThreefold || isInsufficient);

    if (isCheckmate) {
      // If the current turn player is in checkmate, the OPPONENT delivered it and wins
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
      return { isOver: true, winnerSide: null, reason: 'DRAW' };
    }

    return null;
  }
}

module.exports = new ChessEngine();

