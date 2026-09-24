const GameEngineInterface = require('../core/GameEngineInterface');

/**
 * Checkers (Draughts) Engine
 * 
 * Ruleset:
 * 1. 8x8 Board on dark squares ((r + c) % 2 === 1). 12 Light pieces vs 12 Dark pieces.
 * 2. Normal pieces move 1 step diagonally forward (Light: -1 row, Dark: +1 row).
 * 3. Normal pieces capture 2 steps diagonally forward jumping over an adjacent enemy piece onto an empty dark square.
 * 4. Free Choice of Moves: Players are FREE to choose between regular steps or captures (Mandatory capture removed as requested).
 * 5. Multiple Jump (Chain Capture): After making a jump, if the same piece has another jump available from its new square,
 *    the player can continue making consecutive jumps with that piece.
 * 6. King Promotion: When a normal piece reaches the opponent's back rank (row 0 for Light, row 7 for Dark), it is crowned as a King.
 * 7. King Movement & Captures: Kings move 1 step diagonally in all 4 directions and jump/capture 2 steps in all 4 directions.
 * 8. Win Condition 1: Elimination of all opponent pieces.
 * 9. Win Condition 2: Blocking / Immobilization (if the player whose turn it is has NO legal moves, they lose).
 * 10. Draw Condition: 40-Move Rule (80 half-moves without a capture), or mutual draw agreement.
 */
class CheckersEngine extends GameEngineInterface {
  createInitialState() {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));

    // Dark pieces on top 3 rows (rows 0, 1, 2)
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) {
          board[r][c] = { color: 'DARK', isKing: false };
        }
      }
    }

    // Light pieces on bottom 3 rows (rows 5, 6, 7)
    for (let r = 5; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) {
          board[r][c] = { color: 'LIGHT', isKing: false };
        }
      }
    }

    return {
      board,
      turn: 'LIGHT', // LIGHT goes first
      activePiece: null, // [r, c] when in a multi-jump sequence
      isMultiJumpActive: false,
      moveNumber: 1,
      movesWithoutCapture: 0,
      lightPiecesRemaining: 12,
      darkPiecesRemaining: 12,
      capturedLight: 0,
      capturedDark: 0,
      history: [],
      isGameOver: false,
      winner: null,
      loser: null,
      drawReason: null,
    };
  }

  /**
   * Get all legal jump captures for a specific piece at [r, c]
   */
  getLegalCapturesForPiece(board, r, c) {
    const piece = board[r]?.[c];
    if (!piece) return [];

    const captures = [];
    const directions = piece.isKing
      ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
      : piece.color === 'LIGHT'
      ? [[-1, -1], [-1, 1]]
      : [[1, -1], [1, 1]];

    for (const [dr, dc] of directions) {
      const midR = r + dr;
      const midC = c + dc;
      const destR = r + dr * 2;
      const destC = c + dc * 2;

      if (destR >= 0 && destR < 8 && destC >= 0 && destC < 8) {
        const jumpedPiece = board[midR]?.[midC];
        const destSquare = board[destR]?.[destC];

        if (jumpedPiece && jumpedPiece.color !== piece.color && destSquare === null) {
          captures.push({
            from: [r, c],
            to: [destR, destC],
            jumped: [midR, midC],
            isCapture: true,
          });
        }
      }
    }

    return captures;
  }

  /**
   * Get all legal captures available on the entire board for the specified color
   */
  getAllLegalCaptures(state, color) {
    const allCaptures = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = state.board[r][c];
        if (piece && piece.color === color) {
          const pieceCaptures = this.getLegalCapturesForPiece(state.board, r, c);
          allCaptures.push(...pieceCaptures);
        }
      }
    }
    return allCaptures;
  }

  /**
   * Get all available legal moves for the current state (both steps and captures)
   */
  getAvailableMoves(state, color = null) {
    const activeColor = color || state.turn;

    // If locked in multi-jump, return captures for the active piece
    if (state.isMultiJumpActive && state.activePiece) {
      const [r, c] = state.activePiece;
      const jumps = this.getLegalCapturesForPiece(state.board, r, c);
      if (jumps.length > 0) return jumps;
    }

    const moves = [];

    // 1. Collect all captures
    const allCaptures = this.getAllLegalCaptures(state, activeColor);
    moves.push(...allCaptures);

    // 2. Collect all simple steps
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = state.board[r][c];
        if (piece && piece.color === activeColor) {
          const directions = piece.isKing
            ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
            : piece.color === 'LIGHT'
            ? [[-1, -1], [-1, 1]]
            : [[1, -1], [1, 1]];

          for (const [dr, dc] of directions) {
            const destR = r + dr;
            const destC = c + dc;
            if (destR >= 0 && destR < 8 && destC >= 0 && destC < 8) {
              if (state.board[destR][destC] === null) {
                moves.push({
                  from: [r, c],
                  to: [destR, destC],
                  isCapture: false,
                });
              }
            }
          }
        }
      }
    }

    return moves;
  }

  /**
   * Validate a proposed move payload
   */
  validateMove(state, playerId, move) {
    if (!state || !state.board) {
      return { isValid: false, reason: 'INVALID_GAME_STATE' };
    }

    if (state.isGameOver) {
      return { isValid: false, reason: 'GAME_ALREADY_FINISHED' };
    }

    const { from, to } = move || {};
    if (!from || !to || !Array.isArray(from) || !Array.isArray(to) || from.length !== 2 || to.length !== 2) {
      return { isValid: false, reason: 'INVALID_MOVE_COORDINATES' };
    }

    const [fromR, fromC] = from;
    const [toR, toC] = to;

    // Bounds check
    if (fromR < 0 || fromR > 7 || fromC < 0 || fromC > 7 || toR < 0 || toR > 7 || toC < 0 || toC > 7) {
      return { isValid: false, reason: 'OUT_OF_BOUNDS' };
    }

    // Must be a dark square
    if ((toR + toC) % 2 !== 1 || (fromR + fromC) % 2 !== 1) {
      return { isValid: false, reason: 'MUST_PLAY_ON_DARK_SQUARES' };
    }

    // Destination must be unoccupied
    if (state.board[toR][toC] !== null) {
      return { isValid: false, reason: 'TARGET_SQUARE_OCCUPIED' };
    }

    const piece = state.board[fromR][fromC];
    if (!piece) {
      return { isValid: false, reason: 'NO_PIECE_AT_SOURCE' };
    }

    if (piece.color !== state.turn) {
      return { isValid: false, reason: 'NOT_YOUR_PIECE_OR_TURN' };
    }

    // Multi-jump restriction: Must continue with the same active piece if jumping
    if (state.isMultiJumpActive && state.activePiece) {
      const [lockR, lockC] = state.activePiece;
      if (fromR !== lockR || fromC !== lockC) {
        return { isValid: false, reason: 'MUST_CONTINUE_MULTI_JUMP_WITH_SAME_PIECE' };
      }
    }

    const rowDiff = toR - fromR;
    const colDiff = Math.abs(toC - fromC);
    const isJump = Math.abs(rowDiff) === 2 && colDiff === 2;
    const isStep = Math.abs(rowDiff) === 1 && colDiff === 1;

    if (!isJump && !isStep) {
      return { isValid: false, reason: 'ILLEGAL_DIAGONAL_MOVEMENT' };
    }

    if (state.isMultiJumpActive && state.activePiece && !isJump) {
      return { isValid: false, reason: 'MUST_COMPLETE_MULTI_JUMP_SEQUENCE' };
    }

    // 1. Process Jump Capture
    if (isJump) {
      const forwardDir = piece.color === 'LIGHT' ? -2 : 2;
      if (!piece.isKing && rowDiff !== forwardDir) {
        return { isValid: false, reason: 'ILLEGAL_BACKWARD_JUMP_FOR_NON_KING' };
      }

      const midR = (fromR + toR) / 2;
      const midC = (fromC + toC) / 2;
      const jumpedPiece = state.board[midR][midC];

      if (!jumpedPiece || jumpedPiece.color === piece.color) {
        return { isValid: false, reason: 'NO_OPPONENT_PIECE_TO_JUMP' };
      }

      return { isValid: true, isCapture: true, jumpedPos: [midR, midC] };
    }

    // 2. Process Simple Forward Step
    if (isStep) {
      const forwardDir = piece.color === 'LIGHT' ? -1 : 1;
      if (!piece.isKing && rowDiff !== forwardDir) {
        return { isValid: false, reason: 'ILLEGAL_BACKWARD_STEP_FOR_NON_KING' };
      }
      return { isValid: true, isCapture: false };
    }

    return { isValid: false, reason: 'ILLEGAL_CHECKERS_MOVE' };
  }

  /**
   * Apply move to board state, process captures, kinging, and multi-jumps
   */
  applyMove(state, move) {
    const { from, to } = move;
    const [fromR, fromC] = from;
    const [toR, toC] = to;

    const newBoard = state.board.map((row) => row.map((tile) => (tile ? { ...tile } : null)));
    const piece = { ...newBoard[fromR][fromC] };

    let crownedThisTurn = false;
    // King Crowning on reaching back row
    if (piece.color === 'LIGHT' && toR === 0 && !piece.isKing) {
      piece.isKing = true;
      crownedThisTurn = true;
    } else if (piece.color === 'DARK' && toR === 7 && !piece.isKing) {
      piece.isKing = true;
      crownedThisTurn = true;
    }

    newBoard[toR][toC] = piece;
    newBoard[fromR][fromC] = null;

    let lightCount = state.lightPiecesRemaining;
    let darkCount = state.darkPiecesRemaining;
    let isCapture = false;

    // Remove jumped opponent piece
    if (Math.abs(toR - fromR) === 2 && Math.abs(toC - fromC) === 2) {
      isCapture = true;
      const midR = (fromR + toR) / 2;
      const midC = (fromC + toC) / 2;
      const captured = newBoard[midR][midC];
      if (captured) {
        if (captured.color === 'LIGHT') lightCount -= 1;
        if (captured.color === 'DARK') darkCount -= 1;
      }
      newBoard[midR][midC] = null;
    }

    // MULTI-JUMP CHECK: If a jump capture was made, check if further jumps exist
    let hasSubsequentJumps = false;
    if (isCapture && !crownedThisTurn) {
      const followUpCaptures = this.getLegalCapturesForPiece(newBoard, toR, toC);
      if (followUpCaptures.length > 0) {
        hasSubsequentJumps = true;
      }
    }

    const nextTurn = hasSubsequentJumps ? state.turn : state.turn === 'LIGHT' ? 'DARK' : 'LIGHT';
    const newMovesWithoutCapture = isCapture ? 0 : (state.movesWithoutCapture || 0) + 1;

    const intermediateState = {
      ...state,
      board: newBoard,
      turn: nextTurn,
      activePiece: hasSubsequentJumps ? [toR, toC] : null,
      isMultiJumpActive: hasSubsequentJumps,
      moveNumber: hasSubsequentJumps ? state.moveNumber : state.moveNumber + 1,
      movesWithoutCapture: newMovesWithoutCapture,
      lightPiecesRemaining: lightCount,
      darkPiecesRemaining: darkCount,
      capturedLight: 12 - lightCount,
      capturedDark: 12 - darkCount,
      history: [...(state.history || []), { from, to, piece, isCapture, didCapture: isCapture, captured: isCapture ? 'Checker Piece' : null, timestamp: Date.now() }],
      lastMove: { from, to, piece, isCapture, didCapture: isCapture, captured: isCapture ? 'Checker Piece' : null, crowned: crownedThisTurn },
    };

    // Check game over condition
    const gameOverCheck = this.isGameOver(intermediateState);
    if (gameOverCheck && gameOverCheck.isOver) {
      intermediateState.isGameOver = true;
      intermediateState.winner = gameOverCheck.winnerSide;
      intermediateState.loser = gameOverCheck.winnerSide === 'LIGHT' ? 'DARK' : gameOverCheck.winnerSide === 'DARK' ? 'LIGHT' : null;
      intermediateState.drawReason = gameOverCheck.drawReason || null;
    }

    return intermediateState;
  }

  /**
   * Check game over: Elimination, Immobilization (Blocked), or 40-Move Draw
   */
  isGameOver(state) {
    if (!state || !state.board) return null;

    // 1. Elimination
    if (state.darkPiecesRemaining <= 0) {
      return { isOver: true, winnerSide: 'LIGHT', reason: 'ELIMINATION' };
    }
    if (state.lightPiecesRemaining <= 0) {
      return { isOver: true, winnerSide: 'DARK', reason: 'ELIMINATION' };
    }

    // 2. 40-Move Rule (80 half-moves without a capture)
    if (state.movesWithoutCapture >= 80) {
      return { isOver: true, winnerSide: null, reason: '40_MOVE_RULE_DRAW', drawReason: '40_MOVE_RULE' };
    }

    // 3. Immobilization: If the player whose turn it is has no legal moves
    const availableMoves = this.getAvailableMoves(state, state.turn);
    if (availableMoves.length === 0) {
      const winnerSide = state.turn === 'LIGHT' ? 'DARK' : 'LIGHT';
      return { isOver: true, winnerSide, reason: 'STALEMATE_BLOCKED' };
    }

    return null;
  }
}

module.exports = new CheckersEngine();
