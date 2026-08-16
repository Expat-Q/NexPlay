const GameEngineInterface = require('../core/GameEngineInterface');

class CheckersEngine extends GameEngineInterface {
  /**
   * 8x8 Board: null or { color: 'LIGHT' | 'DARK', isKing: boolean }
   */
  createInitialState() {
    const board = Array(8).fill(null).map(() => Array(8).fill(null));

    // Rows 0, 1, 2: Dark pieces (Opponent at top)
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) {
          board[r][c] = { color: 'DARK', isKing: false };
        }
      }
    }

    // Rows 5, 6, 7: Light pieces (Player at bottom)
    for (let r = 5; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) {
          board[r][c] = { color: 'LIGHT', isKing: false };
        }
      }
    }

    return {
      board,
      turn: 'LIGHT',
      activePiece: null, // [r, c] if locked in a multi-jump sequence
      isMultiJumpActive: false,
      moveNumber: 1,
      lightPiecesRemaining: 12,
      darkPiecesRemaining: 12,
      history: [],
    };
  }

  /**
   * Get all legal jump captures available for a specific piece at [r, c]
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
          });
        }
      }
    }

    return captures;
  }

  /**
   * Get all legal captures available on the entire board for the given color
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
   * Get all available legal moves for the current state (steps and/or captures)
   */
  getAvailableMoves(state, playerId) {
    const color = state.turn;
    const allCaptures = this.getAllLegalCaptures(state, color);

    // If multi-jump is active, only captures from the activePiece are legal
    if (state.isMultiJumpActive && state.activePiece) {
      const [r, c] = state.activePiece;
      return this.getLegalCapturesForPiece(state.board, r, c);
    }

    // Mandatory capture rule: If any capture exists on the board, ONLY captures are legal
    if (allCaptures.length > 0) {
      return allCaptures;
    }

    // Otherwise, collect all simple steps
    const steps = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = state.board[r][c];
        if (piece && piece.color === color) {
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
                steps.push({ from: [r, c], to: [destR, destC], isCapture: false });
              }
            }
          }
        }
      }
    }

    return steps;
  }

  /**
   * Validate proposed move
   * @param {Object} state
   * @param {string} playerId
   * @param {Object} move - { from: [r1, c1], to: [r2, c2] }
   */
  validateMove(state, playerId, move) {
    if (!state || !state.board) {
      return { isValid: false, reason: 'INVALID_GAME_STATE' };
    }

    const { from, to } = move;
    if (!from || !to || !Array.isArray(from) || !Array.isArray(to)) {
      return { isValid: false, reason: 'INVALID_MOVE_COORDINATES' };
    }

    const [fromR, fromC] = from;
    const [toR, toC] = to;

    if (toR < 0 || toR > 7 || toC < 0 || toC > 7 || fromR < 0 || fromR > 7 || fromC < 0 || fromC > 7) {
      return { isValid: false, reason: 'OUT_OF_BOUNDS' };
    }

    // Multi-jump restriction: Must use the same locked active piece
    if (state.isMultiJumpActive && state.activePiece) {
      const [lockR, lockC] = state.activePiece;
      if (fromR !== lockR || fromC !== lockC) {
        return { isValid: false, reason: 'MUST_CONTINUE_MULTI_JUMP_WITH_SAME_PIECE' };
      }
    }

    const piece = state.board[fromR]?.[fromC];
    if (!piece || piece.color !== state.turn) {
      return { isValid: false, reason: 'NOT_YOUR_PIECE_OR_TURN' };
    }

    // Target square must be an empty dark tile ((r+c)%2 === 1)
    if ((toR + toC) % 2 !== 1 || state.board[toR][toC] !== null) {
      return { isValid: false, reason: 'TARGET_NOT_EMPTY_DARK_SQUARE' };
    }

    const availableCaptures = this.getAllLegalCaptures(state, state.turn);
    const rowDiff = toR - fromR;
    const colDiff = Math.abs(toC - fromC);
    const isJump = Math.abs(rowDiff) === 2 && colDiff === 2;

    // MANDATORY CAPTURES: If a capture exists anywhere, a non-jump move is strictly forbidden
    if (availableCaptures.length > 0 && !isJump) {
      return { isValid: false, reason: 'MANDATORY_CAPTURE_REQUIRED' };
    }

    // 1. Process Jump Capture
    if (isJump) {
      const validForwardDir = piece.color === 'LIGHT' ? -2 : 2;
      if (!piece.isKing && rowDiff !== validForwardDir) {
        return { isValid: false, reason: 'ILLEGAL_BACKWARD_JUMP_FOR_NON_KING' };
      }

      const midR = (fromR + toR) / 2;
      const midC = (fromC + toC) / 2;
      const jumpedPiece = state.board[midR][midC];

      if (!jumpedPiece || jumpedPiece.color === piece.color) {
        return { isValid: false, reason: 'NO_OPPONENT_PIECE_TO_JUMP' };
      }

      return { isValid: true, isCapture: true, capturedPos: [midR, midC] };
    }

    // 2. Process Simple Forward Step
    if (colDiff === 1) {
      const validForwardDir = piece.color === 'LIGHT' ? -1 : 1;
      if (!piece.isKing && rowDiff !== validForwardDir) {
        return { isValid: false, reason: 'ILLEGAL_BACKWARD_STEP_FOR_NON_KING' };
      }
      return { isValid: true, isCapture: false };
    }

    return { isValid: false, reason: 'ILLEGAL_CHECKERS_MOVE' };
  }

  /**
   * Apply move to board state and handle multi-jump sequences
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

    // MULTI-JUMP CHECK: If a capture was made, check if further jumps are available from the landing tile
    // Standard rule: In American Checkers, crowning immediately ends the turn
    let hasSubsequentJumps = false;
    if (isCapture && !crownedThisTurn) {
      const followUpCaptures = this.getLegalCapturesForPiece(newBoard, toR, toC);
      if (followUpCaptures.length > 0) {
        hasSubsequentJumps = true;
      }
    }

    const nextTurn = hasSubsequentJumps ? state.turn : state.turn === 'LIGHT' ? 'DARK' : 'LIGHT';

    return {
      board: newBoard,
      turn: nextTurn,
      activePiece: hasSubsequentJumps ? [toR, toC] : null,
      isMultiJumpActive: hasSubsequentJumps,
      moveNumber: hasSubsequentJumps ? state.moveNumber : state.moveNumber + 1,
      lightPiecesRemaining: lightCount,
      darkPiecesRemaining: darkCount,
      history: [...state.history, { from, to, piece, isCapture, timestamp: Date.now() }],
      lastMove: { from, to, piece, isCapture, crowned: crownedThisTurn },
    };
  }

  /**
   * Check game over: Elimination or Immobilization (Blocked)
   */
  isGameOver(state) {
    if (!state || !state.board) return null;

    if (state.darkPiecesRemaining <= 0) {
      return { isOver: true, winnerSide: 'LIGHT', reason: 'ELIMINATION' };
    }
    if (state.lightPiecesRemaining <= 0) {
      return { isOver: true, winnerSide: 'DARK', reason: 'ELIMINATION' };
    }

    // Immobilization: If the player whose turn it is has no legal moves, they lose
    const availableMoves = this.getAvailableMoves(state, state.turn);
    if (availableMoves.length === 0) {
      const winnerSide = state.turn === 'LIGHT' ? 'DARK' : 'LIGHT';
      return { isOver: true, winnerSide, reason: 'STALEMATE_BLOCKED' };
    }

    return null;
  }
}

module.exports = new CheckersEngine();

