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
  const { id, round = 'Round 1', next = 'Next Round' } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';

  return (
    <div className="h-[100dvh] w-full bg-[#080C14] text-white flex flex-col justify-between max-w-md mx-auto p-6 select-none overflow-hidden font-sans">
      <Head>
        <title>Base Sport Fantasy | Tournament Result</title>
      </Head>

      {/* Frame 16: Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <span className="text-[11px] font-bold text-[#22C55E] uppercase tracking-wider bg-[#22C55E]/10 border border-[#22C55E]/30 px-3 py-1 rounded-lg">
          {round}
        </span>

        <span className="text-xs font-bold text-[#FACC15] bg-[#131C31] px-2.5 py-1 rounded-lg border border-[#1E293B]">
          {router.query.tournamentName || 'Tournament Match'}
        </span>
      </div>

      {/* Center Card (Frame 16) */}
      <div className="my-auto space-y-6 text-center">
        
        {/* Animated Trophy Banner */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 15 }}
          className="relative w-28 h-28 mx-auto flex items-center justify-center"
        >
          <div className="absolute inset-0 rounded-full bg-[#22C55E]/15 blur-2xl animate-pulse" />
          <img
            src="/images/gold_trophy.jpg"
            alt="Trophy"
            className="w-full h-full object-contain drop-shadow-[0_0_20px_rgba(34,197,94,0.5)]"
          />
        </motion.div>

        {/* Title */}
        <div className="space-y-1">
          <motion.h1
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="text-3xl font-black uppercase tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-white via-[#40A2FF] to-[#22C55E]"
          >
            YOU WON!
          </motion.h1>
          <p className="text-xs text-[#22C55E] font-semibold">
            Next: {next}
          </p>
        </div>

        {/* Match Statistics Card */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] grid grid-cols-2 gap-3 shadow-lg">
          <div className="p-3 rounded-xl bg-[#080C14] border border-[#1E293B] space-y-0.5 text-left">
            <span className="text-[10px] text-[#6B7280] uppercase tracking-wider block">XP Bonus</span>
            <span className="text-sm font-bold text-[#FACC15]">+200 XP</span>
          </div>

          <div className="p-3 rounded-xl bg-[#080C14] border border-[#1E293B] space-y-0.5 text-left">
            <span className="text-[10px] text-[#6B7280] uppercase tracking-wider block">Bracket Status</span>
            <span className="text-sm font-bold text-[#22C55E]">Advanced ✓</span>
          </div>
        </div>

      </div>

      {/* Frame 16: Actions */}
      <div className="space-y-2.5 pb-2">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={() => router.push(`/tournaments/${tournamentId}/bracket`)}
          icon={<Trophy className="w-4 h-4" />}
        >
          View Updated Bracket
        </Button>

        <button
          onClick={() => router.push(`/tournaments/${tournamentId}/lobby`)}
          className="w-full py-3.5 rounded-xl bg-[#0E1424] hover:bg-[#131C31] border border-[#1E293B] text-xs font-semibold text-[#A0AEC0] hover:text-white transition-colors flex items-center justify-center gap-2"
        >
          <Home className="w-4 h-4" /> Back to Lobby
        </button>
      </div>

    </div>
  );
}
