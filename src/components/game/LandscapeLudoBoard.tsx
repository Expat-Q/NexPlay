import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';

export interface LudoToken {
  id: number;
  color: 'blue' | 'red';
  // -1: In Yard, 0..51: Track, 100..105: Home Column, 200: Finished
  position: number;
}

interface LandscapeLudoBoardProps {
  currentTurnColor?: 'blue' | 'red';
  isPlayerTurn?: boolean;
  isBotMatch?: boolean;
  diceVal?: number | null;
  onPawnClick?: (pawnId: string) => void;
  onMoveCompleted?: (newTurn: 'blue' | 'red') => void;
  onGameEnd?: (winner: 'blue' | 'red') => void;
}

export default function LandscapeLudoBoard({
  currentTurnColor = 'blue',
  isPlayerTurn = true,
  isBotMatch = true,
  diceVal,
  onPawnClick,
  onMoveCompleted,
  onGameEnd,
}: LandscapeLudoBoardProps) {
  // 4 Blue Tokens (Player - Bottom Right) and 4 Red Tokens (Bot - Top Left)
  const [tokens, setTokens] = useState<LudoToken[]>([
    { id: 0, color: 'blue', position: -1 },
    { id: 1, color: 'blue', position: -1 },
    { id: 2, color: 'blue', position: -1 },
    { id: 3, color: 'blue', position: -1 },
    { id: 4, color: 'red', position: -1 },
    { id: 5, color: 'red', position: -1 },
    { id: 6, color: 'red', position: -1 },
    { id: 7, color: 'red', position: -1 },
  ]);

  const [activeRoll, setActiveRoll] = useState<number | null>(diceVal || null);
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);
  const [botDiceRoll, setBotDiceRoll] = useState<number | null>(null);

  useEffect(() => {
    if (diceVal !== undefined) {
      setActiveRoll(diceVal);
    }
  }, [diceVal]);

  // Automated AI Bot Turn
  useEffect(() => {
    if (!isBotMatch || isPlayerTurn || isBotThinking) return;

    setIsBotThinking(true);
    const botTimer = setTimeout(() => {
      // 1. Bot rolls dice
      const rolled = Math.floor(Math.random() * 6) + 1;
      setBotDiceRoll(rolled);
      playSound('dice');
      toast(`🤖 Bot rolled a ${rolled}!`, { icon: '🎲' });

      setTimeout(() => {
        setTokens((prev) => {
          const redTokens = prev.filter((t) => t.color === 'red');
          // Check if any move is possible
          const movableYard = rolled === 6 ? redTokens.find((t) => t.position === -1) : null;
          const movableTrack = redTokens.find((t) => t.position >= 0 && t.position < 200);

          let chosen = movableYard || movableTrack;

          if (!chosen) {
            toast('Bot has no valid moves this turn.');
            setIsBotThinking(false);
            onMoveCompleted?.('blue');
            return prev;
          }

          const isYardLaunch = chosen.position === -1 && rolled === 6;
          if (isYardLaunch) {
            playSound('yardLaunch');
          } else {
            playSound('move');
          }

          const updated = prev.map((t) => {
            if (t.id !== chosen?.id) return t;

            if (t.position === -1 && rolled === 6) {
              return { ...t, position: 0 }; // Launch to track start
            }

            const newPos = t.position + rolled;
            if (newPos >= 52) {
              playSound('crowning');
              return { ...t, position: 200 }; // Reached home!
            }
            return { ...t, position: newPos };
          });

          // Check if bot captured player's blue token
          const movedBotToken = updated.find((t) => t.id === chosen?.id);
          if (movedBotToken && movedBotToken.position >= 0 && movedBotToken.position < 52) {
            const capturedBlue = updated.find(
              (t) => t.color === 'blue' && t.position === movedBotToken.position
            );
            if (capturedBlue) {
              capturedBlue.position = -1;
              playSound('capture');
              toast.error('Bot captured your Blue token back to Yard!', { icon: '⚔️' });
            }
          }

          // Check victory
          const finishedRed = updated.filter((t) => t.color === 'red' && t.position === 200).length;
          if (finishedRed >= 4) {
            playSound('defeat');
            toast.error('Bot won the Ludo match!');
            onGameEnd?.('red');
          }

          setIsBotThinking(false);
          onMoveCompleted?.('blue');
          return updated;
        });
      }, 1000);
    }, 800);

    return () => clearTimeout(botTimer);
  }, [isPlayerTurn, isBotMatch]);

  // Player clicks token to move
  const handleTokenClick = (tokenId: number) => {
    if (isBotThinking || !isPlayerTurn) {
      toast.error('Please roll the dice during your turn!');
      return;
    }

    const roll = activeRoll || diceVal || 6;
    const token = tokens.find((t) => t.id === tokenId);
    if (!token || token.color !== 'blue') return;

    if (token.position === -1 && roll !== 6) {
      toast.error('Need a 6 to launch from Yard!');
      return;
    }

    setTokens((prev) => {
      const next = prev.map((t) => {
        if (t.id !== tokenId) return t;
        if (t.position === -1 && roll === 6) {
          playSound('yardLaunch');
          toast.success('Launched Blue token onto track!', { icon: '🚀' });
          return { ...t, position: 26 }; // Player starts at track 26
        }
        const newPos = (t.position + roll) % 52;
        playSound('move');
        toast.success(`Advanced token ${roll} steps!`, { icon: '🎲' });
        return { ...t, position: newPos };
      });

      // Check capture of Bot red token
      const moved = next.find((t) => t.id === tokenId);
      if (moved && moved.position >= 0) {
        const capturedRed = next.find((t) => t.color === 'red' && t.position === moved.position);
        if (capturedRed) {
          capturedRed.position = -1;
          playSound('capture');
          toast.success('🎯 Captured Bot red token back to Yard!', { icon: '💥' });
        }
      }

      // Check victory
      const finishedBlue = next.filter((t) => t.color === 'blue' && t.position === 200).length;
      if (finishedBlue >= 4) {
        playSound('win');
        toast.success('🏆 You won the Ludo Match!');
        onGameEnd?.('blue');
      }

      onPawnClick?.(`blue-token-${tokenId}`);
      onMoveCompleted?.('red');
      return next;
    });
  };

  const blueYardTokens = tokens.filter((t) => t.color === 'blue' && t.position === -1);
  const redYardTokens = tokens.filter((t) => t.color === 'red' && t.position === -1);
  const blueActiveTokens = tokens.filter((t) => t.color === 'blue' && t.position >= 0);
  const redActiveTokens = tokens.filter((t) => t.color === 'red' && t.position >= 0);

  return (
    <div className="w-[min(94vw,58vh,520px)] md:w-[min(90vw,85vh,520px)] landscape:w-[min(90vw,85vh,520px)] aspect-square mx-auto rounded-2xl overflow-hidden bg-white shadow-2xl border-4 border-[#0F172A] select-none relative">
      
      {/* Bot Thinking Badge */}
      {isBotThinking && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-[#EF4444] text-[11px] font-bold text-[#F87171] flex items-center gap-1.5 shadow-lg animate-pulse">
          <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-ping" />
          CPU Bot is rolling...
        </div>
      )}

      {/* 15 x 15 Ludo Grid */}
      <div 
        className="grid w-full h-full relative border border-black bg-white"
        style={{
          gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
          gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
        }}
      >
        {/* 1. TOP-LEFT: RED HOME BASE (6x6 - CPU Bot) */}
        <div className="col-span-6 row-span-6 bg-[#DC2626] border-r-2 border-b-2 border-black flex items-center justify-center p-3">
          <div className="w-full h-full bg-white border-2 border-black p-2 sm:p-3 grid grid-cols-2 grid-rows-2 gap-2 sm:gap-3 rounded-lg shadow-inner">
            {[4, 5, 6, 7].map((id, i) => {
              const inYard = redYardTokens.some((t) => t.id === id);
              return (
                <div
                  key={id}
                  className={`w-full h-full rounded-full border-2 border-black shadow-md flex items-center justify-center transition-all ${
                    inYard ? 'bg-[#DC2626] scale-100' : 'bg-gray-100 opacity-25 scale-75'
                  }`}
                >
                  {inYard && <div className="w-2.5 h-2.5 rounded-full bg-white shadow-sm" />}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. TOP ARM (3x6 Grid) */}
        <div className="col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-b-2 border-black bg-white">
          {Array(18).fill(null).map((_, idx) => (
            <div key={idx} className="border border-gray-300 flex items-center justify-center bg-gray-50" />
          ))}
        </div>

        {/* 3. TOP-RIGHT: GREEN BASE (6x6) */}
        <div className="col-span-6 row-span-6 bg-[#16A34A] border-l-2 border-b-2 border-black flex items-center justify-center p-3">
          <div className="w-full h-full bg-white border-2 border-black p-2 sm:p-3 grid grid-cols-2 grid-rows-2 gap-2 sm:gap-3 rounded-lg shadow-inner" />
        </div>

        {/* 4. LEFT ARM (6x3 Grid) */}
        <div className="col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-r-2 border-black bg-white">
          {Array(18).fill(null).map((_, idx) => (
            <div key={idx} className="border border-gray-300 flex items-center justify-center bg-gray-50" />
          ))}
        </div>

        {/* 5. CENTER VICTORY ZONE */}
        <div className="col-span-3 row-span-3 relative border border-black overflow-hidden bg-white">
          <svg viewBox="0 0 100 100" className="w-full h-full">
            <polygon points="0,0 100,0 50,50" fill="#16A34A" stroke="#000" strokeWidth="1" />
            <polygon points="100,0 100,100 50,50" fill="#EAB308" stroke="#000" strokeWidth="1" />
            <polygon points="100,100 0,100 50,50" fill="#2563EB" stroke="#000" strokeWidth="1" />
            <polygon points="0,100 0,0 50,50" fill="#DC2626" stroke="#000" strokeWidth="1" />
          </svg>
        </div>

        {/* 6. RIGHT ARM (6x3 Grid) */}
        <div className="col-span-6 row-span-3 grid grid-cols-6 grid-rows-3 border-l-2 border-black bg-white">
          {Array(18).fill(null).map((_, idx) => (
            <div key={idx} className="border border-gray-300 flex items-center justify-center bg-gray-50" />
          ))}
        </div>

        {/* 7. BOTTOM-LEFT: YELLOW BASE */}
        <div className="col-span-6 row-span-6 bg-[#EAB308] border-r-2 border-t-2 border-black flex items-center justify-center p-3">
          <div className="w-full h-full bg-white border-2 border-black p-2 sm:p-3 grid grid-cols-2 grid-rows-2 gap-2 sm:gap-3 rounded-lg shadow-inner" />
        </div>

        {/* 8. BOTTOM ARM */}
        <div className="col-span-3 row-span-6 grid grid-cols-3 grid-rows-6 border-t-2 border-black bg-white">
          {Array(18).fill(null).map((_, idx) => (
            <div key={idx} className="border border-gray-300 flex items-center justify-center bg-gray-50" />
          ))}
        </div>

        {/* 9. BOTTOM-RIGHT: BLUE HOME BASE (6x6 - Player) */}
        <div className="col-span-6 row-span-6 bg-[#2563EB] border-l-2 border-t-2 border-black flex items-center justify-center p-3">
          <div className="w-full h-full bg-white border-2 border-black p-2 sm:p-3 grid grid-cols-2 grid-rows-2 gap-2 sm:gap-3 rounded-lg shadow-inner">
            {[0, 1, 2, 3].map((id, i) => {
              const inYard = blueYardTokens.some((t) => t.id === id);
              return (
                <div
                  key={id}
                  onClick={() => inYard && handleTokenClick(id)}
                  className={`w-full h-full rounded-full border-2 border-black shadow-md flex items-center justify-center transition-all cursor-pointer ${
                    inYard
                      ? 'bg-[#2563EB] scale-100 hover:scale-110 active:scale-95 ring-2 ring-[#60A5FA]'
                      : 'bg-gray-100 opacity-25 scale-75'
                  }`}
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
}
