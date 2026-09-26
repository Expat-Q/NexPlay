/**
 * Canonical Dual-Dice Ludo Rules Engine (TypeScript Client & Shared Logic)
 * 100% Aligned with Backend LudoEngine.js and Ludo-debug.md invariants.
 */

export type LudoColor = 'blue' | 'red' | 'green' | 'yellow';
export type LudoQuadrantSide = 'BLUE' | 'RED' | 'GREEN' | 'YELLOW';

export interface LudoTokenState {
  id: number; // 1..4
  state: 'YARD' | 'TRACK' | 'FINISHED';
  position: number; // 0=YARD, 1..51=Common Track, 52..56=Home Stretch, 57=Finished
}

export interface LudoPlayerState {
  tokens: LudoTokenState[];
  finishedCount: number;
}

export interface LudoMoveProposal {
  side: LudoQuadrantSide;
  tokenId: number; // 1..4
  dieValue?: number; // 1..6
}

export interface LudoValidationResult {
  isValid: boolean;
  reason?: string;
  dieValue?: number;
  action?: 'ENTER_TRACK' | 'ADVANCE';
  newPosition?: number;
}

export interface LudoGameState {
  turn: LudoQuadrantSide;
  dice: [number, number] | null;
  remainingDice: number[];
  hasRolledDice: boolean;
  consecutiveDoubles: number;
  consecutiveSixes: number;
  players: Record<LudoQuadrantSide, LudoPlayerState>;
  turnOrder: LudoQuadrantSide[];
  moveNumber: number;
  history: any[];
  isGameOver: boolean;
  winner: LudoQuadrantSide | null;
  loser: LudoQuadrantSide | null;
  autoPassed?: boolean;
  lastRoll?: { roll: [number, number]; penalty?: string; autoPassed?: boolean };
  lastMove?: any;
}

export class LudoEngine {
  static START_OFFSETS: Record<LudoQuadrantSide, number> = {
    GREEN: 1,
    YELLOW: 14,
    BLUE: 27,
    RED: 40,
  };

  static SAFE_SQUARES = new Set<number>([1, 9, 14, 22, 27, 35, 40, 48]);

  static TOKENS_PER_QUADRANT = 4;

  static QUADRANT_PAIRS: Record<LudoQuadrantSide, [LudoQuadrantSide, LudoQuadrantSide]> = {
    BLUE: ['BLUE', 'YELLOW'],
    YELLOW: ['YELLOW', 'BLUE'],
    RED: ['RED', 'GREEN'],
    GREEN: ['GREEN', 'RED'],
  };

  static isPairedDuel(turnOrder?: string[]): boolean {
    if (!Array.isArray(turnOrder) || turnOrder.length !== 2) return false;
    const [a, b] = turnOrder.map((s) => String(s).toUpperCase() as LudoQuadrantSide);
    const pairA = LudoEngine.QUADRANT_PAIRS[a];
    const pairB = LudoEngine.QUADRANT_PAIRS[b];
    return Boolean(pairA && pairB) && !pairA.includes(b);
  }

  static getPlayerSidesFor(turn: string, turnOrder: string[] | null = null): LudoQuadrantSide[] {
    const upper = String(turn || 'BLUE').toUpperCase() as LudoQuadrantSide;
    const pair = LudoEngine.QUADRANT_PAIRS[upper] || [upper];
    if (!Array.isArray(turnOrder)) return pair;
    return LudoEngine.isPairedDuel(turnOrder) ? pair : [upper];
  }

  getPlayerSides(turn: string, turnOrder: string[] | null = null): LudoQuadrantSide[] {
    return LudoEngine.getPlayerSidesFor(turn, turnOrder);
  }

  createInitialState(sides: string[] = ['BLUE', 'RED']): LudoGameState {
    const allQuadrantSides: LudoQuadrantSide[] = ['GREEN', 'YELLOW', 'BLUE', 'RED'];
    const players: Record<LudoQuadrantSide, LudoPlayerState> = {} as any;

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

    const turnOrder: LudoQuadrantSide[] = (sides && sides.length > 0)
      ? sides.map((s) => String(s).toUpperCase() as LudoQuadrantSide)
      : ['BLUE', 'RED'];

    return {
      turn: turnOrder[0],
      dice: null,
      remainingDice: [],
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

  getGlobalTrackTile(side: LudoQuadrantSide, relativePos: number): number | null {
    if (relativePos < 1 || relativePos > 51) return null;
    const startOffset = LudoEngine.START_OFFSETS[side];
    if (!startOffset) return null;
    return ((startOffset - 1 + (relativePos - 1)) % 52) + 1;
  }

  private secureRandomDie(): number {
    if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return (arr[0] % 6) + 1;
    }
    return Math.floor(Math.random() * 6) + 1;
  }

  rollDice(state: LudoGameState, side: string | null = null, forcedRoll: [number, number] | number | null = null): LudoGameState {
    if (state.isGameOver) {
      throw new Error('GAME_ALREADY_FINISHED');
    }

    const activeSide = String(side || state.turn).toUpperCase() as LudoQuadrantSide;
    const stateTurn = String(state.turn).toUpperCase() as LudoQuadrantSide;
    const allowedSides = this.getPlayerSides(stateTurn, state.turnOrder);
    const checkingSides = this.getPlayerSides(activeSide, state.turnOrder);
    const isTurnMatch = stateTurn === activeSide || checkingSides.some((s) => allowedSides.includes(s));
    if (!isTurnMatch) {
      throw new Error(`NOT_YOUR_TURN: Current turn is ${state.turn}`);
    }

    if (state.hasRolledDice && state.remainingDice && state.remainingDice.length > 0) {
      throw new Error('DICE_ALREADY_ROLLED');
    }

    let d1: number;
    let d2: number;
    if (Array.isArray(forcedRoll) && forcedRoll.length >= 2) {
      d1 = Number(forcedRoll[0]);
      d2 = Number(forcedRoll[1]);
    } else if (typeof forcedRoll === 'number' && forcedRoll >= 1 && forcedRoll <= 6) {
      d1 = forcedRoll;
      d2 = forcedRoll;
    } else {
      d1 = this.secureRandomDie();
      d2 = this.secureRandomDie();
    }

    const isDoubles = d1 === d2;
    const newConsecutiveDoubles = isDoubles ? (state.consecutiveDoubles || 0) + 1 : 0;
    const newConsecutiveSixes = (d1 === 6 && d2 === 6) ? (state.consecutiveSixes || 0) + 1 : 0;

    const turnOrderList = (state.turnOrder || ['BLUE', 'RED']).map((s) => String(s).toUpperCase() as LudoQuadrantSide);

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

    const stateWithRoll: LudoGameState = {
      ...state,
      autoPassed: false,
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

  getBlockedTiles(state: LudoGameState, side: string): Set<number> {
    const mySides = this.getPlayerSides(side, state.turnOrder);
    const perTeam = new Map<string, Map<number, number>>();

    for (const [quadSide, data] of Object.entries(state.players || {})) {
      const upper = String(quadSide).toUpperCase() as LudoQuadrantSide;
      if (mySides.includes(upper)) continue;

      const teamKey = this.getPlayerSides(upper, state.turnOrder).slice().sort().join('+');
      if (!perTeam.has(teamKey)) perTeam.set(teamKey, new Map<number, number>());
      const tiles = perTeam.get(teamKey)!;

      (data?.tokens || []).forEach((token) => {
        const tState = String(token.state || (token.position === 0 ? 'YARD' : 'TRACK')).toUpperCase();
        if (tState !== 'TRACK' || token.position < 1 || token.position > 51) return;
        const tile = this.getGlobalTrackTile(upper, token.position);
        if (tile) tiles.set(tile, (tiles.get(tile) || 0) + 1);
      });
    }

    const blocked = new Set<number>();
    Array.from(perTeam.values()).forEach((tiles) => {
      Array.from(tiles.entries()).forEach(([tile, count]) => {
        if (count >= 2) blocked.add(tile);
      });
    });
    return blocked;
  }

  isPathClear(state: LudoGameState, quadSide: LudoQuadrantSide, fromPosition: number, steps: number, blockedTiles: Set<number> | null = null): boolean {
    const blocked = blockedTiles || this.getBlockedTiles(state, quadSide);
    if (blocked.size === 0) return true;

    const start = Number(fromPosition) || 0;
    const target = start + Number(steps);
    for (let p = start + 1; p <= Math.min(target, 51); p++) {
      const tile = this.getGlobalTrackTile(quadSide, p);
      if (tile && blocked.has(tile)) return false;
    }
    return true;
  }

  getAvailableMoves(state: LudoGameState, side: string | null = null): { side: LudoQuadrantSide; tokenId: number; dieValue: number; action: string; toPosition?: number }[] {
    const activeSide = String(side || state.turn).toUpperCase() as LudoQuadrantSide;
    const stateTurn = String(state.turn).toUpperCase() as LudoQuadrantSide;
    if (!state.hasRolledDice || !state.remainingDice || state.remainingDice.length === 0) return [];

    const allowedSides = this.getPlayerSides(stateTurn, state.turnOrder);
    const checkingSides = this.getPlayerSides(activeSide, state.turnOrder);
    const targetSides = checkingSides.filter((s) => allowedSides.includes(s));
    if (targetSides.length === 0) return [];

    const validMoves: { side: LudoQuadrantSide; tokenId: number; dieValue: number; action: string; toPosition?: number }[] = [];
    const uniqueDice = Array.from(new Set(state.remainingDice.map(Number)));
    const blocked = this.getBlockedTiles(state, activeSide);

    targetSides.forEach((quadSide) => {
      const player = state.players[quadSide] || (state.players as any)[quadSide.toLowerCase()];
      if (!player || !player.tokens) return;

      player.tokens.forEach((token) => {
        const tState = String(token.state || (token.position === 0 ? 'YARD' : 'TRACK')).toUpperCase();
        uniqueDice.forEach((dieVal) => {
          if (tState === 'YARD' || token.position === 0) {
            if (dieVal === 6 && this.isPathClear(state, quadSide, 0, 1, blocked)) {
              validMoves.push({ side: quadSide, tokenId: token.id, dieValue: 6, action: 'ENTER_TRACK' });
            }
          } else if (tState === 'TRACK' || (token.position > 0 && token.position < 57)) {
            if (token.position + dieVal <= 57 && this.isPathClear(state, quadSide, token.position, dieVal, blocked)) {
              validMoves.push({ side: quadSide, tokenId: token.id, dieValue: dieVal, action: 'ADVANCE', toPosition: token.position + dieVal });
            }
          }
        });
      });
    });

    return validMoves;
  }

  validateMove(state: LudoGameState, playerId: string | null, move: LudoMoveProposal, moverSide: string | null = null): LudoValidationResult {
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

    const moveSide = String(side).toUpperCase() as LudoQuadrantSide;
    const stateTurn = String(state.turn).toUpperCase() as LudoQuadrantSide;

    if (!state.hasRolledDice || !state.remainingDice || state.remainingDice.length === 0) {
      return { isValid: false, reason: 'MUST_ROLL_DICE_FIRST' };
    }

    const allowedSides = this.getPlayerSides(stateTurn, state.turnOrder);
    if (!allowedSides.includes(moveSide)) {
      return { isValid: false, reason: 'NOT_YOUR_TURN' };
    }

    if (moverSide) {
      const controlled = this.getPlayerSides(String(moverSide).toUpperCase(), state.turnOrder);
      if (!controlled.includes(moveSide)) {
        return { isValid: false, reason: 'NOT_YOUR_TOKEN' };
      }
    }

    const player = state.players[moveSide] || (state.players as any)[moveSide.toLowerCase()];
    const numericTokenId = Number(tokenId);
    const token = player?.tokens.find((t) => Number(t.id) === numericTokenId);

    if (!token || String(token.state).toUpperCase() === 'FINISHED' || token.position >= 57) {
      return { isValid: false, reason: 'INVALID_OR_FINISHED_TOKEN' };
    }

    const tState = String(token.state || (token.position === 0 ? 'YARD' : 'TRACK')).toUpperCase();
    const pool = state.remainingDice.map(Number);
    const blocked = this.getBlockedTiles(state, moveSide);

    let chosenDie = dieValue !== undefined && dieValue !== null ? Number(dieValue) : null;
    if (!chosenDie) {
      if (tState === 'YARD' || token.position === 0) {
        if (pool.includes(6)) {
          chosenDie = 6;
        } else {
          return { isValid: false, reason: 'REQUIRE_SIX_TO_EXIT_YARD' };
        }
      } else if (tState === 'TRACK' || token.position > 0) {
        const legal = Array.from(new Set(pool)).filter(
          (d) => token.position + d <= 57 && this.isPathClear(state, moveSide, token.position, d, blocked)
        );
        if (legal.length === 0) {
          return { isValid: false, reason: 'EXACT_ROLL_REQUIRED_TO_FINISH' };
        }
        if (legal.length > 1) {
          return { isValid: false, reason: 'DIE_VALUE_REQUIRED' };
        }
        chosenDie = legal[0];
      }
    }

    if (!chosenDie || !pool.includes(chosenDie)) {
      return { isValid: false, reason: 'DIE_VALUE_NOT_AVAILABLE' };
    }

    if (tState === 'YARD' || token.position === 0) {
      if (chosenDie !== 6) {
        return { isValid: false, reason: 'REQUIRE_SIX_TO_EXIT_YARD' };
      }
      if (!this.isPathClear(state, moveSide, 0, 1, blocked)) {
        return { isValid: false, reason: 'BLOCKED_BY_OPPONENT_BLOCKADE' };
      }
      return { isValid: true, dieValue: 6, action: 'ENTER_TRACK' };
    }

    if (tState === 'TRACK' || token.position > 0) {
      if (token.position + chosenDie > 57) {
        return { isValid: false, reason: 'EXACT_ROLL_REQUIRED_TO_FINISH' };
      }
      if (!this.isPathClear(state, moveSide, token.position, chosenDie, blocked)) {
        return { isValid: false, reason: 'BLOCKED_BY_OPPONENT_BLOCKADE' };
      }
      return { isValid: true, dieValue: chosenDie, action: 'ADVANCE', newPosition: token.position + chosenDie };
    }

    return { isValid: false, reason: 'ILLEGAL_LUDO_MOVE' };
  }

  applyMove(state: LudoGameState, move: LudoMoveProposal): LudoGameState {
    const { side, tokenId, dieValue } = move;

    const validation = this.validateMove(state, null, move);
    if (!validation.isValid) {
      throw new Error(validation.reason || 'ILLEGAL_MOVE');
    }

    const chosenDie = Number(validation.dieValue || dieValue);
    const moveSide = String(side).toUpperCase() as LudoQuadrantSide;
    const numericTokenId = Number(tokenId);

    const newPlayers: Record<LudoQuadrantSide, LudoPlayerState> = JSON.parse(JSON.stringify(state.players));
    const player = newPlayers[moveSide] || (newPlayers as any)[moveSide.toLowerCase()];
    const token = player.tokens.find((t) => Number(t.id) === numericTokenId)!;

    let didCapture = false;
    let reachedHome = false;

    const tState = String(token.state || (token.position === 0 ? 'YARD' : 'TRACK')).toUpperCase();

    if ((tState === 'YARD' || token.position === 0) && chosenDie === 6) {
      token.state = 'TRACK';
      token.position = 1;
    } else if (tState === 'TRACK' || token.position > 0) {
      token.position += chosenDie;

      if (token.position >= 57) {
        token.position = 57;
        token.state = 'FINISHED';
        player.finishedCount = (player.finishedCount || 0) + 1;
        reachedHome = true;
      } else {
        token.state = 'TRACK';
      }
    }

    if (token.state === 'TRACK' && token.position <= 51) {
      const landingGlobalTile = this.getGlobalTrackTile(moveSide, token.position);

      if (landingGlobalTile && !LudoEngine.SAFE_SQUARES.has(landingGlobalTile)) {
        const mySides = this.getPlayerSides(moveSide, state.turnOrder);
        for (const [oppSide, oppData] of Object.entries(newPlayers)) {
          if (!mySides.includes(String(oppSide).toUpperCase() as LudoQuadrantSide)) {
            oppData.tokens.forEach((oppToken) => {
              if (oppToken.state === 'TRACK' && oppToken.position <= 51) {
                const oppGlobalTile = this.getGlobalTrackTile(String(oppSide).toUpperCase() as LudoQuadrantSide, oppToken.position);
                if (oppGlobalTile === landingGlobalTile) {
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

    const newRemainingDice = [...(state.remainingDice || [])].map(Number);
    const dieIndex = newRemainingDice.indexOf(Number(chosenDie));
    if (dieIndex !== -1) {
      newRemainingDice.splice(dieIndex, 1);
    }

    const testState: LudoGameState = {
      ...state,
      players: newPlayers,
      remainingDice: newRemainingDice,
    };

    let finalRemainingDice = newRemainingDice;
    if (finalRemainingDice.length > 0) {
      const moreMoves = this.getAvailableMoves(testState, state.turn);
      if (moreMoves.length === 0) {
        finalRemainingDice = [];
      }
    }

    const isTurnComplete = finalRemainingDice.length === 0;

    const rolledDoubles = Array.isArray(state.dice) && state.dice.length === 2
      && Number(state.dice[0]) === Number(state.dice[1]);
    const rolledDoubleSix = rolledDoubles && Number(state.dice[0]) === 6;
    const turnHadCapture = !!(state.lastMove?.didCapture || didCapture);
    const turnHadReachedHome = !!(state.lastMove?.reachedHome || reachedHome);
    const earnedExtraTurn = isTurnComplete && (rolledDoubles || turnHadCapture || turnHadReachedHome);

    const turnPassedToOpponent = isTurnComplete && !earnedExtraTurn;
    const keepDoubleStreak = !turnPassedToOpponent && rolledDoubles;
    const keepSixStreak = !turnPassedToOpponent && rolledDoubleSix;

    const turnOrderList = (state.turnOrder || ['BLUE', 'RED']).map((s) => String(s).toUpperCase() as LudoQuadrantSide);
    const currentTurnUpper = String(state.turn).toUpperCase() as LudoQuadrantSide;
    let nextTurn = currentTurnUpper;
    let nextHasRolled = !isTurnComplete;
    let nextDice: [number, number] | null = isTurnComplete ? null : state.dice;

    if (isTurnComplete) {
      if (earnedExtraTurn) {
        nextTurn = currentTurnUpper;
        nextHasRolled = false;
        nextDice = null;
      } else {
        const currentIndex = turnOrderList.indexOf(currentTurnUpper);
        nextTurn = turnOrderList[(currentIndex + 1) % turnOrderList.length];
        nextHasRolled = false;
        nextDice = null;
      }
    }

    const intermediateState: LudoGameState = {
      ...state,
      players: newPlayers,
      turn: nextTurn,
      dice: nextDice,
      remainingDice: finalRemainingDice,
      hasRolledDice: nextHasRolled,
      consecutiveDoubles: keepDoubleStreak ? (state.consecutiveDoubles || 0) : 0,
      consecutiveSixes: keepSixStreak ? (state.consecutiveSixes || 0) : 0,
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

    const gameOverCheck = this.isGameOver(intermediateState);
    if (gameOverCheck && gameOverCheck.isOver) {
      const seats = (intermediateState.turnOrder || []).map((s) => String(s).toUpperCase() as LudoQuadrantSide);
      const winnerSides = this.getPlayerSides(gameOverCheck.winnerSide, intermediateState.turnOrder);
      intermediateState.isGameOver = true;
      intermediateState.winner = gameOverCheck.winnerSide;
      intermediateState.loser = seats.find((s) => !winnerSides.includes(s)) || null;
    }

    return intermediateState;
  }

  isGameOver(state: LudoGameState): { isOver: boolean; winnerSide: LudoQuadrantSide; reason: string } | null {
    if (!state || !state.players) return null;

    const getFinished = (side: LudoQuadrantSide): number => {
      const p = state.players[side] || (state.players as any)[String(side).toLowerCase()];
      return p?.finishedCount || 0;
    };

    if (LudoEngine.isPairedDuel(state.turnOrder)) {
      for (const seat of state.turnOrder.map((s) => String(s).toUpperCase() as LudoQuadrantSide)) {
        const controlled = this.getPlayerSides(seat, state.turnOrder);
        const allFinished = controlled.length > 0 && controlled.every((quad) => getFinished(quad) >= LudoEngine.TOKENS_PER_QUADRANT);
        if (allFinished) {
          return { isOver: true, winnerSide: seat, reason: 'ALL_TOKENS_HOME' };
        }
      }
      return null;
    }

    for (const side of Object.keys(state.players)) {
      const quadSide = side.toUpperCase() as LudoQuadrantSide;
      if (getFinished(quadSide) >= LudoEngine.TOKENS_PER_QUADRANT) {
        return { isOver: true, winnerSide: quadSide, reason: 'ALL_TOKENS_HOME' };
      }
    }

    return null;
  }
}

export const ludoEngine = new LudoEngine();
export default ludoEngine;
