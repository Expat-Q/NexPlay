import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Trophy, 
  Swords, 
  Clock, 
  ShieldCheck, 
  Zap,
  Eye
} from 'lucide-react';
import Button from '@/components/ui/Button';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { resolveAppUsername, resolveAppAvatar } from '@/utils/user';
import toast from 'react-hot-toast';

export default function TournamentMatchPage() {
  const router = useRouter();
  const { id, round = 'Round 1', opponent = 'Challenger', matchId: queryMatchId } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';

  const { address } = useAccount();
  const { user: privyUser } = useUser();

  const [tournament, setTournament] = useState<any>(null);
  const [countdown, setCountdown] = useState(8);
  const [liveUser, setLiveUser] = useState<any>(null);

  useEffect(() => {
    if (!tournamentId) return;
    api.tournaments.get(tournamentId)
      .then((data) => {
        setTournament(data.tournament || data);
        toast.success(`🎮 Opponent (@${opponent}) is ready in the live matchup arena!`, { icon: '⚔️', duration: 4000 });
      })
      .catch(console.warn);
  }, [tournamentId, opponent]);

  useEffect(() => {
    if (!address) return;
    api.auth.verifyWallet(address)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch(console.warn);
  }, [address]);

  const playerAvatar = resolveAppAvatar({ liveUser, privyUser, address, fallback: '/assets/heroes/hero_knight.png' });

  const gameKey = (tournament?.gameType || 'chess').toLowerCase();

  const targetMatchId = (typeof queryMatchId === 'string' && queryMatchId.trim()) 
    ? queryMatchId.trim() 
    : (tournament?.matchId || tournament?.id || tournamentId);

  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          // Auto enter match when countdown finishes
          router.push(`/game/${gameKey}/play?mode=ranked&tournament=${tournamentId}&tournamentId=${tournamentId}&matchId=${targetMatchId}&round=${encodeURIComponent(String(round))}&opponent=${encodeURIComponent(String(opponent))}`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [tournamentId, router, gameKey, tournament, targetMatchId, round, opponent]);

  const handleEnterMatch = () => {
    router.push(`/game/${gameKey}/play?mode=ranked&tournament=${tournamentId}&tournamentId=${tournamentId}&matchId=${targetMatchId}&round=${encodeURIComponent(String(round))}&opponent=${encodeURIComponent(String(opponent))}`);
  };

  const playerName = resolveAppUsername({ liveUser, privyUser, address, fallback: 'You' });
  const playerElo = liveUser?.profile?.elo || 1200;
  const tournamentName = tournament?.name || tournament?.title || 'Tournament Match';

  return (
    <div className="min-h-screen w-full bg-[#080C14] text-white flex flex-col justify-between max-w-md mx-auto p-4 sm:p-6 select-none font-sans">
      <Head>
        <title>NexPlay | {tournamentName}</title>
      </Head>

      {/* Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <button
          onClick={() => router.push(`/tournaments/${tournamentId}/bracket`)}
          className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <span className="text-[11px] font-bold text-[#40A2FF] uppercase tracking-wider bg-[#0E1424] px-3 py-1 rounded-lg border border-[#1E293B]">
          {round}
        </span>

        <div className="w-8" />
      </div>

      {/* Center Matchup Card */}
      <div className="my-auto space-y-6 text-center">
        
        <div className="space-y-1">
          <span className="text-xs font-bold text-[#FACC15] uppercase tracking-wider flex items-center justify-center gap-1">
            <Trophy className="w-3.5 h-3.5" /> {tournamentName}
          </span>
          <h2 className="text-2xl font-black text-white uppercase tracking-wide">
            LIVE MATCHUP
          </h2>
          <p className="text-xs text-[#A0AEC0]">
            Single Elimination Knockout
          </p>
        </div>

        {/* 1v1 VS Card */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between gap-4 shadow-2xl relative overflow-hidden">
          
          {/* Player 1 (You) */}
          <div className="flex-1 flex flex-col items-center space-y-2">
            <div className="relative w-16 h-16 rounded-full bg-[#131C31] border-2 border-[#2F69FF] overflow-hidden flex items-center justify-center text-sm font-bold text-white shadow-[0_0_15px_rgba(47,105,255,0.4)]">
              <img 
                src={playerAvatar} 
                alt={playerName} 
                className="w-full h-full object-cover"
                onError={(e) => { (e.target as HTMLImageElement).src = '/assets/heroes/hero_knight.png'; }}
              />
              <div className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[#22C55E] border-2 border-[#0E1424]" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white truncate max-w-[90px]">@{playerName}</h4>
              <span className="text-[11px] text-[#A0AEC0] font-mono">{playerElo} Elo</span>
            </div>
          </div>

          {/* VS Emblem */}
          <div className="w-9 h-9 rounded-full bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-xs font-black text-[#FACC15] shadow-sm">
            VS
          </div>

          {/* Player 2 (Opponent) */}
          <div className="flex-1 flex flex-col items-center space-y-2">
            <div className="relative w-16 h-16 rounded-full bg-[#131C31] border-2 border-[#EF4444] overflow-hidden flex items-center justify-center text-sm font-bold text-white shadow-[0_0_15px_rgba(239,68,68,0.4)]">
              <img 
                src={tournament?.opponentAvatar || '/assets/heroes/hero_rogue.png'} 
                alt={opponent as string} 
                className="w-full h-full object-cover"
                onError={(e) => { (e.target as HTMLImageElement).src = '/assets/heroes/hero_rogue.png'; }}
              />
              <div className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[#22C55E] border-2 border-[#0E1424]" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white truncate max-w-[90px]">@{opponent}</h4>
              <span className="text-[11px] text-[#A0AEC0] font-mono">{tournament?.opponentElo ? `${tournament.opponentElo} Elo` : 'Seeded Opponent'}</span>
            </div>
          </div>

        </div>

        {/* Countdown Timer */}
        <div className="space-y-2">
          <div className="text-xs text-[#A0AEC0]">
            Match starting in <strong className="text-white font-mono text-sm">00:{countdown < 10 ? `0${countdown}` : countdown}</strong>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#0E1424] overflow-hidden border border-[#1E293B]">
            <div 
              className="h-full bg-[#2F69FF] transition-all duration-1000 ease-linear rounded-full"
              style={{ width: `${(countdown / 8) * 100}%` }}
            />
          </div>
        </div>

      </div>

      {/* Bottom Action Button */}
      <div className="pt-2">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={handleEnterMatch}
          icon={<Swords className="w-4 h-4" />}
        >
          Enter Match Now
        </Button>
      </div>

    </div>
  );
}
