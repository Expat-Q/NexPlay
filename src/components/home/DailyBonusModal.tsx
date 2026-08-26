import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Sparkles, Clock, Flame } from 'lucide-react';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';

export interface DailyBonusModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentStreak: number;
  isClaimedToday: boolean;
  onClaim: () => Promise<void>;
  isClaiming: boolean;
}

const DAILY_REWARDS = [
  { day: 1, xp: 50, coins: 10, label: 'Day 1' },
  { day: 2, xp: 75, coins: 15, label: 'Day 2' },
  { day: 3, xp: 100, coins: 20, label: 'Day 3' },
  { day: 4, xp: 125, coins: 25, label: 'Day 4' },
  { day: 5, xp: 150, coins: 30, label: 'Day 5' },
  { day: 6, xp: 200, coins: 40, label: 'Day 6' },
  { day: 7, xp: 300, coins: 50, label: 'Day 7' },
  { day: 8, xp: 400, coins: 75, label: 'Day 8' },
  { day: 9, xp: 500, coins: 100, label: 'Day 9' },
];

export default function DailyBonusModal({
  isOpen,
  onClose,
  currentStreak = 1,
  isClaimedToday = false,
  onClaim,
  isClaiming = false,
}: DailyBonusModalProps) {
  const { isLush } = useTheme();
  const activeDay = Math.min(9, Math.max(1, (currentStreak % 9) || 1));

  // Time until next reset (UTC midnight)
  const [timeLeft, setTimeLeft] = useState<string>('00:00:00');

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const nextReset = new Date();
      nextReset.setUTCHours(24, 0, 0, 0);
      const diff = nextReset.getTime() - now.getTime();

      if (diff <= 0) {
        setTimeLeft('READY NOW');
        return;
      }

      const h = String(Math.floor(diff / (1000 * 60 * 60))).padStart(2, '0');
      const m = String(Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0');
      const s = String(Math.floor((diff % (1000 * 60)) / 1000)).padStart(2, '0');
      setTimeLeft(`${h}:${m}:${s}`);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none">
        
        {/* Backdrop Click */}
        <div className="absolute inset-0" onClick={onClose} />

        {/* Modal Window */}
        <motion.div
          initial={{ scale: 0.85, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.85, opacity: 0, y: 20 }}
          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
          className={`relative z-10 w-full max-w-sm rounded-[32px] p-5 text-center overflow-hidden border-4 ${
            isLush 
              ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F0FDF4] to-[#DCFCE7] border-[#22C55E] shadow-[0_0_50px_rgba(34,197,94,0.4)] text-[#0F172A]' 
              : 'bg-gradient-to-b from-[#182848] via-[#0E1A33] to-[#080E1C] border-[#2F69FF] shadow-[0_0_50px_rgba(47,105,255,0.6)] text-white'
          }`}
        >
          {/* Header Glow Arc */}
          <div className={`absolute -top-12 left-1/2 -translate-x-1/2 w-64 h-24 rounded-full blur-2xl pointer-events-none ${
            isLush ? 'bg-[#22C55E]/20' : 'bg-[#00E5FF]/20'
          }`} />

          {/* Close Sprite Button */}
          <button
            onClick={() => {
              playSound('button');
              onClose();
            }}
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full flex items-center justify-center hover:scale-110 active:scale-90 transition-transform drop-shadow z-20"
          >
            <img src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/blue/close.png"} alt="Close" className="w-full h-full object-contain" />
          </button>

          {/* Modal Title */}
          <div className="space-y-1 pt-1 pb-4">
            <h2 className={`text-2xl sm:text-3xl font-game uppercase tracking-wider ${
              isLush ? 'text-[#15803D]' : 'text-transparent bg-clip-text bg-gradient-to-r from-white via-[#00E5FF] to-[#2F69FF]'
            }`}>
              DAILY BONUS
            </h2>
            <div className={`flex items-center justify-center gap-1.5 text-xs font-bold ${
              isLush ? 'text-[#B45309]' : 'text-[#FACC15]'
            }`}>
              <Flame className={`w-4 h-4 fill-current ${isLush ? 'text-[#F59E0B]' : 'text-[#FACC15]'}`} />
              <span>Current Streak: {currentStreak} Days</span>
            </div>
          </div>

          {/* 3x3 Daily Reward Cards Grid (9 Days) */}
          <div className="grid grid-cols-3 gap-2.5 my-2">
            {DAILY_REWARDS.map((reward) => {
              const isPast = reward.day < activeDay || (reward.day === activeDay && isClaimedToday);
              const isCurrent = reward.day === activeDay && !isClaimedToday;

              return (
                <div
                  key={reward.day}
                  className={`relative rounded-2xl p-2 flex flex-col items-center justify-between text-center transition-all duration-200 border-2 ${
                    isCurrent
                      ? isLush
                        ? 'bg-gradient-to-b from-[#FEF08A] to-[#FDE047] border-[#F59E0B] shadow-[0_0_15px_rgba(245,158,11,0.5)] scale-105 z-10'
                        : 'bg-gradient-to-b from-[#D946EF]/30 via-[#2F69FF]/30 to-[#0E1A33] border-[#00E5FF] shadow-[0_0_20px_rgba(0,229,255,0.6)] scale-105 z-10'
                      : isPast
                      ? isLush
                        ? 'bg-white/60 border-[#BBF7D0] opacity-60'
                        : 'bg-[#080E1C]/80 border-[#1E293B] opacity-60'
                      : isLush
                      ? 'bg-white/90 border-[#BBF7D0] shadow-sm'
                      : 'bg-[#131F38]/80 border-[#1E293B]/80'
                  }`}
                >
                  {/* Day Label Header */}
                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                    isCurrent 
                      ? isLush ? 'bg-[#F59E0B] text-white' : 'bg-[#D946EF] text-white' 
                      : isLush ? 'bg-[#E2E8F0] text-[#475569]' : 'bg-[#1E293B] text-[#A0AEC0]'
                  }`}>
                    {reward.label}
                  </span>

                  {/* Gold Coins / Reward Image */}
                  <div className="w-11 h-11 my-1 flex items-center justify-center relative">
                    <img
                      src="/assets/ui/gold_coins.png"
                      alt="Gold Coins"
                      className={`w-full h-full object-contain filter ${
                        isCurrent ? 'drop-shadow-[0_0_10px_rgba(250,204,21,0.8)]' : ''
                      }`}
                    />
                    {isPast && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full">
                        <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Claimed" className="w-6 h-6 object-contain" />
                      </div>
                    )}
                  </div>

                  {/* Reward Value */}
                  <span className={`text-xs font-black ${
                    isCurrent 
                      ? isLush ? 'text-[#B45309]' : 'text-[#FACC15]' 
                      : isLush ? 'text-[#0F172A]' : 'text-white'
                  }`}>
                    +{reward.xp} XP
                  </span>
                </div>
              );
            })}
          </div>

          {/* Action Claim Section */}
          <div className="pt-4 space-y-2.5">
            {!isClaimedToday ? (
              <button
                disabled={isClaiming}
                onClick={async () => {
                  await onClaim();
                }}
                className={`w-full py-4 px-4 text-sm shadow-xl flex items-center justify-center gap-2 ${
                  isLush 
                    ? 'game-pill-btn game-pill-gold' 
                    : 'rounded-2xl bg-gradient-to-r from-[#D946EF] via-[#2F69FF] to-[#00E5FF] text-white font-black shadow-[0_0_25px_rgba(217,70,239,0.7)] border border-white/30'
                }`}
              >
                <img src={isLush ? "/assets/cartoon_ui/yellow/star.png" : "/assets/cartoon_ui/blue/star.png"} alt="Star" className="w-6 h-6 object-contain filter drop-shadow" />
                <span>{isClaiming ? 'Claiming...' : 'Collect Today\'s Bonus!'}</span>
              </button>
            ) : (
              <div className={`py-3 px-4 rounded-2xl border font-game text-xs flex items-center justify-center gap-2 ${
                isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' : 'bg-[#131F38] border-[#1E293B] text-[#22C55E]'
              }`}>
                <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Done" className="w-5 h-5 object-contain" />
                <span>Today&apos;s Bonus Claimed!</span>
              </div>
            )}

            {/* Countdown to Next Daily Reset */}
            <div className={`flex items-center justify-center gap-1.5 text-[11px] font-mono font-bold tracking-wider pt-1 ${
              isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'
            }`}>
              <Clock className="w-3.5 h-3.5" />
              <span>DAILY BONUS IN {timeLeft}</span>
            </div>
          </div>

        </motion.div>
      </div>
    </AnimatePresence>
  );
}
