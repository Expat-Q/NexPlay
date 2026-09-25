const crypto = require('crypto');
const GameEngineInterface = require('../core/GameEngineInterface');

/**
 * Authoritative Canonical Dual-Dice Ludo Rules Engine
 * 
 * Ruleset:
 * 1. 2 to 4 Players (GREEN, YELLOW, BLUE, RED). Each player has 4 tokens (IDs 1, 2, 3, 4).
 * 2. 52-Tile Common Track perimeter with fixed color start offsets:
 *    - GREEN: Tile 1
 *    - YELLOW: Tile 14
 *    - BLUE: Tile 27
 *    - RED: Tile 40
 * 3. Safe Squares (Star / Globe Squares):
 *    - Tiles: { 1, 9, 14, 22, 27, 35, 40, 48 }
 *    - Tokens on safe squares CANNOT be captured.
 * 4. Dual-Dice Mechanics:
 *    - Player rolls 2 dice [d1, d2] simultaneously.
 *    - Dice values can be split between two different tokens or combined sequentially on one token.
 *    - Yard exit requires a die with value 6.
 *    - Rolling Doubles (d1 === d2) grants a bonus turn after spending both dice.
 *    - Rolling 3 consecutive doubles forfeits turn (penalty).
 * 5. Track & Home Stretch:
 *    - Positions 1..51: Common 52-tile circuit.
 *    - Positions 52..56: Private color home stretch.
 *    - Position 57: Final Home Triangle (FINISHED).
 * 6. Exact Home Landing (No Overshoot):
 *    - A token must reach position 57 with an exact roll. Position + Die > 57 is strictly illegal.
 * 7. Capturing Opponents:
 *    - Landing on an opponent token on a non-safe common track tile captures that token back to Yard.
 *    - Capturing awards an Extra Turn.
 * 8. Auto-Pass:
 *    - If no tokens can legally move with any remaining dice, the turn automatically resolves.
 * 9. Win Condition:
 *    - The first player to bring all 4 tokens to FINISHED (position 57) wins the game.
 */
class LudoEngine extends GameEngineInterface {
  static START_OFFSETS = {
    GREEN: 1,
    YELLOW: 14,
    BLUE: 27,
    RED: 40,
  };

  static SAFE_SQUARES = new Set([1, 9, 14, 22, 27, 35, 40, 48]);

  static QUADRANT_PAIRS = {
    BLUE: ['BLUE', 'YELLOW'],
    YELLOW: ['YELLOW', 'BLUE'],
    RED: ['RED', 'GREEN'],
    GREEN: ['GREEN', 'RED'],
  };

  constructor() {
    super();
    this.START_OFFSETS = LudoEngine.START_OFFSETS;
    this.SAFE_SQUARES = LudoEngine.SAFE_SQUARES;
    this.QUADRANT_PAIRS = LudoEngine.QUADRANT_PAIRS;
  }

  static getAllowedSidesForTurn(turn) {
    const upper = String(turn || 'BLUE').toUpperCase();
    return LudoEngine.QUADRANT_PAIRS[upper] || [upper];
  }

  getPlayerSides(turn, turnOrder = null) {
    const upper = String(turn || 'BLUE').toUpperCase();
    if (turnOrder && Array.isArray(turnOrder)) {
      const isPaired1v1 = turnOrder.length === 2 && turnOrder.includes('BLUE') && turnOrder.includes('RED');
      if (isPaired1v1) {
        return LudoEngine.QUADRANT_PAIRS[upper] || [upper];
      }
      return [upper];
    }
    return LudoEngine.QUADRANT_PAIRS[upper] || [upper];
  }

  /**
   * Initial Ludo state (supports 2 to 4 players, with 4 full quadrants active)
   */
  createInitialState(sides = ['BLUE', 'RED']) {
    const allQuadrantSides = ['GREEN', 'YELLOW', 'BLUE', 'RED'];
    const players = {};

    allQuadrantSides.forEach((side) => {
      players[side] = {
        tokens: [
          { id: 1, state: 'YARD', position: 0 },
          { id: 2, state: 'YARD', position: 0 },
          { id: 3, state: 'YARD', position: 0 },
          { id: 4, state: 'YARD', position: 0 },
        ],
        finishedCount: 0,
      };
    });

    const turnOrder = (sides && sides.length > 0) ? sides.map((s) => String(s).toUpperCase()) : ['BLUE', 'RED'];

    return {
      turn: turnOrder[0],
      dice: null, // [d1, d2]
      remainingDice: [], // [d1, d2] unspent dice
      hasRolledDice: false,
      consecutiveDoubles: 0,
      consecutiveSixes: 0,
      players,
      turnOrder,
      moveNumber: 1,
      history: [],
      isGameOver: false,
      winner: null,
      loser: null,
    };
  }

  /**
   * Convert player's relative track position (1..51) to 1..52 global common track tile
   */
  getGlobalTrackTile(side, relativePos) {
    if (relativePos < 1 || relativePos > 51) return null;
    const startOffset = LudoEngine.START_OFFSETS[side];
    if (!startOffset) return null;
    return ((startOffset - 1 + (relativePos - 1)) % 52) + 1;
  }

  /**
   * Secure server-authoritative dual-dice rolling
   */
  rollDice(state, side = null, forcedRoll = null) {
    if (state.isGameOver) {
      throw new Error('GAME_ALREADY_FINISHED');
    }

    const activeSide = String(side || state.turn).toUpperCase();
    const stateTurn = String(state.turn).toUpperCase();
    const allowedSides = this.getPlayerSides(stateTurn, state.turnOrder);
    const checkingSides = this.getPlayerSides(activeSide, state.turnOrder);
    const isTurnMatch = stateTurn === activeSide || checkingSides.some((s) => allowedSides.includes(s));
    if (!isTurnMatch) {
      throw new Error(`NOT_YOUR_TURN: Current turn is ${state.turn}`);
    }

    if (state.hasRolledDice && state.remainingDice && state.remainingDice.length > 0) {
      throw new Error('DICE_ALREADY_ROLLED');
    }

    // Generate two cryptographically secure dice rolls [1..6, 1..6]
    let d1, d2;
    if (Array.isArray(forcedRoll) && forcedRoll.length >= 2) {
      d1 = forcedRoll[0];
      d2 = forcedRoll[1];
    } else if (typeof forcedRoll === 'number' && forcedRoll >= 1 && forcedRoll <= 6) {
      d1 = forcedRoll;
      d2 = forcedRoll;
    } else {
      d1 = crypto.randomInt(1, 7);
      d2 = crypto.randomInt(1, 7);
    }

    const isDoubles = d1 === d2;
    const newConsecutiveDoubles = isDoubles ? (state.consecutiveDoubles || 0) + 1 : 0;
    const newConsecutiveSixes = (d1 === 6 && d2 === 6) ? (state.consecutiveSixes || 0) + 1 : 0;

    const turnOrderList = (state.turnOrder || ['BLUE', 'RED']).map((s) => String(s).toUpperCase());

    // 3 Consecutive Doubles Penalty: Forfeit turn
    if (newConsecutiveDoubles >= 3 || newConsecutiveSixes >= 3) {
      const currentIndex = turnOrderList.indexOf(stateTurn);
      const nextTurn = turnOrderList[(currentIndex + 1) % turnOrderList.length];
      return {
        ...state,
        dice: [d1, d2],
        remainingDice: [],
        hasRolledDice: false,
        consecutiveDoubles: 0,
        consecutiveSixes: 0,
        turn: nextTurn,
        history: [
          ...(state.history || []),
          { side: stateTurn, dice: [d1, d2], action: 'THREE_DOUBLES_PENALTY', timestamp: Date.now() },
        ],
        lastRoll: { roll: [d1, d2], penalty: 'THREE_DOUBLES_PENALTY' },
      };
    }

    const stateWithRoll = {
      ...state,
      turn: stateTurn,
      dice: [d1, d2],
      remainingDice: [d1, d2],
      hasRolledDice: true,
      consecutiveDoubles: newConsecutiveDoubles,
      consecutiveSixes: newConsecutiveSixes,
    };

    // Auto-pass check: If player has 0 legal moves with either die
    const availableMoves = this.getAvailableMoves(stateWithRoll, stateTurn);
    if (availableMoves.length === 0) {
      const currentIndex = turnOrderList.indexOf(stateTurn);
      const nextTurn = turnOrderList[(currentIndex + 1) % turnOrderList.length];
      return {
        ...stateWithRoll,
        dice: [d1, d2],
        remainingDice: [],
        hasRolledDice: false,
        turn: nextTurn,
        consecutiveDoubles: 0,
        consecutiveSixes: 0,
        autoPassed: true,
        history: [
          ...(state.history || []),
          { side: stateTurn, dice: [d1, d2], action: 'AUTO_PASS_NO_MOVES', timestamp: Date.now() },
        ],
        lastRoll: { roll: [d1, d2], autoPassed: true },
      };
    }

    return {
      ...stateWithRoll,
      lastRoll: { roll: [d1, d2], autoPassed: false },
    };
  }

  /**
   * Get all legal movable tokens for current turn and available dice across all player's quadrants
   */
  getAvailableMoves(state, side = null) {
    const activeSide = String(side || state.turn).toUpperCase();
    const stateTurn = String(state.turn).toUpperCase();
    if (!state.hasRolledDice || !state.remainingDice || state.remainingDice.length === 0) return [];

    const allowedSides = this.getPlayerSides(stateTurn, state.turnOrder);
    const checkingSides = this.getPlayerSides(activeSide, state.turnOrder);
    const targetSides = checkingSides.filter((s) => allowedSides.includes(s));
    if (targetSides.length === 0) return [];

    const validMoves = [];
    const uniqueDice = [...new Set(state.remainingDice)];

    targetSides.forEach((quadSide) => {
      const player = state.players[quadSide] || state.players[quadSide.toLowerCase()];
      if (!player || !player.tokens) return;

      player.tokens.forEach((token) => {
        const tState = String(token.state || (token.position === 0 ? 'YARD' : 'TRACK')).toUpperCase();
        uniqueDice.forEach((dieVal) => {
          // 1. Yard token: requires die of 6 to enter start tile (position 1)
          if (tState === 'YARD' || token.position === 0) {
            if (dieVal === 6) {
              validMoves.push({ side: quadSide, tokenId: token.id, dieValue: 6, action: 'ENTER_TRACK' });
            }
          }
          // 2. Track token: position + dieVal must not overshoot final goal (57)
          else if (tState === 'TRACK' || (token.position > 0 && token.position < 57)) {
            if (token.position + dieVal <= 57) {
              validMoves.push({ side: quadSide, tokenId: token.id, dieValue: dieVal, action: 'ADVANCE', toPosition: token.position + dieVal });
            }
          }
        });
      });
    });

    return validMoves;
  }

  /**
   * Validate token move proposal across active player's controlled quadrants
   */
  validateMove(state, playerId, move) {
    if (!state || !state.players) {
      return { isValid: false, reason: 'INVALID_GAME_STATE' };
    }

    if (state.isGameOver) {
      return { isValid: false, reason: 'GAME_ALREADY_FINISHED' };
    }

    const { side, tokenId, dieValue } = move || {};
    if (!side || !tokenId) {
      return { isValid: false, reason: 'INVALID_MOVE_PAYLOAD' };
    }

    const moveSide = String(side).toUpperCase();
    const stateTurn = String(state.turn).toUpperCase();

    if (!state.hasRolledDice || !state.remainingDice || state.remainingDice.length === 0) {
      return { isValid: false, reason: 'MUST_ROLL_DICE_FIRST' };
    }

    const allowedSides = this.getPlayerSides(stateTurn, state.turnOrder);
    if (!allowedSides.includes(moveSide)) {
      return { isValid: false, reason: 'NOT_YOUR_TURN' };
    }

    const player = state.players[moveSide] || state.players[moveSide.toLowerCase()];
    const numericTokenId = Number(tokenId);
    const token = player?.tokens.find((t) => Number(t.id) === numericTokenId);

    if (!token || String(token.state).toUpperCase() === 'FINISHED' || token.position >= 57) {
      return { isValid: false, reason: 'INVALID_OR_FINISHED_TOKEN' };
    }

    const tState = String(token.state || (token.position === 0 ? 'YARD' : 'TRACK')).toUpperCase();

    // Determine which die value to use
    let chosenDie = dieValue !== undefined && dieValue !== null ? Number(dieValue) : null;
    if (!chosenDie) {
      if (tState === 'YARD' || token.position === 0) {
        if (state.remainingDice.map(Number).includes(6)) {
          chosenDie = 6;
        } else {
          return { isValid: false, reason: 'REQUIRE_SIX_TO_EXIT_YARD' };
        }
      } else if (tState === 'TRACK' || token.position > 0) {
        const validDie = state.remainingDice.map(Number).find((d) => token.position + d <= 57);
        if (validDie) {
          chosenDie = validDie;
        } else {
          return { isValid: false, reason: 'EXACT_ROLL_REQUIRED_TO_FINISH' };
        }
      }
    }

    if (!state.remainingDice.map(Number).includes(chosenDie)) {
      return { isValid: false, reason: 'DIE_VALUE_NOT_AVAILABLE' };
    }

    // Yard token requires 6 to enter track
    if (tState === 'YARD' || token.position === 0) {
      if (chosenDie !== 6) {
        return { isValid: false, reason: 'REQUIRE_SIX_TO_EXIT_YARD' };
      }
      return { isValid: true, dieValue: 6, action: 'ENTER_TRACK' };
    }

    // Track token: exact roll check (no overshooting 57)
    if (tState === 'TRACK' || token.position > 0) {
      if (token.position + chosenDie > 57) {
        return { isValid: false, reason: 'EXACT_ROLL_REQUIRED_TO_FINISH' };
      }
      return { isValid: true, dieValue: chosenDie, action: 'ADVANCE', newPosition: token.position + chosenDie };
    }

    return { isValid: false, reason: 'ILLEGAL_LUDO_MOVE' };
  }

  /**
   * Apply token move, execute captures on common track, and manage dual-dice turn progression
   */
  applyMove(state, move) {
    const { side, tokenId, dieValue } = move;

    const validation = this.validateMove(state, null, move);
    if (!validation.isValid) {
      throw new Error(validation.reason || 'ILLEGAL_MOVE');
    }

    const chosenDie = Number(validation.dieValue || dieValue);
    const moveSide = String(side).toUpperCase();
    const numericTokenId = Number(tokenId);

    // Clone players state
    const newPlayers = JSON.parse(JSON.stringify(state.players));
    const player = newPlayers[moveSide] || newPlayers[moveSide.toLowerCase()];
    const token = player.tokens.find((t) => Number(t.id) === numericTokenId);

    let didCapture = false;
    let reachedHome = false;

    const tState = String(token.state || (token.position === 0 ? 'YARD' : 'TRACK')).toUpperCase();

    // 1. Enter track from yard on rolling 6
    if ((tState === 'YARD' || token.position === 0) && chosenDie === 6) {
      token.state = 'TRACK';
      token.position = 1; // Starting square of player
    } 
    // 2. Advance along track
    else if (tState === 'TRACK' || token.position > 0) {
      token.position += chosenDie;

      // Check if reached Goal (Position 57)
      if (token.position >= 57) {
        token.position = 57;
        token.state = 'FINISHED';
        player.finishedCount = (player.finishedCount || 0) + 1;
        reachedHome = true;
      } else {
        token.state = 'TRACK';
      }
    }

    // 3. Capture logic on common track (positions 1..51)
    if (token.state === 'TRACK' && token.position <= 51) {
      const landingGlobalTile = this.getGlobalTrackTile(moveSide, token.position);

      if (landingGlobalTile && !LudoEngine.SAFE_SQUARES.has(landingGlobalTile)) {
        const mySides = this.getPlayerSides(moveSide, state.turnOrder);
        for (const [oppSide, oppData] of Object.entries(newPlayers)) {
          if (!mySides.includes(String(oppSide).toUpperCase())) {
            oppData.tokens.forEach((oppToken) => {
              if (oppToken.state === 'TRACK' && oppToken.position <= 51) {
                const oppGlobalTile = this.getGlobalTrackTile(String(oppSide).toUpperCase(), oppToken.position);
                if (oppGlobalTile === landingGlobalTile) {
                  // Capture opponent token!
                  oppToken.state = 'YARD';
                  oppToken.position = 0;
                  didCapture = true;
                }
              }
            });
          }
        }
      }
    }

    // 4. Consume the used die from remainingDice
    const newRemainingDice = [...(state.remainingDice || [])].map(Number);
    const dieIndex = newRemainingDice.indexOf(Number(chosenDie));
    if (dieIndex !== -1) {
      newRemainingDice.splice(dieIndex, 1);
    }

    // Check if remaining unspent dice have any valid moves
    const testState = {
      ...state,
      players: newPlayers,
      remainingDice: newRemainingDice,
    };

    let finalRemainingDice = newRemainingDice;
    if (finalRemainingDice.length > 0) {
      const moreMoves = this.getAvailableMoves(testState, state.turn);
      if (moreMoves.length === 0) {
        // No moves possible with remaining dice -> auto-consume/pass remaining
        finalRemainingDice = [];
      }
    }

    const isTurnComplete = finalRemainingDice.length === 0;

    // Check bonus turn condition across current dual-dice round
    const rolledDoubles = state.dice && state.dice.length === 2 && state.dice[0] === state.dice[1];
    const turnHadCapture = !!(state.hasCapturedThisTurn || didCapture);
    const turnHadReachedHome = !!(state.hasReachedHomeThisTurn || reachedHome);
    const earnedExtraTurn = isTurnComplete && (rolledDoubles || turnHadCapture || turnHadReachedHome);

    // Determine next turn
    const turnOrderList = (state.turnOrder || ['BLUE', 'RED']).map((s) => String(s).toUpperCase());
    const currentTurnUpper = String(state.turn).toUpperCase();
    let nextTurn = currentTurnUpper;
    let nextHasRolled = !isTurnComplete;
    let nextDice = isTurnComplete ? null : state.dice;

    if (isTurnComplete) {
      if (earnedExtraTurn) {
        nextTurn = currentTurnUpper; // Bonus turn!
        nextHasRolled = false;
        nextDice = null;
      } else {
        const currentIndex = turnOrderList.indexOf(currentTurnUpper);
        nextTurn = turnOrderList[(currentIndex + 1) % turnOrderList.length];
        nextHasRolled = false;
        nextDice = null;
      }
    }

    const intermediateState = {
      ...state,
      players: newPlayers,
      turn: nextTurn,
      dice: nextDice,
      remainingDice: finalRemainingDice,
      hasRolledDice: nextHasRolled,
      hasCapturedThisTurn: isTurnComplete ? false : turnHadCapture,
      hasReachedHomeThisTurn: isTurnComplete ? false : turnHadReachedHome,
      consecutiveDoubles: earnedExtraTurn && rolledDoubles ? state.consecutiveDoubles : 0,
      consecutiveSixes: earnedExtraTurn && state.dice?.[0] === 6 && state.dice?.[1] === 6 ? state.consecutiveSixes : 0,
      moveNumber: state.moveNumber + 1,
      history: [
        ...(state.history || []),
        {
          side: moveSide,
          tokenId,
          dieValue: chosenDie,
          newPosition: token.position,
          state: token.state,
          didCapture,
          captured: didCapture ? 'Ludo Token' : null,
          reachedHome,
          earnedExtraTurn,
          timestamp: Date.now(),
        },
      ],
      lastMove: {
        side: moveSide,
        tokenId,
        dieValue: chosenDie,
        newPosition: token.position,
        state: token.state,
        didCapture,
        captured: didCapture ? 'Ludo Token' : null,
        reachedHome,
        earnedExtraTurn,
        remainingDice: finalRemainingDice,
      },
    };

    // Check game over
    const gameOverCheck = this.isGameOver(intermediateState);
    if (gameOverCheck && gameOverCheck.isOver) {
      intermediateState.isGameOver = true;
      intermediateState.winner = gameOverCheck.winnerSide;
      intermediateState.loser = state.turnOrder.find((s) => s !== gameOverCheck.winnerSide) || null;
    }

    return intermediateState;
  }

  /**
   * Check game over (first player with 4 finished tokens)
   */
  isGameOver(state) {
    if (!state || !state.players) return null;

    const isPaired1v1 = state.turnOrder && state.turnOrder.length === 2 && 
      state.turnOrder.includes('BLUE') && state.turnOrder.includes('RED');

    if (isPaired1v1) {
      const blueFinished = (state.players.BLUE?.finishedCount || 0) + (state.players.YELLOW?.finishedCount || 0);
      const redFinished = (state.players.RED?.finishedCount || 0) + (state.players.GREEN?.finishedCount || 0);

      if (blueFinished >= 4 || (state.players.BLUE?.finishedCount >= 4) || (state.players.YELLOW?.finishedCount >= 4)) {
        return { isOver: true, winnerSide: 'BLUE', reason: 'ALL_TOKENS_HOME' };
      }
      if (redFinished >= 4 || (state.players.RED?.finishedCount >= 4) || (state.players.GREEN?.finishedCount >= 4)) {
        return { isOver: true, winnerSide: 'RED', reason: 'ALL_TOKENS_HOME' };
      }
    } else {
      for (const [side, data] of Object.entries(state.players)) {
        if (data.finishedCount >= 4) {
          return { isOver: true, winnerSide: side, reason: 'ALL_TOKENS_HOME' };
        }
      }
    }

    return null;
  }
}

module.exports = new LudoEngine();

