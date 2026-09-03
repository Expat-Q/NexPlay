import React, { useState, useEffect, useRef } from 'react';
import { playSound } from '@/utils/sound';
import { resolveBoardSkin, resolveBoardSkinOpacity, resolveSkinName, OPENSEA_CHARACTERS } from '@/utils/user';
import { Star, ArrowRight, ArrowDown, ArrowLeft, ArrowUp } from 'lucide-react';
import toast from 'react-hot-toast';

export interface LudoToken {
  id: number;
  color: 'blue' | 'red';
  step: number; // -1: Yard, 0..50: Track, 51..55: Home stretch, 56: Finished
}

interface LandscapeLudoBoardProps {
  currentTurnColor?: 'blue' | 'red';
  playerColor?: 'blue' | 'red';
  isPlayerTurn?: boolean;
  isBotMatch?: boolean;
  diceVal?: number | null;
  playerAvatar?: string;
  opponentAvatar?: string;
  greenAvatar?: string;
  yellowAvatar?: string;
  onPawnClick?: (pawnId: string) => void;
  onMoveMade?: (move: { side: 'BLUE' | 'RED'; tokenId: number }) => void;
  onMoveCompleted?: (newTurn: 'blue' | 'red') => void;
  onGameEnd?: (winner: 'blue' | 'red') => void;
  onRollDice?: () => void;
  theme?: string;
  boardBackgroundUrl?: string;
  boardSkinOpacity?: number;
  propTokens?: LudoToken[] | null;
  aiDifficulty?: 'easy' | 'medium' | 'hard';
}

// 52 Global Board Track Cells (row, col) in 15x15 standard Ludo (Clockwise from Green Start [6, 1])
const TRACK_COORDS: [number, number][] = [
  [6, 1],  [6, 2],  [6, 3],  [6, 4],  [6, 5],   // 0-4   (Green Start at 0: [6, 1])
  [5, 6],  [4, 6],  [3, 6],  [2, 6],  [1, 6],  [0, 6], // 5-10  (Top arm left)
  [0, 7],                                              // 11    (Top center)
  [0, 8],  [1, 8],  [2, 8],  [3, 8],  [4, 8],  [5, 8], // 12-17 (Yellow Start at 13: [1, 8])
  [6, 9],  [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], // 18-23 (Right arm top)
  [7, 14],                                             // 24    (Right center)
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],  // 25-30 (Blue Start at 26: [8, 13])
  [9, 8],  [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], // 31-36 (Bottom arm right)
  [14, 7],                                             // 37    (Bottom center)
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],  // 38-43 (Red Start at 39: [13, 6])
  [8, 5],  [8, 4],  [8, 3],  [8, 2],  [8, 1],  [8, 0],   // 44-49 (Left arm bottom)
  [7, 0],                                              // 50    (Left center)
  [6, 0]                                               // 51    (Left top corner)
];

// Start tile indexes on the 52 common track
const GREEN_START_INDEX = 0;   // [6, 1]  (Top-Left Green yard)
const YELLOW_START_INDEX = 13; // [1, 8]  (Top-Right Yellow yard)
const BLUE_START_INDEX = 26;   // [8, 13] (Bottom-Right Blue yard)
const RED_START_INDEX = 39;    // [13, 6] (Bottom-Left Red yard)

// Home stretch columns (5 cells before center)
const GREEN_HOME_STRETCH: [number, number][] = [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]];
const YELLOW_HOME_STRETCH: [number, number][] = [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]];
const BLUE_HOME_STRETCH: [number, number][] = [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]];
const RED_HOME_STRETCH: [number, number][] = [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]];

// Protected Safe Star Tiles (Tiles with ⭐ stars)
const STAR_SAFE_INDICES = new Set([8, 21, 34, 47]);

/**
 * High-Definition 3D Realistic Acrylic/Resin Tournament Dice
 */
function Realistic3DDice({ 
  value, 
  isRolling, 
  isPlayable 
}: { 
  value: number; 
  isRolling: boolean; 
  isPlayable: boolean; 
}) {
  const v = Math.min(6, Math.max(1, value || 1));

  const renderPips = () => {
    switch (v) {
      case 1:
        return (
          <div className="w-full h-full flex items-center justify-center">
            <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#DC2626] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8),0_1px_1px_rgba(255,255,255,0.7)]" />
          </div>
        );
      case 2:
        return (
          <div className="w-full h-full p-1.5 flex flex-col justify-between">
            <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] self-start shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] self-end shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
          </div>
        );
      case 3:
        return (
          <div className="w-full h-full p-1.5 flex flex-col justify-between">
            <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] self-start shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] self-center shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] self-end shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
          </div>
        );
      case 4:
        return (
          <div className="w-full h-full p-1.5 grid grid-cols-2 grid-rows-2 gap-1 place-items-center">
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
          </div>
        );
      case 5:
        return (
          <div className="w-full h-full p-1 grid grid-cols-3 grid-rows-3 place-items-center">
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div />
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div />
            <div className="w-2.5 h-2.5 rounded-full bg-[#DC2626] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div />
            <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div />
            <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
          </div>
        );
      case 6:
      default:
        return (
          <div className="w-full h-full p-1 grid grid-cols-2 grid-rows-3 gap-y-0.5 place-items-center">
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
            <div className="w-2 h-2 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
          </div>
        );
    }
  };

  return (
    <div className={`relative w-10 h-10 sm:w-12 sm:h-12 transition-transform select-none ${
      isRolling ? 'animate-spin' : isPlayable ? 'animate-bounce hover:scale-110' : 'hover:scale-105'
    }`}>
      {/* 3D Realistic Soft Drop Shadow */}
      <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-4/5 h-2 bg-black/40 rounded-full blur-[2px]" />
      
      {/* 3D Acrylic Die Body */}
      <div className={`w-full h-full rounded-xl bg-gradient-to-br from-[#FFFFFF] via-[#F8FAFC] to-[#CBD5E1] border-2 border-[#64748B] shadow-[inset_0_2px_3px_rgba(255,255,255,0.95),0_6px_12px_rgba(0,0,0,0.4)] flex items-center justify-center relative overflow-hidden ${
        isPlayable ? 'ring-3 ring-[#00E5FF] shadow-[0_0_16px_rgba(0,229,255,0.9)]' : ''
      }`}>
        {/* Specular 3D Curved Light Sheen */}
        <div className="absolute top-0 left-0 right-0 h-2/5 bg-gradient-to-b from-white/90 via-white/40 to-transparent pointer-events-none" />
        
        {/* Dice Pips */}
        {renderPips()}
      </div>
    </div>
  );
}

export default function LandscapeLudoBoard({
  currentTurnColor = 'blue',
  playerColor = 'blue',
  isPlayerTurn = true,
  isBotMatch = true,
  diceVal,
  playerAvatar = OPENSEA_CHARACTERS[0].image,
  opponentAvatar = OPENSEA_CHARACTERS[1].image,
  greenAvatar = OPENSEA_CHARACTERS[3].image,
  yellowAvatar = OPENSEA_CHARACTERS[4].image,
  onPawnClick,
  onMoveMade,
  onMoveCompleted,
  onGameEnd,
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
    green: greenAvatar || OPENSEA_CHARACTERS[1]?.image || '/images/nfts/beyond_hands.jpeg',
    yellow: yellowAvatar || OPENSEA_CHARACTERS[3]?.image || '/images/nfts/mfer.png',
    red: (playerColor === 'red' ? effectivePlayerAvatar : opponentAvatar) || OPENSEA_CHARACTERS[4]?.image || '/images/nfts/pudgy_penguin.png',
    blue: (playerColor === 'blue' ? effectivePlayerAvatar : opponentAvatar) || OPENSEA_CHARACTERS[0]?.image || '/images/nfts/dinos_of_wallstreet.png',
  });
  const [editingQuadrant, setEditingQuadrant] = useState<'green' | 'yellow' | 'red' | 'blue' | null>(null);
  const [botTurnKey, setBotTurnKey] = useState<number>(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedGreen = localStorage.getItem('bsf_ludo_quadrant_green');
      const savedYellow = localStorage.getItem('bsf_ludo_quadrant_yellow');
      const savedRed = localStorage.getItem('bsf_ludo_quadrant_red');
      const savedBlue = localStorage.getItem('bsf_ludo_quadrant_blue');
      setQuadrantSkins({
        green: savedGreen || greenAvatar || OPENSEA_CHARACTERS[1]?.image || '/images/nfts/beyond_hands.jpeg',
        yellow: savedYellow || yellowAvatar || OPENSEA_CHARACTERS[3]?.image || '/images/nfts/mfer.png',
        red: savedRed || (playerColor === 'red' ? effectivePlayerAvatar : opponentAvatar) || OPENSEA_CHARACTERS[4]?.image || '/images/nfts/pudgy_penguin.png',
        blue: savedBlue || (playerColor === 'blue' ? effectivePlayerAvatar : opponentAvatar) || OPENSEA_CHARACTERS[0]?.image || '/images/nfts/dinos_of_wallstreet.png',
      });
    }
  }, [greenAvatar, yellowAvatar, effectivePlayerAvatar, opponentAvatar, playerColor]);

  const handleSelectQuadrantSkin = (quadrant: 'green' | 'yellow' | 'red' | 'blue', skinUrl: string) => {
    playSound('button');
    setQuadrantSkins(prev => ({ ...prev, [quadrant]: skinUrl }));
    if (typeof window !== 'undefined') {
      localStorage.setItem(`bsf_ludo_quadrant_${quadrant}`, skinUrl);
    }
    toast.success(`Equipped skin for ${quadrant.toUpperCase()} quadrant!`, { icon: '🎴' });
    setEditingQuadrant(null);
  };

  // 4 Blue Tokens (IDs 0..3) and 4 Red Tokens (IDs 4..7)
  const [tokens, setTokens] = useState<LudoToken[]>([
    { id: 0, color: 'blue', step: -1 },
    { id: 1, color: 'blue', step: -1 },
    { id: 2, color: 'blue', step: -1 },
    { id: 3, color: 'blue', step: -1 },
    { id: 4, color: 'red', step: -1 },
    { id: 5, color: 'red', step: -1 },
    { id: 6, color: 'red', step: -1 },
    { id: 7, color: 'red', step: -1 },
  ]);

  const [activeRoll, setActiveRoll] = useState<number | null>(null);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [hasRolled, setHasRolled] = useState<boolean>(false);

  // Synchronize authoritative tokens from Socket.IO server in live matches
  useEffect(() => {
    if (!isBotMatch && propTokens && Array.isArray(propTokens) && propTokens.length > 0) {
      setTokens(propTokens);
    }
  }, [propTokens, isBotMatch]);

  // Reference to current state for bot timer execution without stale closure
  const tokensRef = useRef(tokens);
  tokensRef.current = tokens;

  const isPlayerTurnRef = useRef(isPlayerTurn);
  isPlayerTurnRef.current = isPlayerTurn;

  const isBotExecutingRef = useRef(false);
  const botInnerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const botBonusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  if (isPlayerTurn) {
    isBotExecutingRef.current = false;
  }

  // Convert token color + relative step into global 0..51 common track index
  const getGlobalTrackIndex = (color: 'blue' | 'red', step: number): number | null => {
    if (step < 0 || step >= 51) return null;
    const base = color === 'red' ? RED_START_INDEX : BLUE_START_INDEX;
    return (base + step) % 52;
  };

  // Convert token color + relative step into global (row, col) coordinate
  const getTokenCoordinate = (token: LudoToken): [number, number] | null => {
    if (token.step === -1 || token.step >= 56) return null;

    if (token.step < 51) {
      const globalIdx = getGlobalTrackIndex(token.color, token.step);
      return globalIdx !== null ? TRACK_COORDS[globalIdx] : null;
    } else {
      const stretchIdx = token.step - 51;
      if (token.color === 'red') {
        return RED_HOME_STRETCH[stretchIdx] || [8, 7];
      } else {
        return BLUE_HOME_STRETCH[stretchIdx] || [7, 8];
      }
    }
  };

  // Sync external diceVal prop if triggered from outside controls or server
  useEffect(() => {
    if (diceVal !== undefined && diceVal !== null && diceVal > 0) {
      if (isPlayerTurn) {
        handlePlayerDiceResult(diceVal);
      } else {
        // Opponent rolled: show rolled value on visual dice, but do not activate local tokens
        setActiveRoll(diceVal);
        setHasRolled(false);
      }
    } else {
      // Server cleared dice (e.g. move completed / turn passed) — clear local roll state
      setActiveRoll(null);
      setHasRolled(false);
    }
  }, [diceVal]);

  // Reset roll state whenever turn leaves this player
  useEffect(() => {
    if (!isPlayerTurn) {
      setHasRolled(false);
    }
  }, [isPlayerTurn]);

  // Dice Roller Execution for Player
  const handlePlayerRollDice = () => {
    if (isRolling || !isPlayerTurn || hasRolled) {
      if (!isPlayerTurn) toast.error("Wait for your turn to roll!", { id: 'ludo-turn', duration: 800 });
      return;
    }

    if (!isBotMatch) {
      onRollDice?.();
      return;
    }

    setIsRolling(true);
    playSound('dice');

    setTimeout(() => {
      const rolled = Math.floor(Math.random() * 6) + 1;
      setIsRolling(false);
      handlePlayerDiceResult(rolled);
    }, 380);
  };

  const handlePlayerDiceResult = (rolled: number) => {
    setActiveRoll(rolled);
    setHasRolled(true);

    const playerTokens = tokensRef.current.filter(t => t.color === playerColor);
    const canLaunch = rolled === 6 && playerTokens.some(t => t.step === -1);
    const canAdvance = playerTokens.some(t => t.step >= 0 && t.step + rolled <= 56);

    const playerColorName = playerColor.charAt(0).toUpperCase() + playerColor.slice(1);
    const oppColor = playerColor === 'blue' ? 'red' : 'blue';

    if (!canLaunch && !canAdvance) {
      toast(`Rolled a ${rolled} (No valid moves)`, { icon: '🎲', duration: 800 });
      setTimeout(() => {
        setHasRolled(false);
        onMoveCompleted?.(oppColor);
      }, 750);
    } else {
      if (canLaunch && !canAdvance) {
        toast.success(`Rolled a 6! Tap ${playerColorName} Yard to launch`, { duration: 900 });
      } else {
        toast(`Rolled a ${rolled}! Tap your ${playerColorName} token to move`, { icon: '🎲', duration: 800 });
      }
    }
  };

  // Compute highlight destination tiles for Player's movable tokens
  const destinationCoords: [number, number][] = React.useMemo(() => {
    if (!isPlayerTurn || !hasRolled || !activeRoll) return [];
    const playerTokens = tokens.filter(t => t.color === playerColor);
    const dests: [number, number][] = [];
    const startIdx = playerColor === 'red' ? RED_START_INDEX : BLUE_START_INDEX;

    playerTokens.forEach(tok => {
      if (tok.step === -1 && activeRoll === 6) {
        dests.push(TRACK_COORDS[startIdx]);
      } else if (tok.step >= 0 && tok.step + activeRoll <= 56) {
        const fakeToken = { ...tok, step: tok.step + activeRoll };
        const coord = getTokenCoordinate(fakeToken);
        if (coord) dests.push(coord);
      }
    });

    return dests;
  }, [isPlayerTurn, hasRolled, activeRoll, tokens, playerColor]);

  // Grandmaster Bot Execution Timer (Ruthless tactical decision scoring)
  useEffect(() => {
    if (!isBotMatch || isPlayerTurn || isBotExecutingRef.current) return;
    isBotExecutingRef.current = true;

    const botExecutionTimer = setTimeout(() => {
      if (isPlayerTurnRef.current) {
        isBotExecutingRef.current = false;
        return;
      }

      const rolled = Math.floor(Math.random() * 6) + 1;
      setActiveRoll(rolled);
      playSound('dice');

      botInnerTimeoutRef.current = setTimeout(() => {
        if (isPlayerTurnRef.current) {
          isBotExecutingRef.current = false;
          return;
        }

        const currentTokens = tokensRef.current;
        const oppColor = playerColor === 'blue' ? 'red' : 'blue';
        const botTokens = currentTokens.filter((t) => t.color === oppColor);

        // AI decision: Prioritize captures > launch yard on 6 > home finish > safe star > furthest advance
        const launchOption = (rolled === 6 && botTokens.find(t => t.step === -1)) ? botTokens.find(t => t.step === -1) : null;
        const advanceOptions = botTokens.filter(t => t.step >= 0 && t.step + rolled <= 56);

        let chosen = null;

        if (aiDifficulty === 'hard' || aiDifficulty === 'medium') {
          let bestScore = -9999;
          const candidates = [...advanceOptions, ...(launchOption ? [launchOption] : [])];

          for (const candidate of candidates) {
            let score = 0;
            if (candidate.step === -1 && rolled === 6) {
              score += 130; // Launch fresh token out of yard
            } else {
              const testStep = candidate.step + rolled;
              // Reaching home / finish
              if (testStep === 56) score += 300; // Finish game piece!
              else if (testStep >= 51) score += 180; // Safe runway

              // Check if lands on capture (ruthless knockout)
              const testGlobalIdx = getGlobalTrackIndex(oppColor, testStep);
              if (testGlobalIdx !== null && !STAR_SAFE_INDICES.has(testGlobalIdx)) {
                const hasVictim = currentTokens.some(t => t.color === playerColor && t.step >= 0 && t.step < 51 && getGlobalTrackIndex(playerColor, t.step) === testGlobalIdx);
                if (hasVictim) score += 350; // Massive reward for knocking out player
              }

              // Star safe tile landing
              if (testGlobalIdx !== null && STAR_SAFE_INDICES.has(testGlobalIdx)) {
                score += 85;
              }

              // Escape vulnerability: check if moving away from an active player token behind us
              const currentGlobalIdx = getGlobalTrackIndex(oppColor, candidate.step);
              if (currentGlobalIdx !== null && !STAR_SAFE_INDICES.has(currentGlobalIdx)) {
                const underThreat = currentTokens.some(t => {
                  if (t.color !== playerColor || t.step < 0 || t.step > 50) return false;
                  const playerIdx = getGlobalTrackIndex(playerColor, t.step);
                  if (playerIdx === null) return false;
                  const diff = (currentGlobalIdx - playerIdx + 52) % 52;
                  return diff >= 1 && diff <= 6;
                });
                if (underThreat) score += 160; // Escape imminent capture!
              }

              // Furthest advance bonus
              score += (testStep / 56) * 40;
            }

            if (score > bestScore) {
              bestScore = score;
              chosen = candidate;
            }
          }
        } else {
          chosen = launchOption || advanceOptions[0] || null;
        }

        if (!chosen) {
          toast(`Bot rolled ${rolled} (No moves)`, { icon: '🤖', duration: 700 });
          setHasRolled(false);
          isBotExecutingRef.current = false;
          onMoveCompleted?.(playerColor);
          return;
        }

        if (chosen.step === -1 && rolled === 6) {
          playSound('yardLaunch');
        } else {
          playSound('move');
        }

        const nextTokens = currentTokens.map((t) => {
          if (t.id !== chosen!.id) return t;
          if (t.step === -1 && rolled === 6) {
            return { ...t, step: 0 };
          }
          const newStep = t.step + rolled;
          if (newStep === 56) playSound('crowning');
          return { ...t, step: Math.min(newStep, 56) };
        });

        // Check if Bot captured Player's Blue token
        const movedBot = nextTokens.find((t) => t.id === chosen!.id);
        let finalTokens = nextTokens;
        let botCaptured = false;

        if (movedBot && movedBot.step >= 0 && movedBot.step < 51) {
          const botGlobalIdx = getGlobalTrackIndex(oppColor, movedBot.step);

          if (botGlobalIdx !== null && !STAR_SAFE_INDICES.has(botGlobalIdx)) {
            finalTokens = nextTokens.map((t) => {
              if (t.color === playerColor && t.step >= 0 && t.step < 51) {
                const victimGlobalIdx = getGlobalTrackIndex(playerColor, t.step);
                if (victimGlobalIdx === botGlobalIdx) {
                  botCaptured = true;
                  playSound('capture');
                  toast.error(`⚔️ Bot captured your ${playerColor.charAt(0).toUpperCase() + playerColor.slice(1)} token back to Yard!`, { duration: 1000 });
                  return { ...t, step: -1 };
                }
              }
              return t;
            });
          }
        }

        setTokens(finalTokens);
        setHasRolled(false);
        isBotExecutingRef.current = false;

        const botFinished = finalTokens.filter((t) => t.color === oppColor && t.step === 56).length;
        if (botFinished >= 4) {
          playSound('defeat');
          onGameEnd?.(oppColor);
          return;
        }

        if ((rolled === 6 || botCaptured) && botFinished < 4) {
          toast(botCaptured ? 'Bot gets a bonus roll for capture!' : 'Bot rolled a 6 and gets a bonus roll!', { icon: '🎲', duration: 800 });
          botBonusTimeoutRef.current = setTimeout(() => {
            setBotTurnKey((k) => k + 1);
          }, 800);
        } else {
          onMoveCompleted?.(playerColor);
        }
      }, 500);
    }, 550);

    return () => {
      clearTimeout(botExecutionTimer);
      if (botInnerTimeoutRef.current) clearTimeout(botInnerTimeoutRef.current);
      if (botBonusTimeoutRef.current) clearTimeout(botBonusTimeoutRef.current);
      isBotExecutingRef.current = false;
    };
  }, [isPlayerTurn, isBotMatch, botTurnKey]);

  // Player clicks token to move
  const handleTokenClick = (tokenId: number) => {
    if (!isPlayerTurn) {
      toast.error("Wait for your turn!", { id: 'ludo-turn', duration: 800 });
      return;
    }

    if (!hasRolled || !activeRoll) {
      toast('Click the center dice to roll first!', { icon: '🎲', duration: 800 });
      return;
    }
    const roll = activeRoll;
    const token = tokens.find((t) => t.id === tokenId);
    if (!token || token.color !== playerColor) return;

    if (token.step === -1 && roll !== 6) {
      toast.error('Need a 6 to launch from Yard!', { duration: 800 });
      return;
    }

    if (token.step >= 0 && token.step + roll > 56) {
      toast.error('Roll is too high to enter Home!', { duration: 800 });
      return;
    }

    let moved = false;
    const next = tokens.map((t) => {
      if (t.id !== tokenId) return t;
      if (t.step === -1 && roll === 6) {
        playSound('yardLaunch');
        moved = true;
        return { ...t, step: 0 };
      }
      if (t.step >= 0 && t.step + roll <= 56) {
        playSound('move');
        const newStep = t.step + roll;
        if (newStep === 56) playSound('crowning');
        moved = true;
        return { ...t, step: newStep };
      }
      return t;
    });

    if (!moved) return;

    // Check capture of opponent token
    const opponentColor = playerColor === 'blue' ? 'red' : 'blue';
    const movedToken = next.find((t) => t.id === tokenId);
    let finalNext = next;
    let playerCaptured = false;

    if (movedToken && movedToken.step >= 0 && movedToken.step < 51) {
      const myGlobalIdx = getGlobalTrackIndex(playerColor, movedToken.step);

      if (myGlobalIdx !== null && !STAR_SAFE_INDICES.has(myGlobalIdx)) {
        finalNext = next.map((t) => {
          if (t.color === opponentColor && t.step >= 0 && t.step < 51) {
            const oppGlobalIdx = getGlobalTrackIndex(opponentColor, t.step);
            if (oppGlobalIdx === myGlobalIdx) {
              playerCaptured = true;
              playSound('capture');
              toast.success('⚔️ Captured opponent token! You get a bonus roll!', { duration: 1000 });
              return { ...t, step: -1 };
            }
          }
          return t;
        });
      }
    }

    setTokens(finalNext);
    setHasRolled(false);

    // In live multiplayer, send move to Socket server
    if (!isBotMatch) {
      const serverTokenId = (tokenId % 4) + 1;
      onMoveMade?.({ side: playerColor.toUpperCase() as 'BLUE' | 'RED', tokenId: serverTokenId });
    }

    const myFinished = finalNext.filter((t) => t.color === playerColor && t.step === 56).length;
    if (myFinished >= 4) {
      playSound('win');
      onGameEnd?.(playerColor);
      return;
    }

    onPawnClick?.(`${playerColor}-token-${tokenId}`);

    if (isBotMatch) {
      if ((roll === 6 || playerCaptured) && myFinished < 4) {
        toast.success(playerCaptured ? 'Bonus roll for capture! Tap dice to roll.' : 'Rolled a 6! Tap dice to roll again.', { duration: 900 });
      } else {
        onMoveCompleted?.(opponentColor);
      }
    }
  };

  const blueYardTokens = tokens.filter((t) => t.color === 'blue' && t.step === -1);
  const redYardTokens = tokens.filter((t) => t.color === 'red' && t.step === -1);

  const isDest = (r: number, c: number) => destinationCoords.some(d => d[0] === r && d[1] === c);

  return (
    <div className="w-full h-full max-w-[560px] aspect-square flex items-center justify-center p-0.5 select-none mx-auto">
      
      {/* 15 x 15 Master Ludo Board */}
      <div 
        className="grid w-full h-full aspect-square relative border-2 border-black rounded-2xl overflow-hidden bg-[#0B101D] shadow-2xl p-0.5"
        style={{
          gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
        }}
      >
        {/* Custom NFT Board Skin Ambient Watermark across Master Board */}
        {activeSkin && (
          <div 
            className="absolute inset-0 bg-cover bg-center pointer-events-none scale-100 z-0 transition-opacity duration-300"
            style={{ 
              backgroundImage: `url(${activeSkin})`,
              opacity: opacity
            }}
          />
        )}

        {/* ========================================================= */}
        {/* 1. TOP-LEFT: GREEN YARD (Click to customize NFT Skin)     */}
        {/* ========================================================= */}
        <div 
          onClick={() => setEditingQuadrant('green')}
          title="Click to customize Green Base NFT Skin"
          className="col-span-6 row-span-6 bg-[#00A859] border-r-2 border-b-2 border-black p-1.5 flex items-center justify-center relative overflow-hidden rounded-tl-xl z-10 cursor-pointer group hover:ring-2 hover:ring-[#00E5FF] transition-all"
        >
          <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
            <img
              src={quadrantSkins.green}
              alt="Green Avatar"
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = OPENSEA_CHARACTERS[1].image; }}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm border border-[#00A859] text-[7px] font-black text-[#00A859] tracking-wider uppercase">
              Green
            </div>
            <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/90 backdrop-blur-md border border-white/30 text-[7px] font-bold text-white tracking-wider uppercase opacity-0 group-hover:opacity-100 transition-opacity">
              🎨 Skin
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* 2. TOP ARM: YELLOW HOME RUN (3x6 Grid)                    */}
        {/* ========================================================= */}
        <div className={`col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-b-2 border-black p-[1px] z-10 ${
          hasSkin ? 'bg-black/30' : 'bg-white'
        }`}>
          {Array(18).fill(null).map((_, idx) => {
            const r = Math.floor(idx / 3);
            const c = 6 + (idx % 3);
            const isYellowHome = c === 7 && r > 0;
            const isYellowStart = r === 1 && c === 8;
            const isSafe = (r === 2 && c === 6) || (r === 1 && c === 8);
            const isTarget = isDest(r, c);
            return (
              <div 
                key={idx} 
                className={`rounded-sm sm:rounded-md border border-black/70 flex items-center justify-center relative transition-colors ${
                  isTarget
                    ? 'bg-amber-300 ring-2 sm:ring-4 ring-amber-400 animate-pulse z-10'
                    : isYellowHome 
                    ? 'bg-[#FFDE00]' 
                    : isYellowStart 
                    ? 'bg-[#FFDE00]' 
                    : hasSkin ? 'bg-white/80 backdrop-blur-[0.5px]' : 'bg-white'
                }`}
              >
                {isSafe && !isYellowStart && <Star className="w-3.5 h-3.5 fill-[#FFDE00] text-black" />}
                {isYellowStart && <ArrowDown className="w-3.5 h-3.5 text-black stroke-[3]" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* ========================================================= */}
        {/* 3. TOP-RIGHT: YELLOW YARD (Click to customize NFT Skin)    */}
        {/* ========================================================= */}
        <div 
          onClick={() => setEditingQuadrant('yellow')}
          title="Click to customize Yellow Base NFT Skin"
          className="col-span-6 row-span-6 bg-[#FFDE00] border-l-2 border-b-2 border-black p-1.5 flex items-center justify-center relative overflow-hidden rounded-tr-xl z-10 cursor-pointer group hover:ring-2 hover:ring-[#00E5FF] transition-all"
        >
          <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
            <img
              src={quadrantSkins.yellow}
              alt="Yellow Avatar"
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = OPENSEA_CHARACTERS[3].image; }}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm border border-[#FFDE00] text-[7px] font-black text-[#FFDE00] tracking-wider uppercase">
              Yellow
            </div>
            <div className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/90 backdrop-blur-md border border-white/30 text-[7px] font-bold text-white tracking-wider uppercase opacity-0 group-hover:opacity-100 transition-opacity">
              🎨 Skin
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* 4. LEFT ARM: GREEN HOME RUN (6x3 Grid)                    */}
        {/* ========================================================= */}
        <div className={`col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-r-2 border-black p-[1px] z-10 ${
          hasSkin ? 'bg-black/30' : 'bg-white'
        }`}>
          {Array(18).fill(null).map((_, idx) => {
            const r = 6 + Math.floor(idx / 6);
            const c = idx % 6;
            const isGreenHome = r === 7 && c > 0;
            const isGreenStart = r === 6 && c === 1;
            const isSafe = (r === 6 && c === 1) || (r === 8 && c === 2);
            const isTarget = isDest(r, c);
            return (
              <div 
                key={idx} 
                className={`rounded-sm sm:rounded-md border border-black/70 flex items-center justify-center relative transition-colors ${
                  isTarget
                    ? 'bg-amber-300 ring-2 sm:ring-4 ring-amber-400 animate-pulse z-10'
                    : isGreenHome 
                    ? 'bg-[#00A859]' 
                    : isGreenStart 
                    ? 'bg-[#00A859]' 
                    : hasSkin ? 'bg-white/80 backdrop-blur-[0.5px]' : 'bg-white'
                }`}
              >
                {isSafe && !isGreenStart && <Star className="w-3.5 h-3.5 fill-[#00A859] text-black" />}
                {isGreenStart && <ArrowRight className="w-3.5 h-3.5 text-white stroke-[3]" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* ========================================================= */}
        {/* 5. CENTER VICTORY ZONE with 3D Tournament Dice (3x3)      */}
        {/* ========================================================= */}
        <div 
          onClick={handlePlayerRollDice}
          className="col-span-3 row-span-3 relative border-2 border-black overflow-hidden bg-white flex items-center justify-center cursor-pointer select-none z-10"
          title="Click to Roll Dice"
        >
          <svg viewBox="0 0 100 100" className="w-full h-full absolute inset-0">
            {/* Top: Yellow */}
            <polygon points="0,0 100,0 50,50" fill="#FFDE00" stroke="#000000" strokeWidth="1.5" />
            {/* Right: Blue */}
            <polygon points="100,0 100,100 50,50" fill="#0072CE" stroke="#000000" strokeWidth="1.5" />
            {/* Bottom: Red */}
            <polygon points="100,100 0,100 50,50" fill="#E60000" stroke="#000000" strokeWidth="1.5" />
            {/* Left: Green */}
            <polygon points="0,100 0,0 50,50" fill="#00A859" stroke="#000000" strokeWidth="1.5" />
          </svg>

          {/* Interactive Center Dice Component */}
          <Realistic3DDice 
            value={activeRoll || 1} 
            isRolling={isRolling} 
            isPlayable={isPlayerTurn && !hasRolled} 
          />
        </div>

        {/* ========================================================= */}
        {/* 6. RIGHT ARM: BLUE HOME RUN (6x3 Grid)                    */}
        {/* ========================================================= */}
        <div className={`col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-l-2 border-black p-[1px] z-10 ${
          hasSkin ? 'bg-black/30' : 'bg-white'
        }`}>
          {Array(18).fill(null).map((_, idx) => {
            const r = 6 + Math.floor(idx / 6);
            const c = 9 + (idx % 6);
            const isBlueHome = r === 7 && c < 14;
            const isBlueStart = r === 8 && c === 13;
            const isSafe = (r === 8 && c === 13) || (r === 6 && c === 12);
            const isTarget = isDest(r, c);
            return (
              <div 
                key={idx} 
                className={`rounded-sm sm:rounded-md border border-black/70 flex items-center justify-center relative transition-colors ${
                  isTarget
                    ? 'bg-amber-300 ring-2 sm:ring-4 ring-amber-400 animate-pulse z-10'
                    : isBlueHome 
                    ? 'bg-[#0072CE]' 
                    : isBlueStart 
                    ? 'bg-[#0072CE]' 
                    : hasSkin ? 'bg-white/80 backdrop-blur-[0.5px]' : 'bg-white'
                }`}
              >
                {isSafe && !isBlueStart && <Star className="w-3.5 h-3.5 fill-[#0072CE] text-black" />}
                {isBlueStart && <ArrowLeft className="w-3.5 h-3.5 text-white stroke-[3]" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* ========================================================= */}
        {/* 7. BOTTOM-LEFT: RED YARD (Click to customize NFT Skin)    */}
        {/* ========================================================= */}
        <div 
          onClick={() => setEditingQuadrant('red')}
          title="Click to customize Red Base NFT Skin"
          className={`col-span-6 row-span-6 bg-[#E60000] border-r-2 border-t-2 border-black p-1.5 flex items-center justify-center relative overflow-hidden rounded-bl-xl z-10 cursor-pointer group hover:ring-2 hover:ring-[#00E5FF] transition-all ${
            playerColor === 'red' && hasSkin ? 'ring-2 ring-[#00E5FF] ring-inset' : ''
          }`}
        >
          <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
            <img
              src={quadrantSkins.red}
              alt="Red Avatar"
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = OPENSEA_CHARACTERS[4].image; }}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm border border-[#E60000] text-[7px] font-black text-[#E60000] tracking-wider uppercase">
              Red
            </div>
            <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/90 backdrop-blur-md border border-white/30 text-[7px] font-bold text-white tracking-wider uppercase opacity-0 group-hover:opacity-100 transition-opacity">
              🎨 Skin
            </div>

            {/* 4 Pawn Slots over Avatar */}
            <div className="absolute inset-0 p-1 grid grid-cols-2 grid-rows-2 gap-1 pointer-events-auto">
              {[4, 5, 6, 7].map((id) => {
                const inYard = redYardTokens.some((t) => t.id === id);
                const isMyRed = playerColor === 'red';
                const canLaunch = inYard && isMyRed && isPlayerTurn && hasRolled && (activeRoll === 6);
                return (
                  <div key={id} className="flex items-center justify-center p-0.5">
                    {inYard && (
                      <div 
                        onClick={(e) => {
                          e.stopPropagation();
                          isMyRed && handleTokenClick(id);
                        }}
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white border-2 border-black flex items-center justify-center p-0.5 shadow-xl transition-all ${
                          isMyRed ? 'cursor-pointer' : 'pointer-events-none'
                        } ${
                          canLaunch
                            ? 'ring-4 ring-[#00E5FF] animate-bounce scale-115 shadow-[0_0_15px_rgba(0,229,255,0.9)] bg-cyan-50'
                            : isMyRed ? 'hover:scale-110' : ''
                        }`}
                      >
                        <img
                          src="/assets/pieces/ludo/token_red.jpg"
                          alt="red pawn"
                          className="w-full h-full object-contain filter drop-shadow rounded-full"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* 8. BOTTOM ARM: RED HOME RUN (3x6 Grid)                    */}
        {/* ========================================================= */}
        <div className={`col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-t-2 border-black p-[1px] z-10 ${
          hasSkin ? 'bg-black/30' : 'bg-white'
        }`}>
          {Array(18).fill(null).map((_, idx) => {
            const r = 9 + Math.floor(idx / 3);
            const c = 6 + (idx % 3);
            const isRedHome = c === 7 && r < 14;
            const isRedStart = r === 13 && c === 6;
            const isSafe = (r === 12 && c === 8) || (r === 13 && c === 6);
            const isTarget = isDest(r, c);
            return (
              <div 
                key={idx} 
                className={`rounded-sm sm:rounded-md border border-black/70 flex items-center justify-center relative transition-colors ${
                  isTarget
                    ? 'bg-amber-300 ring-2 sm:ring-4 ring-amber-400 animate-pulse z-10'
                    : isRedHome 
                    ? 'bg-[#E60000]' 
                    : isRedStart 
                    ? 'bg-[#E60000]' 
                    : hasSkin ? 'bg-white/80 backdrop-blur-[0.5px]' : 'bg-white'
                }`}
              >
                {isSafe && !isRedStart && <Star className="w-3.5 h-3.5 fill-[#E60000] text-black" />}
                {isRedStart && <ArrowUp className="w-3.5 h-3.5 text-white stroke-[3]" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* ========================================================= */}
        {/* 9. BOTTOM-RIGHT: BLUE YARD (Click to customize NFT Skin)   */}
        {/* ========================================================= */}
        <div 
          onClick={() => setEditingQuadrant('blue')}
          title="Click to customize Blue Base NFT Skin"
          className={`col-span-6 row-span-6 bg-[#0072CE] border-l-2 border-t-2 border-black p-1.5 flex items-center justify-center relative overflow-hidden rounded-br-xl z-10 cursor-pointer group hover:ring-2 hover:ring-[#00E5FF] transition-all ${
            playerColor === 'blue' && hasSkin ? 'ring-2 ring-[#00E5FF] ring-inset' : ''
          }`}
        >
          <div className="relative w-full h-full rounded-2xl overflow-hidden border-2 border-white shadow-md bg-black">
            <img
              src={quadrantSkins.blue}
              alt="Blue Avatar"
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = OPENSEA_CHARACTERS[0].image; }}
              className="w-full h-full object-cover transition-transform duration-300 scale-105 group-hover:scale-110"
            />
            <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-sm border border-[#0072CE] text-[7px] font-black text-[#0072CE] tracking-wider uppercase">
              Blue
            </div>
            <div className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/90 backdrop-blur-md border border-white/30 text-[7px] font-bold text-white tracking-wider uppercase opacity-0 group-hover:opacity-100 transition-opacity">
              🎨 Skin
            </div>

            {/* 4 Interactive Pawn Slots over Avatar */}
            <div className="absolute inset-0 p-1 grid grid-cols-2 grid-rows-2 gap-1 pointer-events-auto">
              {[0, 1, 2, 3].map((id) => {
                const inYard = blueYardTokens.some((t) => t.id === id);
                const isMyBlue = playerColor === 'blue';
                const canLaunch = inYard && isMyBlue && isPlayerTurn && hasRolled && (activeRoll === 6);
                return (
                  <div key={id} className="flex items-center justify-center p-0.5">
                    {inYard && (
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          isMyBlue && handleTokenClick(id);
                        }}
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white border-2 border-black flex items-center justify-center p-0.5 transition-all shadow-xl ${
                          isMyBlue ? 'cursor-pointer' : 'pointer-events-none'
                        } ${
                          canLaunch
                            ? 'ring-4 ring-[#00E5FF] animate-bounce scale-115 shadow-[0_0_15px_rgba(0,229,255,0.9)] bg-cyan-50'
                            : isMyBlue ? 'hover:scale-110' : ''
                        }`}
                      >
                        <img
                          src="/assets/pieces/ludo/token_blue.jpg"
                          alt="blue pawn"
                          className="w-full h-full object-contain filter drop-shadow rounded-full"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Quadrant NFT Customization Modal */}
      {editingQuadrant && (
        <div 
          onClick={() => setEditingQuadrant(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#0F172A] border-2 border-[#38BDF8] p-4 space-y-3 shadow-2xl text-white"
          >
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-2">
              <div className="flex items-center gap-2">
                <div className={`w-3.5 h-3.5 rounded-full ${
                  editingQuadrant === 'green' ? 'bg-[#00A859]' :
                  editingQuadrant === 'yellow' ? 'bg-[#FFDE00]' :
                  editingQuadrant === 'red' ? 'bg-[#E60000]' : 'bg-[#0072CE]'
                }`} />
                <h4 className="text-xs font-game uppercase tracking-wide">
                  Customize {editingQuadrant} Quadrant Skin
                </h4>
              </div>
              <button 
                onClick={() => setEditingQuadrant(null)}
                className="text-xs text-gray-400 hover:text-white px-2 py-1 rounded-lg bg-[#1E293B]"
              >
                ✕
              </button>
            </div>

            <p className="text-[10px] text-gray-400">
              Select an authentic OpenSea NFT character to display on the {editingQuadrant?.toUpperCase()} base:
            </p>

            <div className="grid grid-cols-3 gap-2 max-h-[260px] overflow-y-auto pr-1">
              {OPENSEA_CHARACTERS.map((char) => {
                const isCurrent = quadrantSkins[editingQuadrant] === char.image;
                return (
                  <div
                    key={char.id}
                    onClick={() => handleSelectQuadrantSkin(editingQuadrant, char.image)}
                    className={`p-1.5 rounded-xl border-2 transition-all cursor-pointer flex flex-col items-center gap-1 text-center group ${
                      isCurrent 
                        ? 'border-[#22C55E] bg-[#22C55E]/15 shadow-md scale-105' 
                        : 'border-[#1E293B] bg-[#070B13] hover:border-[#38BDF8] hover:scale-102'
                    }`}
                  >
                    <div className="w-14 h-14 rounded-lg overflow-hidden bg-black/40 border border-white/10 relative">
                      <img
                        src={char.image}
                        alt={char.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      {isCurrent && (
                        <div className="absolute top-1 right-1 px-1 rounded-full bg-[#22C55E] text-[7px] font-black text-black">
                          ✓
                        </div>
                      )}
                    </div>
                    <span className="text-[8px] font-bold truncate max-w-full text-white">
                      {char.name}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // Helper to render tokens at exact (row, col) with 3D stacked chips layout
  function renderTokensAt(r: number, c: number) {
    const presentTokens = tokens.filter((t) => {
      const coord = getTokenCoordinate(t);
      return coord && coord[0] === r && coord[1] === c;
    });

    if (presentTokens.length === 0) return null;

    // Sort so movable / player tokens appear on top of stack
    const sortedTokens = [...presentTokens].sort((a, b) => {
      const aCanMove = a.color === playerColor && isPlayerTurn && hasRolled && activeRoll && (a.step + activeRoll <= 56) ? 1 : 0;
      const bCanMove = b.color === playerColor && isPlayerTurn && hasRolled && activeRoll && (b.step + activeRoll <= 56) ? 1 : 0;
      if (aCanMove !== bCanMove) return aCanMove - bCanMove;
      const aMine = a.color === playerColor ? 1 : 0;
      const bMine = b.color === playerColor ? 1 : 0;
      return aMine - bMine;
    });

    const isStacked = sortedTokens.length > 1;

    return (
      <div className="absolute inset-0 flex items-center justify-center p-0.5 z-20 pointer-events-none">
        {sortedTokens.map((tok, idx) => {
          const isMine = tok.color === playerColor;
          const canMove = isMine && isPlayerTurn && hasRolled && activeRoll && (tok.step + activeRoll <= 56);
          const stackOffset = isStacked ? (idx * 2.5) : 0;

          return (
            <div
              key={tok.id}
              onClick={() => isMine && handleTokenClick(tok.id)}
              style={{
                transform: isStacked ? `translate(${stackOffset - (sortedTokens.length - 1) * 1.2}px, ${-stackOffset + (sortedTokens.length - 1) * 1.2}px)` : undefined,
                zIndex: 20 + idx,
              }}
              className={`absolute w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-white border-2 border-black flex items-center justify-center p-0.5 transition-all shadow-[0_2px_4px_rgba(0,0,0,0.5)] pointer-events-auto ${
                canMove ? 'cursor-pointer scale-115 ring-4 ring-[#00E5FF] animate-bounce shadow-[0_0_14px_rgba(0,229,255,0.95)]' : isMine ? 'cursor-pointer hover:scale-110' : ''
              }`}
            >
              <img
                src={`/assets/pieces/ludo/token_${tok.color}.jpg`}
                alt={`${tok.color} pawn`}
                className="w-full h-full object-contain filter drop-shadow rounded-full"
              />
            </div>
          );
        })}

        {/* Stack count badge for 2+ tokens */}
        {isStacked && (
          <div 
            style={{ zIndex: 45 }}
            className="absolute -top-1 -right-1 px-1 py-0.2 rounded-full bg-black/90 border border-amber-400 text-[8px] font-black text-amber-300 shadow-md pointer-events-none select-none"
          >
            ×{sortedTokens.length}
          </div>
        )}
      </div>
    );
  }
}
