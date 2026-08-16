import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Search, 
  Clock, 
  Users, 
  ChevronRight, 
  ShieldCheck, 
  Filter,
  Plus,
  Crown,
  Sparkles,
  ArrowLeft
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { useAccount } from 'wagmi';
import { api } from '@/lib/api';

export interface TournamentItem {
  id: string;
  title: string;
  game: string;
  gameKey: string;
  prizePool: string;
  entryFee: string;
  players: string;
  status: 'featured' | 'upcoming' | 'live' | 'completed';
  startsIn: string;
  image: string;
}

export default function TournamentsListPage() {
  const router = useRouter();
  const { address } = useAccount();
  const [activeTab, setActiveTab] = useState<'featured' | 'upcoming' | 'live' | 'completed'>('featured');
  const [searchQuery, setSearchQuery] = useState('');
  const [tournamentsList, setTournamentsList] = useState<TournamentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);
    api.tournaments.list()
      .then((data) => {
        if (data.tournaments && Array.isArray(data.tournaments)) {
          const mapped: TournamentItem[] = data.tournaments.map((t: any) => ({
            id: t.id || t._id,
            title: (t.name || 'Tournament').toUpperCase(),
            game: `${t.gameType || 'Chess'} • Single Elimination`,
            gameKey: (t.gameType || 'chess').toLowerCase(),
            prizePool: t.prizePool || 'Sponsored USDC',
            entryFee: t.entryType || 'Free',
            players: `${t.currentPlayers || 0}/${t.maxPlayers || 8} Players`,
            status: t.status === 'LIVE' ? 'live' : t.status === 'COMPLETED' || t.status === 'SETTLED' ? 'completed' : 'upcoming',
            startsIn: t.startTime ? new Date(t.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Soon',
            image: t.gameType === 'LUDO' ? '/images/ludo_3d.jpg' : t.gameType === 'CHECKERS' ? '/images/checkers_3d.jpg' : '/images/gold_trophy.jpg',
          }));
          setTournamentsList(mapped);
        }
      })
      .catch(console.warn)
      .finally(() => setIsLoading(false));
  }, []);

  const filteredTournaments = tournamentsList.filter((t) => {
    const matchesTab = activeTab === 'featured' ? true : t.status === activeTab;
    const matchesSearch = 
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.game.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | Tournaments Arena</title>
      </Head>

      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base font-bold text-white tracking-wide uppercase">
                TOURNAMENTS
              </h1>
              <p className="text-[10px] text-[#A0AEC0]">Sponsored Non-Custodial Cups</p>
            </div>
          </div>

          <Link href="/studio">
            <button className="px-3 py-1.5 rounded-xl bg-[#131C31] hover:bg-[#1E293B] border border-[#6B5BFF]/40 text-[#6B5BFF] text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm">
              <Crown className="w-3.5 h-3.5 text-[#FACC15]" /> Studio
            </button>
          </Link>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B7280]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tournament name or game..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#6B5BFF]"
          />
        </div>

        {/* Tab Filters */}
        <div className="flex rounded-2xl bg-[#0E1424] p-1 border border-[#1E293B]">
          {[
            { id: 'featured', label: 'All' },
            { id: 'live', label: 'Live Now' },
            { id: 'upcoming', label: 'Upcoming' },
            { id: 'completed', label: 'Ended' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all text-center ${
                  isActive
                    ? 'bg-[#6B5BFF] text-white shadow-md'
                    : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="py-12 text-center space-y-3">
            <div className="w-8 h-8 mx-auto border-2 border-[#6B5BFF] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-[#A0AEC0]">Fetching onchain tournament brackets...</p>
          </div>
        )}

        {/* Tournaments List OR Clean Empty State */}
        {!isLoading && filteredTournaments.length > 0 && (
          <div className="space-y-3">
            {filteredTournaments.map((t) => (
              <div
                key={t.id}
                className="p-4 rounded-3xl bg-[#0E1424] border border-[#1E293B] hover:border-[#6B5BFF]/60 transition-all space-y-3 shadow-lg"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl overflow-hidden bg-[#080C14] border border-[#1E293B] flex-shrink-0">
                      <img src={t.image} alt={t.title} className="w-full h-full object-cover" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold text-[#6B5BFF] uppercase tracking-wider block">
                        {t.game}
                      </span>
                      <h3 className="text-sm font-bold text-white uppercase">{t.title}</h3>
                    </div>
                  </div>

                  <span className="text-xs font-black text-[#FACC15] bg-[#131C31] px-2.5 py-0.5 rounded-lg border border-[#1E293B]">
                    {t.prizePool}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-[#A0AEC0] pt-2 border-t border-[#1E293B]/60">
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#00E5FF]" />
                    <span>{t.players}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#6B7280]" />
                    <span>{t.startsIn}</span>
                  </div>
                </div>

                <Link href={`/tournaments/${t.id}`}>
                  <button className="w-full py-2.5 rounded-2xl bg-[#6B5BFF] hover:bg-[#5B4BEA] text-white text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2">
                    Enter Tournament <ChevronRight className="w-4 h-4" />
                  </button>
                </Link>
              </div>
            ))}
          </div>
        )}

        {/* Clean Real Empty State */}
        {!isLoading && filteredTournaments.length === 0 && (
          <div className="p-8 rounded-3xl bg-[#0E1424] border border-[#1E293B] text-center space-y-4 shadow-xl">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-2xl text-[#A0AEC0]">
              🏆
            </div>
            
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-[#A0AEC0] uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-[#080C14] border border-[#1E293B] inline-block">
                No Active Tournaments
              </span>
              <h3 className="text-base font-bold text-white pt-1">
                No Tournaments Scheduled
              </h3>
              <p className="text-xs text-[#A0AEC0] max-w-xs mx-auto">
                There are no open brackets right now. Community founders and sponsors can launch sponsored prize cups from the Studio!
              </p>
            </div>

            <Link href="/studio">
              <Button variant="primary" className="w-full py-2.5 text-xs font-bold">
                Host Tournament in Studio
              </Button>
            </Link>
          </div>
        )}

      </main>

      {/* Bottom Nav */}
      <BottomNav />
    </div>
  );
}
