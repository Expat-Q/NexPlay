/**
 * Canonical GameEngine Interface matching Section 18 of Specification
 * Standard contract for Chess, Checkers, Ludo, and Future Games.
 */

class GameEngineInterface {
  /**
   * Generates the initial canonical game state
   * @returns {Object} Canonical game state
   */
  createInitialState() {
    throw new Error('createInitialState() must be implemented');
  }

  /**
   * Validates if a proposed move is legal according to server-authoritative rules
   * @param {Object} state - Current game state
   * @param {string} playerId - ID of the player attempting the move
   * @param {Object} move - Move payload
   * @param {string} [moverSide] - Seat of the submitting player, for engines where the
   *   active turn spans more than one side (paired-quadrant Ludo) and the move payload's
   *   own side is therefore not enough to prove ownership. Engines may ignore it.
   * @returns {{ isValid: boolean, reason?: string }}
   */
  validateMove(state, playerId, move, moverSide = null) {
    throw new Error('validateMove() must be implemented');
  }

  /**
   * Applies a validated move and returns the updated state
   * @param {Object} state - Current game state
   * @param {Object} move - Move payload
   * @returns {Object} Updated game state
   */
  applyMove(state, move) {
    throw new Error('applyMove() must be implemented');
  }

  /**
   * Retrieves all available legal moves for a player in the current state
   * @param {Object} state - Current game state
   * @param {string} playerId - Player ID
   * @returns {Array} List of legal moves
   */
  getAvailableMoves(state, playerId) {
    throw new Error('getAvailableMoves() must be implemented');
  }

  /**
   * Evaluates if the game has concluded (Checkmate, Stalemate, 4 tokens home, etc.)
   * @param {Object} state - Current game state
   * @returns {{ isOver: boolean, winner?: string, reason?: string } | null}
   */
  isGameOver(state) {
    throw new Error('isGameOver() must be implemented');
  }

  /**
   * Rolls dice for dice-based turn games (Ludo, Backgammon, etc.)
   * @param {Object} state - Current game state
   * @param {string} playerSide - Side rolling the dice
   * @returns {Object} Updated state with dice roll
   */
  rollDice(state, playerSide) {
    throw new Error('rollDice() is not supported by this game engine');
  }

  /**
   * Serializes the game state for client broadcast
   * @param {Object} state
   * @returns {Object}
   */
  serializeState(state) {
    return state;
  }
}

module.exports = GameEngineInterface;
