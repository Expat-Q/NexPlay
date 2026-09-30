import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { playSound } from '@/utils/sound';

interface GameOpeningSplashProps {
  onComplete: () => void;
  title?: string;
  gameType?: 'chess' | 'checkers' | 'ludo' | 'arcade';
}

const GAME_STATUS_STEPS: Record<string, string[]> = {
  default: [
    'SETTING UP THE BOARD...',
    'SHUFFLING PIECES & DICE...',
    'PREPARING YOUR MATCH...',
    'READY TO PLAY!'
  ],
  chess: [
    'SETTING UP THE CHESSBOARD...',
    'POSITIONING KINGS & QUEENS...',
    'CALIBRATING CLOCK TIMERS...',
    'READY TO PLAY!'
  ],
  checkers: [
    'POLISHING THE CHECKERS BOARD...',
    'STACKING KINGS & PIECES...',
    'CALCULATING JUMP PATHS...',
    'READY TO PLAY!'
  ],
  ludo: [
    'ROLLING THE LUCKY DICE...',
    'UNLOCKING STARTING YARDS...',
    'MAPPING HOME STRETCH PATHS...',
    'READY TO PLAY!'
  ]
};

export default function GameOpeningSplash({ onComplete, title = 'NEXPLAY', gameType }: GameOpeningSplashProps) {
  const steps = gameType && GAME_STATUS_STEPS[gameType] ? GAME_STATUS_STEPS[gameType] : GAME_STATUS_STEPS.default;
  const [stepIndex, setStepIndex] = useState(0);
  const [progress, setProgress] = useState(15);
  const [isFinished, setIsFinished] = useState(false);

  useEffect(() => {
    // Initial entrance sound
    try {
      playSound('yardLaunch');
    } catch (e) {}

    // Step 1 -> 2
    const t1 = setTimeout(() => {
      setStepIndex(1);
      setProgress(48);
      try { playSound('move'); } catch (e) {}
    }, 450);

    // Step 2 -> 3
    const t2 = setTimeout(() => {
      setStepIndex(2);
      setProgress(82);
      try { playSound('move'); } catch (e) {}
    }, 950);

    // Step 3 -> 4 (Ready)
    const t3 = setTimeout(() => {
      setStepIndex(3);
      setProgress(100);
      try { playSound('coin'); } catch (e) {}
    }, 1450);

    // Complete / Transition
    const t4 = setTimeout(() => {
      setIsFinished(true);
      setTimeout(onComplete, 250);
    }, 1800);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: isFinished ? 0 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: 'easeInOut' }}
      onClick={onComplete}
      className="fixed inset-0 z-[9999] bg-[#060A14] text-white flex flex-col items-center justify-center select-none overflow-hidden font-sans cursor-pointer"
    >
      {/* Ambient background glow for desktop */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] md:w-[650px] md:h-[650px] bg-emerald-500/10 rounded-full blur-[90px] md:blur-[140px] pointer-events-none" />
        <div className="absolute top-1/3 left-1/3 w-[250px] h-[250px] md:w-[450px] md:h-[450px] bg-cyan-500/10 rounded-full blur-[80px] md:blur-[120px] pointer-events-none" />
      </div>

      {/* Centered Minimalist Logo & Status Stack */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center px-6 max-w-sm md:max-w-xl lg:max-w-2xl w-full">
        {/* Main Title - NexPlay Emerald Brand Styling with Dynamic Tilt */}
        <motion.div
          initial={{ scale: 0.88, opacity: 0, y: 10 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', damping: 18, stiffness: 260 }}
          className="mb-4 md:mb-6"
        >
          <h1 
            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black tracking-wider uppercase font-game italic drop-shadow-[0_4px_24px_rgba(34,197,94,0.55)] text-transparent bg-clip-text bg-gradient-to-r from-[#4ADE80] via-[#22C55E] to-[#16A34A]"
            style={{ transform: 'rotate(-2.5deg)' }}
          >
            {title}
          </h1>
        </motion.div>

        {/* Minimalist Progress Line */}
        <div className="w-48 sm:w-64 md:w-80 lg:w-96 h-[3px] md:h-[4px] bg-[#1E293B] rounded-full overflow-hidden mb-3 md:mb-4 relative shadow-inner">
          <motion.div
            className="h-full bg-gradient-to-r from-[#4ADE80] to-[#22C55E] rounded-full shadow-[0_0_12px_rgba(74,222,128,0.8)]"
            initial={{ width: '0%' }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          />
        </div>

        {/* Dynamic Game-First Status Line */}
        <div className="h-6 md:h-8 flex items-center justify-center">
          <AnimatePresence mode="wait">
            <motion.p
              key={stepIndex}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18 }}
              className="text-[11px] sm:text-xs md:text-sm font-bold font-mono tracking-widest text-[#94A3B8] uppercase"
            >
              {steps[stepIndex]}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
