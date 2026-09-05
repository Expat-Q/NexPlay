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
  Check,
  Star,
  Swords
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAccount } from 'wagmi';
import { usePrivy } from '@privy-io/react-auth';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { getUserProfile } from '@/lib/backendApi';
import { resolveEffectiveWalletAddress } from '@/utils/user';

export default function GameResultPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = usePrivy();

  const { 
    id, 
    status = 'win', 
    opponent = 'Opponent', 
    rating, 
    xp, 
    streak, 
    oldElo, 
    newElo,
    mode 
  } = router.query;

  const gameKey = typeof id === 'string' ? id : 'chess';
  const isWin = status === 'win';
  const isDraw = status === 'draw';
  const isPractice = mode === 'practice' || mode === 'ai';
  const isTournament = mode === 'tournament';
  const isBattle = mode === 'battle' || mode === 'pvp' || mode === 'wager';

  // Compute authoritative or fallback settlement values
  const defaultXp = isWin
    ? (isTournament ? 200 : isPractice ? 30 : 100)
    : isDraw
    ? (isPractice ? 10 : 50)
    : (isPractice ? 5 : 25);

  const defaultRatingDelta = isWin
    ? (isPractice ? 0 : 25)
    : isDraw
    ? 0
    : (isPractice ? 0 : -15);

  const xpGained = xp !== undefined ? Number(xp) : defaultXp;
  const ratingDelta = rating !== undefined ? Number(rating) : defaultRatingDelta;
  const streakCount = streak !== undefined ? Number(streak) : (isWin ? 1 : 0);

  const ratingLabel = (isPractice && ratingDelta === 0)
    ? '0 ELO (PRACTICE)'
    : `${ratingDelta > 0 ? '+' : ratingDelta < 0 ? '-' : '±'}${Math.abs(ratingDelta)} ELO`;
  const xpLabel = `+${xpGained} XP`;

  const [hasCopied, setHasCopied] = useState(false);
  const [profile, setProfile] = useState<any>(null);

  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

  useEffect(() => {
    if (effectiveAddress) {
      getUserProfile(effectiveAddress).then(data => {
        if (data?.user || data?.profile) {
          setProfile(data.user || data.profile);
        }
      }).catch(console.warn);
    }
  }, [effectiveAddress]);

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
    const oppStr = String(opponent || 'Opponent').replace(/^@+/, '');
    const modeTag = isTournament ? 'Tournament' : isBattle ? '1v1 Battle' : isPractice ? 'Practice' : 'Ranked';
    const text = isWin
      ? `🏆 Victory in ${gameKey.toUpperCase()} ${modeTag} against @${oppStr} on NexPlay! (${xpLabel}, ${ratingLabel}) 🔥 Play now: https://www.nexplaygame.xyz`
      : `⚔️ Just played a ${gameKey.toUpperCase()} ${modeTag} match against @${oppStr} on NexPlay! 🔥 Play now: https://www.nexplaygame.xyz`;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setHasCopied(true);
      toast.success("Result copied to clipboard!", { icon: '📋' });
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  const handleRematch = () => {
    playSound('button');
    if (isPractice) {
      router.push(`/game/${gameKey}/play?mode=practice`);
    } else if (isBattle) {
      router.push('/battle/create');
    } else {
      router.push(`/game/${gameKey}/matchmaking`);
    }
  };

  const currentDisplayElo = newElo 
    ? Number(newElo) 
    : profile?.elo 
    ? profile.elo 
    : (Number(oldElo || 1200) + ratingDelta);

  return (
    <div className={`h-[100dvh] w-full flex flex-col justify-between max-w-md mx-auto p-4 sm:p-6 select-none overflow-hidden font-sans ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>NexPlay | {isWin ? 'Victory' : isDraw ? 'Draw' : 'Defeat'}</title>
      </Head>

      {/* Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl overflow-hidden border border-white/20 shadow-md flex-shrink-0">
            <img src="/NEXPLAY_logo.jpg" alt="NexPlay" className="w-full h-full object-cover" />
          </div>
          <span className={`text-xs font-game uppercase tracking-wider px-3.5 py-1.5 rounded-full border-2 shadow-sm ${
            isWin 
              ? 'text-[#15803D] bg-[#DCFCE7] border-[#86EFAC]' 
              : isDraw
              ? 'text-[#78350F] bg-[#FEF08A] border-[#FDE047]'
              : 'text-[#991B1B] bg-[#FEE2E2] border-[#FCA5A5]'
          }`}>
            {isTournament ? 'TOURNAMENT' : isBattle ? '1V1 BATTLE' : isPractice ? 'PRACTICE' : 'LIVE RANKED'} • {isWin ? 'VICTORY' : isDraw ? 'DRAW' : 'DEFEAT'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleShare}
            className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 hover:scale-105 active:scale-95 flex items-center justify-center transition-all p-1.5"
            title="Share Result"
          >
            {hasCopied ? (
              <Check className="w-5 h-5 text-[#22C55E]" />
            ) : (
              <Share2 className="w-5 h-5 text-[#38BDF8]" />
            )}
          </button>
          <ThemeToggle />
        </div>
      </div>

      {/* Main Result Card */}
      <div className="my-auto space-y-5 text-center">
        
        {/* Animated Trophy / Defeat Icon */}
        <motion.div
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 14 }}
          className="relative w-32 h-32 mx-auto flex items-center justify-center"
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
          ) : isDraw ? (
            <>
              <div className="absolute inset-0 rounded-full bg-[#F59E0B]/25 blur-3xl animate-pulse" />
              <img
                src="/assets/ui/swords_battle.png"
                alt="Stalemate"
                className="w-full h-full object-contain filter drop-shadow-[0_0_30px_rgba(245,158,11,0.7)] scale-110"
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
            className={`text-3xl font-game uppercase tracking-wide drop-shadow-md ${
              isWin 
                ? isLush ? 'text-[#15803D]' : 'text-white' 
                : isDraw 
                ? 'text-[#F59E0B]' 
                : 'text-[#EF4444]'
            }`}
          >
            {isWin ? 'VICTORY!' : isDraw ? 'STALEMATE' : 'DEFEAT'}
          </motion.h1>
          <p className={`text-xs font-bold ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
            {isWin ? `You defeated @${opponent}` : isDraw ? `Tied match with @${opponent}` : `Match against @${opponent}`}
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
          <div className={`p-4 rounded-3xl border shadow-md space-y-1 ${
            isLush ? 'bg-white border-[#FDE047] shadow-[0_4px_16px_rgba(250,204,21,0.2)]' : 'bg-[#0E1626] border-[#1E293B]'
          }`}>
            <span className={`text-[10px] font-game uppercase tracking-wider block ${isLush ? 'text-[#78350F]' : 'text-[#94A3B8]'}`}>
              XP REWARD
            </span>
            <div className="flex items-center justify-center gap-1.5 text-base font-game text-[#F59E0B]">
              <Star className="w-5 h-5 fill-[#F59E0B] text-[#F59E0B]" />
              <span>{xpLabel}</span>
            </div>
            {(() => {
              const total = profile?.lifetimeXp ?? profile?.xp ?? profile?.xp_balance;
              return total !== undefined && total !== null ? (
                <span className={`text-[10px] font-game block opacity-80 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                  Total: {Number(total).toLocaleString()} XP
                </span>
              ) : null;
            })()}
          </div>

          {/* Rating Delta */}
          <div className={`p-4 rounded-3xl border shadow-md space-y-1 ${
            isLush 
              ? isWin ? 'bg-white border-[#86EFAC]' : isDraw ? 'bg-white border-[#FDE047]' : 'bg-white border-[#FCA5A5]'
              : 'bg-[#0E1626] border-[#1E293B]'
          }`}>
            <span className={`text-[10px] font-game uppercase tracking-wider block ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
              ELO RATING
            </span>
            <div className={`flex items-center justify-center gap-1.5 text-base font-game ${
              isWin ? 'text-[#22C55E]' : isDraw ? 'text-[#F59E0B]' : 'text-[#EF4444]'
            }`}>
              {isWin ? (
                <TrendingUp className="w-4 h-4 text-[#22C55E]" />
              ) : isDraw ? (
                <span className="text-xs text-[#F59E0B]">±</span>
              ) : (
                <TrendingDown className="w-4 h-4 text-[#EF4444]" />
              )}
              <span>{ratingLabel}</span>
            </div>
            <span className={`text-[10px] font-game block opacity-80 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
              Rating: {currentDisplayElo}
            </span>
          </div>
        </motion.div>

        {/* Win Streak Indicator */}
        {isWin && streakCount > 0 && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#FB923C] to-[#EA580C] text-white border-2 border-white text-xs font-game shadow-lg"
          >
            <Flame className="w-4 h-4 fill-white" />
            <span>WIN STREAK: {streakCount} 🔥</span>
          </motion.div>
        )}

      </div>

      {/* Action Buttons */}
      <div className="space-y-2.5 pb-2">
        <button
          onClick={handleRematch}
          className="w-full py-4 game-pill-btn game-pill-green text-sm shadow-xl flex items-center justify-center gap-2 font-black uppercase"
        >
          <RotateCcw className="w-4 h-4" />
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
          <Home className="w-4 h-4" />
          <span>RETURN TO HOME</span>
        </button>
      </div>

    </div>
  );
}

export async function getStaticPaths() {
  return {
    paths: [
      { params: { id: 'chess' } },
      { params: { id: 'checkers' } },
      { params: { id: 'ludo' } },
    ],
    fallback: false,
  };
}

export async function getStaticProps() {
  return {
    props: {},
  };
}
