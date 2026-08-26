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
import { useTheme } from '@/providers/ThemeProvider';

export default function GameResultPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { id, status = 'win', opponent = 'Opponent', rating, xp, streak, oldElo, newElo } = router.query;

  const gameKey = typeof id === 'string' ? id : 'chess';
  const isWin = status === 'win';
  const isDraw = status === 'draw';

  // Settlement numbers are authoritative or absent — never invented here.
  // These used to default to `rating='16', xp='100', newElo='1216'`, so any match that
  // reached this screen without real settlement values displayed a confident, wholly
  // fictional reward that never matched the player's actual profile.
  const hasSettlement = rating !== undefined && xp !== undefined;
  const ratingDelta = hasSettlement ? Number(rating) : null;
  const xpGained = hasSettlement ? Number(xp) : null;
  const streakCount = streak !== undefined ? Number(streak) : null;
  const ratingLabel = ratingDelta === null || Number.isNaN(ratingDelta)
    ? '—'
    : `${ratingDelta > 0 ? '+' : ''}${ratingDelta} ELO`;
  const xpLabel = xpGained === null || Number.isNaN(xpGained) ? '— XP' : `+${xpGained} XP`;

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
      ? `🏆 I just won a ${gameKey.toUpperCase()} match on Base Sport Fantasy against @${opponent}!${hasSettlement ? ` (${ratingLabel}, ${xpLabel}, New Elo: ${newElo})` : ''}`
      : `⚔️ Just battled @${opponent} in ${gameKey.toUpperCase()} on Base Sport Fantasy!`;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setHasCopied(true);
      toast.success("Result copied to clipboard!");
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  const handleRematch = () => {
    // Goes through matchmaking: a live match needs a server-issued room id, and
    // `/play?mode=live` with no matchId is not a joinable match.
    router.push(`/game/${gameKey}/matchmaking`);
  };

  return (
    <div className={`h-[100dvh] w-full flex flex-col justify-between max-w-md mx-auto p-4 sm:p-6 select-none overflow-hidden font-sans ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>Base Sport Fantasy | {isWin ? 'Victory' : isDraw ? 'Draw' : 'Defeat'}</title>
      </Head>

      {/* Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <span className={`text-xs font-game uppercase tracking-wider px-4 py-1.5 rounded-full border-2 shadow-sm ${
          isWin 
            ? 'text-[#15803D] bg-[#DCFCE7] border-[#86EFAC]' 
            : isDraw
            ? 'text-[#78350F] bg-[#FEF08A] border-[#FDE047]'
            : 'text-[#991B1B] bg-[#FEE2E2] border-[#FCA5A5]'
        }`}>
          {isWin ? 'VICTORY' : isDraw ? 'MATCH DRAW' : 'DEFEAT'}
        </span>

        <button
          onClick={handleShare}
          className="w-10 h-10 rounded-2xl bg-gradient-to-b from-[#1E293B] to-[#0F172A] border-t border-t-[#334155] border-x border-[#0F172A] shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-none flex items-center justify-center transition-all p-1.5"
          title="Share Result"
        >
          {hasCopied ? (
            <img src="/assets/cartoon_ui/green/check.png" alt="Copied" className="w-full h-full object-contain" />
          ) : (
            <img src="/assets/cartoon_ui/purple/forward.png" alt="Share" className="w-full h-full object-contain" />
          )}
        </button>
      </div>

      {/* Main Result Card */}
      <div className="my-auto space-y-6 text-center">
        
        {/* Animated Trophy / Defeat Icon */}
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 14 }}
          className="relative w-36 h-36 mx-auto flex items-center justify-center"
        >
          {isWin ? (
            <>
              <div className="absolute inset-0 rounded-full bg-[#FACC15]/25 blur-3xl animate-pulse" />
              <img
                src="/assets/splash/victory.png"
                alt="Victory Trophy"
                className="w-full h-full object-contain filter drop-shadow-[0_0_35px_rgba(250,204,21,0.8)] scale-110"
              />
            </>
          ) : (
            <>
              <div className="absolute inset-0 rounded-full bg-[#EF4444]/25 blur-3xl animate-pulse" />
              <img
                src="/assets/splash/defeat.png"
                alt="Defeat Shield"
                className="w-full h-full object-contain filter drop-shadow-[0_0_25px_rgba(239,68,68,0.7)] scale-110"
              />
            </>
          )}
        </motion.div>

        {/* Title & Subtitle */}
        <div className="space-y-1">
          <motion.h1 
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className={`text-4xl font-game uppercase tracking-wide drop-shadow-md ${
              isWin ? 'text-white' : isDraw ? 'text-[#FACC15]' : 'text-[#EF4444]'
            }`}
          >
            {isWin ? 'VICTORY!' : isDraw ? 'STALEMATE' : 'DEFEAT'}
          </motion.h1>
          <p className="text-xs text-[#94A3B8] font-bold">
            {isWin ? `You defeated @${opponent}` : isDraw ? `Tied battle against @${opponent}` : `Defeated by @${opponent}`}
          </p>
        </div>

        {/* Rewards Box in 3D Game Panels */}
        <motion.div 
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-2 gap-3"
        >
          {/* XP Stat */}
          <div className={`p-3.5 rounded-3xl border shadow-md space-y-1 ${
            isLush ? 'bg-white border-[#FDE047] shadow-[0_4px_16px_rgba(250,204,21,0.2)]' : 'bg-gradient-to-b from-[#0E1626] to-[#080E1C] border-[#1E293B]'
          }`}>
            <span className={`text-[10px] font-game uppercase tracking-wider block ${isLush ? 'text-[#78350F]' : 'text-[#94A3B8]'}`}>
              XP EARNED
            </span>
            <div className="flex items-center justify-center gap-1.5 text-base font-game text-[#F59E0B]">
              <img src="/assets/cartoon_ui/yellow/star.png" alt="XP" className="w-5 h-5 object-contain drop-shadow" />
              <span>{xpLabel}</span>
            </div>
          </div>

          {/* Rating Delta */}
          <div className={`p-3.5 rounded-3xl border shadow-md space-y-1 ${
            isLush 
              ? isWin ? 'bg-white border-[#86EFAC]' : isDraw ? 'bg-white border-[#FDE047]' : 'bg-white border-[#FCA5A5]'
              : 'bg-gradient-to-b from-[#0E1626] to-[#080E1C] border-[#1E293B]'
          }`}>
            <span className={`text-[10px] font-game uppercase tracking-wider block ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
              RATING DELTA
            </span>
            <div className={`flex items-center justify-center gap-1.5 text-base font-game ${
              isWin ? 'text-[#22C55E]' : isDraw ? 'text-[#FACC15]' : 'text-[#EF4444]'
            }`}>
              {isWin ? (
                <TrendingUp className="w-4 h-4 text-[#22C55E]" />
              ) : isDraw ? (
                <span className="text-xs text-[#FACC15]">±0</span>
              ) : (
                <TrendingDown className="w-4 h-4 text-[#EF4444]" />
              )}
              <span>{isWin ? '+' : isDraw ? '' : '-'}{Math.abs(Number(rating) || 0)} ELO</span>
            </div>
          </div>
        </motion.div>

        {/* Win Streak Indicator */}
        {isWin && Number(streak) > 0 && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#FB923C] to-[#EA580C] text-white border-2 border-white text-xs font-game shadow-lg"
          >
            <Flame className="w-4 h-4 fill-white" />
            <span>WIN STREAK: {streak} 🔥</span>
          </motion.div>
        )}

      </div>

      {/* Action Buttons */}
      <div className="space-y-2.5 pb-2">
        <button
          onClick={handleRematch}
          className="w-full py-4 game-pill-btn game-pill-green text-sm shadow-xl flex items-center justify-center gap-2"
        >
          <img src={isLush ? "/assets/cartoon_ui/green/refresh.png" : "/assets/cartoon_ui/blue/refresh.png"} alt="Retry" className="w-5 h-5 object-contain filter drop-shadow" />
          <span>{isWin ? 'PLAY AGAIN' : 'TRY AGAIN'}</span>
        </button>

        <button
          onClick={() => {
            playSound('button');
            router.push('/');
          }}
          className={`w-full py-3.5 rounded-2xl border text-xs font-game transition-all flex items-center justify-center gap-2 touch-target ${
            isLush 
              ? 'bg-white/80 border-[#BBF7D0] text-[#166534] hover:bg-white shadow-sm' 
              : 'bg-[#1E293B] border-[#334155] text-[#94A3B8] hover:text-white'
          }`}
        >
          <img src={isLush ? "/assets/cartoon_ui/green/home.png" : "/assets/cartoon_ui/blue/home.png"} alt="Home" className="w-4 h-4 object-contain filter drop-shadow" />
          <span>RETURN TO HOME</span>
        </button>
      </div>

    </div>
  );
}
