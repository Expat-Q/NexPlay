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
  RefreshCw,
  Crown
} from 'lucide-react';
import GameBackButton from '@/components/ui/GameBackButton';
import { BottomNav } from '@/components/ui/Navigation';
import { api } from '@/lib/api';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { playSound } from '@/utils/sound';
import { formatPrizeBadge } from '@/lib/tournamentUtils';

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
    const fetchTournament = async () => {
      let localFound: any = null;
      if (tournamentId === 'tourney_lil_pudgys_16' || tournamentId.toLowerCase().includes('pudgy')) {
        localFound = {
          id: 'tourney_lil_pudgys_16',
          title: 'LILPUDGYS',
          name: 'LILPUDGYS',
          game: 'Chess 3D • 16-Player Single Elimination',
          gameKey: 'chess',
          gameType: 'CHESS',
          status: 'UPCOMING',
          registeredCount: 1,
          maxPlayers: 16,
          entryFee: 'Free for NFT Holders',
          prizePool: '500 USDC',
          startTime: 'Upcoming',
          image: '/images/nfts/lil_pudgy.png',
          bannerImage: '/images/nfts/lil_pudgy.png',
          format: '16-Player Single Elimination',
          guildName: 'LilPudgys',
          guildBadge: '🏆',
          contractAddress: '0x524cAB2ec69124574082676e6F654a18df49A048',
          openSeaUrl: 'https://opensea.io/collection/lilpudgys',
          isNftGated: true,
          participants: [
            { id: 'p1', username: 'ExpatQ', avatar: '/images/nfts/lil_pudgy.png', address: '0xE090...efD5', joinedAt: new Date().toISOString() }
          ]
        };
      } else {
        try {
          const stored = typeof window !== 'undefined' ? (localStorage.getItem('nexplay_cached_tournaments') || localStorage.getItem('bsf_created_tournaments')) : null;
          if (stored) {
            const list = JSON.parse(stored);
            localFound = list.find((t: any) => t.id === tournamentId || t._id === tournamentId || t.slug === tournamentId);
          }
        } catch (e) {}
      }

      if (localFound) {
        setTournament(localFound);
        setParticipants(localFound.participants || []);
        setLoading(false);
      }

      try {
        // 1. Try Next.js direct API
        const res = await fetch(`/api/tournaments/${tournamentId}`);
        const data = await res.json();
        if (data && (data.tournament || (data as any).id)) {
          const tourneyObj = data.tournament || data;
          setTournament(tourneyObj);
          setParticipants(data.participants || tourneyObj.participants || []);
          return;
        }
      } catch (e) {}

      try {
        // 2. Try primary backend API fallback
        const backendData = await api.tournaments.get(tournamentId);
        if (backendData && (backendData.tournament || (backendData as any).id)) {
          const tourneyObj = backendData.tournament || backendData;
          setTournament(tourneyObj);
          setParticipants(backendData.participants || tourneyObj.participants || []);
        }
      } catch (e) {}
    };

    fetchTournament().finally(() => setLoading(false));

    // Polite polling interval (12 seconds, suspended when tab is backgrounded)
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchTournament();
    }, 12000);

    return () => clearInterval(interval);
  }, [tournamentId]);

  // Live countdown timer to start time / end time
  useEffect(() => {
    const targetDateStr = tournament?.tournamentType === 'LEADERBOARD' 
      ? (tournament?.endTime || tournament?.startTime)
      : tournament?.startTime;

    if (!targetDateStr) return;

    const timer = setInterval(() => {
      const diff = new Date(targetDateStr).getTime() - Date.now();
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
  }, [tournament?.startTime, tournament?.endTime, tournament?.tournamentType]);

  if (loading && !tournament) {
    return (
      <div className={`min-h-screen w-full flex flex-col items-center justify-center p-6 select-none ${
        isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#070D1B] text-white'
      }`}>
        <Head>
          <title>Loading Lobby... | NexPlay Arcade</title>
        </Head>
        <div className="flex flex-col items-center space-y-4">
          <div className="relative w-20 h-20 flex items-center justify-center">
            <div className={`absolute inset-0 rounded-full blur-xl animate-pulse ${
              isLush ? 'bg-[#22C55E]/30' : 'bg-[#38BDF8]/20'
            }`} />
            <div className={`w-14 h-14 rounded-full border-4 border-t-[#22C55E] border-r-[#38BDF8] border-b-transparent border-l-transparent animate-spin`} />
            <Swords className={`w-6 h-6 absolute ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
          </div>
          <p className="text-xs font-game uppercase tracking-widest animate-pulse opacity-80">
            Loading Tournament Lobby...
          </p>
        </div>
      </div>
    );
  }

  const maxPlayers = Number(tournament?.maxPlayers) || 4;
  const currentPlayers = tournament?.currentPlayers || participants.length;
  const isFull = currentPlayers >= maxPlayers;
  const isLive = String(tournament?.status).toUpperCase() === 'LIVE';
  const isCancelled = String(tournament?.status).toUpperCase() === 'CANCELLED';
  const isLeaderboard = tournament?.tournamentType === 'LEADERBOARD';
  const tournamentName = tournament?.name || tournament?.title || 'Tournament Lobby';
  const prizePool = tournament?.prizePool || tournament?.prize_pool || 'Sponsored USDC';

  return (
    <div className={`min-h-screen pb-28 font-sans select-none relative overflow-x-hidden ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#070D1B] text-white'
    }`}>
      <Head>
        <title>{tournamentName} | Match Lobby</title>
      </Head>

      {/* Top Ambient Glow */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[300px] bg-gradient-to-b from-[#2563EB]/25 via-[#4F46E5]/15 to-transparent rounded-full blur-[120px] pointer-events-none" />
      )}

      <main className="relative max-w-md md:max-w-4xl lg:max-w-5xl mx-auto px-4 pt-3 md:pt-6 space-y-4 z-10">
        
        {/* Header Bar with 3D Back Sprite & Theme Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GameBackButton onClick={() => router.push(`/tournaments/${tournamentId}`)} />
            <div>
              <h1 className={`text-base md:text-lg font-game uppercase truncate max-w-[200px] md:max-w-md ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                Match Lobby
              </h1>
              <p className={`text-[10px] md:text-xs font-game ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                {tournamentName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div 
              className={`flex items-center gap-1.5 font-mono font-black text-xs px-3 py-1.5 rounded-2xl border shadow-md flex-shrink-0 whitespace-nowrap ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#B45309]' : 'bg-[#0E1626] border-[#FACC15]/30 text-[#FACC15]'
              }`}
              title={typeof prizePool === 'string' ? prizePool : undefined}
            >
              <img src="/assets/cartoon_ui/yellow/trophy.png" alt="Prize" className="w-4 h-4 object-contain flex-shrink-0" />
              <span>{formatPrizeBadge(prizePool)}</span>
            </div>
            <div className="md:hidden">
              <ThemeToggle />
            </div>
          </div>
        </div>

        {/* Responsive Dual Column Desktop Layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-start">
          
          {/* Left Column: Status Card + Registered Players */}
          <div className="md:col-span-7 space-y-4">
            
            {/* Status / Countdown Card */}
            <div className={`p-4 md:p-5 rounded-3xl border text-center space-y-2.5 shadow-xl ${
              isCancelled
                ? 'bg-rose-950/30 border-rose-500/40 text-rose-300'
                : isLive
                ? isLush ? 'bg-[#DCFCE7] border-[#22C55E]' : 'bg-[#052E16] border-[#22C55E]/60 shadow-[0_0_15px_rgba(34,197,94,0.2)]'
                : isLush 
                ? 'bg-white border-[#BBF7D0]' 
                : 'bg-gradient-to-b from-[#0E1626] to-[#070D1B] border-[#38BDF8]/40 shadow-[0_0_15px_rgba(56,189,248,0.15)]'
            }`}>
              <div className="flex items-center justify-center gap-1.5 text-xs md:text-sm font-bold">
                <span className={`w-2.5 h-2.5 rounded-full ${isCancelled ? 'bg-rose-500' : isLive || isFull ? 'bg-[#22C55E] animate-pulse' : 'bg-[#38BDF8] animate-pulse'}`} />
                <span>
                  {isCancelled
                    ? 'Tournament Cancelled'
                    : isLive
                    ? `Competition Live • Round 1 in Progress`
                    : isFull
                    ? `Lobby Full (${currentPlayers}/${maxPlayers}) • Starting Round 1`
                    : isLeaderboard
                    ? `Registration Open • ${currentPlayers} Registered (Min ${tournament?.minPlayers || 4})`
                    : `Registration Open • ${currentPlayers}/${maxPlayers} Players Filled`}
                </span>
              </div>

              <div className="space-y-1">
                <span className={`text-[10px] md:text-xs uppercase font-game block ${isCancelled ? 'text-rose-400' : isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                  {isCancelled
                    ? 'Minimum Player Cap Not Met'
                    : isLive
                    ? 'Round 1 Active (100% Real Players • 0 BYEs)'
                    : !isLeaderboard
                    ? 'Starts Immediately When Full (Zero BYEs)'
                    : 'Tournament Arena Closes In'}
                </span>
                <div className={`text-2xl md:text-3xl font-black font-mono tracking-wider ${isCancelled ? 'text-rose-400' : isLive ? 'text-[#22C55E]' : isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  {isCancelled
                    ? '100% PRIZE REFUNDED'
                    : isLive
                    ? 'LIVE IN PROGRESS'
                    : !isLeaderboard && !isFull
                    ? `${Math.max(0, maxPlayers - currentPlayers)} MORE PLAYER${maxPlayers - currentPlayers === 1 ? '' : 'S'} NEEDED`
                    : timeLeft}
                </div>
              </div>
            </div>

            {/* Registered Players List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className={`text-xs md:text-sm font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  Registered Players ({participants.length}/{maxPlayers})
                </h3>
                <span className={`text-[10px] font-mono ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>Seeded by Elo</span>
              </div>

              <div className="space-y-2">
                {participants.length === 0 ? (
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
                        <div className="w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center text-xs font-bold bg-black/60 border border-white/20 flex-shrink-0 shadow-sm">
                          <img 
                            src={p.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${p.username || p.name || 'player'}`} 
                            alt={p.username || p.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className={`text-xs md:text-sm font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>@{p.username || p.name}</h4>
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

          </div>

          {/* Right Column: Rules & Actions */}
          <div className="md:col-span-5 space-y-4">
            
            {/* Official Match Rules & Guidelines Card */}
            <div className={`p-4 md:p-5 rounded-3xl border shadow-lg space-y-3.5 ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626]/90 border-[#1E293B]'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
                  <h3 className={`text-xs font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    Tournament Rules & Fair Play
                  </h3>
                </div>
                <button
                  onClick={() => router.push('/docs')}
                  className={`text-[10px] font-bold flex items-center gap-1 ${isLush ? 'text-[#16A34A] hover:underline' : 'text-[#38BDF8] hover:underline'}`}
                >
                  <span>Rulebook</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 text-xs">
                <div className={`p-3 rounded-2xl border ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                  <div className="flex items-center gap-1.5 font-bold text-[#38BDF8] mb-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>5-Min Check-In Window</span>
                  </div>
                  <p className={`text-[11px] leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    Players must check in within 5 minutes of round readiness. Opponent no-shows can be claimed for an automatic forfeit win.
                  </p>
                </div>

                {tournament?.isNftGated && (
                  <div className={`p-3 rounded-2xl border ${isLush ? 'bg-[#FEF9C3] border-[#FDE047]' : 'bg-[#422006]/40 border-[#F59E0B]/40'}`}>
                    <div className="flex items-center gap-1.5 font-bold text-[#F59E0B] mb-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Continuous NFT Holding Mandatory</span>
                    </div>
                    <p className={`text-[11px] leading-relaxed ${isLush ? 'text-[#78350F]' : 'text-[#FDE68A]'}`}>
                      You must hold the required collection NFT in your connected wallet at Check-In, Match Launch, and Score Settlement.
                    </p>
                  </div>
                )}

                <div className={`p-3 rounded-2xl border ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                  <div className="flex items-center gap-1.5 font-bold text-[#22C55E] mb-1">
                    <Zap className="w-3.5 h-3.5" />
                    <span>Smart Escrow Settlement</span>
                  </div>
                  <p className={`text-[11px] leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    Prize pool distributions are automatically released on-chain via smart contract upon tournament completion.
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Actions Strip */}
            <div className="space-y-2.5">
              <button
                onClick={() => {
                  playSound('button');
                  router.push(`/tournaments/${tournamentId}/bracket`);
                }}
                className="w-full py-4 game-pill-btn game-pill-blue text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
              >
                <Trophy className="w-4 h-4" />
                <span>{tournament?.tournamentType === 'LEADERBOARD' ? 'View Standings' : 'View Bracket Tree'}</span>
              </button>

              <button
                onClick={() => {
                  playSound('button');
                  const game = (tournament?.gameKey || tournament?.gameType || 'chess').toLowerCase();
                  if (tournament?.tournamentType === 'LEADERBOARD') {
                    router.push(`/game/${game}/play?tournamentId=${tournamentId}&mode=ranked`);
                  } else {
                    router.push(`/tournaments/${tournamentId}/bracket`);
                  }
                }}
                className="w-full py-4 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
              >
                <Swords className="w-4 h-4" />
                <span>{tournament?.tournamentType === 'LEADERBOARD' ? 'Play Blitz Game' : 'Enter Match Arena / Bracket'}</span>
              </button>
            </div>

          </div>

        </div>

      </main>
    </div>
  );
}
