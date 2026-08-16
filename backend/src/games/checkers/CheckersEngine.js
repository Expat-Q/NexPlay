const GameEngineInterface = require('../core/GameEngineInterface');

/**
 * Authoritative American / English Checkers (Straight Checkers / Draughts) Rules Engine
 * 
 * Ruleset:
 * 1. 8x8 Board on dark squares ((r + c) % 2 === 1). 12 Light pieces (bottom, rows 5-7), 12 Dark pieces (top, rows 0-2).
 * 2. Normal pieces move 1 step diagonally forward (Light: -1 row, Dark: +1 row).
 * 3. Normal pieces capture 2 steps diagonally forward jumping over an adjacent enemy piece onto an empty dark square.
 * 4. Mandatory Capture: If ANY capture exists on the board for the active player, simple 1-step moves are ILLEGAL.
 * 5. Multi-Jump (Chain Capture): If the capturing piece has another capture available from its landing square,
 *    the player's turn DOES NOT switch. The piece remains locked (isMultiJumpActive = true, activePiece = [r, c]),
 *    and only subsequent captures by that same piece are legal.
 * 6. King Promotion: When a normal piece reaches the opponent's back rank (row 0 for Light, row 7 for Dark),
 *    it is crowned as a King.
 * 7. King Promotion Stopping Rule: When a piece is crowned during a jump, its turn ends IMMEDIATELY (cannot continue jumping backward as a king in the same turn).
 * 8. King Movement & Captures: Kings move 1 step diagonally in all 4 directions and jump/capture 2 steps in all 4 directions.
 * 9. Win Condition 1: Elimination of all opponent pieces.
 * 10. Win Condition 2: Blocking / Immobilization (if the player whose turn it is has NO legal moves, they LOSE).
 * 11. Draw Condition: 40-Move Rule (40 full moves = 80 half-moves without a capture), or mutual draw agreement.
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
      activePiece: null, // [r, c] when locked in a multi-jump sequence
      isMultiJumpActive: false,
      moveNumber: 1,
      movesWithoutCapture: 0, // 40-move draw counter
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
   * Get all available legal moves for the current state
   */
  getAvailableMoves(state, color = null) {
    const activeColor = color || state.turn;

    // 1. If multi-jump is currently active, only captures from the activePiece are legal
    if (state.isMultiJumpActive && state.activePiece) {
      const [r, c] = state.activePiece;
      return this.getLegalCapturesForPiece(state.board, r, c);
    }

    // 2. Mandatory Captures Rule: If any capture exists on the board, ONLY captures are legal
    const allCaptures = this.getAllLegalCaptures(state, activeColor);
    if (allCaptures.length > 0) {
      return allCaptures;
    }

    // 3. Otherwise, collect all simple steps
    const steps = [];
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
                steps.push({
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

    return steps;
  }

  /**
   * Validate a proposed move payload
   * @param {Object} state - current authoritative game state
   * @param {string} playerId - ID of user attempting move
   * @param {Object} move - { from: [r1, c1], to: [r2, c2] }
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

    // Multi-jump restriction: Must continue with the same locked active piece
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

    const allLegalCaptures = this.getAllLegalCaptures(state, state.turn);

    // Mandatory capture rule
    if (allLegalCaptures.length > 0 && !isJump) {
      return { isValid: false, reason: 'MANDATORY_CAPTURE_REQUIRED' };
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
   * Apply move to board state, process captures, kinging, multi-jumps, and end conditions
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

    // MULTI-JUMP CHECK (English/American rules: Crowning immediately ends the turn)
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
      history: [...(state.history || []), { from, to, piece, isCapture, timestamp: Date.now() }],
      lastMove: { from, to, piece, isCapture, crowned: crownedThisTurn },
    };

    // Check game over condition on the new state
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

    // 3. Immobilization (Stalemate / Blocked)
    // If the player whose turn it is has NO legal moves, they LOSE immediately
    const availableMoves = this.getAvailableMoves(state, state.turn);
    if (availableMoves.length === 0) {
      const winnerSide = state.turn === 'LIGHT' ? 'DARK' : 'LIGHT';
      return { isOver: true, winnerSide, reason: 'STALEMATE_BLOCKED' };
    }

    return null;
  }
}

module.exports = new CheckersEngine();
