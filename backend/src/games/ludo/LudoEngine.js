const crypto = require('crypto');
const GameEngineInterface = require('../core/GameEngineInterface');

class LudoEngine extends GameEngineInterface {
  /**
   * Starting offsets on the 52-tile common track
   */
  static START_OFFSETS = {
    RED: 1,
    GREEN: 14,
    YELLOW: 27,
    BLUE: 40,
  };

  /**
   * Universal Safe Squares (Globe squares & starting squares)
   */
  static SAFE_SQUARES = new Set([1, 9, 14, 22, 27, 35, 40, 48]);

  constructor() {
    super();
    this.START_OFFSETS = LudoEngine.START_OFFSETS;
    this.SAFE_SQUARES = LudoEngine.SAFE_SQUARES;
  }

  /**
   * Initial 4-player Ludo state with 4 tokens per color
   */
  createInitialState() {
    const sides = ['BLUE', 'RED', 'GREEN', 'YELLOW'];
    const players = {};

    sides.forEach((side) => {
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

    return {
      turn: 'BLUE', // Default player side
      dice: null,
      hasRolledDice: false,
      consecutiveSixes: 0,
      players,
      turnOrder: ['BLUE', 'RED', 'GREEN', 'YELLOW'],
      moveNumber: 1,
      history: [],
    };
  }

  /**
   * Convert player's relative track position (1..51) to the 1..52 global common track tile
   * Positions 52..57 are in the player's private home column and do not have a global track collision.
   */
  getGlobalTrackTile(side, relativePos) {
    if (relativePos < 1 || relativePos > 51) return null;
    const startOffset = LudoEngine.START_OFFSETS[side];
    return ((startOffset - 1 + (relativePos - 1)) % 52) + 1;
  }

  /**
   * Secure server-authoritative dice rolling
   */
  rollDice(state) {
    if (state.hasRolledDice) {
      throw new Error('Dice already rolled for this turn');
    }

    // Cryptographically secure random integer between 1 and 6
    const roll = crypto.randomInt(1, 7);
    const newConsecutiveSixes = roll === 6 ? (state.consecutiveSixes || 0) + 1 : 0;

    // RULE: 3 consecutive sixes forfeits turn to prevent infinite rolling loops
    if (newConsecutiveSixes >= 3) {
      const currentIndex = state.turnOrder.indexOf(state.turn);
      const nextTurn = state.turnOrder[(currentIndex + 1) % state.turnOrder.length];
      return {
        ...state,
        dice: roll,
        hasRolledDice: false,
        consecutiveSixes: 0,
        turn: nextTurn,
        history: [...state.history, { side: state.turn, action: 'THREE_SIXES_PENALTY', timestamp: Date.now() }],
      };
    }

    const stateWithRoll = {
      ...state,
      dice: roll,
      hasRolledDice: true,
      consecutiveSixes: newConsecutiveSixes,
    };

    // AUTO-PASS CHECK: If the player has 0 legal moves with this roll, automatically rotate turn
    const availableMoves = this.getAvailableMoves(stateWithRoll, state.turn);
    if (availableMoves.length === 0) {
      const currentIndex = state.turnOrder.indexOf(state.turn);
      const nextTurn = state.turnOrder[(currentIndex + 1) % state.turnOrder.length];
      return {
        ...stateWithRoll,
        dice: roll,
        hasRolledDice: false,
        turn: nextTurn,
        history: [...state.history, { side: state.turn, roll, action: 'AUTO_PASS_NO_MOVES', timestamp: Date.now() }],
      };
    }

    return stateWithRoll;
  }

  /**
   * Get all legal movable tokens for the current turn with the active dice roll
   */
  getAvailableMoves(state, side) {
    if (!state.hasRolledDice || !state.dice) return [];
    if (state.turn !== side) return [];

    const roll = state.dice;
    const player = state.players[side];
    if (!player) return [];

    const validMoves = [];

    player.tokens.forEach((token) => {
      // 1. Yard token: requires roll of 6
      if (token.state === 'YARD') {
        if (roll === 6) {
          validMoves.push({ tokenId: token.id, action: 'ENTER_TRACK' });
        }
      }
      // 2. Track token: position + roll must not overshoot final goal (57)
      else if (token.state === 'TRACK') {
        if (token.position + roll <= 57) {
          validMoves.push({ tokenId: token.id, action: 'ADVANCE', toPosition: token.position + roll });
        }
      }
    });

    return validMoves;
  }

  /**
   * Validate token move
   */
  validateMove(state, playerId, move) {
    const { side, tokenId } = move;

    if (!state.hasRolledDice || !state.dice) {
      return { isValid: false, reason: 'MUST_ROLL_DICE_FIRST' };
    }

    if (state.turn !== side) {
      return { isValid: false, reason: 'NOT_YOUR_TURN' };
    }

    const player = state.players[side];
    const token = player?.tokens.find((t) => t.id === tokenId);

    if (!token || token.state === 'FINISHED') {
      return { isValid: false, reason: 'INVALID_OR_FINISHED_TOKEN' };
    }

    const roll = state.dice;

    // Yard token requires 6 to enter track
    if (token.state === 'YARD') {
      if (roll !== 6) {
        return { isValid: false, reason: 'REQUIRE_SIX_TO_EXIT_YARD' };
      }
      return { isValid: true, action: 'ENTER_TRACK' };
    }

    // Track token: exact roll check
    if (token.state === 'TRACK') {
      if (token.position + roll > 57) {
        return { isValid: false, reason: 'EXACT_ROLL_REQUIRED_TO_FINISH' };
      }
      return { isValid: true, action: 'ADVANCE', newPosition: token.position + roll };
    }

    return { isValid: false, reason: 'ILLEGAL_LUDO_MOVE' };
  }

  /**
   * Apply token move, execute captures on common track, and calculate turn advancement
   */
  applyMove(state, move) {
    const { side, tokenId } = move;
    const roll = state.dice;

    const newPlayers = JSON.parse(JSON.stringify(state.players));
    const token = newPlayers[side].tokens.find((t) => t.id === tokenId);

    let earnedExtraTurn = roll === 6;
    let didCapture = false;
    let reachedHome = false;

    // 1. Enter track from yard on rolling 6
    if (token.state === 'YARD' && roll === 6) {
      token.state = 'TRACK';
      token.position = 1; // Starting square of player
    } 
    // 2. Advance along track
    else if (token.state === 'TRACK') {
      token.position += roll;

      // Check if reached Goal
      if (token.position === 57) {
        token.state = 'FINISHED';
        newPlayers[side].finishedCount += 1;
        reachedHome = true;
        earnedExtraTurn = true; // Reaching home awards bonus roll
      }
    }

    // 3. CAPTURE LOGIC: Check for collisions on the common track (positions 1..51)
    if (token.state === 'TRACK' && token.position <= 51) {
      const landingGlobalTile = this.getGlobalTrackTile(side, token.position);

      // Collisions only trigger on non-safe tiles
      if (landingGlobalTile && !LudoEngine.SAFE_SQUARES.has(landingGlobalTile)) {
        // Scan all opponents
        for (const [oppSide, oppData] of Object.entries(newPlayers)) {
          if (oppSide !== side) {
            oppData.tokens.forEach((oppToken) => {
              if (oppToken.state === 'TRACK' && oppToken.position <= 51) {
                const oppGlobalTile = this.getGlobalTrackTile(oppSide, oppToken.position);
                if (oppGlobalTile === landingGlobalTile) {
                  // Capture opponent token!
                  oppToken.state = 'YARD';
                  oppToken.position = 0;
                  didCapture = true;
                  earnedExtraTurn = true; // Capture awards bonus roll
                }
              }
            });
          }
        }
      }
    }

    // Determine next turn
    let nextTurn = state.turn;
    if (!earnedExtraTurn) {
      const currentIndex = state.turnOrder.indexOf(state.turn);
      nextTurn = state.turnOrder[(currentIndex + 1) % state.turnOrder.length];
    }

    return {
      ...state,
      players: newPlayers,
      turn: nextTurn,
      dice: null,
      hasRolledDice: false,
      consecutiveSixes: earnedExtraTurn && roll === 6 ? state.consecutiveSixes : 0,
      moveNumber: state.moveNumber + 1,
      history: [
        ...state.history,
        {
          side,
          tokenId,
          roll,
          newPosition: token.position,
          state: token.state,
          didCapture,
          reachedHome,
          earnedExtraTurn,
          timestamp: Date.now(),
        },
      ],
      lastMove: {
        side,
        tokenId,
        roll,
        newPosition: token.position,
        state: token.state,
        didCapture,
        reachedHome,
      },
    };
  }

  /**
   * Check game over (first player with 4 finished tokens)
   */
  isGameOver(state) {
    if (!state || !state.players) return null;

    for (const [side, data] of Object.entries(state.players)) {
      if (data.finishedCount >= 4) {
        return { isOver: true, winnerSide: side, reason: 'ALL_TOKENS_HOME' };
      }
    }
    return null;
  }
}

module.exports = new LudoEngine();

