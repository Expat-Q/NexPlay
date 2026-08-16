import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import { 
  Trophy, 
  RotateCcw, 
  Home, 
  Share2, 
  Flame, 
  Zap, 
  TrendingUp, 
  TrendingDown,
  ShieldAlert,
  ArrowLeft,
  Check
} from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';

export default function GameResultPage() {
  const router = useRouter();
  const { id, status = 'win', opponent = 'Opponent', rating = '16', xp = '100', streak = '1', oldElo = '1200', newElo = '1216' } = router.query;

  const gameKey = typeof id === 'string' ? id : 'chess';
  const isWin = status === 'win';
  const isDraw = status === 'draw';

  const [hasCopied, setHasCopied] = useState(false);

  useEffect(() => {
    if (isWin) {
      playSound('win');
    } else if (isDraw) {
      playSound('check');
    } else {
      playSound('defeat');
    }
  }, [isWin, isDraw]);

  const handleShare = () => {
    const text = isWin 
      ? `🏆 I just won a ${gameKey.toUpperCase()} match on Base Sport Fantasy against @${opponent}! (+${rating} Rating, +${xp} XP, New Elo: ${newElo})`
      : `⚔️ Just battled @${opponent} in ${gameKey.toUpperCase()} on Base Sport Fantasy!`;
    
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setHasCopied(true);
      toast.success("Result copied to clipboard!");
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  const handleRematch = () => {
    router.push(`/game/${gameKey}/play?mode=live`);
  };

  return (
    <div className="h-[100dvh] w-full bg-[#080C14] text-white flex flex-col justify-between max-w-md mx-auto p-4 sm:p-6 select-none overflow-hidden font-sans">
      <Head>
        <title>Base Sport Fantasy | {isWin ? 'Victory' : isDraw ? 'Draw' : 'Defeat'}</title>
      </Head>

      {/* Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <span className={`text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-lg border ${
          isWin 
            ? 'text-[#22C55E] bg-[#22C55E]/10 border-[#22C55E]/30' 
            : isDraw
            ? 'text-[#FACC15] bg-[#FACC15]/10 border-[#FACC15]/30'
            : 'text-[#EF4444] bg-[#EF4444]/10 border-[#EF4444]/30'
        }`}>
          {isWin ? 'Victory' : isDraw ? 'Draw' : 'Defeat'}
        </span>

        <button
          onClick={handleShare}
          className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
        >
          {hasCopied ? <Check className="w-4 h-4 text-[#22C55E]" /> : <Share2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Result Card */}
      <div className="my-auto space-y-6 text-center">
        
        {/* Animated Trophy / Defeat Icon */}
        <motion.div
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 15 }}
          className="relative w-32 h-32 mx-auto flex items-center justify-center"
        >
          {isWin ? (
            <>
              <div className="absolute inset-0 rounded-full bg-[#FACC15]/15 blur-2xl animate-pulse" />
              <img
                src="/images/gold_trophy.jpg"
                alt="Victory Trophy"
                className="w-full h-full object-contain drop-shadow-[0_0_25px_rgba(250,204,21,0.6)]"
              />
            </>
          ) : (
            <div className="w-24 h-24 rounded-3xl bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444] shadow-[0_0_20px_rgba(239,68,68,0.3)]">
              <ShieldAlert className="w-12 h-12" />
            </div>
          )}
        </motion.div>

        {/* Title & Subtitle */}
        <div className="space-y-1">
          <motion.h1 
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className={`text-3xl font-black uppercase tracking-tight ${
              isWin ? 'text-white' : isDraw ? 'text-[#FACC15]' : 'text-[#EF4444]'
            }`}
          >
            {isWin ? 'VICTORY' : isDraw ? 'DRAW' : 'DEFEAT'}
          </motion.h1>
          <p className="text-xs text-[#A0AEC0]">
            {isWin ? `You defeated @${opponent}` : isDraw ? `Tied match against @${opponent}` : 'Better luck next time!'}
          </p>
        </div>

        {/* Rewards Box */}
        <motion.div 
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-2 gap-3"
        >
          {/* XP Stat */}
          <div className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-1">
            <span className="text-[10px] text-[#6B7280] uppercase tracking-wider block">
              XP Earned
            </span>
            <div className="flex items-center justify-center gap-1 text-base font-bold text-[#FACC15]">
              <Zap className="w-4 h-4 fill-[#FACC15]" />
              <span>+{xp} XP</span>
            </div>
          </div>

          {/* Rating Delta */}
          <div className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-1">
            <span className="text-[10px] text-[#6B7280] uppercase tracking-wider block">
              Rating Change
            </span>
            <div className={`flex items-center justify-center gap-1 text-base font-bold ${
              isWin ? 'text-[#22C55E]' : isDraw ? 'text-[#FACC15]' : 'text-[#EF4444]'
            }`}>
              {isWin ? <TrendingUp className="w-4 h-4" /> : isDraw ? null : <TrendingDown className="w-4 h-4" />}
              <span>{isWin ? `+${rating}` : isDraw ? `+0` : `-${rating}`} Elo</span>
            </div>
          </div>
        </motion.div>

        {/* Win Streak Indicator (if win) */}
        {isWin && Number(streak) > 0 && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FB923C]/10 border border-[#FB923C]/30 text-xs font-bold text-[#FB923C]"
          >
            <Flame className="w-3.5 h-3.5 fill-[#FB923C]" />
            <span>WIN STREAK: {streak}</span>
          </motion.div>
        )}

      </div>

      {/* Action Buttons */}
      <div className="space-y-2.5 pb-2">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={handleRematch}
          icon={<RotateCcw className="w-4 h-4" />}
        >
          {isWin ? 'Play Again' : 'Try Again'}
        </Button>

        <button
          onClick={() => router.push('/')}
          className="w-full py-3.5 rounded-xl bg-[#0E1424] hover:bg-[#131C31] border border-[#1E293B] text-xs font-semibold text-[#A0AEC0] hover:text-white transition-colors flex items-center justify-center gap-2"
        >
          <Home className="w-4 h-4" /> Return Home
        </button>

        <button
          onClick={handleShare}
          className="w-full text-center text-xs text-[#6B7280] hover:text-[#2F69FF] transition-colors py-1"
        >
          Share Result ➔
        </button>
      </div>

    </div>
  );
}
