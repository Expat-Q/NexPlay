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
  X,
  Calendar,
  Clock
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
import { formatPrizeBadge } from '@/lib/tournamentUtils';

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
  tournamentType?: 'BRACKET' | 'LEADERBOARD' | string;
  isNftGated?: boolean;
  participants?: any[];
}

// Format start time for cards
const formatCardSchedule = (tourney: any) => {
  const raw = tourney?.startTime || tourney?.startDate || tourney?.scheduledStartTime || tourney?.tournamentStartAt;
  if (!raw || raw === 'Upcoming') return 'Open Registration';
  const dateObj = new Date(raw);
  if (isNaN(dateObj.getTime()) || dateObj.getFullYear() < 2020) return String(raw);
  
  const now = Date.now();
  const diffMs = dateObj.getTime() - now;
  if (diffMs > 0) {
    const hours = Math.floor(diffMs / (3600 * 1000));
    const mins = Math.floor((diffMs % (3600 * 1000)) / (60 * 1000));
    const days = Math.floor(hours / 24);
    if (days > 0) return `Starts in ${days}d ${hours % 24}h`;
    if (hours > 0) return `Starts in ${hours}h ${mins}m`;
    return `Starts in ${mins}m`;
  }
  
  const dateStr = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const timeStr = dateObj.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return `${dateStr}, ${timeStr}`;
};

const DEFAULT_ACTIVE_TOURNAMENTS: TournamentItem[] = [
  {
    id: 'f66bbc74-1125-4c30-995c-64e092a78f7e',
    title: 'NexPlay Chess Championship',
    game: 'Chess • 16-Player Single Elimination',
    gameKey: 'chess',
    gameType: 'CHESS',
    status: 'upcoming',
    registeredCount: 2,
    maxPlayers: 16,
    entryFee: 'FREE',
    prizePool: '100 USDC',
    startTime: '2026-10-05T20:50:00.000Z',
    image: '/images/chess_3d.jpg',
    format: 'Single Elimination',
    participants: [
      { wallet: '0x9a5648938658d35deb986656ff9a0edea4a85a89', username: 'khan9920988751' },
      { wallet: '0xfe15279535fb336746b4b98db245b5c492bd1c46', username: 'Love' }
    ]
  },
  {
    id: 'da41eca5-e8e8-4340-b095-2cff6b78e12a',
    title: 'NexPlay Ludo Cup',
    game: 'Ludo • 16-Player Single Elimination',
    gameKey: 'ludo',
    gameType: 'LUDO',
    status: 'upcoming',
    registeredCount: 3,
    maxPlayers: 16,
    entryFee: 'FREE',
    prizePool: '100 USDC',
    startTime: '2026-10-05T20:50:00.000Z',
    image: '/images/ludo_3d.jpg',
    format: 'Single Elimination',
    participants: [
      { wallet: '0x9d447fc600cf495ece553a8f7cb0d0d2e86aa1e8', username: 'player_9d447f' },
      { wallet: '0xd46c76090624f8cf5d4d3b4b575e8581a94a884d', username: 'Prodigy' },
      { wallet: '0xe090c0e1c55aa739a2aaebcdcee0921a4e17efd5', username: 'ExpatQ' }
    ]
  },
  {
    id: '86090747-1998-4c83-bdd3-1df03821d241',
    title: 'NexPlay Checkers Cup',
    game: 'Checkers • 4-Player Single Elimination',
    gameKey: 'checkers',
    gameType: 'CHECKERS',
    status: 'upcoming',
    registeredCount: 2,
    maxPlayers: 4,
    entryFee: 'FREE',
    prizePool: '15 USDC',
    startTime: '2026-10-05T20:50:00.000Z',
    image: '/images/checkers_3d.jpg',
    format: 'Single Elimination',
    participants: [
      { wallet: '0x960f52a50a0513f75bb0ca471e44e4fe64bd3891', username: 'player_960f52' },
      { wallet: '0x3cd510d91cf2796454cc991c7b19a8f50efdaf75', username: 'player_3cd510' }
    ]
  },
];

export default function TournamentsListPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

  const [activeStatusTab, setActiveStatusTab] = useState<'all' | 'live' | 'upcoming' | 'completed'>('all');
  const [selectedGameFilter, setSelectedGameFilter] = useState<'ALL' | 'CHESS' | 'CHECKERS' | 'LUDO'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [tournamentsList, setTournamentsList] = useState<TournamentItem[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem('nexplay_cached_tournaments');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {}
    }
    return DEFAULT_ACTIVE_TOURNAMENTS;
  });
  const [isLoading, setIsLoading] = useState(false);

  // Quick Bracket Preview Modal
  const [previewTournament, setPreviewTournament] = useState<TournamentItem | null>(null);

  const fetchTournaments = async () => {
    try {
      let liveTourneys: TournamentItem[] = [];

      // 1. Fetch from fast same-origin API
      try {
        const res = await fetch('/api/tournaments');
        const data = await res.json();
        const list = Array.isArray(data) ? data : data?.tournaments;
        if (Array.isArray(list) && list.length > 0) {
          liveTourneys = list
            .filter((t: any) => t && t.status !== 'DRAFT' && t.status !== 'draft' && (t.title || t.name))
            .map((t: any) => ({
              ...t,
              id: t.id || t._id || `tourney_${Math.random()}`,
              title: t.title || t.name || 'Community Championship',
              game: t.game || `${t.gameType || 'Chess'} • ${t.format || 'Single Elimination'}`,
              gameKey: (t.gameKey || t.gameType || 'chess').toLowerCase(),
              gameType: (t.gameType || t.gameKey || 'CHESS').toUpperCase(),
              status: (t.status || 'upcoming').toLowerCase(),
              registeredCount: Array.isArray(t.participants) ? t.participants.length : (t.registeredCount || 0),
              maxPlayers: t.maxPlayers || 16,
              entryFee: t.entryFee || 'FREE',
              prizePool: typeof t.prizePool === 'number' ? `${t.prizePool} USDC` : t.prizePool || '500 USDC',
              startTime: t.startTime || t.startDate || t.scheduledStartTime || t.tournamentStartAt || t.createdAt || null,
              image: t.bannerImage || t.image || (t.gameType === 'CHECKERS' ? '/images/checkers_3d.jpg' : t.gameType === 'LUDO' ? '/images/ludo_3d.jpg' : '/images/chess_3d.jpg'),
              format: t.format || 'Single Elimination',
            }));
        }
      } catch (e) {}

      // 2. Secondary fallback to primary backend
      if (liveTourneys.length === 0) {
        try {
          const data = await api.tournaments.list();
          if (data && data.tournaments && Array.isArray(data.tournaments) && data.tournaments.length > 0) {
            liveTourneys = data.tournaments
              .filter((t: any) => t && t.status !== 'DRAFT' && t.status !== 'draft' && (t.title || t.name))
              .map((t: any) => ({
                ...t,
                id: t.id || t._id || `tourney_${Math.random()}`,
                title: t.title || t.name || 'Community Championship',
                game: t.game || `${t.gameType || 'Chess'} • ${t.format || 'Single Elimination'}`,
                gameKey: (t.gameKey || t.gameType || 'chess').toLowerCase(),
                gameType: (t.gameType || t.gameKey || 'CHESS').toUpperCase(),
                status: (t.status || 'upcoming').toLowerCase(),
                registeredCount: Array.isArray(t.participants) ? t.participants.length : (t.registeredCount || 0),
                maxPlayers: t.maxPlayers || 16,
                entryFee: t.entryFee || 'FREE',
                prizePool: typeof t.prizePool === 'number' ? `${t.prizePool} USDC` : t.prizePool || '500 USDC',
                startTime: t.startTime || t.startDate || t.scheduledStartTime || t.tournamentStartAt || t.createdAt || null,
                image: t.bannerImage || t.image || (t.gameType === 'CHECKERS' ? '/images/checkers_3d.jpg' : t.gameType === 'LUDO' ? '/images/ludo_3d.jpg' : '/images/chess_3d.jpg'),
                format: t.format || 'Single Elimination',
              }));
          }
        } catch (backendErr) {}
      }

      if (liveTourneys.length > 0) {
        setTournamentsList(liveTourneys);
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem('nexplay_cached_tournaments', JSON.stringify(liveTourneys));
          } catch (e) {}
        }
      }
    } catch (err) {
      console.warn('Tournament fetch notice:', err);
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

        {/* ========================================================================= */}
        {/* DESKTOP FEATURED TOURNAMENT BILLBOARD (>= md)                             */}
        {/* ========================================================================= */}
        {(() => {
          const featured = tournamentsList.find(t => String(t.status).toLowerCase() === 'live' || String(t.status).toLowerCase() === 'open') || tournamentsList[0];
          if (!featured) return null;
          const featId = featured.id || featured._id || '';
          const featImage = featured.bannerImage || featured.image || '/images/nfts/lil_pudgy.png';
          const featTitle = featured.name || featured.title || 'Global Championship';

          return (
            <div className={`hidden md:flex rounded-3xl border-2 overflow-hidden shadow-2xl p-6 relative min-h-[200px] justify-between items-center ${
              isLush 
                ? 'bg-gradient-to-r from-[#DCFCE7] via-white to-[#F0FDF4] border-[#86EFAC]' 
                : 'bg-gradient-to-r from-[#0E1626] via-[#0A101D] to-[#080C14] border-[#1E293B]'
            }`}>
              <div className="relative z-10 space-y-3 max-w-xl">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-[#22C55E]/20 text-[#22C55E] text-[10px] font-mono font-bold border border-[#22C55E]/40 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
                    FEATURED ESPORTS CUP
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-[#F59E0B]/20 text-[#F59E0B] text-[10px] font-mono font-bold border border-[#F59E0B]/40 whitespace-nowrap">
                    🏆 {formatPrizeBadge(featured.prizePool)}
                  </span>
                </div>

                <div>
                  <h2 className={`text-2xl font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    {featTitle}
                  </h2>
                  <p className={`text-xs mt-1 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    {featured.game || 'Chess 3D • Single Elimination'} • {featured.registeredCount || 0}/{featured.maxPlayers || 16} Players Registered
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    onClick={() => router.push(`/tournaments/${featId}`)}
                    className="game-pill-btn game-pill-green px-5 py-2.5 text-xs font-bold shadow-lg flex items-center gap-2 hover:scale-105 transition-transform"
                  >
                    <Swords className="w-4 h-4" />
                    <span>ENTER CUP ARENA</span>
                  </button>
                  <button
                    onClick={() => router.push(`/tournaments/${featId}/bracket`)}
                    className={`px-4 py-2.5 rounded-2xl border text-xs font-game transition-all hover:scale-105 ${
                      isLush ? 'bg-white border-[#BBF7D0] text-[#15803D]' : 'bg-[#131C31] border-[#1E293B] text-white hover:border-[#38BDF8]'
                    }`}
                  >
                    <GitBranch className="w-3.5 h-3.5 inline mr-1.5" />
                    <span>View Bracket</span>
                  </button>
                </div>
              </div>

              <div className="relative z-10 w-44 h-40 rounded-2xl overflow-hidden border-2 border-white/20 shadow-xl flex-shrink-0">
                <img src={featImage} alt={featTitle} className="w-full h-full object-cover" />
              </div>
            </div>
          );
        })()}

        {/* 3D Game Category Selector (Mobile: Grid, Desktop: Sleek Bar) */}
        <div className="grid grid-cols-4 md:flex md:items-center gap-2 pt-0.5">
          {[
            { id: 'ALL', label: 'All Games', sprite: isLush ? '/assets/cartoon_ui/green/gamepad.png' : '/assets/cartoon_ui/blue/gamepad.png' },
            { id: 'CHESS', label: 'Chess 3D', sprite: '/images/chess_3d.jpg' },
            { id: 'CHECKERS', label: 'Checkers 3D', sprite: '/images/checkers_3d.jpg' },
            { id: 'LUDO', label: 'Ludo 3D', sprite: '/images/ludo_3d.jpg' },
          ].map((g) => {
            const isSelected = selectedGameFilter === g.id;
            return (
              <button
                key={g.id}
                onClick={() => {
                  playSound('button');
                  setSelectedGameFilter(g.id as any);
                }}
                className={`py-2 px-2 md:px-4 rounded-2xl flex flex-col md:flex-row items-center justify-center gap-1 md:gap-2 transition-all active:scale-95 touch-target ${
                  isSelected
                    ? isLush ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white shadow-md border-2 border-[#86EFAC]' : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white shadow-[0_0_15px_rgba(56,189,248,0.5)] border-t border-t-[#93C5FD]'
                    : isLush ? 'bg-white border-2 border-[#BBF7D0] text-[#166534] hover:bg-[#F0FDF4]' : 'bg-[#0E1626] border border-[#1E293B] text-[#94A3B8] hover:text-white'
                }`}
              >
                <div className="w-7 h-7 rounded-xl overflow-hidden flex items-center justify-center flex-shrink-0">
                  <img src={g.sprite} alt={g.label} className="w-full h-full object-cover" />
                </div>
                <span className="text-[10px] md:text-xs font-game uppercase">{g.label}</span>
              </button>
            );
          })}
        </div>

        {/* Status Pill Tabs & Search Filter Row */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          {/* Status Pill Tabs */}
          <div className={`md:col-span-7 p-1 rounded-2xl grid grid-cols-4 gap-1 text-center font-game text-[10px] md:text-xs border ${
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
          <div className={`md:col-span-5 flex items-center rounded-2xl px-3 py-2 border ${
            isLush ? 'bg-white border-2 border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
          }`}>
            <Search className={`w-3.5 h-3.5 mr-2 ${isLush ? 'text-[#166534]' : 'text-[#64748B]'}`} />
            <input
              type="text"
              placeholder="Search cups by name, organizer..."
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
            {filteredList.map((tournament) => {
              const tId = tournament.id || tournament._id || '';
              const tTitle = tournament.name || tournament.title || 'Tournament';
              const rawGame = (tournament.gameType || tournament.gameKey || tournament.game || 'CHESS').toUpperCase();
              const gameKey = rawGame.includes('LUDO') ? 'ludo' : rawGame.includes('CHECKER') ? 'checkers' : 'chess';
              const gameLabel = gameKey === 'ludo' ? '🎲 Ludo' : gameKey === 'checkers' ? '🏁 Checkers' : '♟️ Chess';
              const tGame = tournament.game || `${rawGame} • ${tournament.format || 'Single Elimination'}`;
              const tImage = tournament.bannerImage || tournament.image || (gameKey === 'ludo' ? '/images/ludo_3d.jpg' : gameKey === 'checkers' ? '/images/checkers_3d.jpg' : '/images/chess_3d.jpg');
              const statusStr = String(tournament.status || 'UPCOMING').toUpperCase();
              const isCancelled = ['CANCELLED', 'CANCELED', 'REFUNDED'].includes(statusStr);
              const isCompleted = ['COMPLETED', 'FINISHED', 'ENDED', 'SETTLED'].includes(statusStr);
              const isLive = !isCancelled && !isCompleted && ['LIVE', 'ACTIVE', 'IN_PROGRESS'].includes(statusStr);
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
                  className={`p-4 md:p-6 rounded-3xl border-2 transition-all cursor-pointer shadow-md space-y-3.5 md:space-y-4 group hover:scale-[1.01] ${
                    isLush 
                      ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] text-[#0F172A] shadow-[0_4px_20px_rgba(20,83,45,0.08)]' 
                      : 'bg-[#0E1626] hover:bg-[#131E33] border-[#1E293B] hover:border-[#38BDF8]/60 text-white shadow-lg'
                  }`}
                >
                  {/* Top Bar: Status Badge + Game Type Badge + Registered Chip + Prize Pool */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[9px] md:text-[10px] font-game px-2.5 py-1 rounded-xl uppercase tracking-wider flex items-center gap-1.5 ${
                        isCancelled
                          ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                          : isLive
                          ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30'
                          : isCompleted
                          ? isLush ? 'bg-gray-100 text-gray-600 border border-gray-300' : 'bg-[#1E293B] text-[#94A3B8] border border-[#334155]'
                          : isLush ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]' : 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30'
                      }`}>
                        {isLive && <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />}
                        {isCancelled ? 'CANCELLED' : isLive ? 'LIVE NOW' : isCompleted ? 'COMPLETED' : 'UPCOMING'}
                      </span>

                      {/* Game Type Badge */}
                      <span className={`text-[9px] md:text-[10px] font-game px-2.5 py-1 rounded-xl uppercase tracking-wider border font-bold ${
                        isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#131C31] border-[#2563EB]/40 text-[#60A5FA]'
                      }`}>
                        {gameLabel}
                      </span>

                      {isUserRegistered && (
                        <span className="text-[9px] md:text-[10px] font-game px-2.5 py-1 rounded-xl uppercase tracking-wider bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/40 font-bold">
                          ✓ REGISTERED
                        </span>
                      )}
                    </div>

                    {/* Prize Pool Gold Badge */}
                    <div 
                      className="flex items-center gap-1.5 font-game text-xs md:text-sm text-[#B45309] bg-[#FEF08A] px-3 py-1 rounded-xl border border-[#FACC15] shadow-sm flex-shrink-0 whitespace-nowrap"
                      title={typeof tournament.prizePool === 'string' ? tournament.prizePool : undefined}
                    >
                      <Trophy className="w-4 h-4 text-[#B45309] flex-shrink-0" />
                      <span className="font-bold">{formatPrizeBadge(tournament.prizePool)}</span>
                    </div>
                  </div>

                  {/* Middle Content: Artwork + Title + Progress */}
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 md:w-20 md:h-20 rounded-2xl overflow-hidden bg-black/10 border border-black/10 flex-shrink-0 shadow-md">
                      <img src={tImage} alt={tTitle} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <h3 className={`text-sm md:text-base font-game uppercase tracking-wide truncate transition-colors ${
                        isLush ? 'text-[#0F172A] group-hover:text-[#15803D]' : 'text-white group-hover:text-[#38BDF8]'
                      }`}>
                        {tTitle}
                      </h3>
                      <p className={`text-xs mt-0.5 hidden md:block ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                        {tGame}
                      </p>

                      {/* Schedule + Registration Progress */}
                      <div className="flex items-center gap-1.5 text-[10px] font-mono mt-1 text-[#16A34A]">
                        <Calendar className="w-3 h-3 shrink-0" />
                        <span>{formatCardSchedule(tournament)}</span>
                      </div>

                      {/* Registration Progress */}
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className={`flex-1 h-2.5 rounded-full overflow-hidden border ${
                          isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                        }`}>
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              isLush ? 'bg-gradient-to-r from-[#22C55E] to-[#15803D]' : 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8]'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                        <span className={`text-[10px] md:text-xs font-game whitespace-nowrap ${isLush ? 'text-[#166534]' : 'text-[#CBD5E1]'}`}>
                          {tournament.registeredCount || 0}/{tournament.maxPlayers || 16} PLAYERS
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Action Strip: Entry Fee + Bracket + Join/Lobby */}
                  <div className={`border-t pt-3 flex items-center justify-between ${
                    isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
                  }`}>
                    <div className={`flex items-center gap-2 text-xs font-game ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      <span>Entry: <strong className={isLush ? 'text-[#0F172A]' : 'text-white'}>{tournament.entryFee || 'Free Entry'}</strong></span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playSound('button');
                          if (tournament.tournamentType === 'LEADERBOARD') {
                            router.push(`/tournaments/${tId}/bracket`);
                          } else {
                            setPreviewTournament(tournament);
                          }
                        }}
                        className={`px-3.5 py-2 rounded-xl text-[11px] font-game uppercase tracking-wider flex items-center gap-1.5 border transition-all active:scale-95 touch-target ${
                          isLush 
                            ? 'bg-white hover:bg-[#F0FDF4] text-[#166534] border-[#BBF7D0]' 
                            : 'bg-[#131C31] hover:bg-[#1E293B] text-[#38BDF8] border-[#38BDF8]/40'
                        }`}
                        title={tournament.tournamentType === 'LEADERBOARD' ? 'View Standings' : 'Preview Bracket Tree'}
                      >
                        {tournament.tournamentType === 'LEADERBOARD' ? (
                          <>
                            <Trophy className="w-3.5 h-3.5 text-[#F59E0B]" />
                            <span>Standings</span>
                          </>
                        ) : (
                          <>
                            <GitBranch className="w-3.5 h-3.5" />
                            <span>Bracket</span>
                          </>
                        )}
                      </button>

                      {isCancelled ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            playSound('button');
                            router.push(`/tournaments/${tId}`);
                          }}
                          className="px-4 py-2 rounded-xl border border-red-500/40 text-red-400 bg-red-500/10 text-[11px] font-game uppercase tracking-wider flex items-center gap-1.5"
                        >
                          <span>Cancelled</span>
                        </button>
                      ) : isCompleted ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            playSound('button');
                            router.push(`/tournaments/${tId}/champion`);
                          }}
                          className="px-4 py-2 game-pill-btn game-pill-yellow text-[11px] font-game uppercase tracking-wider flex items-center gap-1.5 shadow-md active:translate-y-0.5 transition-all touch-target"
                        >
                          <Trophy className="w-3.5 h-3.5 text-black" />
                          <span className="text-black font-black">View Podium</span>
                        </button>
                      ) : isUserRegistered ? (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            playSound('button');
                            router.push(`/tournaments/${tId}/lobby`);
                          }}
                          className="px-5 py-2 game-pill-btn game-pill-green text-[11px] font-game uppercase tracking-wider flex items-center gap-1.5 shadow-md active:translate-y-0.5 transition-all touch-target"
                        >
                          <Swords className="w-3.5 h-3.5" />
                          <span>Enter Lobby</span>
                        </button>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            playSound('button');
                            router.push(`/tournaments/${tId}`);
                          }}
                          className="px-5 py-2 game-pill-btn game-pill-green text-[11px] font-game uppercase tracking-wider flex items-center gap-1.5 shadow-md active:translate-y-0.5 transition-all touch-target"
                        >
                          <span>Join Arena</span>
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
                <Trophy className="w-4 h-4 flex-shrink-0" />
                <span>Prize: {formatPrizeBadge(previewTournament.prizePool)}</span>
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
