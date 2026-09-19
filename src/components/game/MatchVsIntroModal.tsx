import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Swords } from 'lucide-react';

export interface MatchVsIntroModalProps {
  isOpen: boolean;
  onComplete: () => void;
  player: {
    username: string;
    avatarUrl?: string;
    level?: number;
    rating?: number;
    streak?: number;
  };
  opponent: {
    username: string;
    avatarUrl?: string;
    level?: number;
    rating?: number;
    streak?: number;
  };
  gameTitle?: string;
}

export default function MatchVsIntroModal({
  isOpen,
  onComplete,
  player,
  opponent,
  gameTitle = '1v1 ARENA BATTLE'
}: MatchVsIntroModalProps) {
  const [countdown, setCountdown] = useState<number | string>(3);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!isOpen) return;

    setCountdown(3);

    const t1 = setTimeout(() => {
      setCountdown(2);
    }, 350);

    const t2 = setTimeout(() => {
      setCountdown(1);
    }, 700);

    const t3 = setTimeout(() => {
      setCountdown('PLAY!');
    }, 1050);

    const t4 = setTimeout(() => {
      onCompleteRef.current?.();
    }, 1350);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, scale: 1.05 }}
        transition={{ duration: 0.2 }}
        onClick={() => onCompleteRef.current?.()}
        className="fixed inset-0 z-[100] flex flex-col items-center justify-between bg-black/90 backdrop-blur-xl p-6 select-none overflow-hidden cursor-pointer"
      >
        {/* Ambient Radial Energy Pulse */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-[300px] h-[300px] bg-[#2563EB]/25 rounded-full blur-[90px] animate-pulse" />
          <div className="absolute top-1/2 right-1/4 -translate-y-1/2 w-[300px] h-[300px] bg-[#EF4444]/25 rounded-full blur-[90px] animate-pulse" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.1)_0%,transparent_70%)]" />
        </div>

        {/* Top Header */}
        <motion.div
          initial={{ y: -30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1, type: 'spring', damping: 20 }}
          className="relative z-10 text-center space-y-1 pt-4"
        >
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-game text-[#38BDF8] uppercase tracking-widest shadow-sm">
            <Swords className="w-3.5 h-3.5" />
            <span>{gameTitle}</span>
          </div>
        </motion.div>

        {/* Center Arena Clash: Player vs Opponent */}
        <div className="relative z-10 w-full max-w-lg my-auto grid grid-cols-5 items-center gap-2">
          {/* Left: Player (You) */}
          <motion.div
            initial={{ x: -100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ type: 'spring', damping: 20, stiffness: 260 }}
            className="col-span-2 flex flex-col items-center text-center space-y-3"
          >
            <div className="relative">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-tr from-[#2563EB] to-[#38BDF8] p-1 shadow-[0_0_30px_rgba(56,189,248,0.5)]">
                <div className="w-full h-full rounded-[20px] bg-[#0E1626] overflow-hidden flex items-center justify-center">
                  {player.avatarUrl ? (
                    <img src={player.avatarUrl} alt={player.username} className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-game text-2xl text-white">{player.username.slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
              </div>
              <div className="absolute -bottom-2 px-2.5 py-0.5 rounded-full bg-[#2563EB] border border-white/30 text-[10px] font-game text-white uppercase tracking-wider shadow-sm">
                YOU
              </div>
            </div>

            <div className="space-y-0.5 pt-1">
              <h3 className="text-sm sm:text-base font-game text-white truncate max-w-[130px]">
                @{player.username}
              </h3>
              <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-[#38BDF8]">
                <span>⭐ LVL {player.level || 1}</span>
                <span>•</span>
                <span>{player.rating || 1200} ELO</span>
              </div>
            </div>
          </motion.div>

          {/* Center: Glowing VS Emblem */}
          <div className="col-span-1 flex flex-col items-center justify-center relative">
            <motion.div
              initial={{ scale: 0, rotate: -45 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.15, type: 'spring', damping: 14, stiffness: 320 }}
              className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#EF4444] via-[#F59E0B] to-[#EAB308] p-1 shadow-[0_0_35px_rgba(239,68,68,0.7)] flex items-center justify-center animate-arcade-shake"
            >
              <span className="text-xl font-black text-white font-game italic tracking-tighter drop-shadow-md">
                VS
              </span>
            </motion.div>
          </div>

          {/* Right: Opponent */}
          <motion.div
            initial={{ x: 100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ type: 'spring', damping: 20, stiffness: 260 }}
            className="col-span-2 flex flex-col items-center text-center space-y-3"
          >
            <div className="relative">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-tr from-[#EF4444] to-[#F97316] p-1 shadow-[0_0_30px_rgba(239,68,68,0.5)]">
                <div className="w-full h-full rounded-[20px] bg-[#0E1626] overflow-hidden flex items-center justify-center">
                  {opponent.avatarUrl ? (
                    <img src={opponent.avatarUrl} alt={opponent.username} className="w-full h-full object-cover" />
                  ) : (
                    <span className="font-game text-2xl text-white">{opponent.username.slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
              </div>
              <div className="absolute -bottom-2 px-2.5 py-0.5 rounded-full bg-[#EF4444] border border-white/30 text-[10px] font-game text-white uppercase tracking-wider shadow-sm">
                RIVAL
              </div>
            </div>

            <div className="space-y-0.5 pt-1">
              <h3 className="text-sm sm:text-base font-game text-white truncate max-w-[130px]">
                @{opponent.username}
              </h3>
              <div className="flex items-center justify-center gap-1 text-[11px] font-bold text-[#F87171]">
                <span>⭐ LVL {opponent.level || 1}</span>
                <span>•</span>
                <span>{opponent.rating || 1200} ELO</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Countdown Punch */}
        <motion.div
          key={String(countdown)}
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 1.4, opacity: 0 }}
          transition={{ type: 'spring', damping: 18, stiffness: 350 }}
          className="relative z-10 pb-8 text-center"
        >
          <span className="text-4xl sm:text-5xl font-black font-game text-transparent bg-clip-text bg-gradient-to-r from-[#22C55E] via-[#FACC15] to-[#38BDF8] tracking-widest drop-shadow-[0_0_20px_rgba(34,197,94,0.6)]">
            {countdown}
          </span>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
