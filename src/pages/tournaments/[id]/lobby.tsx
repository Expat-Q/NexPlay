import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Clock, 
  Users, 
  Trophy, 
  ShieldCheck, 
  Zap, 
  ChevronRight, 
  Sparkles, 
  Swords 
} from 'lucide-react';
import Button from '@/components/ui/Button';
import { api } from '@/lib/api';

export default function TournamentLobbyPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';

  const [tournament, setTournament] = useState<any>(null);
  const [participants, setParticipants] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState<string>('00:00:00');

  useEffect(() => {
    if (!tournamentId) return;
    api.tournaments.get(tournamentId)
      .then((data) => {
        setTournament(data.tournament || data);
        setParticipants(data.participants || data.tournament?.participants || []);
      })
      .catch(console.warn)
      .finally(() => setLoading(false));
  }, [tournamentId]);

  // Live countdown timer to start time
  useEffect(() => {
    if (!tournament?.startTime) return;

    const timer = setInterval(() => {
      const diff = new Date(tournament.startTime).getTime() - Date.now();
      if (diff <= 0) {
        setTimeLeft('00:00:00');
        clearInterval(timer);
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft(
          `${hours.toString().padStart(2, '0')} : ${minutes.toString().padStart(2, '0')} : ${seconds.toString().padStart(2, '0')}`
        );
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [tournament?.startTime]);

  const maxPlayers = tournament?.maxPlayers || 8;
  const currentPlayers = tournament?.currentPlayers || participants.length;
  const isFull = currentPlayers >= maxPlayers;
  const tournamentName = tournament?.name || tournament?.title || 'Tournament Lobby';
  const prizePool = tournament?.prizePool || 'Sponsored USDC';

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | {tournamentName}</title>
      </Head>

      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/tournaments')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase truncate max-w-[200px]">
              {tournamentName}
            </h1>
          </div>

          <span className="text-xs font-bold text-[#FACC15] bg-[#131C31] px-2.5 py-1 rounded-lg border border-[#1E293B]">
            {prizePool}
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Countdown Card */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0E1424] via-[#131C31] to-[#0E1424] border border-[#1E293B] text-center space-y-2 shadow-sm">
          <div className="flex items-center justify-center gap-1.5 text-xs text-[#22C55E] font-semibold">
            <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
            <span>
              {isFull ? 'Registration Full' : 'Registration Open'} • {currentPlayers}/{maxPlayers} Players
            </span>
          </div>

          <div className="space-y-0.5">
            <span className="text-[10px] text-[#A0AEC0] uppercase tracking-wider block">
              Tournament Starts In
            </span>
            <div className="text-3xl font-black text-white font-mono tracking-wider">
              {timeLeft}
            </div>
          </div>
        </div>

        {/* Registered Players List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Registered Players ({participants.length})</h3>
            <span className="text-xs text-[#A0AEC0]">Seeded by Rating</span>
          </div>

          <div className="space-y-2">
            {loading ? (
              <div className="text-center py-8 text-sm text-[#A0AEC0] border border-[#1E293B] rounded-2xl bg-[#0E1424]">
                Loading players...
              </div>
            ) : participants.length === 0 ? (
              <div className="text-center py-8 text-sm text-[#A0AEC0] border border-[#1E293B] rounded-2xl bg-[#0E1424]">
                Waiting for players to join...
              </div>
            ) : (
              participants.map((p, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-2xl border flex items-center justify-between transition-colors ${
                    p.isYou 
                      ? 'bg-[#131C31] border-[#2F69FF] shadow-sm' 
                      : 'bg-[#0E1424] border-[#1E293B]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center text-xs font-bold bg-[#131C31] border border-[#1E293B] flex-shrink-0">
                      <img 
                        src={p.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${p.username || p.name || 'player'}`} 
                        alt={p.username || p.name}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '/assets/heroes/hero_knight.png';
                        }}
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-bold text-white">@{p.username || p.name}</h4>
                        {p.isYou && (
                          <span className="text-[9px] font-bold text-[#2F69FF] bg-[#2F69FF]/15 px-1.5 py-0.5 rounded">
                            YOU
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-[#6B7280]">Seed #{p.seed || i + 1}</span>
                    </div>
                  </div>

                  <span className="text-xs font-semibold text-[#A0AEC0]">
                    {p.status || 'READY'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="pt-2 space-y-2">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={() => router.push(`/tournaments/${tournamentId}/bracket`)}
            icon={<Trophy className="w-4 h-4" />}
          >
            View Bracket Tree
          </Button>

          <Button
            variant="secondary"
            size="md"
            fullWidth
            onClick={() => router.push(`/tournaments/${tournamentId}/match?round=Round%201&opponent=Opponent`)}
            icon={<Swords className="w-4 h-4" />}
          >
            Enter Match
          </Button>
        </div>

      </main>

    </div>
  );
}
