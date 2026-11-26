import React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import { 
  Trophy, 
  ArrowLeft, 
  RefreshCw, 
  Home, 
  Star, 
  TrendingUp, 
  TrendingDown,
  Swords,
  Sparkles
} from 'lucide-react';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { playSound } from '@/utils/sound';
import TapeOutCircuitSeal from '@/components/tournament/TapeOutCircuitSeal';
import { lookupPrimaryTapeName } from '@/lib/tapeResolver';
import { useAccount, usePublicClient } from 'wagmi';

export default function GameMatchResultPage() {
  const router = useRouter();
  const { isLush } = useTheme();

  const {
    id: gameId,
    status = 'win',
    opponent = 'Opponent',
    xp = '100',
    elo = '25',
    tournamentId,
    matchId,
  } = router.query;

  const isWin = status === 'win' || status === 'WIN';
  const gameName = typeof gameId === 'string' ? gameId.toUpperCase() : 'NEXPLAY';
  const targetMatchId = typeof matchId === 'string' ? matchId : undefined;
  const targetTournamentId = typeof tournamentId === 'string' ? tournamentId : undefined;

  const { address } = useAccount();
  const publicClient = usePublicClient();

  const [tapeName, setTapeName] = React.useState<string | null>(null);

  // Resolve player's .tape username
  React.useEffect(() => {
    if (!address) return;
    lookupPrimaryTapeName(address, publicClient).then((name) => {
      if (name) setTapeName(name);
    }).catch(() => {});
  }, [address, publicClient]);

  React.useEffect(() => {
    if (isWin) {
      playSound('win');
    } else {
      playSound('defeat');
    }
  }, [isWin]);

  return (
    <div className={`min-h-screen w-full flex flex-col justify-between max-w-md mx-auto p-4 sm:p-6 select-none font-sans ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>{gameName} Match Result | NexPlay Verified Arena</title>
      </Head>

      {/* Top Header */}
      <div className="flex items-center justify-between pt-1">
        <button
          onClick={() => router.push(targetTournamentId ? `/tournaments/${targetTournamentId}/bracket` : '/')}
          className="p-2.5 rounded-2xl bg-white/5 border border-white/10 hover:border-white/20 text-gray-300 hover:text-white transition-all active:scale-95"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <span className={`text-xs font-game uppercase tracking-wider px-3 py-1 rounded-full border ${
          isLush ? 'bg-white border-[#BBF7D0] text-[#166534]' : 'bg-[#0E1626] border-[#1E293B] text-cyan-400'
        }`}>
          {gameName} ARENA
        </span>

        <ThemeToggle />
      </div>

      {/* Center Outcome Card */}
      <div className="my-auto space-y-5 text-center">
        {/* Animated Trophy / Shield Banner */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 15 }}
          className="relative w-28 h-28 mx-auto flex items-center justify-center"
        >
          <div className={`absolute inset-0 rounded-full blur-2xl animate-pulse ${
            isWin ? 'bg-[#22C55E]/25' : 'bg-[#EF4444]/25'
          }`} />
          <img
            src={isWin ? '/assets/splash/victory.png' : '/assets/splash/defeat.png'}
            alt={isWin ? 'Victory' : 'Match Outcome'}
            className="w-full h-full object-contain drop-shadow-[0_0_25px_rgba(0,0,0,0.6)]"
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
            {isWin ? 'VICTORY!' : 'DEFEAT'}
          </motion.h1>
          <p className="text-xs text-gray-400 font-game">
            Match vs @{opponent}
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className={`p-3.5 rounded-3xl border shadow-md space-y-1 text-center ${
            isLush ? 'bg-white border-[#FDE047]' : 'bg-[#0E1626] border-[#1E293B]'
          }`}>
            <span className="text-[10px] font-game uppercase tracking-wider block text-gray-400">
              XP GAINED
            </span>
            <div className="flex items-center justify-center gap-1.5 text-base font-game text-[#F59E0B]">
              <Star className="w-4 h-4 fill-[#F59E0B] text-[#F59E0B]" />
              <span>+{xp} XP</span>
            </div>
          </div>

          <div className={`p-3.5 rounded-3xl border shadow-md space-y-1 text-center ${
            isLush 
              ? isWin ? 'bg-white border-[#86EFAC]' : 'bg-white border-[#FCA5A5]'
              : 'bg-[#0E1626] border-[#1E293B]'
          }`}>
            <span className="text-[10px] font-game uppercase tracking-wider block text-gray-400">
              SKILL RATING (SR)
            </span>
            <div className={`flex items-center justify-center gap-1.5 text-base font-game ${
              isWin ? 'text-[#22C55E]' : 'text-[#EF4444]'
            }`}>
              {isWin ? <TrendingUp className="w-4 h-4 text-[#22C55E]" /> : <TrendingDown className="w-4 h-4 text-[#EF4444]" />}
              <span>{isWin ? `+${elo}` : `-${elo}`} SR</span>
            </div>
          </div>
        </div>

        {/* TapeOut Circuit Verified Seal */}
        <div className="w-full pt-1">
          <TapeOutCircuitSeal
            tournamentId={targetTournamentId}
            matchId={targetMatchId}
            variant="badge"
          />
        </div>
      </div>

      {/* Bottom Actions */}
      <div className="space-y-2.5 pb-2">
        {targetTournamentId ? (
          <button
            onClick={() => router.push(`/tournaments/${targetTournamentId}/bracket`)}
            className="w-full py-4 game-pill-btn game-pill-green text-sm uppercase font-black flex items-center justify-center gap-2"
          >
            <Trophy className="w-4 h-4" />
            <span>VIEW TOURNAMENT BRACKET</span>
          </button>
        ) : (
          <button
            onClick={() => router.push(`/game/${gameId}/play`)}
            className="w-full py-4 game-pill-btn game-pill-green text-sm uppercase font-black flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>PLAY AGAIN</span>
          </button>
        )}

        <button
          onClick={() => router.push('/')}
          className={`w-full py-3.5 rounded-2xl border text-xs font-game uppercase transition-all flex items-center justify-center gap-2 ${
            isLush ? 'bg-white border-[#BBF7D0] text-[#166534]' : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8] hover:text-white'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>RETURN TO ARCADE</span>
        </button>
      </div>
    </div>
  );
}
