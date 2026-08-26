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
  Share2, 
  Home,
  CheckCircle2
} from 'lucide-react';
import Button from '@/components/ui/Button';

export default function TournamentResultPage() {
  const router = useRouter();
  const { id, round = 'Round 1', next = 'Next Round', status = 'win' } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';
  const isWin = status === 'win' || status === 'WIN';

  return (
    <div className="h-[100dvh] w-full bg-[#080C14] text-white flex flex-col justify-between max-w-md mx-auto p-6 select-none overflow-hidden font-sans">
      <Head>
        <title>Tournament Result | Base Sport Fantasy</title>
      </Head>

      {/* Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <span className={`text-[11px] font-game uppercase tracking-wider px-3 py-1 rounded-xl border ${
          isWin 
            ? 'text-[#22C55E] bg-[#22C55E]/15 border-[#22C55E]/30'
            : 'text-[#EF4444] bg-[#EF4444]/15 border-[#EF4444]/30'
        }`}>
          {round}
        </span>

        <span className="text-xs font-game text-[#FACC15] bg-[#0E1626] px-3 py-1 rounded-xl border border-[#1E293B]">
          {router.query.tournamentName || 'Tournament Match'}
        </span>
      </div>

      {/* Center Outcome Card */}
      <div className="my-auto space-y-6 text-center">
        
        {/* Animated Trophy / Shield Banner */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 15 }}
          className="relative w-28 h-28 mx-auto flex items-center justify-center"
        >
          <div className={`absolute inset-0 rounded-full blur-2xl animate-pulse ${
            isWin ? 'bg-[#22C55E]/20' : 'bg-[#EF4444]/20'
          }`} />
          <img
            src={isWin ? "/images/gold_trophy.jpg" : "/assets/ui/swords_battle.png"}
            alt={isWin ? "Trophy" : "Match Outcome"}
            className="w-full h-full object-contain drop-shadow-[0_0_20px_rgba(0,0,0,0.6)]"
          />
        </motion.div>

        {/* Title */}
        <div className="space-y-1">
          <motion.h1
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className={`text-3xl font-game uppercase tracking-wide text-transparent bg-clip-text ${
              isWin
                ? 'bg-gradient-to-r from-white via-[#40A2FF] to-[#22C55E]'
                : 'bg-gradient-to-r from-white via-[#FB923C] to-[#EF4444]'
            }`}
          >
            {isWin ? 'VICTORY!' : 'MATCH COMPLETED'}
          </motion.h1>
          <p className={`text-xs font-game tracking-wider uppercase ${isWin ? 'text-[#22C55E]' : 'text-[#94A3B8]'}`}>
            {isWin ? `Next: ${next}` : `Eliminated in ${round}`}
          </p>
        </div>

        {/* Match Statistics Card */}
        <div className="p-4 rounded-3xl bg-[#0E1626] border border-[#1E293B] grid grid-cols-2 gap-3 shadow-lg">
          <div className="p-3 rounded-2xl bg-[#080C14] border border-[#1E293B] space-y-0.5 text-left">
            <span className="text-[10px] text-[#94A3B8] font-game uppercase tracking-wider block">XP Bonus</span>
            <span className="text-sm font-game text-[#FACC15]">{isWin ? '+200 XP' : '+50 XP'}</span>
          </div>

          <div className="p-3 rounded-2xl bg-[#080C14] border border-[#1E293B] space-y-0.5 text-left">
            <span className="text-[10px] text-[#94A3B8] font-game uppercase tracking-wider block">Bracket Status</span>
            <span className={`text-sm font-game ${isWin ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
              {isWin ? 'Advanced ✓' : 'Eliminated'}
            </span>
          </div>
        </div>

      </div>

      {/* Actions */}
      <div className="space-y-2.5 pb-2">
        <button
          onClick={() => router.push(`/tournaments/${tournamentId}/bracket`)}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-b from-[#38BDF8] to-[#1D4ED8] text-white font-game text-xs uppercase tracking-wider border-t-2 border-t-[#BAE6FD] border-x border-[#1E40AF] shadow-[0_4px_0_#1E3A8A,0_8px_16px_rgba(0,0,0,0.4)] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2 touch-target"
        >
          <Trophy className="w-4 h-4" />
          <span>View Updated Bracket</span>
        </button>

        <button
          onClick={() => router.push(`/tournaments/${tournamentId}/lobby`)}
          className="w-full py-3 rounded-2xl bg-[#0E1626] hover:bg-[#131C31] border border-[#1E293B] text-xs font-game uppercase text-[#94A3B8] hover:text-white transition-colors flex items-center justify-center gap-2 touch-target"
        >
          <Home className="w-4 h-4" />
          <span>Back to Tournament Lobby</span>
        </button>
      </div>

    </div>
  );
}
