const crypto = require('crypto');
const GameEngineInterface = require('../core/GameEngineInterface');

/**
 * Authoritative Canonical Ludo Rules Engine
 * 
 * Ruleset:
 * 1. 2 to 4 Players (BLUE, RED, GREEN, YELLOW). Each player has 4 tokens.
 * 2. 52-Tile Common Track perimeter with fixed color start offsets:
 *    - RED: Tile 1
 *    - GREEN: Tile 14
 *    - YELLOW: Tile 27
 *    - BLUE: Tile 40
 * 3. Safe Squares (Star / Globe Squares):
 *    - Tiles: { 1, 9, 14, 22, 27, 35, 40, 48 }
 *    - Tokens on safe squares CANNOT be captured.
 * 4. Leaving Base/Yard:
 *    - Tokens start in YARD (position 0).
 *    - A player MUST roll a 6 to bring a token out onto their start square (position 1).
 * 5. Track & Home Stretch:
 *    - Positions 1..51: Common 52-tile circuit.
 *    - Positions 52..56: Private color home stretch (immune from opponent collisions).
 *    - Position 57: Final Home Triangle (FINISHED).
 * 6. Exact Home Landing (No Overshoot):
 *    - A token must reach position 57 with an exact roll. Position + Roll > 57 is strictly ILLEGAL.
 * 7. Capturing Opponents:
 *    - Landing on an opponent token on a non-safe common track tile (1..51) captures that token,
 *      sending it back to its YARD (position 0).
 *    - A capture awards an immediate Extra Turn (bonus roll).
 * 8. Extra Turn Rules:
 *    - Rolling a 6 grants an extra turn.
 *    - Capturing an opponent token grants an extra turn.
 *    - Bringing a token into Final Home (position 57) grants an extra turn.
 * 9. Three Consecutive Sixes Penalty:
 *    - Rolling 3 consecutive sixes is a foul: the 3rd roll is forfeited, no move is allowed,
 *      and the turn immediately rotates to the next player.
 * 10. Auto-Pass on 0 Legal Moves:
 *    - If a player rolls a value with which 0 tokens can legally move, the turn automatically
 *      resolves to prevent game stalls.
 * 11. Win Condition:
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

  constructor() {
    super();
    this.START_OFFSETS = LudoEngine.START_OFFSETS;
    this.SAFE_SQUARES = LudoEngine.SAFE_SQUARES;
  }

  /**
   * Initial Ludo state (supports 2 to 4 players: GREEN, BLUE or 4 players GREEN, YELLOW, BLUE, RED)
   */
  createInitialState(sides = ['GREEN', 'BLUE']) {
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
      turn: sides[0],
      dice: null,
      hasRolledDice: false,
      consecutiveSixes: 0,
      players,
      turnOrder: sides,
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
   * Secure server-authoritative dice rolling
   */
  rollDice(state, side = null, forcedRoll = null) {
    if (state.isGameOver) {
      throw new Error('GAME_ALREADY_FINISHED');
    }

    const activeSide = side || state.turn;
    if (state.turn !== activeSide) {
      throw new Error(`NOT_YOUR_TURN: Current turn is ${state.turn}`);
    }

    if (state.hasRolledDice) {
      throw new Error('DICE_ALREADY_ROLLED');
    }

    // Cryptographically secure random integer between 1 and 6 (or deterministic forcedRoll for engine tests)
    const roll = (forcedRoll >= 1 && forcedRoll <= 6) ? forcedRoll : crypto.randomInt(1, 7);
    const newConsecutiveSixes = roll === 6 ? (state.consecutiveSixes || 0) + 1 : 0;

    // 3-Sixes Penalty: 3 consecutive sixes forfeits turn
    if (newConsecutiveSixes >= 3) {
      const currentIndex = state.turnOrder.indexOf(state.turn);
      const nextTurn = state.turnOrder[(currentIndex + 1) % state.turnOrder.length];
      return {
        ...state,
        dice: null,
        hasRolledDice: false,
        consecutiveSixes: 0,
        turn: nextTurn,
        history: [
          ...(state.history || []),
          { side: state.turn, roll, action: 'THREE_SIXES_PENALTY', timestamp: Date.now() },
        ],
        lastRoll: { roll, penalty: 'THREE_SIXES_PENALTY' },
      };
    }

    const stateWithRoll = {
      ...state,
      dice: roll,
      hasRolledDice: true,
      consecutiveSixes: newConsecutiveSixes,
    };

    // Auto-pass check: If player has 0 legal moves with this roll
    const availableMoves = this.getAvailableMoves(stateWithRoll, state.turn);
    if (availableMoves.length === 0) {
      const currentIndex = state.turnOrder.indexOf(state.turn);
      const nextTurn = state.turnOrder[(currentIndex + 1) % state.turnOrder.length];
      return {
        ...stateWithRoll,
        dice: null,
        hasRolledDice: false,
        turn: nextTurn,
        consecutiveSixes: 0,
        autoPassed: true,
        history: [
          ...(state.history || []),
          { side: state.turn, roll, action: 'AUTO_PASS_NO_MOVES', timestamp: Date.now() },
        ],
        lastRoll: { roll, autoPassed: true },
      };
    }

    return stateWithRoll;
  }

  /**
   * Get all legal movable tokens for current turn and dice roll
   */
  getAvailableMoves(state, side = null) {
    const activeSide = side || state.turn;
    if (!state.hasRolledDice || !state.dice) return [];
    if (state.turn !== activeSide) return [];

    const roll = state.dice;
    const player = state.players[activeSide];
    if (!player) return [];

    const validMoves = [];

    player.tokens.forEach((token) => {
      // 1. Yard token: requires roll of 6 to enter start tile (position 1)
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
   * Validate token move proposal
   */
  validateMove(state, playerId, move) {
    if (!state || !state.players) {
      return { isValid: false, reason: 'INVALID_GAME_STATE' };
    }

    if (state.isGameOver) {
      return { isValid: false, reason: 'GAME_ALREADY_FINISHED' };
    }

    const { side, tokenId } = move || {};
    if (!side || !tokenId) {
      return { isValid: false, reason: 'INVALID_MOVE_PAYLOAD' };
    }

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

    // Track token: exact roll check (no overshooting 57)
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

      // Check if reached Goal (Position 57)
      if (token.position === 57) {
        token.state = 'FINISHED';
        newPlayers[side].finishedCount += 1;
        reachedHome = true;
        earnedExtraTurn = true; // Reaching home awards bonus roll
      }
    }

    // 3. Capture logic on common track (positions 1..51)
    if (token.state === 'TRACK' && token.position <= 51) {
      const landingGlobalTile = this.getGlobalTrackTile(side, token.position);

      // Collisions only trigger on non-safe tiles
      if (landingGlobalTile && !LudoEngine.SAFE_SQUARES.has(landingGlobalTile)) {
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

    const intermediateState = {
      ...state,
      players: newPlayers,
      turn: nextTurn,
      dice: null,
      hasRolledDice: false,
      consecutiveSixes: earnedExtraTurn && roll === 6 ? state.consecutiveSixes : 0,
      moveNumber: state.moveNumber + 1,
      history: [
        ...(state.history || []),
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
        earnedExtraTurn,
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
   * Check game over (first player with all 4 finished tokens)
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
