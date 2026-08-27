import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Clock, 
  Users, 
  Trophy, 
  ShieldCheck, 
  Zap, 
  ChevronRight, 
  Sparkles, 
  Swords,
  RefreshCw
} from 'lucide-react';
import GameBackButton from '@/components/ui/GameBackButton';
import { BottomNav } from '@/components/ui/Navigation';
import { api } from '@/lib/api';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { playSound } from '@/utils/sound';

export default function TournamentLobbyPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';
  const { isLush } = useTheme();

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
    <div className={`min-h-screen pb-28 font-sans select-none relative overflow-x-hidden ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#070D1B] text-white'
    }`}>
      <Head>
        <title>{tournamentName} | Match Lobby</title>
      </Head>

      {/* Top Ambient Glow */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[260px] bg-gradient-to-b from-[#2563EB]/25 via-[#4F46E5]/15 to-transparent rounded-full blur-[100px] pointer-events-none" />
      )}

      <main className="relative max-w-md mx-auto px-4 pt-3 space-y-3.5 z-10">
        
        {/* Header Bar with 3D Back Sprite & Theme Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GameBackButton onClick={() => router.push(`/tournaments/${tournamentId}`)} />
            <div>
              <h1 className={`text-base font-game uppercase truncate max-w-[180px] ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                Match Lobby
              </h1>
              <p className={`text-[10px] font-game ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                {tournamentName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1 font-mono font-black text-xs px-2.5 py-1 rounded-2xl border shadow-md ${
              isLush ? 'bg-white border-[#BBF7D0] text-[#B45309]' : 'bg-[#0E1626] border-[#FACC15]/30 text-[#FACC15]'
            }`}>
              <img src="/assets/cartoon_ui/yellow/trophy.png" alt="Prize" className="w-4 h-4 object-contain" />
              <span>{prizePool}</span>
            </div>
            <ThemeToggle />
          </div>
        </div>

        {/* Countdown Card */}
        <div className={`p-4 rounded-3xl border text-center space-y-2 shadow-xl ${
          isLush 
            ? 'bg-white border-[#BBF7D0]' 
            : 'bg-gradient-to-b from-[#0E1626] to-[#070D1B] border-[#38BDF8]/40 shadow-[0_0_15px_rgba(56,189,248,0.15)]'
        }`}>
          <div className="flex items-center justify-center gap-1.5 text-xs text-[#16A34A] font-bold">
            <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
            <span>
              {isFull ? 'Registration Full' : 'Registration Open'} • {currentPlayers}/{maxPlayers} Players
            </span>
          </div>

          <div className="space-y-0.5">
            <span className={`text-[10px] uppercase font-game block ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
              Tournament Starts In
            </span>
            <div className={`text-3xl font-black font-mono tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              {timeLeft}
            </div>
          </div>
        </div>

        {/* Registered Players List */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className={`text-xs font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              Registered Players ({participants.length})
            </h3>
            <span className={`text-[10px] font-mono ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>Seeded by Elo</span>
          </div>

          <div className="space-y-2">
            {loading ? (
              <div className={`text-center py-10 text-xs rounded-3xl border ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#64748B]' : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8]'
              }`}>
                <RefreshCw className={`w-5 h-5 mx-auto animate-spin mb-1 ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
                Loading players...
              </div>
            ) : participants.length === 0 ? (
              <div className={`text-center py-10 text-xs rounded-3xl border ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#64748B]' : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8]'
              }`}>
                Waiting for players to join...
              </div>
            ) : (
              participants.map((p, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-2xl border flex items-center justify-between transition-all ${
                    p.isYou 
                      ? isLush ? 'bg-[#DCFCE7] border-[#22C55E] shadow-sm' : 'bg-[#052E16] border-[#22C55E]/60 shadow-sm'
                      : isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl overflow-hidden flex items-center justify-center text-xs font-bold bg-black/60 border border-white/20 flex-shrink-0 shadow-sm">
                      <img 
                        src={p.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${p.username || p.name || 'player'}`} 
                        alt={p.username || p.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>@{p.username || p.name}</h4>
                        {p.isYou && (
                          <span className="text-[8px] font-black text-[#2563EB] bg-[#2563EB]/15 px-1.5 py-0.5 rounded">
                            YOU
                          </span>
                        )}
                      </div>
                      <span className={`text-[10px] font-mono ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>Seed #{p.seed || i + 1}</span>
                    </div>
                  </div>

                  <span className={`text-xs font-mono font-bold ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>
                    {p.status || 'READY'}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="pt-2 space-y-2">
          <button
            onClick={() => {
              playSound('button');
              router.push(`/tournaments/${tournamentId}/bracket`);
            }}
            className="w-full py-3.5 game-pill-btn game-pill-blue text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
          >
            <Trophy className="w-4 h-4" />
            <span>{tournament?.tournamentType === 'LEADERBOARD' ? 'View Standings' : 'View Bracket Tree'}</span>
          </button>

          <button
            onClick={() => {
              playSound('button');
              const game = (tournament?.gameKey || 'chess').toLowerCase();
              router.push(`/game/${game}/play?tournamentId=${tournamentId}`);
            }}
            className="w-full py-3.5 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
          >
            <Swords className="w-4 h-4" />
            <span>Enter Match Arena</span>
          </button>
        </div>

      </main>

      <BottomNav />
    </div>
  );
}
