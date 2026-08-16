import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Shield, Swords } from 'lucide-react';

interface GameOpeningSplashProps {
  onComplete: () => void;
}

export default function GameOpeningSplash({ onComplete }: GameOpeningSplashProps) {
  const [progress, setProgress] = useState(15);
  const [loadingText, setLoadingText] = useState('Connecting to Base Network...');

  useEffect(() => {
    const t1 = setTimeout(() => {
      setProgress(55);
      setLoadingText('Syncing Matchmaking & Escrow Protocol...');
    }, 450);

    const t2 = setTimeout(() => {
      setProgress(90);
      setLoadingText('Loading Arena Assets...');
    }, 950);

    const t3 = setTimeout(() => {
      setProgress(100);
      setLoadingText('Ready!');
    }, 1400);

    const t4 = setTimeout(() => {
      onComplete();
    }, 1850);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-[999] bg-[#050811] text-white flex flex-col items-center justify-between p-6 select-none overflow-hidden font-sans">
      {/* Background Cyber Ambient Glow */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-gradient-to-tr from-[#6B5BFF]/25 to-[#00E5FF]/25 rounded-full blur-[100px] animate-pulse" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(0,229,255,0.05)_0%,transparent_70%)]" />
      </div>

      {/* Top Protocol Badge */}
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative z-10 pt-4"
      >
        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-[#0E1424]/80 border border-[#1E293B] text-[10px] font-bold text-[#A0AEC0] shadow-sm">
          <span className="w-2 h-2 rounded-full bg-[#00E5FF] animate-ping" />
          <span>BASE SEPOLIA PROTOCOL</span>
        </div>
      </motion.header>

      {/* Center 3D Glowing Emblem */}
      <div className="relative z-10 my-auto flex flex-col items-center text-center space-y-6">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="relative"
        >
          {/* Neon Ring */}
          <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-3xl bg-gradient-to-tr from-[#6B5BFF] via-[#00E5FF] to-[#22C55E] p-0.5 shadow-[0_0_50px_rgba(0,229,255,0.4)] animate-pulse">
            <div className="w-full h-full rounded-[22px] bg-[#080C14] flex items-center justify-center relative overflow-hidden">
              <img
                src="/images/chess_3d.jpg"
                alt="BSF Emblem"
                className="w-full h-full object-cover opacity-80 mix-blend-luminosity"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080C14] via-transparent to-transparent" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Swords className="w-12 h-12 text-[#00E5FF] drop-shadow-[0_0_15px_rgba(0,229,255,0.8)]" />
              </div>
            </div>
          </div>
        </motion.div>

        {/* Title */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.4 }}
          className="space-y-1"
        >
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-wider uppercase">
            BASE SPORT FANTASY
          </h1>
          <p className="text-xs text-[#00E5FF] font-semibold tracking-widest uppercase">
            Onchain PvP Arena
          </p>
        </motion.div>
      </div>

      {/* Bottom Progress Indicator */}
      <motion.footer
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
        className="relative z-10 w-full max-w-xs space-y-2 pb-6 text-center"
      >
        <div className="flex items-center justify-between text-[11px] font-bold text-[#A0AEC0] px-1">
          <span className="truncate">{loadingText}</span>
          <span className="font-mono text-white">{progress}%</span>
        </div>

        {/* Glowing Progress Bar */}
        <div className="w-full h-2 bg-[#0E1424] rounded-full border border-[#1E293B] overflow-hidden p-0.5">
          <motion.div
            className="h-full bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] rounded-full shadow-[0_0_12px_rgba(0,229,255,0.8)]"
            initial={{ width: '15%' }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
          />
        </div>

        <p className="text-[9px] text-[#64748B] pt-1">
          Powered by Smart Contracts • Base L2
        </p>
      </motion.footer>
    </div>
  );
}
