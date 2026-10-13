import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { playSound } from '@/utils/sound';
import { resolveBoardSkin, resolveBoardSkinOpacity, resolveSkinName, OPENSEA_CHARACTERS } from '@/utils/user';
import { Star, ArrowRight, ArrowDown, ArrowLeft, ArrowUp } from 'lucide-react';
import toast from 'react-hot-toast';
import PieceShatterFX, { ShatterEvent } from '@/components/game/PieceShatterFX';
import ludoEngine, { LudoGameState, LudoQuadrantSide } from '@/lib/games/ludo/LudoEngine';

export type LudoColor = 'blue' | 'red' | 'green' | 'yellow';

export interface LudoToken {
  id: number;
  color: LudoColor;
  step: number; // -1: Yard, 0..50: Track, 51..55: Home stretch, 56: Finished
}

export const mapLudoEnginePlayersToTokens = (playersState: any): LudoToken[] => {
  const result: LudoToken[] = [];
  if (!playersState) return result;

  const colorConfigs: { key: string; color: LudoColor; offset: number }[] = [
    { key: 'BLUE', color: 'blue', offset: 0 },
    { key: 'RED', color: 'red', offset: 4 },
    { key: 'GREEN', color: 'green', offset: 8 },
    { key: 'YELLOW', color: 'yellow', offset: 12 },
  ];

  colorConfigs.forEach(({ key, color, offset }) => {
    const playerData = playersState[key] || playersState[key.toLowerCase()];
    if (playerData?.tokens) {
      playerData.tokens.forEach((t: any, idx: number) => {
        const step = t.state === 'YARD' || t.position === 0 ? -1 : Math.min(t.position - 1, 56);
        result.push({
          id: idx + offset,
          color,
          step,
        });
      });
    } else {
      for (let i = 0; i < 4; i++) {
        result.push({ id: i + offset, color, step: -1 });
      }
    }
  });

  return result;
};

interface LandscapeLudoBoardProps {
  currentTurnColor?: 'blue' | 'red' | 'green' | 'yellow';
  playerColor?: 'blue' | 'red' | 'green' | 'yellow';
  isPlayerTurn?: boolean;
  isBotMatch?: boolean;
  diceVal?: number | [number, number] | null;
  remainingDice?: number[] | null;
  playerAvatar?: string;
  opponentAvatar?: string;
  greenAvatar?: string;
  yellowAvatar?: string;
  onPawnClick?: (pawnId: string) => void;
  onMoveMade?: (move: { side: 'BLUE' | 'RED' | 'GREEN' | 'YELLOW'; tokenId: number; dieValue?: number }) => void;
  onMoveCompleted?: (newTurn: 'blue' | 'red' | 'green' | 'yellow') => void;
  onGameEnd?: (winner: 'blue' | 'red' | 'green' | 'yellow') => void;
  onCapture?: (data: { capturedPiece: string; isPlayer: boolean; xPercent?: number; yPercent?: number }) => void;
  onRollDice?: () => void;
  theme?: string;
  boardBackgroundUrl?: string;
  boardSkinOpacity?: number;
  propTokens?: LudoToken[] | null;
  aiDifficulty?: 'easy' | 'medium' | 'hard';
}

const TRACK_COORDS: [number, number][] = [
  [6, 1],  [6, 2],  [6, 3],  [6, 4],  [6, 5],
  [5, 6],  [4, 6],  [3, 6],  [2, 6],  [1, 6],  [0, 6],
  [0, 7],
  [0, 8],  [1, 8],  [2, 8],  [3, 8],  [4, 8],  [5, 8],
  [6, 9],  [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8],  [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5],  [8, 4],  [8, 3],  [8, 2],  [8, 1],  [8, 0],
  [7, 0],
  [6, 0]
];

const GREEN_START_INDEX = 0;
const YELLOW_START_INDEX = 13;
const BLUE_START_INDEX = 26;
const RED_START_INDEX = 39;

const GREEN_HOME_STRETCH: [number, number][] = [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]];
const YELLOW_HOME_STRETCH: [number, number][] = [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]];
const BLUE_HOME_STRETCH: [number, number][] = [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]];
const RED_HOME_STRETCH: [number, number][] = [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]];

const STAR_SAFE_INDICES = new Set([8, 21, 34, 47]);

function Realistic3DDice({ 
  value, 
  isRolling, 
  isPlayable,
  isUsed = false,
  isSelected = false,
  onClick,
}: { 
  value: number; 
  isRolling: boolean; 
  isPlayable: boolean; 
  isUsed?: boolean;
  isSelected?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
}) {
  const v = Math.min(6, Math.max(0, Number(value) || 0));

  const renderPips = () => {
    switch (v) {
      case 0:
        return null;
      case 1:
        return (
          <div className="w-full h-full flex items-center justify-center">
            <div className="w-3.5 h-3.5 sm:w-4.5 sm:h-4.5 md:w-5 md:h-5 rounded-full bg-[#DC2626] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8),0_1px_1px_rgba(255,255,255,0.7)]" />
          </div>
        );
      case 2:
        return (
          <div className="w-full h-full p-1 sm:p-1.5 flex flex-col justify-between">
            <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3 md:h-3 rounded-full bg-[#0F172A] self-start shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3 md:h-3 rounded-full bg-[#0F172A] self-end shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
          </div>
        );
      case 3:
        return (
          <div className="w-full h-full p-1 sm:p-1.5 flex flex-col justify-between">
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 md:w-2.5 md:h-2.5 rounded-full bg-[#0F172A] self-start shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 md:w-2.5 md:h-2.5 rounded-full bg-[#0F172A] self-center shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 md:w-2.5 md:h-2.5 rounded-full bg-[#0F172A] self-end shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
          </div>
        );
      case 4:
        return (
          <div className="w-full h-full p-1 sm:p-1.5 grid grid-cols-2 grid-rows-2 gap-1 place-items-center">
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 md:w-2.5 md:h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 md:w-2.5 md:h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 md:w-2.5 md:h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 md:w-2.5 md:h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
          </div>
        );
      case 5:
        return (
          <div className="w-full h-full p-0.5 sm:p-1 grid grid-cols-3 grid-rows-3 place-items-center">
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#DC2626] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
          </div>
        );
      case 6:
      default:
        return (
          <div className="w-full h-full p-0.5 sm:p-1 grid grid-cols-2 grid-rows-3 gap-y-0.5 place-items-center">
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
          </div>
        );
    }
  };

  const dimCls = 'w-9 h-9 sm:w-11 sm:h-11 md:w-13 md:h-13';

  return (
    <div 
      onClick={(e) => {
        if (onClick) {
          e.stopPropagation();
          onClick();
        }
      }}
      className={`relative ${dimCls} transition-all select-none ${
        isRolling ? 'animate-spin' : isPlayable && !isUsed ? (isSelected ? 'scale-110' : 'hover:scale-105 cursor-pointer') : ''
      } ${isUsed ? 'opacity-30 grayscale contrast-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <div className={`w-full h-full rounded-xl bg-gradient-to-br from-[#FFFFFF] via-[#F8FAFC] to-[#CBD5E1] border-2 shadow-[inset_0_2px_3px_rgba(255,255,255,0.95),0_3px_6px_rgba(0,0,0,0.45)] flex items-center justify-center relative overflow-hidden ${
        isSelected && !isUsed 
          ? 'border-[#00E5FF] ring-2 ring-[#00E5FF] shadow-[0_0_14px_rgba(0,229,255,0.95)] z-20 scale-105' 
          : isPlayable && !isUsed 
            ? 'border-[#38BDF8] ring-1 ring-[#38BDF8]/70 shadow-[0_0_8px_rgba(56,189,248,0.6)]' 
            : 'border-[#475569]'
      }`}>
        <div className="absolute top-0 left-0 right-0 h-2/5 bg-gradient-to-b from-white/95 via-white/40 to-transparent pointer-events-none" />
        {renderPips()}
      </div>
    </div>
  );
}

function computeUsedDice(rolls: [number, number], remaining: number[] | null | undefined): [boolean, boolean] {
  if (remaining === null || remaining === undefined) return [false, false];
  if (Array.isArray(remaining) && remaining.length === 0) return [true, true];
  const pool = [...remaining];
  const used: [boolean, boolean] = [true, true];

  const idx0 = pool.indexOf(rolls[0]);
  if (idx0 !== -1) {
    used[0] = false;
    pool.splice(idx0, 1);
  }

  const idx1 = pool.indexOf(rolls[1]);
  if (idx1 !== -1) {
    used[1] = false;
    pool.splice(idx1, 1);
  }

  return used;
}

function LandscapeLudoBoard({
  currentTurnColor = 'blue',
  playerColor = 'blue',
  isPlayerTurn = true,
  isBotMatch = true,
  diceVal,
  remainingDice,
  playerAvatar = OPENSEA_CHARACTERS[0].image,
  opponentAvatar = OPENSEA_CHARACTERS[1].image,
  greenAvatar = OPENSEA_CHARACTERS[3].image,
  yellowAvatar = OPENSEA_CHARACTERS[4].image,
  onPawnClick,
  onMoveMade,
  onMoveCompleted,
  onGameEnd,
  onCapture,
  onRollDice,
  theme = 'classic',
  boardBackgroundUrl,
  boardSkinOpacity,
  propTokens,
  aiDifficulty = 'hard',
}: LandscapeLudoBoardProps) {
  const activeSkin = boardBackgroundUrl || resolveBoardSkin();
  const hasSkin = Boolean(activeSkin);
  const opacity = (boardSkinOpacity ?? resolveBoardSkinOpacity()) / 100;
  const userEquippedAvatar = typeof window !== 'undefined' ? localStorage.getItem('equipped_nft_avatar') : null;
  const effectivePlayerAvatar = activeSkin || userEquippedAvatar || playerAvatar || OPENSEA_CHARACTERS[0].image;

  const [quadrantSkins, setQuadrantSkins] = useState<{
    green: string;
    yellow: string;
    red: string;
    blue: string;
  }>({
    green: greenAvatar || OPENSEA_CHARACTERS[1]?.image || '/images/nfts/argonaut.svg',
    yellow: yellowAvatar || OPENSEA_CHARACTERS[3]?.image || '/images/nfts/mfer.png',
    red: (playerColor === 'red' ? effectivePlayerAvatar : opponentAvatar) || OPENSEA_CHARACTERS[4]?.image || '/images/nfts/pudgy_penguin.png',
    blue: (playerColor === 'blue' ? effectivePlayerAvatar : opponentAvatar) || OPENSEA_CHARACTERS[0]?.image || '/images/nfts/starlight.png',
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const loadQuadrantSkins = () => {
        const savedGreen = localStorage.getItem('bsf_ludo_quadrant_green');
        const savedYellow = localStorage.getItem('bsf_ludo_quadrant_yellow');
        const savedRed = localStorage.getItem('bsf_ludo_quadrant_red');
        const savedBlue = localStorage.getItem('bsf_ludo_quadrant_blue');
        setQuadrantSkins({
          green: savedGreen || greenAvatar || OPENSEA_CHARACTERS[1]?.image || '/images/nfts/argonaut.svg',
          yellow: savedYellow || yellowAvatar || OPENSEA_CHARACTERS[3]?.image || '/images/nfts/mfer.png',
          red: savedRed || (playerColor === 'red' ? effectivePlayerAvatar : opponentAvatar) || OPENSEA_CHARACTERS[4]?.image || '/images/nfts/pudgy_penguin.png',
          blue: savedBlue || (playerColor === 'blue' ? effectivePlayerAvatar : opponentAvatar) || OPENSEA_CHARACTERS[0]?.image || '/images/nfts/starlight.png',
        });
      };
      loadQuadrantSkins();

      const handleQuadrantUpdate = (e: any) => {
        if (e.detail) {
          setQuadrantSkins((prev) => ({ ...prev, ...e.detail }));
        } else {
          loadQuadrantSkins();
        }
      };

      window.addEventListener('bsf_quadrant_skins_updated', handleQuadrantUpdate);
      return () => {
        window.removeEventListener('bsf_quadrant_skins_updated', handleQuadrantUpdate);
      };
    }
  }, [greenAvatar, yellowAvatar, effectivePlayerAvatar, opponentAvatar, playerColor]);

  // 16 Tokens across 4 quadrants: Blue (0..3), Red (4..7), Green (8..11), Yellow (12..15)
  const [tokens, setTokens] = useState<LudoToken[]>([
    { id: 0, color: 'blue', step: -1 }, { id: 1, color: 'blue', step: -1 },
    { id: 2, color: 'blue', step: -1 }, { id: 3, color: 'blue', step: -1 },
    { id: 4, color: 'red', step: -1 }, { id: 5, color: 'red', step: -1 },
    { id: 6, color: 'red', step: -1 }, { id: 7, color: 'red', step: -1 },
    { id: 8, color: 'green', step: -1 }, { id: 9, color: 'green', step: -1 },
    { id: 10, color: 'green', step: -1 }, { id: 11, color: 'green', step: -1 },
    { id: 12, color: 'yellow', step: -1 }, { id: 13, color: 'yellow', step: -1 },
    { id: 14, color: 'yellow', step: -1 }, { id: 15, color: 'yellow', step: -1 },
  ]);

  const [activeRolls, setActiveRolls] = useState<[number, number]>([0, 0]);
  const [usedDice, setUsedDice] = useState<[boolean, boolean]>([false, false]);
  const [selectedDieIndex, setSelectedDieIndex] = useState<0 | 1 | null>(null);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [hasRolled, setHasRolled] = useState<boolean>(false);
  const [localShatterEvent, setLocalShatterEvent] = useState<ShatterEvent | null>(null);

  useEffect(() => {
    if (!isBotMatch && propTokens && Array.isArray(propTokens) && propTokens.length > 0) {
      setTokens(propTokens);
    }
  }, [propTokens, isBotMatch]);

  const tokensRef = useRef(tokens);
  tokensRef.current = tokens;
  const isPlayerTurnRef = useRef(isPlayerTurn);
  isPlayerTurnRef.current = isPlayerTurn;
  const hasRolledRef = useRef(hasRolled);
  hasRolledRef.current = hasRolled;
  const isBotExecutingRef = useRef(false);
  const botInnerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  if (isPlayerTurn) isBotExecutingRef.current = false;

  const getGlobalTrackIndex = (color: LudoColor, step: number): number | null => {
    if (step < 0 || step >= 51) return null;
    let base = 0;
    if (color === 'green') base = GREEN_START_INDEX;
    else if (color === 'yellow') base = YELLOW_START_INDEX;
    else if (color === 'blue') base = BLUE_START_INDEX;
    else if (color === 'red') base = RED_START_INDEX;
    return (base + step) % 52;
  };

  const getTokenCoordinate = (token: LudoToken): [number, number] | null => {
    if (token.step === -1 || token.step >= 56) return null;
    if (token.step < 51) {
      const globalIdx = getGlobalTrackIndex(token.color, token.step);
      return globalIdx !== null ? TRACK_COORDS[globalIdx] : null;
    } else {
      const stretchIdx = token.step - 51;
      if (token.color === 'green') return GREEN_HOME_STRETCH[stretchIdx] || [7, 5];
      else if (token.color === 'yellow') return YELLOW_HOME_STRETCH[stretchIdx] || [5, 7];
      else if (token.color === 'blue') return BLUE_HOME_STRETCH[stretchIdx] || [7, 9];
      else return RED_HOME_STRETCH[stretchIdx] || [9, 7];
    }
  };

  // Live Multiplayer Dice & Remaining Dice Synchronization.
  // The keys must distinguish [] from null/undefined: an empty pool means "rolled and fully
  // spent" while null means "no roll at all", and those produce different usedDice/hasRolled.
  // A plain join() collapses both to '' and the effect never re-runs on that transition.
  const describeDice = (v: unknown) =>
    Array.isArray(v) ? `a:${v.join(',')}` : v === null || v === undefined ? 'none' : `v:${String(v)}`;
  const diceValSyncKey = describeDice(diceVal);
  const remainingDiceSyncKey = describeDice(remainingDice);

  useEffect(() => {
    if (isBotMatch) return;
    if (diceVal !== undefined && diceVal !== null) {
      const rolls: [number, number] = Array.isArray(diceVal) && diceVal.length >= 2
        ? [diceVal[0], diceVal[1]]
        : typeof diceVal === 'number' && diceVal > 0
        ? [diceVal, 0]
        : [0, 0];
      setActiveRolls(rolls);

      const rem = remainingDice !== undefined && remainingDice !== null
        ? remainingDice
        : (Array.isArray(diceVal) ? diceVal : [diceVal]);

      const computed = computeUsedDice(rolls, rem);
      setUsedDice(computed);

      const hasRemaining = Array.isArray(rem) && rem.length > 0;
      // A roll is playable when we have unspent dice and it is our turn (or our active unspent roll).
      const shouldBeRolled = Boolean((isPlayerTurn || hasRemaining) && hasRemaining && (!computed[0] || !computed[1]));
      setHasRolled(shouldBeRolled);

      if (hasRemaining && (isPlayerTurn || shouldBeRolled)) {
        if (!computed[0]) {
          setSelectedDieIndex(0);
        } else if (!computed[1]) {
          setSelectedDieIndex(1);
        } else {
          setSelectedDieIndex(null);
        }
      } else {
        setSelectedDieIndex(null);
      }
    } else {
      // No dice rolled yet or dice cleared for next turn.
      // Distinguish:
      // 1. Transient null while an active roll still contains unspent dice in remainingDice
      // 2. Authoritative end-of-roll where remainingDice is empty or null (Case A: Opponent Turn, or Case B: Bonus Turn)
      const hasUnspentRemaining = Array.isArray(remainingDice) && remainingDice.length > 0;

      if (!isPlayerTurn || !hasRolledRef.current || !hasUnspentRemaining) {
        setActiveRolls([0, 0]);
        setHasRolled(false);
        setUsedDice([false, false]);
        setSelectedDieIndex(null);
      }
    }
  }, [diceValSyncKey, remainingDiceSyncKey, isPlayerTurn, isBotMatch]);

  useEffect(() => {
    if (isBotMatch) { 
      setHasRolled(false); 
      setUsedDice([false, false]); 
      setSelectedDieIndex(null);
    }
  }, [isPlayerTurn, isBotMatch]);

  // 1v1 / Practice: Player controls 2 ADJACENT quadrants (8 tokens total: Blue+Yellow or Red+Green)
  const activePlayerColor: LudoColor = (playerColor || 'blue').toLowerCase() as LudoColor;
  const isBlueSide = activePlayerColor === 'blue' || activePlayerColor === 'yellow';
  const playerControlledColors: LudoColor[] = isBlueSide ? ['blue', 'yellow'] : ['red', 'green'];
  const oppControlledColors: LudoColor[] = isBlueSide ? ['red', 'green'] : ['blue', 'yellow'];
  const playerTurnSideUpper: LudoQuadrantSide = isBlueSide ? 'BLUE' : 'RED';
  const botTurnSideUpper: LudoQuadrantSide = isBlueSide ? 'RED' : 'BLUE';

  const practiceStateRef = useRef<LudoGameState>(
    ludoEngine.createInitialState(isBlueSide ? ['BLUE', 'RED'] : ['RED', 'BLUE'])
  );

  const botExecutionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const botRollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const botMoveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const botBonusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearAllBotTimers = () => {
    if (botExecutionTimerRef.current) clearTimeout(botExecutionTimerRef.current);
    if (botRollTimerRef.current) clearTimeout(botRollTimerRef.current);
    if (botMoveTimerRef.current) clearTimeout(botMoveTimerRef.current);
    if (botBonusTimerRef.current) clearTimeout(botBonusTimerRef.current);
    botExecutionTimerRef.current = null;
    botRollTimerRef.current = null;
    botMoveTimerRef.current = null;
    botBonusTimerRef.current = null;
  };

  const handlePlayerRollDice = () => {
    if (isRolling || !isPlayerTurn || hasRolled) {
      if (!isPlayerTurn) toast.error("Wait for your turn to roll!", { id: 'ludo-turn', duration: 800 });
      return;
    }
    if (!isBotMatch) { 
      onRollDice?.(); 
      return; 
    }

    if (practiceStateRef.current.turn !== playerTurnSideUpper) {
      console.warn('[Practice Ludo] Player roll rejected: state turn is', practiceStateRef.current.turn, 'expected', playerTurnSideUpper);
      return;
    }

    setIsRolling(true);
    playSound('dice');
    setTimeout(() => {
      setIsRolling(false);
      try {
        const nextState = ludoEngine.rollDice(practiceStateRef.current, playerTurnSideUpper);
        practiceStateRef.current = nextState;
        const rolls = nextState.dice || [1, 1];
        setActiveRolls(rolls);
        const computed = computeUsedDice(rolls, nextState.remainingDice);
        setUsedDice(computed);
        setHasRolled(nextState.hasRolledDice);
        setTokens(mapLudoEnginePlayersToTokens(nextState.players));

        if (nextState.autoPassed) {
          toast(`Rolled [${rolls.join(', ')}] (No valid moves)`, { duration: 900 });
          setTimeout(() => {
            setHasRolled(false);
            setActiveRolls([0, 0]);
            setUsedDice([false, false]);
            onMoveCompleted?.(nextState.turn.toLowerCase() as any);
          }, 600);
        } else {
          if (rolls[0] === rolls[1]) {
            toast.success(`Doubles [${rolls[0]}, ${rolls[1]}]! Bonus turn!`, { duration: 1200 });
          }
          if (!computed[0]) setSelectedDieIndex(0);
          else if (!computed[1]) setSelectedDieIndex(1);
        }
      } catch (err: any) {
        console.warn('Practice roll error:', err);
      }
    }, 450);
  };

  // Dedicated Bot Turn Orchestrator (authoritative practiceStateRef loop)
  const triggerBotTurn = () => {
    if (!isBotMatch) return;
    if (practiceStateRef.current.isGameOver) return;

    // Strict Turn Invariant: Bot only executes when practiceStateRef says it is the bot's turn
    if (practiceStateRef.current.turn !== botTurnSideUpper) {
      console.log('[Practice Ludo] triggerBotTurn skipped: current turn is', practiceStateRef.current.turn, 'expected', botTurnSideUpper);
      return;
    }

    if (isBotExecutingRef.current) return;
    isBotExecutingRef.current = true;
    clearAllBotTimers();

    botExecutionTimerRef.current = setTimeout(() => {
      if (isPlayerTurnRef.current || practiceStateRef.current.turn !== botTurnSideUpper) {
        isBotExecutingRef.current = false;
        setIsRolling(false);
        return;
      }

      setIsRolling(true);
      playSound('dice');

      botRollTimerRef.current = setTimeout(() => {
        setIsRolling(false);
        try {
          if (practiceStateRef.current.turn !== botTurnSideUpper) {
            console.warn('[Practice Ludo] Bot roll aborted: turn changed to', practiceStateRef.current.turn);
            isBotExecutingRef.current = false;
            return;
          }

          const botState = ludoEngine.rollDice(practiceStateRef.current, botTurnSideUpper);
          practiceStateRef.current = botState;
          const rolls = botState.dice || [1, 1];
          setActiveRolls(rolls);
          setHasRolled(botState.hasRolledDice);
          setUsedDice(computeUsedDice(rolls, botState.remainingDice));

          if (botState.autoPassed) {
            toast(`Bot rolled [${rolls.join(', ')}] (No valid moves)`, { duration: 900 });
            botBonusTimerRef.current = setTimeout(() => {
              isBotExecutingRef.current = false;
              setHasRolled(false);
              setActiveRolls([0, 0]);
              setUsedDice([false, false]);
              onMoveCompleted?.(botState.turn.toLowerCase() as any);
            }, 600);
            return;
          }

          // Execute bot moves sequentially using authoritative LudoEngine rules
          const executeNextBotMove = () => {
            if (practiceStateRef.current.isGameOver) {
              setTokens(mapLudoEnginePlayersToTokens(practiceStateRef.current.players));
              setHasRolled(false);
              setActiveRolls([0, 0]);
              setUsedDice([false, false]);
              isBotExecutingRef.current = false;
              onGameEnd?.(practiceStateRef.current.winner?.toLowerCase() as any);
              return;
            }

            // If all dice from this roll are exhausted:
            if (!practiceStateRef.current.hasRolledDice || !practiceStateRef.current.remainingDice || practiceStateRef.current.remainingDice.length === 0) {
              setTokens(mapLudoEnginePlayersToTokens(practiceStateRef.current.players));
              setHasRolled(false);
              setActiveRolls([0, 0]);
              setUsedDice([false, false]);
              isBotExecutingRef.current = false;

              const nextTurn = practiceStateRef.current.turn;
              if (nextTurn === botTurnSideUpper) {
                // CASE B: BONUS TURN (Doubles, Capture, or Reached Home)
                toast('Bot earned an extra turn! Rolling...', { duration: 800 });
                onMoveCompleted?.(nextTurn.toLowerCase() as any);
                botBonusTimerRef.current = setTimeout(() => {
                  triggerBotTurn();
                }, 600);
              } else {
                // CASE A: NORMAL TURN END (Turn passes to human)
                onMoveCompleted?.(nextTurn.toLowerCase() as any);
              }
              return;
            }

            // Check turn match invariant before finding moves
            if (practiceStateRef.current.turn !== botTurnSideUpper) {
              console.error('[Practice Ludo] Turn state mismatch in executeNextBotMove:', {
                stateTurn: practiceStateRef.current.turn,
                botTurnSideUpper,
              });
              setHasRolled(false);
              setActiveRolls([0, 0]);
              setUsedDice([false, false]);
              isBotExecutingRef.current = false;
              onMoveCompleted?.(practiceStateRef.current.turn.toLowerCase() as any);
              return;
            }

            const available = ludoEngine.getAvailableMoves(practiceStateRef.current, botTurnSideUpper);
            if (available.length === 0) {
              // Genuine blocked moves with remaining dice
              setTokens(mapLudoEnginePlayersToTokens(practiceStateRef.current.players));
              setHasRolled(false);
              setActiveRolls([0, 0]);
              setUsedDice([false, false]);
              isBotExecutingRef.current = false;

              // Auto-advance turn if blocked
              practiceStateRef.current = {
                ...practiceStateRef.current,
                hasRolledDice: false,
                remainingDice: [],
                turn: ludoEngine.getPlayerSides(practiceStateRef.current.turn, practiceStateRef.current.turnOrder).includes(playerTurnSideUpper)
                  ? playerTurnSideUpper
                  : playerTurnSideUpper,
              };
              onMoveCompleted?.(practiceStateRef.current.turn.toLowerCase() as any);
              return;
            }

            // Score legal moves: capture (+200), reach home (+150), enter track (+100), advance (+pos)
            available.sort((a, b) => {
              const scoreA = a.action === 'ENTER_TRACK' ? 100 : (a.toPosition === 57 ? 150 : (a.toPosition || 0));
              const scoreB = b.action === 'ENTER_TRACK' ? 100 : (b.toPosition === 57 ? 150 : (b.toPosition || 0));
              return scoreB - scoreA;
            });

            const chosen = available[0];
            try {
              const updated = ludoEngine.applyMove(practiceStateRef.current, {
                side: chosen.side,
                tokenId: chosen.tokenId,
                dieValue: chosen.dieValue,
              });
              practiceStateRef.current = updated;
              setTokens(mapLudoEnginePlayersToTokens(updated.players));
              setUsedDice(computeUsedDice(updated.dice || rolls, updated.remainingDice));

              if (chosen.action === 'ENTER_TRACK') playSound('yardLaunch');
              else playSound('move');

              if (updated.lastMove?.didCapture) {
                playSound('capture');
                toast('⚔️ Bot captured your token!', { icon: '⚔️' });
              }

              if (updated.isGameOver) {
                setHasRolled(false);
                setActiveRolls([0, 0]);
                setUsedDice([false, false]);
                isBotExecutingRef.current = false;
                onGameEnd?.(updated.winner?.toLowerCase() as any);
                return;
              }

              if (updated.hasRolledDice && updated.remainingDice && updated.remainingDice.length > 0) {
                botMoveTimerRef.current = setTimeout(executeNextBotMove, 450);
              } else {
                setHasRolled(false);
                setActiveRolls([0, 0]);
                setUsedDice([false, false]);
                isBotExecutingRef.current = false;

                const nextTurn = updated.turn;
                if (nextTurn === botTurnSideUpper) {
                  // BONUS TURN
                  toast('Bot earned an extra turn! Rolling...', { duration: 800 });
                  onMoveCompleted?.(nextTurn.toLowerCase() as any);
                  botBonusTimerRef.current = setTimeout(() => {
                    triggerBotTurn();
                  }, 600);
                } else {
                  // Turn handed over to player
                  onMoveCompleted?.(nextTurn.toLowerCase() as any);
                }
              }
            } catch (moveErr: any) {
              console.error('[Practice Ludo] Bot move execution error:', moveErr);
              isBotExecutingRef.current = false;
              setHasRolled(false);
            }
          };

          botMoveTimerRef.current = setTimeout(executeNextBotMove, 400);
        } catch (err: any) {
          console.warn('Bot turn error:', err);
          isBotExecutingRef.current = false;
        }
      }, 500);
    }, 550);
  };

  // Bot Turn Automation (Practice / AI Mode using canonical LudoEngine)
  useEffect(() => {
    if (!isBotMatch) return;
    if (isPlayerTurn) {
      isBotExecutingRef.current = false;
      setIsRolling(false);
      clearAllBotTimers();
      return;
    }

    if (practiceStateRef.current.turn === botTurnSideUpper && !isBotExecutingRef.current) {
      triggerBotTurn();
    }

    return () => {
      clearAllBotTimers();
      setIsRolling(false);
      isBotExecutingRef.current = false;
    };
  }, [isPlayerTurn, isBotMatch, botTurnSideUpper]);

  const handleTokenClick = (tokenId: number) => {
    const hasUnspent = (!usedDice[0] && activeRolls[0] > 0) || (!usedDice[1] && activeRolls[1] > 0);
    if (!isPlayerTurn || !hasRolled || !hasUnspent) {
      return;
    }
    const token = tokens.find((t) => t.id === tokenId);
    if (!token || !playerControlledColors.includes(token.color)) return;
    const [d1, d2] = activeRolls;
    const isD1Avail = !usedDice[0] && d1 > 0; 
    const isD2Avail = !usedDice[1] && d2 > 0;
    if (!isD1Avail && !isD2Avail) return;

    // 1. Handling Yard Piece Launch (Instant auto-consume of 6)
    if (token.step === -1) {
      let launchDieIdx: 0 | 1 | null = null;
      if (selectedDieIndex !== null && !usedDice[selectedDieIndex] && activeRolls[selectedDieIndex] === 6) {
        launchDieIdx = selectedDieIndex;
      } else if (isD1Avail && d1 === 6) {
        launchDieIdx = 0;
      } else if (isD2Avail && d2 === 6) {
        launchDieIdx = 1;
      }

      if (launchDieIdx !== null) {
        playSound('yardLaunch');

        if (isBotMatch) {
          try {
            const updated = ludoEngine.applyMove(practiceStateRef.current, {
              side: token.color.toUpperCase() as any,
              tokenId: (token.id % 4) + 1,
              dieValue: 6,
            });
            practiceStateRef.current = updated;
            setTokens(mapLudoEnginePlayersToTokens(updated.players));
            const newUsed = computeUsedDice(updated.dice || activeRolls, updated.remainingDice);
            setUsedDice(newUsed);
            setHasRolled(updated.hasRolledDice);

            if (updated.isGameOver) {
              setHasRolled(false);
              setActiveRolls([0, 0]);
              setUsedDice([false, false]);
              onGameEnd?.(updated.winner?.toLowerCase() as any);
            } else if (!updated.hasRolledDice) {
              setSelectedDieIndex(null);
              setHasRolled(false);
              setActiveRolls([0, 0]);
              setUsedDice([false, false]);
              onMoveCompleted?.(updated.turn.toLowerCase() as any);
            } else {
              const otherIdx: 0 | 1 = launchDieIdx === 0 ? 1 : 0;
              if (!newUsed[otherIdx]) setSelectedDieIndex(otherIdx);
            }
          } catch (e: any) {
            toast.error(e.message || 'Illegal move');
          }
          return;
        }

        // Optimistic UI for multiplayer: advance token out of yard immediately
        setTokens((prev) =>
          prev.map((t) => (t.id === token.id ? { ...t, step: 0 } : t))
        );
        const nextUsedYard: [boolean, boolean] = [...usedDice];
        nextUsedYard[launchDieIdx] = true;
        setUsedDice(nextUsedYard);

        // Emit move to multiplayer socket with 1-indexed tokenId (1..4) and dieValue (6)
        onMoveMade?.({ 
          side: token.color.toUpperCase() as any, 
          tokenId: (token.id % 4) + 1,
          dieValue: 6 
        });

        const otherIdx: 0 | 1 = launchDieIdx === 0 ? 1 : 0;
        if (!nextUsedYard[otherIdx]) {
          setSelectedDieIndex(otherIdx);
        } else {
          setSelectedDieIndex(null);
        }
        return;
      } else {
        toast.error('Need a 6 to bring this token out of the yard!', { id: 'ludo-yard-error', duration: 1000 });
        return;
      }
    }

    // 2. Handling Track Piece Movement (Auto-selecting legal die)
    let moveDieIdx: 0 | 1 | null = null;
    if (selectedDieIndex !== null && !usedDice[selectedDieIndex] && token.step + activeRolls[selectedDieIndex] <= 56) {
      moveDieIdx = selectedDieIndex;
    } else if (isD1Avail && token.step + d1 <= 56) {
      moveDieIdx = 0;
    } else if (isD2Avail && token.step + d2 <= 56) {
      moveDieIdx = 1;
    }

    if (moveDieIdx === null) {
      toast.error('Cannot overshoot home!', { id: 'ludo-overshoot', duration: 1000 });
      return;
    }

    const moveVal = activeRolls[moveDieIdx];
    playSound('move');

    if (isBotMatch) {
      try {
        const updated = ludoEngine.applyMove(practiceStateRef.current, {
          side: token.color.toUpperCase() as any,
          tokenId: (token.id % 4) + 1,
          dieValue: moveVal,
        });
        practiceStateRef.current = updated;
        setTokens(mapLudoEnginePlayersToTokens(updated.players));
        const newUsed = computeUsedDice(updated.dice || activeRolls, updated.remainingDice);
        setUsedDice(newUsed);
        setHasRolled(updated.hasRolledDice);

        if (updated.lastMove?.didCapture) {
          playSound('capture');
          toast.success('Captured opponent token!');
        }

        if (updated.isGameOver) {
          setHasRolled(false);
          setActiveRolls([0, 0]);
          setUsedDice([false, false]);
          onGameEnd?.(updated.winner?.toLowerCase() as any);
        } else if (!updated.hasRolledDice) {
          setSelectedDieIndex(null);
          setHasRolled(false);
          setActiveRolls([0, 0]);
          setUsedDice([false, false]);
          onMoveCompleted?.(updated.turn.toLowerCase() as any);
        } else {
          const remainingIdx: 0 | 1 = moveDieIdx === 0 ? 1 : 0;
          if (!newUsed[remainingIdx]) setSelectedDieIndex(remainingIdx);
        }
      } catch (e: any) {
        toast.error(e.message || 'Illegal move');
      }
      return;
    }

    // Optimistic UI for multiplayer: advance token step immediately
    setTokens((prev) =>
      prev.map((t) => (t.id === token.id ? { ...t, step: t.step + moveVal } : t))
    );
    const nextUsedTrack: [boolean, boolean] = [...usedDice];
    nextUsedTrack[moveDieIdx] = true;
    setUsedDice(nextUsedTrack);

    // Emit move to multiplayer socket with 1-indexed tokenId (1..4) and dieValue
    onMoveMade?.({ 
      side: token.color.toUpperCase() as any, 
      tokenId: (token.id % 4) + 1,
      dieValue: moveVal 
    });

    const remainingIdx: 0 | 1 = moveDieIdx === 0 ? 1 : 0;
    if (!nextUsedTrack[remainingIdx]) {
      setSelectedDieIndex(remainingIdx);
    } else {
      setSelectedDieIndex(null);
    }
  };

  const blueYardTokens = useMemo(() => tokens.filter((t) => t.color === 'blue' && t.step === -1), [tokens]);
  const redYardTokens = useMemo(() => tokens.filter((t) => t.color === 'red' && t.step === -1), [tokens]);
  const greenYardTokens = useMemo(() => tokens.filter((t) => t.color === 'green' && t.step === -1), [tokens]);
  const yellowYardTokens = useMemo(() => tokens.filter((t) => t.color === 'yellow' && t.step === -1), [tokens]);

  // Spatial index: Map of "row,col" -> tokens array. Reduces 1,152 coordinate calculations per render to 16 O(1) lookups
  const tokensByCoord = useMemo(() => {
    const map = new Map<string, LudoToken[]>();
    for (const t of tokens) {
      const coord = getTokenCoordinate(t);
      if (coord) {
        const key = `${coord[0]},${coord[1]}`;
        const existing = map.get(key) || [];
        existing.push(t);
        map.set(key, existing);
      }
    }
    return map;
  }, [tokens]);

  // Helper to render tokens at exact (row, col) with 3D stacked chips layout
  const renderTokensAt = (r: number, c: number) => {
    const presentTokens = tokensByCoord.get(`${r},${c}`);
    if (!presentTokens || presentTokens.length === 0) return null;

    const isStacked = presentTokens.length > 1;

    return (
      <div className="absolute inset-0 flex items-center justify-center p-0.5 z-20 pointer-events-none">
        {presentTokens.map((tok, idx) => {
          const isMine = playerControlledColors.includes(tok.color);
          const [d1, d2] = activeRolls;
          const isD1Avail = !usedDice[0] && d1 > 0;
          const isD2Avail = !usedDice[1] && d2 > 0;
          const canMoveWithSelected = selectedDieIndex !== null && !usedDice[selectedDieIndex] && activeRolls[selectedDieIndex] > 0 && (tok.step + activeRolls[selectedDieIndex] <= 56);
          const canMoveAny = (isD1Avail && tok.step + d1 <= 56) || (isD2Avail && tok.step + d2 <= 56);
          const canMove = isMine && isPlayerTurn && hasRolled && (isD1Avail || isD2Avail) && (canMoveWithSelected || canMoveAny);
          const stackOffset = isStacked ? (idx * 2.5) : 0;

          return (
            <div
              key={tok.id}
              onClick={(e) => {
                e.stopPropagation();
                if (isMine) handleTokenClick(tok.id);
              }}
              style={{
                transform: isStacked ? `translate(${stackOffset - (presentTokens.length - 1) * 2}px, ${-stackOffset + (presentTokens.length - 1) * 2}px)` : undefined,
                zIndex: (canMove ? 35 : 20) + idx,
              }}
              className={`absolute w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white border-2 border-black flex items-center justify-center p-0.5 shadow-[0_2px_4px_rgba(0,0,0,0.5)] pointer-events-auto transform-gpu ${
                canMove ? 'cursor-pointer scale-115 ring-2 ring-[#00E5FF] animate-bounce shadow-[0_0_10px_rgba(0,229,255,0.9)] z-40' : isMine ? 'cursor-pointer hover:scale-110 transition-transform duration-100' : ''
              }`}
            >
              <img
                src={`/assets/pieces/ludo/token_${tok.color}.jpg`}
                alt={`${tok.color} pawn`}
                className="w-full h-full object-contain rounded-full"
              />
            </div>
          );
        })}

        {isStacked && (
          <div 
            style={{ zIndex: 45 }}
            className="absolute -top-1 -right-1 px-1 py-0.2 rounded-full bg-black/90 border border-amber-400 text-[7px] font-black text-amber-300 shadow-md pointer-events-none select-none"
          >
            ×{presentTokens.length}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col items-center justify-center w-full max-w-[680px] max-h-[76vh] aspect-square select-none relative p-1">
      <div 
        className="grid w-full h-full aspect-square relative border-2 border-black rounded-2xl overflow-hidden bg-[#0B101D] shadow-2xl p-0.5"
        style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))', gridTemplateRows: 'repeat(15, minmax(0, 1fr))' }}
      >
        {activeSkin && (
          <div className="absolute inset-0 bg-cover bg-center pointer-events-none z-0" style={{ backgroundImage: `url(${activeSkin})`, opacity: opacity }} />
        )}

        {/* GREEN BASE (Top-Left: Rows 0..5, Cols 0..5) */}
        <div 
          className="col-span-6 row-span-6 bg-[#00A859] border-r-2 border-b-2 border-black p-1.5 flex items-center justify-center relative overflow-hidden rounded-tl-xl z-10"
        >
          <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
            <img src={quadrantSkins.green} alt="Green" className="w-full h-full object-cover opacity-60" />
            <div className="absolute top-1 left-1 px-1.5 rounded bg-black/80 text-[7px] font-black text-[#00A859]">GREEN</div>
            <div className="absolute inset-0 p-2 grid grid-cols-2 grid-rows-2 gap-1.5 place-items-center">
              {[8, 9, 10, 11].map((id) => (
                <div 
                  key={id} 
                  onClick={(e) => { e.stopPropagation(); handleTokenClick(id); }}
                  className={`w-6 h-6 rounded-full bg-white/90 border-2 border-black flex items-center justify-center p-0.5 shadow ${
                    isPlayerTurn && hasRolled && ((!usedDice[0] && activeRolls[0] === 6) || (!usedDice[1] && activeRolls[1] === 6)) && greenYardTokens.some(t => t.id === id) && playerControlledColors.includes('green')
                      ? 'ring-2 ring-[#00E5FF] animate-bounce cursor-pointer scale-110'
                      : 'cursor-pointer'
                  }`}
                >
                  {greenYardTokens.some(t => t.id === id) && (
                    <img src="/assets/pieces/ludo/token_green.jpg" alt="green token" className="w-full h-full object-contain rounded-full" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* TOP ARM (Yellow track & Green home stretch: Rows 0..5, Cols 6..8) */}
        <div className={`col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-b-2 border-black p-[1px] z-10 ${hasSkin ? 'bg-black/30' : 'bg-white'}`}>
          {Array(18).fill(null).map((_, i) => {
            const r = Math.floor(i / 3);
            const c = 6 + (i % 3);
            const isYellowHome = c === 7 && r >= 1;
            const isYellowStart = r === 1 && c === 8;
            return (
              <div 
                key={i} 
                className={`relative rounded-sm border border-black/70 flex items-center justify-center ${
                  isYellowHome ? 'bg-[#FFDE00]' : isYellowStart ? 'bg-[#FFDE00]/70' : ''
                }`}
              >
                {isYellowStart && <Star className="w-2.5 h-2.5 text-black fill-black/60 opacity-80" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* YELLOW BASE (Top-Right: Rows 0..5, Cols 9..14) */}
        <div 
          className="col-span-6 row-span-6 bg-[#FFDE00] border-l-2 border-b-2 border-black p-1.5 flex items-center justify-center relative overflow-hidden rounded-tr-xl z-10"
        >
          <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
            <img src={quadrantSkins.yellow} alt="Yellow" className="w-full h-full object-cover opacity-60" />
            <div className="absolute top-1 right-1 px-1.5 rounded bg-black/80 text-[7px] font-black text-[#FFDE00]">YELLOW</div>
            <div className="absolute inset-0 p-2 grid grid-cols-2 grid-rows-2 gap-1.5 place-items-center">
              {[12, 13, 14, 15].map((id) => (
                <div 
                  key={id} 
                  onClick={(e) => { e.stopPropagation(); handleTokenClick(id); }}
                  className={`w-6 h-6 rounded-full bg-white/90 border-2 border-black flex items-center justify-center p-0.5 shadow ${
                    isPlayerTurn && hasRolled && ((!usedDice[0] && activeRolls[0] === 6) || (!usedDice[1] && activeRolls[1] === 6)) && yellowYardTokens.some(t => t.id === id) && playerControlledColors.includes('yellow')
                      ? 'ring-2 ring-[#00E5FF] animate-bounce cursor-pointer scale-110'
                      : 'cursor-pointer'
                  }`}
                >
                  {yellowYardTokens.some(t => t.id === id) && (
                    <img src="/assets/pieces/ludo/token_yellow.jpg" alt="yellow token" className="w-full h-full object-contain rounded-full" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* LEFT ARM (Green start & stretch: Rows 6..8, Cols 0..5) */}
        <div className={`col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-r-2 border-black p-[1px] z-10 ${hasSkin ? 'bg-black/30' : 'bg-white'}`}>
          {Array(18).fill(null).map((_, i) => {
            const r = 6 + Math.floor(i / 6);
            const c = i % 6;
            const isGreenHome = r === 7 && c >= 1;
            const isGreenStart = r === 6 && c === 1;
            return (
              <div 
                key={i} 
                className={`relative rounded-sm border border-black/70 flex items-center justify-center ${
                  isGreenHome ? 'bg-[#00A859]' : isGreenStart ? 'bg-[#00A859]/70' : ''
                }`}
              >
                {isGreenStart && <Star className="w-2.5 h-2.5 text-white fill-white/60 opacity-80" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* CENTER / DUAL 3D ACRYLIC DICE ZONE (Rows 6..8, Cols 6..8) */}
        <div 
          onClick={(e) => {
            e.stopPropagation();
            if (isPlayerTurn && !hasRolled && !isRolling) {
              handlePlayerRollDice();
            }
          }}
          className="col-span-3 row-span-3 relative border-2 border-black overflow-hidden bg-white flex items-center justify-center cursor-pointer z-10 p-0.5"
        >
          {/* 4 Colored Triangles */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-0 left-0 right-0 h-1/2 bg-[#FFDE00]" style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }} />
            <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-[#E60000]" style={{ clipPath: 'polygon(0 100%, 100% 100%, 50% 0)' }} />
            <div className="absolute top-0 bottom-0 left-0 w-1/2 bg-[#00A859]" style={{ clipPath: 'polygon(0 0, 0 100%, 100% 50%)' }} />
            <div className="absolute top-0 bottom-0 right-0 w-1/2 bg-[#0072CE]" style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 50%)' }} />
          </div>

          {/* Dual 3D Acrylic Dice in center */}
          <div className="relative z-10 w-full h-full flex items-center justify-center gap-1.5 sm:gap-2 p-1 bg-black/80 rounded-xl border border-white/40 shadow-2xl transition-transform active:scale-95">
            <Realistic3DDice 
              value={activeRolls[0]} 
              isRolling={isRolling} 
              isPlayable={isPlayerTurn && !hasRolled} 
              isUsed={usedDice[0]} 
              isSelected={hasRolled && selectedDieIndex === 0 && !usedDice[0]}
              onClick={() => {
                if (isPlayerTurn && !hasRolled && !isRolling) {
                  handlePlayerRollDice();
                } else if (hasRolled && !usedDice[0]) {
                  setSelectedDieIndex(0);
                }
              }}
            />
            <Realistic3DDice 
              value={activeRolls[1]} 
              isRolling={isRolling} 
              isPlayable={isPlayerTurn && !hasRolled} 
              isUsed={usedDice[1]} 
              isSelected={hasRolled && selectedDieIndex === 1 && !usedDice[1]}
              onClick={() => {
                if (isPlayerTurn && !hasRolled && !isRolling) {
                  handlePlayerRollDice();
                } else if (hasRolled && !usedDice[1]) {
                  setSelectedDieIndex(1);
                }
              }}
            />
          </div>
        </div>

        {/* RIGHT ARM (Blue start & stretch: Rows 6..8, Cols 9..14) */}
        <div className={`col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-l-2 border-black p-[1px] z-10 ${hasSkin ? 'bg-black/30' : 'bg-white'}`}>
          {Array(18).fill(null).map((_, i) => {
            const r = 6 + Math.floor(i / 6);
            const c = 9 + (i % 6);
            const isBlueHome = r === 7 && c <= 13;
            const isBlueStart = r === 8 && c === 13;
            return (
              <div 
                key={i} 
                className={`relative rounded-sm border border-black/70 flex items-center justify-center ${
                  isBlueHome ? 'bg-[#0072CE]' : isBlueStart ? 'bg-[#0072CE]/70' : ''
                }`}
              >
                {isBlueStart && <Star className="w-2.5 h-2.5 text-white fill-white/60 opacity-80" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* RED BASE (Bottom-Left: Rows 9..14, Cols 0..5) */}
        <div 
          className="col-span-6 row-span-6 bg-[#E60000] border-r-2 border-t-2 border-black p-1.5 flex items-center justify-center relative overflow-hidden rounded-bl-xl z-10"
        >
          <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
            <img src={quadrantSkins.red} alt="Red" className="w-full h-full object-cover opacity-80" />
            <div className="absolute top-1 left-1 px-1.5 rounded bg-black/80 text-[7px] font-black text-[#E60000]">RED</div>
            <div className="absolute inset-0 p-2 grid grid-cols-2 grid-rows-2 gap-1.5 place-items-center">
              {[4, 5, 6, 7].map((id) => (
                <div 
                  key={id} 
                  onClick={(e) => { e.stopPropagation(); handleTokenClick(id); }}
                  className={`w-6 h-6 rounded-full bg-white/90 border-2 border-black flex items-center justify-center p-0.5 shadow ${
                    isPlayerTurn && hasRolled && ((!usedDice[0] && activeRolls[0] === 6) || (!usedDice[1] && activeRolls[1] === 6)) && redYardTokens.some(t => t.id === id) && playerControlledColors.includes('red')
                      ? 'ring-2 ring-[#00E5FF] animate-bounce cursor-pointer scale-110'
                      : 'cursor-pointer'
                  }`}
                >
                  {redYardTokens.some(t => t.id === id) && (
                    <img src="/assets/pieces/ludo/token_red.jpg" alt="red token" className="w-full h-full object-contain rounded-full" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* BOTTOM ARM (Red home stretch & Blue track: Rows 9..14, Cols 6..8) */}
        <div className={`col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-t-2 border-black p-[1px] z-10 ${hasSkin ? 'bg-black/30' : 'bg-white'}`}>
          {Array(18).fill(null).map((_, i) => {
            const r = 9 + Math.floor(i / 3);
            const c = 6 + (i % 3);
            const isRedHome = c === 7 && r <= 13;
            const isRedStart = r === 13 && c === 6;
            return (
              <div 
                key={i} 
                className={`relative rounded-sm border border-black/70 flex items-center justify-center ${
                  isRedHome ? 'bg-[#E60000]' : isRedStart ? 'bg-[#E60000]/70' : ''
                }`}
              >
                {isRedStart && <Star className="w-2.5 h-2.5 text-white fill-white/60 opacity-80" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* BLUE BASE (Bottom-Right: Rows 9..14, Cols 9..14) */}
        <div 
          className="col-span-6 row-span-6 bg-[#0072CE] border-l-2 border-t-2 border-black p-1.5 flex items-center justify-center relative overflow-hidden rounded-br-xl z-10"
        >
          <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
            <img src={quadrantSkins.blue} alt="Blue" className="w-full h-full object-cover opacity-80" />
            <div className="absolute top-1 right-1 px-1.5 rounded bg-black/80 text-[7px] font-black text-[#0072CE]">BLUE</div>
            <div className="absolute inset-0 p-2 grid grid-cols-2 grid-rows-2 gap-1.5 place-items-center">
              {[0, 1, 2, 3].map((id) => (
                <div 
                  key={id} 
                  onClick={(e) => { e.stopPropagation(); handleTokenClick(id); }}
                  className={`w-6 h-6 rounded-full bg-white/90 border-2 border-black flex items-center justify-center p-0.5 shadow ${
                    isPlayerTurn && hasRolled && ((!usedDice[0] && activeRolls[0] === 6) || (!usedDice[1] && activeRolls[1] === 6)) && blueYardTokens.some(t => t.id === id) && playerControlledColors.includes('blue')
                      ? 'ring-2 ring-[#00E5FF] animate-bounce cursor-pointer scale-110'
                      : 'cursor-pointer'
                  }`}
                >
                  {blueYardTokens.some(t => t.id === id) && (
                    <img src="/assets/pieces/ludo/token_blue.jpg" alt="blue token" className="w-full h-full object-contain rounded-full" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* In-Board Piece Shatter FX */}
        <PieceShatterFX event={localShatterEvent} onComplete={() => setLocalShatterEvent(null)} />
      </div>
    </div>
  );
}

export default React.memo(LandscapeLudoBoard, (prevProps, nextProps) => {
  return (
    prevProps.isPlayerTurn === nextProps.isPlayerTurn &&
    prevProps.diceVal === nextProps.diceVal &&
    prevProps.remainingDice === nextProps.remainingDice &&
    prevProps.propTokens === nextProps.propTokens &&
    prevProps.playerColor === nextProps.playerColor &&
    prevProps.currentTurnColor === nextProps.currentTurnColor &&
    prevProps.isBotMatch === nextProps.isBotMatch &&
    prevProps.theme === nextProps.theme &&
    prevProps.boardBackgroundUrl === nextProps.boardBackgroundUrl &&
    prevProps.boardSkinOpacity === nextProps.boardSkinOpacity &&
    prevProps.aiDifficulty === nextProps.aiDifficulty
  );
});
