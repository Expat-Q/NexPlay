import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Swords, Clock, Zap, ShieldCheck, Trophy, Sparkles } from 'lucide-react';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';

export interface DrawTiebreakModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameType?: 'CHESS' | 'CHECKERS' | 'LUDO';
  player1Name?: string;
  player2Name?: string;
  player1TimeLeft?: number;
  player2TimeLeft?: number;
  onContinue?: () => void;
  mode?: 'speed_tiebreaker' | 'blitz_rematch';
}

export const DrawTiebreakModal: React.FC<DrawTiebreakModalProps> = ({
  isOpen,
  onClose,
  gameType = 'CHESS',
  player1Name = 'Player 1',
  player2Name = 'Player 2',
  player1TimeLeft = 120,
  player2TimeLeft = 95,
  onContinue,
  mode = 'speed_tiebreaker',
}) => {
  const { isLush } = useTheme();
  const [countdown, setCountdown] = useState(10);

  useEffect(() => {
    if (!isOpen) {
      setCountdown(10);
      return;
    }

    playSound('vsClash');

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (onContinue) onContinue();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, onContinue]);

  if (!isOpen) return null;

  const fasterPlayer = player1TimeLeft >= player2TimeLeft ? player1Name : player2Name;
  const timeDifference = Math.abs(player1TimeLeft - player2TimeLeft);

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm select-none font-sans">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className={`w-full max-w-md rounded-3xl p-6 border-2 shadow-2xl space-y-5 text-center relative overflow-hidden ${
            isLush
              ? 'bg-white border-[#86EFAC] text-[#0F172A] shadow-[0_20px_50px_rgba(22,163,74,0.25)]'
              : 'bg-[#0E1626] border-[#1E293B] text-white shadow-[0_20px_50px_rgba(0,0,0,0.6)]'
          }`}
        >
          {/* Top Decorative Header */}
          <div className="flex flex-col items-center gap-2">
            <div className="w-14 h-14 rounded-2xl bg-[#FEF08A] border-2 border-[#F59E0B] p-2 flex items-center justify-center shadow-md animate-bounce">
              <img
                src={isLush ? '/assets/cartoon_ui/yellow/star.png' : '/assets/cartoon_ui/blue/star.png'}
                alt="Tiebreak"
                className="w-full h-full object-contain filter drop-shadow"
              />
            </div>
            <div>
              <span className="text-[11px] font-game uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-[#FEF08A] text-[#78350F] border border-[#F59E0B]/40 font-bold">
                Knockout Draw Tiebreaker
              </span>
              <h2 className="text-2xl font-game font-black tracking-wide uppercase mt-1">
                MATCH ENDED IN A DRAW
              </h2>
            </div>
          </div>

          {/* Rule Clarification Box */}
          <div
            className={`p-4 rounded-2xl text-left border space-y-2.5 text-xs ${
              isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8]'
            }`}
          >
            <div className="flex items-center gap-2 font-game font-bold text-sm text-[#0F172A] dark:text-white">
              <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
              <span>Official Tournament Knockout Rule:</span>
            </div>
            <p className="leading-relaxed">
              In single-elimination tournament brackets, exactly <strong>one player must advance</strong>. Under official tournament regulations, ties are decided by <strong>Clock Advantage (Speed Tiebreaker)</strong>.
            </p>
            <div className="p-2.5 rounded-xl bg-white dark:bg-[#0E1626] border border-[#E2E8F0] dark:border-[#1E293B] flex items-center justify-between text-[11px] font-mono">
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>Advancing Seed:</span>
              </span>
              <strong className="text-[#15803D] dark:text-[#4ADE80] font-bold">@{fasterPlayer} (+{timeDifference}s left)</strong>
            </div>
          </div>

          {/* Action Button & Live Auto-Resume Countdown */}
          <div className="space-y-2 pt-1">
            <button
              onClick={() => {
                playSound('button');
                if (onContinue) onContinue();
                onClose();
              }}
              className="w-full py-3.5 px-4 rounded-2xl font-game font-black text-sm uppercase tracking-wider bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white border-2 border-[#86EFAC] shadow-[0_4px_0_#15803D,0_10px_20px_rgba(22,163,74,0.3)] hover:brightness-105 active:translate-y-0.5 transition-all flex items-center justify-center gap-2"
            >
              <img src="/assets/cartoon_ui/green/forward.png" alt="Advance" className="w-4 h-4 object-contain" />
              <span>Acknowledge & Advance ({countdown}s)</span>
            </button>
            <p className="text-[10px] text-[#64748B] font-medium">
              Both competitors must follow official adjudication
            </p>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default DrawTiebreakModal;
