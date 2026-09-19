import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Search, 
  ExternalLink,
  Plus,
  Swords,
  GitBranch,
  RefreshCw,
  X
} from 'lucide-react';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { BottomNav } from '@/components/ui/Navigation';
import GameBackButton from '@/components/ui/GameBackButton';
import GameCloseButton from '@/components/ui/GameCloseButton';
import { api } from '@/lib/api';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';

export interface TournamentItem {
  id: string;
  _id?: string;
  title?: string;
  name?: string;
  game?: string;
  gameKey?: 'chess' | 'checkers' | 'ludo' | string;
  gameType?: 'CHESS' | 'CHECKERS' | 'LUDO' | string;
  prizePool?: string;
  entryFee?: string;
  registeredCount?: number;
  maxPlayers?: number;
  status?: 'featured' | 'live' | 'upcoming' | 'completed' | 'open' | 'scheduled' | 'pending' | 'locked' | 'finished' | string;
  startTime?: string;
  image?: string;
  bannerImage?: string;
  logo?: string;
  guildBadge?: string;
  guildName?: string;
  organizerName?: string;
  contractAddress?: string;
  openSeaUrl?: string;
  format?: string;
  isNftGated?: boolean;
  participants?: any[];
}

export default function TournamentsListPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

  const [activeStatusTab, setActiveStatusTab] = useState<'all' | 'live' | 'upcoming' | 'completed'>('all');
  const [selectedGameFilter, setSelectedGameFilter] = useState<'ALL' | 'CHESS' | 'CHECKERS' | 'LUDO'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [tournamentsList, setTournamentsList] = useState<TournamentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Quick Bracket Preview Modal
  const [previewTournament, setPreviewTournament] = useState<TournamentItem | null>(null);

  const fetchTournaments = async () => {
    setIsLoading(true);
    try {
      const defaultLilPudgyTourney: TournamentItem = {
        id: 'tourney_lil_pudgys_16',
        title: 'LILPUDGYS',
        name: 'LILPUDGYS',
        game: 'Chess 3D • 16-Player Single Elimination',
        gameKey: 'chess',
        gameType: 'CHESS',
        status: 'upcoming',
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
      };

      // 1. Fetch live tournaments from backend
      let liveTourneys: TournamentItem[] = [];
      try {
        const data = await api.tournaments.list();
        if (data && data.tournaments && Array.isArray(data.tournaments)) {
          liveTourneys = data.tournaments.map((t: any) => ({
            ...t,
            id: t.id || t._id || `tourney_${Math.random()}`,
            title: t.title || t.name || 'Community Championship',
            game: t.game || `${t.gameType || 'Chess'} • ${t.format || 'Single Elimination'}`,
            gameKey: (t.gameKey || t.gameType || 'chess').toLowerCase(),
            gameType: (t.gameType || t.gameKey || 'CHESS').toUpperCase(),
            status: (t.status || 'live').toLowerCase(),
            registeredCount: Array.isArray(t.participants) ? t.participants.length : (t.registeredCount || 0),
            maxPlayers: t.maxPlayers || 16,
            entryFee: t.entryFee || 'FREE',
            prizePool: typeof t.prizePool === 'number' ? `${t.prizePool} USDC` : t.prizePool || '500 USDC',
            startTime: t.startTime ? (typeof t.startTime === 'string' && t.startTime.includes('T') ? new Date(t.startTime).toLocaleDateString() : t.startTime) : 'Live Now',
            image: t.bannerImage || t.image || (t.gameType === 'CHECKERS' ? '/images/checkers_3d.jpg' : t.gameType === 'LUDO' ? '/images/ludo_3d.jpg' : '/images/chess_3d.jpg'),
            format: t.format || 'Single Elimination',
          }));
        }
      } catch (backendErr) {
        console.warn('Backend tournament fetch warning:', backendErr);
      }

      // 2. Load locally created tournaments from localStorage
      let localTourneys: TournamentItem[] = [];
      try {
        const stored = typeof window !== 'undefined' ? localStorage.getItem('bsf_created_tournaments') : null;
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            localTourneys = parsed;
          }
        }
      } catch (storageErr) {
        console.warn('Local tournament storage error:', storageErr);
      }

      // 3. Merge backend tournaments + local tournaments without duplication
      const mergedMap = new Map<string, TournamentItem>();
      const titleSeen = new Set<string>();

      // Prioritize live tournaments from database/backend
      liveTourneys.forEach((t) => {
        if (t && t.id) {
          const normTitle = (t.title || t.name || '').trim().toLowerCase();
          mergedMap.set(String(t.id), t);
          if (normTitle) titleSeen.add(normTitle);
        }
      });

      // Add local tournaments if not already present
      localTourneys.forEach((t) => {
        if (t && t.id) {
          const normTitle = (t.title || t.name || '').trim().toLowerCase();
          if (!mergedMap.has(String(t.id)) && (!normTitle || !titleSeen.has(normTitle))) {
            mergedMap.set(String(t.id), t);
            if (normTitle) titleSeen.add(normTitle);
          }
        }
      });

      // If no tournaments found in DB, fallback to default official tournament
      if (mergedMap.size === 0) {
        mergedMap.set(defaultLilPudgyTourney.id, defaultLilPudgyTourney);
      }

      const finalTournaments = Array.from(mergedMap.values());
      setTournamentsList(finalTournaments);
    } catch (err) {
      console.warn('Failed to load tournaments:', err);
      setTournamentsList([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTournaments();
  }, []);

  const filteredList = tournamentsList.filter((t) => {
    // 1. Filter by Game Category (ALL, CHESS, CHECKERS, LUDO)
    if (selectedGameFilter !== 'ALL') {
      const g = (t.gameType || t.gameKey || t.game || 'CHESS').toUpperCase();
      if (selectedGameFilter === 'CHECKERS') {
        if (!g.includes('CHECKER')) return false;
      } else if (selectedGameFilter === 'LUDO') {
        if (!g.includes('LUDO')) return false;
      } else if (selectedGameFilter === 'CHESS') {
        if (!g.includes('CHESS') && (g.includes('CHECKER') || g.includes('LUDO'))) return false;
      }
    }

    // 2. Filter by Status (all, live, upcoming, completed)
    if (activeStatusTab !== 'all') {
      const s = String(t.status || 'upcoming').toLowerCase();
      if (activeStatusTab === 'live') {
        if (!['live', 'active', 'in_progress', 'registration_open', 'open'].includes(s)) return false;
      } else if (activeStatusTab === 'upcoming') {
        if (!['upcoming', 'created', 'open', 'scheduled', 'pending', 'locked', 'featured', 'registration_open'].includes(s)) return false;
      } else if (activeStatusTab === 'completed') {
        if (!['completed', 'finished', 'ended', 'settled'].includes(s)) return false;
      }
    }

    // 3. Search query filter (search by title, guild, or game)
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const tTitle = (t.name || t.title || '').toLowerCase();
      const tGuild = (t.guildName || t.organizerName || '').toLowerCase();
      const tGame = (t.game || t.gameType || t.gameKey || '').toLowerCase();
      if (!tTitle.includes(q) && !tGuild.includes(q) && !tGame.includes(q)) return false;
    }

    return true;
  });

  return (
    <div className={`min-h-screen pb-28 font-sans selection:bg-[#2F69FF]/30 select-none relative overflow-x-hidden ${
      isLush ? 'text-[#0F172A]' : 'bg-[#070D1B] text-white'
    }`}>
      <Head>
        <title>NexPlay | Tournament Center</title>
      </Head>

      {/* Top Ambient Glow */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[280px] bg-gradient-to-b from-[#2563EB]/25 via-[#4F46E5]/15 to-transparent rounded-full blur-[100px] pointer-events-none" />
      )}

      <main className="relative max-w-md md:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-safe-top md:pt-6 space-y-4 md:space-y-6 z-10 pb-8 md:pb-16">
        
        {/* Header Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="md:hidden">
              <GameBackButton onClick={() => router.push('/')} />
            </div>
            <div>
              <h1 className={`text-base font-game tracking-wide uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                TOURNAMENTS
              </h1>
              <p className={`text-[10px] font-game ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>Compete. Win. Earn.</p>
            </div>
          </div>

          <button
            onClick={() => {
              playSound('button');
              router.push('/studio?tab=tournaments');
            }}
            className="px-3.5 py-2 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider flex items-center gap-1.5 shadow-md active:translate-y-0.5 transition-all touch-target"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>HOST CUP</span>
          </button>
        </div>

        {/* 3D Game Category Selector */}
        <div className="grid grid-cols-4 gap-2 pt-0.5">
          {[
            { id: 'ALL', label: 'All', sprite: isLush ? '/assets/cartoon_ui/green/gamepad.png' : '/assets/cartoon_ui/blue/gamepad.png' },
            { id: 'CHESS', label: 'Chess', sprite: '/images/chess_3d.jpg' },
            { id: 'CHECKERS', label: 'Checkers', sprite: '/images/checkers_3d.jpg' },
            { id: 'LUDO', label: 'Ludo', sprite: '/images/ludo_3d.jpg' },
          ].map((g) => {
            const isSelected = selectedGameFilter === g.id;
            return (
              <button
                key={g.id}
                onClick={() => {
                  playSound('button');
                  setSelectedGameFilter(g.id as any);
                }}
                className={`py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 touch-target ${
                  isSelected
                    ? isLush ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white shadow-md border-2 border-[#86EFAC]' : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_0_15px_rgba(56,189,248,0.5)] border-t border-t-[#93C5FD]'
                    : isLush ? 'bg-white border-2 border-[#BBF7D0] text-[#166534] hover:bg-[#F0FDF4]' : 'bg-[#0E1626] border border-[#1E293B] text-[#94A3B8] hover:text-white'
                }`}
              >
                <div className="w-7 h-7 rounded-xl overflow-hidden flex items-center justify-center">
                  <img src={g.sprite} alt={g.label} className="w-full h-full object-cover" />
                </div>
                <span className="text-[10px] font-game uppercase">{g.label}</span>
              </button>
            );
          })}
        </div>

        {/* Status Pill Tabs */}
        <div className={`p-1 rounded-2xl grid grid-cols-4 gap-1 text-center font-game text-[10px] border ${
          isLush ? 'bg-white border-2 border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
        }`}>
          {[
            { id: 'all', label: 'ALL CUPS' },
            { id: 'live', label: 'LIVE NOW' },
            { id: 'upcoming', label: 'UPCOMING' },
            { id: 'completed', label: 'COMPLETED' },
          ].map((tab) => {
            const isActive = activeStatusTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setActiveStatusTab(tab.id as any);
                }}
                className={`py-2 rounded-xl uppercase transition-all truncate px-1 ${
                  isActive
                    ? isLush ? 'bg-gradient-to-r from-[#22C55E] to-[#15803D] text-white shadow-sm font-bold' : 'bg-[#2563EB] text-white shadow-sm font-bold'
                    : isLush ? 'text-[#166534] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-white'
                }`}
              >
                {tab.id === 'live' && <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#22C55E] mr-1 animate-pulse" />}
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search Filter Bar */}
        <div className={`flex items-center rounded-2xl px-3 py-2 border ${
          isLush ? 'bg-white border-2 border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
        }`}>
          <Search className={`w-3.5 h-3.5 mr-2 ${isLush ? 'text-[#166534]' : 'text-[#64748B]'}`} />
          <input
            type="text"
            placeholder="Search cups by name, organizer, guild..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full bg-transparent text-xs focus:outline-none ${
              isLush ? 'text-[#0F172A] placeholder-[#64748B]' : 'text-white placeholder-[#64748B]'
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                playSound('button');
                setSearchQuery('');
              }}
              className={`p-1 transition-colors ${isLush ? 'text-[#64748B] hover:text-[#0F172A]' : 'text-gray-400 hover:text-white'}`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Tournament Cards List */}
        {isLoading ? (
          <div className="py-12 flex flex-col items-center justify-center space-y-2">
            <RefreshCw className={`w-8 h-8 animate-spin ${isLush ? 'text-[#22C55E]' : 'text-[#38BDF8]'}`} />
            <p className={`text-xs ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Loading arena cups...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className={`p-8 rounded-3xl border text-center space-y-3 ${
            isLush ? 'bg-white border-2 border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
          }`}>
            <Trophy className={`w-12 h-12 mx-auto ${isLush ? 'text-[#86EFAC]' : 'text-[#334155]'}`} />
            <h3 className={`text-sm font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              No Cups Found
            </h3>
            <p className={`text-xs max-w-xs mx-auto ${isLush ? 'text-[#475569]' : 'text-[#64748B]'}`}>
              No tournament matches match your filter criteria. Be the first to create one!
            </p>
            <button
              onClick={() => router.push('/studio?tab=tournaments')}
              className="px-4 py-2 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Tournament</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredList.map((tournament) => {
              const tId = tournament.id || tournament._id || '';
              const tTitle = tournament.name || tournament.title || 'Tournament';
              const rawGame = (tournament.gameType || tournament.gameKey || tournament.game || 'CHESS').toUpperCase();
              const gameKey = rawGame.includes('LUDO') ? 'ludo' : rawGame.includes('CHECKER') ? 'checkers' : 'chess';
              const gameLabel = gameKey === 'ludo' ? '🎲 Ludo' : gameKey === 'checkers' ? '🏁 Checkers' : '♟️ Chess';
              const tGame = tournament.game || `${rawGame} • ${tournament.format || 'Single Elimination'}`;
              const tImage = tournament.bannerImage || tournament.image || (gameKey === 'ludo' ? '/images/ludo_3d.jpg' : gameKey === 'checkers' ? '/images/checkers_3d.jpg' : '/images/chess_3d.jpg');
              const statusStr = String(tournament.status || 'UPCOMING').toUpperCase();
              const isCompleted = ['COMPLETED', 'FINISHED', 'ENDED'].includes(statusStr);
              const isLive = ['LIVE', 'ACTIVE', 'IN_PROGRESS', 'REGISTRATION_OPEN', 'OPEN'].includes(statusStr);
              const progressPct = Math.min(100, Math.round(((tournament.registeredCount || 0) / (tournament.maxPlayers || 16)) * 100));
              const isUserRegistered = Boolean(
                effectiveAddress && (
                  (tournament.participants || []).some(
                    (p: any) => p.wallet?.toLowerCase() === effectiveAddress.toLowerCase() || p.userId?.toLowerCase() === effectiveAddress.toLowerCase() || p.address?.toLowerCase() === effectiveAddress.toLowerCase()
                  ) ||
                  (typeof window !== 'undefined' && JSON.parse(localStorage.getItem('bsf_user_registered_tournaments') || '[]').includes(tId))
                )
              );

              return (
                <div
                  key={tId}
                  onClick={() => {
                    playSound('button');
                    if (isUserRegistered) {
                      router.push(`/tournaments/${tId}/lobby`);
                    } else {
                      router.push(`/tournaments/${tId}`);
                    }
                  }}
                  className={`p-4 rounded-3xl border-2 transition-all cursor-pointer shadow-md space-y-3 group ${
                    isLush 
                      ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] text-[#0F172A] shadow-[0_4px_16px_rgba(20,83,45,0.08)]' 
                      : 'bg-[#0E1626] hover:bg-[#131E33] border-[#1E293B] hover:border-[#38BDF8]/60 text-white'
                  }`}
                >
                  {/* Top Bar: Status Badge + Game Type Badge + Registered Chip + Prize Pool */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[9px] font-game px-2 py-0.5 rounded-lg uppercase tracking-wider flex items-center gap-1 ${
                        isLive
                          ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30'
                          : isCompleted
                          ? isLush ? 'bg-gray-100 text-gray-600 border border-gray-300' : 'bg-[#1E293B] text-[#94A3B8] border border-[#334155]'
                          : isLush ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]' : 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30'
                      }`}>
                        {isLive && <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />}
                        {isLive ? 'LIVE NOW' : isCompleted ? 'COMPLETED' : 'UPCOMING'}
                      </span>

                      {/* Game Type Badge */}
                      <span className={`text-[9px] font-game px-2 py-0.5 rounded-lg uppercase tracking-wider border font-bold ${
                        isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#131C31] border-[#2563EB]/40 text-[#60A5FA]'
                      }`}>
                        {gameLabel}
                      </span>

                      {isUserRegistered && (
                        <span className="text-[9px] font-game px-2 py-0.5 rounded-lg uppercase tracking-wider bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/40 font-bold">
                          ✓ REGISTERED
                        </span>
                      )}
                    </div>

                    {/* Prize Pool Gold Badge */}
                    <div className="flex items-center gap-1 font-game text-xs text-[#B45309] bg-[#FEF08A] px-2.5 py-0.5 rounded-xl border border-[#FACC15] shadow-sm">
                      <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
                      <span>{tournament.prizePool}</span>
                    </div>
                  </div>

                  {/* Middle Content: Artwork + Title + Progress */}
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-2xl overflow-hidden bg-black/10 border border-black/10 flex-shrink-0 shadow-md">
                      <img src={tImage} alt={tTitle} className="w-full h-full object-cover" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className={`text-sm font-game uppercase tracking-wide truncate transition-colors ${
                        isLush ? 'text-[#0F172A] group-hover:text-[#15803D]' : 'text-white group-hover:text-[#38BDF8]'
                      }`}>
                        {tTitle}
                      </h3>

                      {/* Registration Progress */}
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className={`flex-1 h-2 rounded-full overflow-hidden border ${
                          isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                        }`}>
                          <div
                            className={`h-full rounded-full ${
                              isLush ? 'bg-gradient-to-r from-[#22C55E] to-[#15803D]' : 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8]'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <span className={`text-[10px] font-game ${isLush ? 'text-[#166534]' : 'text-[#CBD5E1]'}`}>
                          {tournament.registeredCount || 0}/{tournament.maxPlayers || 16} PLAYERS
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Action Strip: Entry Fee + Bracket + Join/Lobby */}
                  <div className={`border-t pt-2.5 flex items-center justify-between ${
                    isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
                  }`}>
                    <div className={`flex items-center gap-2 text-[11px] font-game ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      <span>{tournament.entryFee || 'Free Entry'}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playSound('button');
                          setPreviewTournament(tournament);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-[10px] font-game uppercase tracking-wider flex items-center gap-1 border transition-all active:scale-95 touch-target ${
                          isLush 
                            ? 'bg-white hover:bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]' 
                            : 'bg-[#131C31] hover:bg-[#1E293B] text-[#38BDF8] border-[#38BDF8]/40'
                        }`}
                        title="Preview Bracket Tree"
                      >
                        <GitBranch className="w-3 h-3" />
                        <span>Bracket</span>
                      </button>

                      {isUserRegistered ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            playSound('button');
                            router.push(`/tournaments/${tId}/lobby`);
                          }}
                          className="px-4 py-1.5 game-pill-btn game-pill-green text-[10px] font-game uppercase tracking-wider flex items-center gap-1 shadow-md active:translate-y-0.5 transition-all touch-target"
                        >
                          <Swords className="w-3 h-3" />
                          <span>Lobby</span>
                        </button>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            playSound('button');
                            router.push(`/tournaments/${tId}`);
                          }}
                          className="px-4 py-1.5 game-pill-btn game-pill-blue text-[10px] font-game uppercase tracking-wider flex items-center gap-1 shadow-md active:translate-y-0.5 transition-all touch-target"
                        >
                          <Swords className="w-3 h-3" />
                          <span>Join</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </main>

      {/* Quick Bracket Modal */}
      {previewTournament && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 select-none">
          <div className={`w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-2xl relative border ${
            isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0F172A] border-[#1E293B] text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${
              isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
            }`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
                  isLush ? 'bg-[#F0FDF4] border-[#22C55E]' : 'bg-black/60 border-[#38BDF8]'
                }`}>
                  <GitBranch className={`w-4 h-4 ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
                </div>
                <div>
                  <h3 className={`text-sm font-black truncate max-w-[180px] ${
                    isLush ? 'text-[#0F172A]' : 'text-white'
                  }`}>
                    {previewTournament.name || previewTournament.title}
                  </h3>
                  <p className={`text-[10px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>{previewTournament.format}</p>
                </div>
              </div>
              <GameCloseButton onClick={() => setPreviewTournament(null)} />
            </div>

            <div className={`p-3 rounded-2xl text-center space-y-2 border ${
              isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
            }`}>
              <p className={`text-xs ${isLush ? 'text-[#334155]' : 'text-[#CBD5E1]'}`}>
                Single Elimination Bracket with live automated server advancement.
              </p>
              <div className={`flex items-center justify-center gap-2 text-xs font-mono font-bold ${
                isLush ? 'text-[#B45309]' : 'text-[#FACC15]'
              }`}>
                <Trophy className="w-4 h-4" />
                <span>Prize: {previewTournament.prizePool}</span>
              </div>
            </div>

            <button
              onClick={() => {
                const tId = previewTournament.id || previewTournament._id;
                setPreviewTournament(null);
                router.push(`/tournaments/${tId}/bracket`);
              }}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#00E5FF] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all"
            >
              <span>Open Full Interactive Bracket</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
