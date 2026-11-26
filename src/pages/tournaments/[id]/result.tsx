import React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import { 
  Trophy, 
  ArrowLeft, 
  ChevronRight, 
  Zap, 
  Sparkles, 
  TrendingUp, 
  TrendingDown,
  Share2, 
  Home,
  CheckCircle2,
  Star
} from 'lucide-react';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { playSound } from '@/utils/sound';
import TapeOutCircuitSeal from '@/components/tournament/TapeOutCircuitSeal';

import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { getAuthToken } from '@/lib/authToken';

export default function TournamentResultPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

  const { 
    id, 
    round = 'Round 1', 
    next = 'Next Round', 
    status = 'win', 
    xp, 
    rating, 
    oldElo, 
    newElo,
    opponent = 'Opponent',
    matchId,
    score: queryScore,
    timeTaken: queryTimeTaken
  } = router.query;

  const tournamentId = typeof id === 'string' ? id : '';
  const isWin = status === 'win' || status === 'WIN';

  const xpGained = xp !== undefined ? Number(xp) : (isWin ? 200 : 50);
  const ratingDelta = rating !== undefined ? Number(rating) : (isWin ? 30 : -10);
  const xpLabel = `+${xpGained} XP`;
  const ratingLabel = `${ratingDelta > 0 ? '+' : ''}${ratingDelta} SR`;

  // Auto-submit score to advance tournament bracket / update standings
  React.useEffect(() => {
    if (!tournamentId || !effectiveAddress) return;
    const targetMatchId = typeof matchId === 'string' && matchId ? matchId : '';
    const numericScore = queryScore !== undefined ? Number(queryScore) : (isWin ? 2500 : 800);
    const numericTime = queryTimeTaken !== undefined ? Number(queryTimeTaken) : 120;
    const token = getAuthToken();

    fetch('/api/tournaments/submit_score', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify({
        tournamentId,
        matchId: targetMatchId || 'R1-M1',
        score: numericScore,
        userWallet: effectiveAddress,
        timeTaken: numericTime,
        status: isWin ? 'win' : 'loss',
        token: token || undefined,
      })
    })
      .then((r) => r.json())
      .then((res) => {
        if (res.success) {
          console.log('[TournamentResult] Score successfully recorded and bracket advanced:', res);
        }
      })
      .catch((err) => console.warn('[TournamentResult] Score submission note:', err));
  }, [tournamentId, matchId, effectiveAddress, isWin, queryScore, queryTimeTaken]);

  React.useEffect(() => {
    if (isWin) {
      playSound('win');
    } else {
      playSound('defeat');
    }
  }, [isWin]);

  return (
    <div className={`h-[100dvh] w-full flex flex-col justify-between max-w-md mx-auto p-4 sm:p-6 select-none overflow-hidden font-sans ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>Tournament Result | NexPlay</title>
      </Head>

      {/* Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <span className={`text-[11px] font-game uppercase tracking-wider px-3.5 py-1.5 rounded-full border-2 ${
          isWin 
            ? 'text-[#15803D] bg-[#DCFCE7] border-[#86EFAC]' 
            : 'text-[#991B1B] bg-[#FEE2E2] border-[#FCA5A5]'
        }`}>
          {round} • {isWin ? 'VICTORY' : 'ELIMINATED'}
        </span>

        <div className="flex items-center gap-2">
          <span className={`text-xs font-game px-3 py-1.5 rounded-xl border ${
            isLush ? 'bg-white border-[#BBF7D0] text-[#15803D]' : 'bg-[#0E1626] border-[#1E293B] text-[#FACC15]'
          }`}>
            {router.query.tournamentName || 'Tournament'}
          </span>
          <ThemeToggle />
        </div>
      </div>

      {/* Center Outcome Card */}
      <div className="my-auto space-y-5 text-center">
        
        {/* Animated Trophy / Shield Banner */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 15 }}
          className="relative w-32 h-32 mx-auto flex items-center justify-center"
        >
          <div className={`absolute inset-0 rounded-full blur-2xl animate-pulse ${
            isWin ? 'bg-[#22C55E]/20' : 'bg-[#EF4444]/20'
          }`} />
          <img
            src={isWin ? "/assets/splash/victory.png" : "/assets/splash/defeat.png"}
            alt={isWin ? "Trophy" : "Match Outcome"}
            className="w-full h-full object-contain drop-shadow-[0_0_20px_rgba(0,0,0,0.6)]"
          />
        </motion.div>

        {/* Title */}
        <div className="space-y-1">
          <motion.h1
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className={`text-3xl font-game uppercase tracking-wide ${
              isWin
                ? isLush ? 'text-[#15803D]' : 'text-white'
                : 'text-[#EF4444]'
            }`}
          >
            {isWin ? 'VICTORY!' : 'ELIMINATED'}
          </motion.h1>
          <p className={`text-xs font-bold ${isWin ? 'text-[#15803D]' : isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
            {isWin ? `Advancing to ${next}` : `Finished run in ${round}`}
          </p>
        </div>

        {/* Match Statistics Card (XP, ELO, Bracket Status) */}
        <div className="grid grid-cols-2 gap-3">
          {/* XP Reward */}
          <div className={`p-4 rounded-3xl border shadow-md space-y-1 text-center ${
            isLush ? 'bg-white border-[#FDE047]' : 'bg-[#0E1626] border-[#1E293B]'
          }`}>
            <span className={`text-[10px] font-game uppercase tracking-wider block ${isLush ? 'text-[#78350F]' : 'text-[#94A3B8]'}`}>
              XP BONUS
            </span>
            <div className="flex items-center justify-center gap-1.5 text-base font-game text-[#F59E0B]">
              <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
              <span>{xpLabel}</span>
            </div>
          </div>

          {/* Rating Delta */}
          <div className={`p-4 rounded-3xl border shadow-md space-y-1 text-center ${
            isLush 
              ? isWin ? 'bg-white border-[#86EFAC]' : 'bg-white border-[#FCA5A5]'
              : 'bg-[#0E1626] border-[#1E293B]'
          }`}>
            <span className={`text-[10px] font-game uppercase tracking-wider block ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
              SKILL RATING (SR)
            </span>
            <div className={`flex items-center justify-center gap-1.5 text-base font-game ${
              isWin ? 'text-[#22C55E]' : 'text-[#EF4444]'
            }`}>
              {isWin ? <TrendingUp className="w-4 h-4 text-[#22C55E]" /> : <TrendingDown className="w-4 h-4 text-[#EF4444]" />}
              <span>{ratingLabel}</span>
            </div>
          </div>
        </div>

        {/* TapeOut Circuit Verified Seal */}
        <div className="w-full pt-1">
          <TapeOutCircuitSeal 
            tournamentId={tournamentId} 
            matchId={typeof matchId === 'string' ? matchId : undefined} 
            variant="badge" 
          />
        </div>

      </div>

      {/* Actions */}
      <div className="space-y-2.5 pb-2">
        {isWin ? (
          <>
            <button
              onClick={() => router.push(`/tournaments/${tournamentId}/bracket`)}
              className="w-full py-4 game-pill-btn game-pill-green text-sm uppercase font-black flex items-center justify-center gap-2"
            >
              <Trophy className="w-4 h-4" />
              <span>VIEW UPDATED BRACKET</span>
            </button>

            <button
              onClick={() => router.push(`/tournaments/${tournamentId}/lobby`)}
              className={`w-full py-3.5 rounded-2xl border text-xs font-game uppercase transition-all flex items-center justify-center gap-2 touch-target ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#166534]' : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8] hover:text-white'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>TOURNAMENT LOBBY</span>
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => router.push('/')}
              className="w-full py-4 game-pill-btn game-pill-green text-sm uppercase font-black flex items-center justify-center gap-2"
            >
              <Home className="w-4 h-4" />
              <span>RETURN TO ARCADE</span>
            </button>

            <button
              onClick={() => router.push('/tournaments')}
              className={`w-full py-3.5 rounded-2xl border text-xs font-game uppercase transition-all flex items-center justify-center gap-2 touch-target ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#166534]' : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8] hover:text-white'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>FIND ANOTHER CUP</span>
            </button>

            <button
              onClick={() => router.push(`/tournaments/${tournamentId}/bracket`)}
              className={`w-full py-2.5 rounded-xl text-[11px] font-game uppercase transition-all flex items-center justify-center gap-1.5 opacity-80 hover:opacity-100 ${
                isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'
              }`}
            >
              <span>Spectate Next Round Bracket ➔</span>
            </button>
          </>
        )}
      </div>

    </div>
  );
}
