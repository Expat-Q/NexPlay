import React, { useState, useEffect } from 'react';
import { playSound } from '@/utils/sound';
import { Sparkles, Shield, Trophy, Dice1, Dice2, Dice3, Dice4, Dice5, Dice6 } from 'lucide-react';

export interface LudoToken {
  id: number;
  color: 'blue' | 'red';
  // -1: In Yard, 0..51: Track Step (relative to color or global), 100..104: Home Column, 200: Finished
  step: number; // 0 to 56: 0 = start cell, 50 = last track cell, 51-55 = home stretch, 56 = finished
}

interface LandscapeLudoBoardProps {
  currentTurnColor?: 'blue' | 'red';
  isPlayerTurn?: boolean;
  isBotMatch?: boolean;
  diceVal?: number | null;
  onPawnClick?: (pawnId: string) => void;
  onMoveCompleted?: (newTurn: 'blue' | 'red') => void;
  onGameEnd?: (winner: 'blue' | 'red') => void;
  theme?: string;
}

// 52 Global Board Track Cells (row, col) in 15x15 standard Ludo
const TRACK_COORDS: [number, number][] = [
  [6, 1],  [6, 2],  [6, 3],  [6, 4],  [6, 5],   // 0-4 (Red arm top)
  [5, 6],  [4, 6],  [3, 6],  [2, 6],  [1, 6],  [0, 6], // 5-10 (Top arm left)
  [0, 7],                                              // 11 (Top center)
  [0, 8],  [1, 8],  [2, 8],  [3, 8],  [4, 8],  [5, 8], // 12-17 (Top arm right)
  [6, 9],  [6, 10], [6, 11], [6, 12], [6, 13], [6, 14], // 18-23 (Right arm top)
  [7, 14],                                             // 24 (Right center)
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],  // 25-30 (Right arm bottom)
  [9, 8],  [10, 8], [11, 8], [12, 8], [13, 8], [14, 8], // 31-36 (Bottom arm right)
  [14, 7],                                             // 37 (Bottom center)
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],  // 38-43 (Bottom arm left)
  [8, 5],  [8, 4],  [8, 3],  [8, 2],  [8, 1],  [8, 0],   // 44-49 (Left arm bottom)
  [7, 0],                                              // 50 (Left center)
  [6, 0]                                               // 51 (Left top)
];

// Home stretch columns (5 cells before center)
const RED_HOME_STRETCH: [number, number][] = [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]];
const BLUE_HOME_STRETCH: [number, number][] = [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]];

// Safe track indexes (Stars / safe from capture)
const SAFE_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

// Red starts at global index 0, Blue starts at global index 26
const RED_START_INDEX = 0;
const BLUE_START_INDEX = 26;

export default function LandscapeLudoBoard({
  currentTurnColor = 'blue',
  isPlayerTurn = true,
  isBotMatch = true,
  diceVal,
  onPawnClick,
  onMoveCompleted,
  onGameEnd,
  theme = 'cyber',
}: LandscapeLudoBoardProps) {
  // 4 Blue Tokens (Player: bottom-right yard) and 4 Red Tokens (Bot: top-left yard)
  // step: -1 = yard, 0..50 = track (0=start), 51..55 = home stretch, 56 = finished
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

  const [activeRoll, setActiveRoll] = useState<number | null>(diceVal || null);
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('Roll the dice to start your turn!');
  const [hasRolled, setHasRolled] = useState<boolean>(false);
  const [consecutiveSixes, setConsecutiveSixes] = useState(0);

  useEffect(() => {
    if (diceVal !== undefined && diceVal !== null) {
      setActiveRoll(diceVal);
      setHasRolled(true);
      if (isPlayerTurn) {
        setStatusMessage(`🎲 Rolled a ${diceVal}! Select a token to move.`);
      }
    }
  }, [diceVal, isPlayerTurn]);

  // Convert token color + relative step into global (row, col) coordinate
  const getTokenCoordinate = (token: LudoToken): [number, number] | null => {
    if (token.step === -1 || token.step >= 56) return null;

    if (token.step < 51) {
      const baseIndex = token.color === 'red' ? RED_START_INDEX : BLUE_START_INDEX;
      const globalIdx = (baseIndex + token.step) % 52;
      return TRACK_COORDS[globalIdx] || null;
    } else {
      // In home stretch (step 51 to 55)
      const stretchIdx = token.step - 51;
      if (token.color === 'red') {
        return RED_HOME_STRETCH[stretchIdx] || [7, 6];
      } else {
        return BLUE_HOME_STRETCH[stretchIdx] || [7, 8];
      }
    }
  };

  // Automated AI Bot Turn
  useEffect(() => {
    if (!isBotMatch || isPlayerTurn || isBotThinking) return;

    setIsBotThinking(true);
    setStatusMessage('🤖 CPU Bot is rolling...');

    let innerTimer: ReturnType<typeof setTimeout> | null = null;

    const botTimer = setTimeout(() => {
      const rolled = Math.floor(Math.random() * 6) + 1;
      setActiveRoll(rolled);
      playSound('dice');
      setStatusMessage(`🤖 Bot rolled a ${rolled}!`);

      innerTimer = setTimeout(() => {
        setTokens((prev) => {
          const redTokens = prev.filter((t) => t.color === 'red');
          // Prioritize moves: 1. Capture player piece, 2. Move out of yard on 6, 3. Advance active piece, 4. Enter home
          const movableYard = rolled === 6 ? redTokens.find((t) => t.step === -1) : null;
          const movableTrack = redTokens.find((t) => t.step >= 0 && t.step + rolled <= 56);

          const chosen = movableYard || movableTrack;

          if (!chosen) {
            setStatusMessage('🤖 Bot has no valid moves.');
            setIsBotThinking(false);
            setHasRolled(false);
            setActiveRoll(null);
            onMoveCompleted?.('blue');
            return prev;
          }

          if (chosen.step === -1 && rolled === 6) {
            playSound('yardLaunch');
          } else {
            playSound('move');
          }

          const nextTokens = prev.map((t) => {
            if (t.id !== chosen.id) return t;
            if (t.step === -1 && rolled === 6) {
              return { ...t, step: 0 };
            }
            const newStep = t.step + rolled;
            if (newStep === 56) playSound('crowning');
            return { ...t, step: Math.min(newStep, 56) };
          });

          // Check if bot captured player's blue token (using nextTokens to avoid stale closure)
          const movedBot = nextTokens.find((t) => t.id === chosen.id);
          let finalTokens = nextTokens;
          if (movedBot && movedBot.step >= 0 && movedBot.step < 51) {
            const botCoord = getTokenCoordinate(movedBot);
            const globalBotIdx = (RED_START_INDEX + movedBot.step) % 52;
            const isSafe = SAFE_INDICES.has(globalBotIdx);

            if (!isSafe && botCoord) {
              finalTokens = nextTokens.map(t => {
                if (t.color === 'blue' && t.step >= 0 && t.step < 51) {
                  const movedToken = nextTokens.find(bt => bt.id === movedBot.id);
                  if (movedToken) {
                    const blueCoord = getTokenCoordinate(t);
                    if (blueCoord && blueCoord[0] === botCoord[0] && blueCoord[1] === botCoord[1]) {
                      playSound('capture');
                      setStatusMessage('⚔️ Bot captured your Blue token back to Yard!');
                      return { ...t, step: -1 };
                    }
                  }
                }
                return t;
              });
            }
          }

          // Check Victory
          const redFinished = finalTokens.filter((t) => t.color === 'red' && t.step === 56).length;
          if (redFinished >= 4) {
            playSound('defeat');
            onGameEnd?.('red');
          }

          setHasRolled(false);
          setActiveRoll(null);
          
          // If rolled 6, bot gets another turn!
          if (rolled === 6 && redFinished < 4) {
            setStatusMessage('🤖 Bot rolled a 6 and gets a bonus turn!');
            setIsBotThinking(false);
            // Re-trigger the bot useEffect after a delay
            setTimeout(() => {
              setIsBotThinking(true);
            }, 1000);
          } else {
            setIsBotThinking(false);
            onMoveCompleted?.('blue');
          }

          return finalTokens;
        });
      }, 900);
    }, 700);

    return () => {
      clearTimeout(botTimer);
      if (innerTimer) clearTimeout(innerTimer);
    };
  }, [isPlayerTurn, isBotMatch, isBotThinking]);

  // Player clicks token to move
  const handleTokenClick = (tokenId: number) => {
    if (isBotThinking || !isPlayerTurn) return;

    const roll = activeRoll || diceVal;
    if (!roll || roll <= 0) return;
    const token = tokens.find((t) => t.id === tokenId);
    if (!token || token.color !== 'blue') return;

    if (token.step === -1 && roll !== 6) {
      setStatusMessage('⚠️ Need a 6 to launch from Yard!');
      return;
    }

    if (token.step >= 0 && token.step + roll > 56) {
      setStatusMessage('⚠️ Roll is too high to enter Home!');
      return;
    }

    // 3-consecutive-sixes penalty
    if (roll === 6) {
      const newCount = consecutiveSixes + 1;
      setConsecutiveSixes(newCount);
      if (newCount >= 3) {
        setStatusMessage('3 sixes in a row! Turn forfeited.');
        setConsecutiveSixes(0);
        setActiveRoll(null);
        setHasRolled(false);
        onMoveCompleted?.('red');
        return;
      }
    } else {
      setConsecutiveSixes(0);
    }

    setTokens((prev) => {
      const next = prev.map((t) => {
        if (t.id !== tokenId) return t;
        if (t.step === -1 && roll === 6) {
          playSound('yardLaunch');
          setStatusMessage('🚀 Launched Blue token onto track!');
          return { ...t, step: 0 };
        }
        const newStep = t.step + roll;
        playSound('move');
        if (newStep === 56) playSound('crowning');
        setStatusMessage(`🎲 Advanced Blue token ${roll} steps!`);
        return { ...t, step: newStep };
      });

      // Check capture of Bot red token (using next array to avoid stale closure)
      const moved = next.find((t) => t.id === tokenId);
      let finalNext = next;
      if (moved && moved.step >= 0 && moved.step < 51) {
        const myCoord = getTokenCoordinate(moved);
        const globalBlueIdx = (BLUE_START_INDEX + moved.step) % 52;
        const isSafe = SAFE_INDICES.has(globalBlueIdx);

        if (!isSafe && myCoord) {
          finalNext = next.map(t => {
            if (t.color === 'red' && t.step >= 0 && t.step < 51) {
              const redCoord = getTokenCoordinate(t);
              if (redCoord && redCoord[0] === myCoord[0] && redCoord[1] === myCoord[1]) {
                playSound('capture');
                setStatusMessage('💥 Captured Bot red token back to Yard!');
                return { ...t, step: -1 };
              }
            }
            return t;
          });
        }
      }

      // Check victory
      const blueFinished = finalNext.filter((t) => t.color === 'blue' && t.step === 56).length;
      if (blueFinished >= 4) {
        playSound('win');
        onGameEnd?.('blue');
      }

      onPawnClick?.(`blue-token-${tokenId}`);
      setHasRolled(false);

      // If rolled 6, player gets bonus turn!
      if (roll === 6 && blueFinished < 4) {
        setStatusMessage('🎉 Rolled a 6! Roll again for a bonus turn.');
        setActiveRoll(null);
        // Don't call onMoveCompleted — keep player's turn
      } else {
        setActiveRoll(null);
        onMoveCompleted?.('red');
      }

      return finalNext;
    });
  };

  const blueYardTokens = tokens.filter((t) => t.color === 'blue' && t.step === -1);
  const redYardTokens = tokens.filter((t) => t.color === 'red' && t.step === -1);
  const blueFinishedCount = tokens.filter((t) => t.color === 'blue' && t.step === 56).length;
  const redFinishedCount = tokens.filter((t) => t.color === 'red' && t.step === 56).length;

  return (
    <div className="w-[min(94vw,58vh,520px)] md:w-[min(90vw,85vh,520px)] landscape:w-[min(90vw,85vh,520px)] aspect-square mx-auto rounded-3xl overflow-hidden bg-[#0A0E1A] shadow-2xl border-4 border-[#1E293B] select-none relative flex flex-col justify-between p-2">
      
      {/* Top HUD Status Pill */}
      <div className="z-30 px-3 py-1.5 rounded-xl bg-[#0E1424]/90 backdrop-blur-md border border-[#1E293B] flex items-center justify-between text-xs font-bold text-white shadow-md mb-2">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${isPlayerTurn ? 'bg-[#00E5FF] animate-pulse' : 'bg-red-500'}`} />
          <span className="text-[#A0AEC0] text-[11px] truncate max-w-[200px] sm:max-w-[280px]">
            {statusMessage}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[10px]">
          <span className="px-2 py-0.5 rounded-md bg-[#2563EB]/20 text-[#60A5FA] border border-[#2563EB]/40 font-mono">
            Blue: {blueFinishedCount}/4
          </span>
          <span className="px-2 py-0.5 rounded-md bg-red-500/20 text-red-400 border border-red-500/40 font-mono">
            Red: {redFinishedCount}/4
          </span>
        </div>
      </div>

      {/* 15 x 15 Ludo Grid Board */}
      <div 
        className="grid w-full aspect-square relative border-2 border-[#1E293B] rounded-2xl overflow-hidden bg-[#080C14]"
        style={{
          gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
        }}
      >
        {/* 1. TOP-LEFT: RED YARD (6x6 - Bot) */}
        <div className="col-span-6 row-span-6 bg-[#7F1D1D]/40 border-r-2 border-b-2 border-[#1E293B] p-2 sm:p-3 flex items-center justify-center relative">
          <div className="w-full h-full bg-[#1A0B0B] border border-red-500/30 rounded-2xl p-2 grid grid-cols-2 grid-rows-2 gap-2 shadow-inner">
            {[4, 5, 6, 7].map((id) => {
              const inYard = redYardTokens.some((t) => t.id === id);
              return (
                <div
                  key={id}
                  className={`w-full h-full rounded-full border-2 border-red-500/60 flex items-center justify-center transition-all ${
                    inYard ? 'bg-gradient-to-br from-red-500 to-red-700 shadow-[0_0_12px_rgba(239,68,68,0.5)] scale-90' : 'bg-white/5 border-dashed opacity-30 scale-75'
                  }`}
                >
                  {inYard && <div className="w-2 h-2 rounded-full bg-white shadow-sm" />}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. TOP ARM (3x6 Grid) */}
        <div className="col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-b-2 border-[#1E293B] bg-[#0A0E1A]">
          {Array(18).fill(null).map((_, idx) => {
            const r = Math.floor(idx / 3);
            const c = 6 + (idx % 3);
            const isGreenHome = c === 7 && r > 0;
            const isSafe = (r === 2 && c === 6) || (r === 1 && c === 8);
            return (
              <div 
                key={idx} 
                className={`border border-[#1E293B]/60 flex items-center justify-center relative ${
                  isGreenHome ? 'bg-[#16A34A]/40' : isSafe ? 'bg-[#FACC15]/20' : 'bg-[#0E1424]'
                }`}
              >
                {isSafe && <Shield className="w-2.5 h-2.5 text-[#FACC15] opacity-60" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* 3. TOP-RIGHT: GREEN YARD (6x6) */}
        <div className="col-span-6 row-span-6 bg-[#064E3B]/40 border-l-2 border-b-2 border-[#1E293B] p-2 sm:p-3 flex items-center justify-center">
          <div className="w-full h-full bg-[#0A1A14] border border-green-500/30 rounded-2xl p-2 grid grid-cols-2 grid-rows-2 gap-2 opacity-50">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="w-full h-full rounded-full border-2 border-green-500/40 bg-white/5 flex items-center justify-center" />
            ))}
          </div>
        </div>

        {/* 4. LEFT ARM (6x3 Grid) */}
        <div className="col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-r-2 border-[#1E293B] bg-[#0A0E1A]">
          {Array(18).fill(null).map((_, idx) => {
            const r = 6 + Math.floor(idx / 6);
            const c = idx % 6;
            const isRedHome = r === 7 && c > 0;
            const isSafe = (r === 6 && c === 1) || (r === 8 && c === 2);
            return (
              <div 
                key={idx} 
                className={`border border-[#1E293B]/60 flex items-center justify-center relative ${
                  isRedHome ? 'bg-red-500/30' : isSafe ? 'bg-[#FACC15]/20' : 'bg-[#0E1424]'
                }`}
              >
                {isSafe && <Shield className="w-2.5 h-2.5 text-[#FACC15] opacity-60" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* 5. CENTER VICTORY ZONE (3x3) */}
        <div className="col-span-3 row-span-3 relative border border-[#1E293B] overflow-hidden bg-[#0A0E1A] flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="w-full h-full absolute inset-0">
            <polygon points="0,0 100,0 50,50" fill="#16A34A" fillOpacity="0.4" stroke="#1E293B" strokeWidth="1" />
            <polygon points="100,0 100,100 50,50" fill="#2563EB" fillOpacity="0.5" stroke="#1E293B" strokeWidth="1" />
            <polygon points="100,100 0,100 50,50" fill="#EAB308" fillOpacity="0.4" stroke="#1E293B" strokeWidth="1" />
            <polygon points="0,100 0,0 50,50" fill="#DC2626" fillOpacity="0.5" stroke="#1E293B" strokeWidth="1" />
          </svg>
          <div className="relative z-10 w-6 h-6 rounded-full bg-[#080C14] border border-[#FACC15] flex items-center justify-center shadow-lg">
            <Trophy className="w-3.5 h-3.5 text-[#FACC15]" />
          </div>
        </div>

        {/* 6. RIGHT ARM (6x3 Grid) */}
        <div className="col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-l-2 border-[#1E293B] bg-[#0A0E1A]">
          {Array(18).fill(null).map((_, idx) => {
            const r = 6 + Math.floor(idx / 6);
            const c = 9 + (idx % 6);
            const isBlueHome = r === 7 && c < 14;
            const isSafe = (r === 8 && c === 13) || (r === 6 && c === 12);
            return (
              <div 
                key={idx} 
                className={`border border-[#1E293B]/60 flex items-center justify-center relative ${
                  isBlueHome ? 'bg-[#2563EB]/40' : isSafe ? 'bg-[#FACC15]/20' : 'bg-[#0E1424]'
                }`}
              >
                {isSafe && <Shield className="w-2.5 h-2.5 text-[#FACC15] opacity-60" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* 7. BOTTOM-LEFT: YELLOW YARD (6x6) */}
        <div className="col-span-6 row-span-6 bg-[#713F12]/30 border-r-2 border-t-2 border-[#1E293B] p-2 sm:p-3 flex items-center justify-center">
          <div className="w-full h-full bg-[#1A160A] border border-yellow-500/30 rounded-2xl p-2 grid grid-cols-2 grid-rows-2 gap-2 opacity-50">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="w-full h-full rounded-full border-2 border-yellow-500/40 bg-white/5 flex items-center justify-center" />
            ))}
          </div>
        </div>

        {/* 8. BOTTOM ARM (3x6 Grid) */}
        <div className="col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-t-2 border-[#1E293B] bg-[#0A0E1A]">
          {Array(18).fill(null).map((_, idx) => {
            const r = 9 + Math.floor(idx / 3);
            const c = 6 + (idx % 3);
            const isYellowHome = c === 7 && r < 14;
            const isSafe = (r === 12 && c === 8) || (r === 13 && c === 6);
            return (
              <div 
                key={idx} 
                className={`border border-[#1E293B]/60 flex items-center justify-center relative ${
                  isYellowHome ? 'bg-[#EAB308]/40' : isSafe ? 'bg-[#FACC15]/20' : 'bg-[#0E1424]'
                }`}
              >
                {isSafe && <Shield className="w-2.5 h-2.5 text-[#FACC15] opacity-60" />}
                {renderTokensAt(r, c)}
              </div>
            );
          })}
        </div>

        {/* 9. BOTTOM-RIGHT: BLUE YARD (6x6 - Player) */}
        <div className="col-span-6 row-span-6 bg-[#1E3A8A]/40 border-l-2 border-t-2 border-[#1E293B] p-2 sm:p-3 flex items-center justify-center relative">
          <div className="w-full h-full bg-[#0A1128] border border-[#2563EB]/40 rounded-2xl p-2 grid grid-cols-2 grid-rows-2 gap-2 shadow-inner">
            {[0, 1, 2, 3].map((id) => {
              const inYard = blueYardTokens.some((t) => t.id === id);
              const canLaunch = inYard && isPlayerTurn && (activeRoll === 6 || !hasRolled);
              return (
                <div
                  key={id}
                  onClick={() => inYard && handleTokenClick(id)}
                  className={`w-full h-full rounded-full border-2 flex items-center justify-center transition-all ${
                    inYard
                      ? 'bg-gradient-to-br from-[#00E5FF] to-[#2563EB] border-white shadow-[0_0_14px_rgba(0,229,255,0.6)] cursor-pointer hover:scale-105 active:scale-95'
                      : 'bg-white/5 border-dashed border-white/20 opacity-30 scale-75'
                  } ${canLaunch ? 'ring-2 ring-white animate-pulse' : ''}`}
                >
                  {inYard && <div className="w-2.5 h-2.5 rounded-full bg-white shadow-sm" />}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  // Helper to render tokens at exact (row, col)
  function renderTokensAt(r: number, c: number) {
    const presentTokens = tokens.filter((t) => {
      const coord = getTokenCoordinate(t);
      return coord && coord[0] === r && coord[1] === c;
    });

    if (presentTokens.length === 0) return null;

    return (
      <div className="absolute inset-0 flex items-center justify-center p-0.5 z-20">
        {presentTokens.map((tok) => {
          const isBlue = tok.color === 'blue';
          const isClickable = isBlue && isPlayerTurn;
          return (
            <div
              key={tok.id}
              onClick={() => isClickable && handleTokenClick(tok.id)}
              className={`w-full h-full max-w-[20px] max-h-[20px] rounded-full border-2 flex items-center justify-center shadow-lg transition-transform ${
                isBlue
                  ? 'bg-gradient-to-br from-[#00E5FF] to-[#2563EB] border-white text-white shadow-[0_0_10px_rgba(0,229,255,0.8)] cursor-pointer hover:scale-125'
                  : 'bg-gradient-to-br from-red-400 to-red-600 border-white shadow-[0_0_10px_rgba(239,68,68,0.8)]'
              }`}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-white" />
            </div>
          );
        })}
      </div>
    );
  }
}
