import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { playSound } from '@/utils/sound';
import { Trophy, Swords, Sparkles, Award, RefreshCw } from 'lucide-react';
import { useRouter } from 'next/router';
import { useAccount, usePublicClient } from 'wagmi';
import TapeOutCircuitSeal from '@/components/tournament/TapeOutCircuitSeal';
import { lookupPrimaryTapeName } from '@/lib/tapeResolver';

export interface GameOverCelebrationModalProps {
  isOpen: boolean;
  isWinner: boolean;
  isDraw?: boolean;
  matchId?: string;
  xpEarned?: number;
  eloChange?: number;
  gameName: string;
  opponentName: string;
  subTitle?: string;
  playAgainLabel?: string;
  closeLabel?: string;
  onPlayAgain: () => void;
  onClose: () => void;
}

export default function GameOverCelebrationModal({
  isOpen,
  isWinner,
  isDraw = false,
  matchId,
  xpEarned = 50,
  eloChange = 25,
  gameName,
  opponentName,
  subTitle,
  playAgainLabel,
  closeLabel,
  onPlayAgain,
  onClose,
}: GameOverCelebrationModalProps) {
  const router = useRouter();
  const { address } = useAccount();
  const publicClient = usePublicClient();

  const [tapeName, setTapeName] = useState<string | null>(null);

  // Play result sound on open
  useEffect(() => {
    if (!isOpen) return;

    if (isDraw) {
      playSound('button');
    } else if (isWinner) {
      playSound('win');
    } else {
      playSound('defeat');
    }
  }, [isOpen, isWinner, isDraw]);

  // Resolve user .tape name
  useEffect(() => {
    if (!address) return;
    lookupPrimaryTapeName(address, publicClient).then((name) => {
      if (name) setTapeName(name);
    }).catch(() => {});
  }, [address, publicClient]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4 select-none overflow-y-auto"
      >
        {/* Particle / Light Ray Atmosphere */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {isWinner && (
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[450px] bg-gradient-to-tr from-[#06B6D4]/20 via-[#22C55E]/25 to-[#FACC15]/20 rounded-full blur-[70px] animate-pulse" />
          )}
          {!isWinner && !isDraw && (
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-gradient-to-tr from-[#EF4444]/20 via-[#6B7280]/20 to-[#374151]/30 rounded-full blur-[60px]" />
          )}
        </div>

        {/* Celebration Container */}
        <motion.div
          initial={{ scale: 0.88, y: 20, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.88, y: 20, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          style={{ willChange: 'transform, opacity' }}
          className={`relative z-10 w-full max-w-md rounded-[32px] p-6 text-center space-y-4 border-2 shadow-[0_10px_50px_rgba(0,0,0,0.9)] transform-gpu max-h-[90vh] overflow-y-auto ${
            isWinner
              ? 'bg-gradient-to-b from-[#0F1E36]/95 via-[#080E1C] to-[#040810] border-cyan-500/40 text-white'
              : isDraw
              ? 'bg-gradient-to-b from-[#1F2937]/90 via-[#111827] to-[#080C14] border-[#9CA3AF]/40 text-white'
              : 'bg-gradient-to-b from-[#450A0A]/80 via-[#0E1626] to-[#080C14] border-[#EF4444]/40 text-white'
          }`}
        >
          {/* Victory Summary */}
          <>
            {/* Top Floating Badge */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/40 border border-white/10 text-[11px] font-game uppercase tracking-wider">
              <Swords className="w-3 h-3 text-[#38BDF8]" />
              <span>{gameName} Arena</span>
            </div>

            {/* Center Trophy / Result Emblem */}
            <div className="relative mx-auto flex flex-col items-center">
              {isWinner ? (
                <motion.div
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ type: 'spring', damping: 15, stiffness: 240, delay: 0.1 }}
                  className="w-24 h-24 rounded-3xl bg-gradient-to-tr from-[#FACC15] to-[#F59E0B] p-1 shadow-[0_0_40px_rgba(250,204,21,0.6)] flex items-center justify-center animate-podium-gold"
                >
                  <Trophy className="w-14 h-14 text-white drop-shadow-md" />
                </motion.div>
              ) : isDraw ? (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', damping: 15, delay: 0.1 }}
                  className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-[#9CA3AF] to-[#6B7280] p-1 shadow-[0_0_30px_rgba(156,163,175,0.4)] flex items-center justify-center"
                >
                  <Sparkles className="w-10 h-10 text-white" />
                </motion.div>
              ) : (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', damping: 15, delay: 0.1 }}
                  className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-[#EF4444] to-[#991B1B] p-1 shadow-[0_0_30px_rgba(239,68,68,0.4)] flex items-center justify-center"
                >
                  <Award className="w-10 h-10 text-white opacity-80" />
                </motion.div>
              )}

              {/* Title */}
              <h2 className="text-3xl font-black font-game uppercase tracking-widest pt-3">
                {isWinner ? (
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FACC15] via-[#FDE047] to-[#FEF08A] drop-shadow-[0_2px_10px_rgba(250,204,21,0.5)]">
                    VICTORY!
                  </span>
                ) : isDraw ? (
                  <span className="text-[#E2E8F0]">STALEMATE DRAW</span>
                ) : (
                  <span className="text-[#F87171]">DEFEAT</span>
                )}
              </h2>
              <p className="text-xs text-[#94A3B8] font-game pt-0.5">
                {subTitle || `Match vs @${opponentName}`}
              </p>
            </div>

            {/* Reward Summary Pill Container */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-0.5">
                <span className="text-[10px] font-game uppercase text-[#94A3B8] tracking-wider block">$NEX Gained</span>
                <span className="text-lg font-black font-game text-[#22C55E]">+{xpEarned} $NEX</span>
              </div>
              <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-0.5">
                <span className="text-[10px] font-game uppercase text-[#94A3B8] tracking-wider block">Skill Rating (SR)</span>
                <span className={`text-lg font-black font-game ${isWinner ? 'text-[#38BDF8]' : isDraw ? 'text-[#94A3B8]' : 'text-[#EF4444]'}`}>
                  {isWinner ? `+${eloChange}` : isDraw ? '±0' : `-${Math.abs(eloChange)}`} SR
                </span>
              </div>
            </div>

            {/* TapeOut Circuit Verified Seal */}
            <div className="pt-1">
              <TapeOutCircuitSeal variant="badge" />
            </div>
          </>

          {/* 3D Action Buttons */}
          <div className="space-y-2.5 pt-2">
            <button
              onClick={() => {
                playSound('button');
                onPlayAgain();
              }}
              className="game-pill-btn game-pill-green w-full py-3.5 text-sm font-black shadow-lg flex items-center justify-center gap-2 touch-target cursor-pointer active:scale-95 transition-transform"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{playAgainLabel || 'PLAY AGAIN'}</span>
            </button>

            <button
              onClick={() => {
                playSound('button');
                onClose();
              }}
              className="w-full py-3 rounded-2xl bg-[#0E1626] hover:bg-[#131F38] border border-[#1E293B] text-xs font-game text-white active:scale-95 transition-all flex items-center justify-center gap-1.5 touch-target cursor-pointer"
            >
              <span>{closeLabel || 'RETURN HOME'}</span>
            </button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
