import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Search, 
  Clock, 
  Users, 
  ExternalLink,
  Sparkles, 
  Plus,
  Flame,
  Swords,
  GitBranch,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import GameBackButton from '@/components/ui/GameBackButton';
import GameCloseButton from '@/components/ui/GameCloseButton';
import { api } from '@/lib/api';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import toast from 'react-hot-toast';

export interface TournamentItem {
  id: string;
  _id?: string;
  title: string;
  name?: string;
  game: string;
  gameKey: 'chess' | 'checkers' | 'ludo';
  gameType?: 'CHESS' | 'CHECKERS' | 'LUDO';
  prizePool: string;
  entryFee: string;
  registeredCount: number;
  maxPlayers: number;
  status: 'featured' | 'live' | 'upcoming' | 'completed' | 'LIVE' | 'UPCOMING' | 'COMPLETED';
  startTime: string;
  image: string;
  bannerImage?: string;
  logo?: string;
  guildBadge?: string;
  guildName?: string;
  organizerName?: string;
  contractAddress?: string;
  openSeaUrl?: string;
  format: string;
  isNftGated?: boolean;
}

export default function TournamentsListPage() {
  const router = useRouter();
  const { isLush } = useTheme();

  const [activeStatusTab, setActiveStatusTab] = useState<'all' | 'live' | 'upcoming' | 'completed'>('all');
  const [selectedGameFilter, setSelectedGameFilter] = useState<'ALL' | 'CHESS' | 'CHECKERS' | 'LUDO'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [tournamentsList, setTournamentsList] = useState<TournamentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Quick Bracket Preview Modal
  const [previewTournament, setPreviewTournament] = useState<TournamentItem | null>(null);

  const fetchTournaments = async () => {
    setIsLoading(true);
    const params = new URLSearchParams();
    if (activeStatusTab !== 'all') params.set('status', activeStatusTab);
    try {
      const data = await api.tournaments.list();
      const fallbackTourneys: TournamentItem[] = [
        {
          id: 'tourney_chess_grandmasters',
          title: 'Base Grandmaster Invitational',
          game: 'Chess',
          gameKey: 'chess',
          gameType: 'CHESS',
          status: 'live',
          registeredCount: 6,
          maxPlayers: 8,
          entryFee: 'FREE',
          prizePool: '500 USDC',
          startTime: 'Live Now',
          image: '/images/chess_3d.jpg',
          format: 'Single Elimination',
        },
        {
          id: 'tourney_checkers_clash',
          title: 'Checkers Daily Championship',
          game: 'Checkers',
          gameKey: 'checkers',
          gameType: 'CHECKERS',
          status: 'upcoming',
          registeredCount: 4,
          maxPlayers: 8,
          entryFee: 'FREE',
          prizePool: '250 USDC',
          startTime: 'Starts in 1h',
          image: '/images/checker_3d.jpg',
          format: 'Bracket Knockout',
        },
        {
          id: 'tourney_ludo_frenzy',
          title: 'Ludo 4-Player Battle Royale',
          game: 'Ludo',
          gameKey: 'ludo',
          gameType: 'LUDO',
          status: 'upcoming',
          registeredCount: 2,
          maxPlayers: 4,
          entryFee: 'FREE',
          prizePool: '150 USDC',
          startTime: 'Starts in 3h',
          image: '/images/ludo_3d.jpg',
          format: '4-Way Elimination',
        }
      ];

      if (data.tournaments && Array.isArray(data.tournaments) && data.tournaments.length > 0) {
        setTournamentsList(data.tournaments);
      } else {
        setTournamentsList(fallbackTourneys);
      }
    } catch (err) {
      console.warn('Network offline, using cached tournaments:', err);
      setTournamentsList([
        {
          id: 'tourney_chess_grandmasters',
          title: 'Base Grandmaster Invitational',
          game: 'Chess',
          gameKey: 'chess',
          gameType: 'CHESS',
          status: 'live',
          registeredCount: 6,
          maxPlayers: 8,
          entryFee: 'FREE',
          prizePool: '500 USDC',
          startTime: 'Live Now',
          image: '/images/chess_3d.jpg',
          format: 'Single Elimination',
        },
        {
          id: 'tourney_checkers_clash',
          title: 'Checkers Daily Championship',
          game: 'Checkers',
          gameKey: 'checkers',
          gameType: 'CHECKERS',
          status: 'upcoming',
          registeredCount: 4,
          maxPlayers: 8,
          entryFee: 'FREE',
          prizePool: '250 USDC',
          startTime: 'Starts in 1h',
          image: '/images/checker_3d.jpg',
          format: 'Bracket Knockout',
        },
        {
          id: 'tourney_ludo_frenzy',
          title: 'Ludo 4-Player Battle Royale',
          game: 'Ludo',
          gameKey: 'ludo',
          gameType: 'LUDO',
          status: 'upcoming',
          registeredCount: 2,
          maxPlayers: 4,
          entryFee: 'FREE',
          prizePool: '150 USDC',
          startTime: 'Starts in 3h',
          image: '/images/ludo_3d.jpg',
          format: '4-Way Elimination',
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTournaments();
  }, [activeStatusTab, selectedGameFilter]);

  const filteredList = tournamentsList.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const tTitle = (t.name || t.title || '').toLowerCase();
    const tGuild = (t.guildName || t.organizerName || '').toLowerCase();
    return tTitle.includes(q) || tGuild.includes(q);
  });

  return (
    <div className={`min-h-screen pb-28 font-sans selection:bg-[#2F69FF]/30 select-none relative overflow-x-hidden ${
      isLush ? 'text-[#0F172A]' : 'bg-[#070D1B] text-white'
    }`}>
      <Head>
        <title>Base Sport Fantasy | Tournament Center</title>
      </Head>

      {/* Top Ambient Glow */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[280px] bg-gradient-to-b from-[#2563EB]/25 via-[#4F46E5]/15 to-transparent rounded-full blur-[100px] pointer-events-none" />
      )}

      <main className="relative max-w-md mx-auto px-4 pt-3 space-y-3.5 z-10">
        
        {/* Header Bar with 3D Back Sprite & Host Action */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GameBackButton onClick={() => router.push('/')} />
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className={`text-base font-game tracking-wide uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  TOURNAMENTS
                </h1>
              </div>
              <p className={`text-[10px] font-game ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>Compete. Win. Earn.</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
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
        </div>

        {/* 3D Game Category Selector (ALL, CHESS, CHECKERS, LUDO) */}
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
                    ? isLush
                      ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white border-2 border-[#86EFAC] shadow-md scale-[1.03]'
                      : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t-2 border-t-[#93C5FD] border-b-2 border-b-[#0F172A] border-x border-x-[#3B82F6] shadow-[0_4px_14px_rgba(37,99,235,0.6)] scale-[1.03]'
                    : isLush
                    ? 'bg-white border-2 border-[#BBF7D0] text-[#0F172A] hover:border-[#22C55E]'
                    : 'bg-[#0E1626] text-[#94A3B8] border border-[#1E293B] hover:text-white hover:border-[#38BDF8]/40'
                }`}
              >
                <div className="w-8 h-8 rounded-xl flex items-center justify-center overflow-hidden shadow-inner">
                  <img src={g.sprite} alt={g.label} className="w-full h-full object-cover rounded-lg" />
                </div>
                <span className={`text-[10px] font-game uppercase tracking-wider ${
                  isSelected ? 'text-white' : isLush ? 'text-[#0F172A]' : 'text-[#94A3B8]'
                }`}>
                  {g.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Status Filter Tabs (All, Live Now, Upcoming, Completed) */}
        <div className={`flex items-center justify-between gap-1 p-1.5 rounded-2xl border shadow-inner ${
          isLush ? 'bg-white/90 border-[#BBF7D0]' : 'bg-[#080E1C] border-[#1E293B]'
        }`}>
          {[
            { id: 'all', label: 'ALL CUPS' },
            { id: 'live', label: 'LIVE NOW', isLive: true },
            { id: 'upcoming', label: 'UPCOMING' },
            { id: 'completed', label: 'COMPLETED' },
          ].map((tab) => {
            const isSelected = activeStatusTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setActiveStatusTab(tab.id as any);
                }}
                className={`flex-1 py-2 rounded-xl text-[10px] font-game tracking-wider uppercase flex items-center justify-center gap-1 transition-all active:scale-95 touch-target ${
                  isSelected
                    ? isLush
                      ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white shadow-md'
                      : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t border-t-[#93C5FD] shadow-[0_2px_8px_rgba(37,99,235,0.6)]'
                    : isLush ? 'text-[#475569] hover:text-[#0F172A]' : 'text-[#94A3B8] hover:text-white hover:bg-[#0E1626]'
                }`}
              >
                {tab.isLive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse shadow-[0_0_6px_#22C55E]" />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tournament Cards List */}
        {isLoading ? (
          <div className="py-16 text-center space-y-2">
            <RefreshCw className={`w-6 h-6 mx-auto animate-spin ${isLush ? 'text-[#22C55E]' : 'text-[#38BDF8]'}`} />
            <p className={`text-xs font-game ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Loading tournament brackets...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className={`p-8 rounded-3xl border text-center space-y-3 shadow-lg ${
            isLush ? 'bg-white border-2 border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1626] border border-[#1E293B] text-white'
          }`}>
            <Trophy className="w-10 h-10 text-[#64748B] mx-auto" />
            <div>
              <h3 className="text-sm font-game uppercase">No Tournaments Found</h3>
              <p className={`text-xs mt-1 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                Be the first player or guild to launch a tournament cup!
              </p>
            </div>
            <button
              onClick={() => router.push('/studio?tab=tournaments')}
              className="px-4 py-2.5 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider inline-flex items-center gap-1.5 shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>Create Tournament</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredList.map((tournament) => {
              const tId = tournament.id || tournament._id || '';
              const tTitle = tournament.name || tournament.title || 'Tournament';
              const tGame = tournament.game || `${tournament.gameType || 'CHESS'} • ${tournament.format || 'Single Elimination'}`;
              const tImage = tournament.bannerImage || tournament.image || '/images/chess_3d.jpg';
              const isLive = String(tournament.status).toUpperCase() === 'LIVE';
              const progressPct = Math.min(100, Math.round(((tournament.registeredCount || 0) / (tournament.maxPlayers || 16)) * 100));

              return (
                <div
                  key={tId}
                  onClick={() => {
                    playSound('button');
                    router.push(`/tournaments/${tId}`);
                  }}
                  className={`p-4 rounded-3xl border-2 transition-all cursor-pointer shadow-md space-y-3 group ${
                    isLush 
                      ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] text-[#0F172A] shadow-[0_4px_16px_rgba(20,83,45,0.08)]' 
                      : 'bg-[#0E1626] hover:bg-[#131E33] border-[#1E293B] hover:border-[#38BDF8]/60 text-white'
                  }`}
                >
                  {/* Top Bar: Status Badge + Guild Badge + Prize Pool */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className={`text-[9px] font-game px-2 py-0.5 rounded-lg uppercase tracking-wider flex items-center gap-1 ${
                        isLive
                          ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30'
                          : isLush ? 'bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]' : 'bg-[#38BDF8]/15 text-[#38BDF8] border border-[#38BDF8]/30'
                      }`}>
                        {isLive && <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />}
                        {isLive ? 'LIVE NOW' : 'UPCOMING'}
                      </span>

                      {tournament.guildName && (
                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-md border truncate max-w-[120px] ${
                          isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#070D1B] border-[#1E293B] text-[#94A3B8]'
                        }`}>
                          {tournament.guildBadge || '🔵'} {tournament.guildName}
                        </span>
                      )}
                    </div>

                    {/* Prize Pool Gold Badge */}
                    <div className="flex items-center gap-1 font-game text-xs text-[#B45309] bg-[#FEF08A] px-2.5 py-0.5 rounded-xl border border-[#FACC15] shadow-sm">
                      <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
                      <span>{tournament.prizePool}</span>
                    </div>
                  </div>

                  {/* Middle Content: Artwork + Title + Format */}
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
                      <p className={`text-[11px] truncate mt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                        {tGame}
                      </p>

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

                  {/* Bottom Action Strip: Entry Fee + Bracket + Join */}
                  <div className={`border-t pt-2.5 flex items-center justify-between ${
                    isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
                  }`}>
                    <div className={`flex items-center gap-2 text-[11px] font-game ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      <span>{tournament.entryFee || 'Free Entry'}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          playSound('button');
                          router.push(`/tournaments/${tId}`);
                        }}
                        className="px-4 py-1.5 game-pill-btn game-pill-green text-[10px] font-game uppercase tracking-wider flex items-center gap-1 shadow-md active:translate-y-0.5 transition-all touch-target"
                      >
                        <Swords className="w-3 h-3" />
                        <span>Join</span>
                      </button>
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
          <div className="w-full max-w-sm rounded-3xl bg-[#0F172A] border border-[#1E293B] p-5 space-y-4 shadow-2xl relative">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-black/60 border border-[#38BDF8] flex items-center justify-center">
                  <GitBranch className="w-4 h-4 text-[#38BDF8]" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white truncate max-w-[180px]">
                    {previewTournament.name || previewTournament.title}
                  </h3>
                  <p className="text-[10px] text-[#94A3B8]">{previewTournament.format}</p>
                </div>
              </div>
              <GameCloseButton onClick={() => setPreviewTournament(null)} />
            </div>

            <div className="p-3 rounded-2xl bg-[#080C14] border border-[#1E293B] text-center space-y-2">
              <p className="text-xs text-[#CBD5E1]">
                Single Elimination Bracket with live automated server advancement.
              </p>
              <div className="flex items-center justify-center gap-2 text-xs font-mono font-bold text-[#FACC15]">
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

      <BottomNav />
    </div>
  );
}
