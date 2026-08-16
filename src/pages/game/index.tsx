import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { 
  Search, 
  ArrowLeft,
  ChevronRight
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';

export interface GameItem {
  id: string;
  name: string;
  category: string;
  plays: string;
  players: string;
  image: string;
  isRanked: boolean;
}

export default function ArcadePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const games: GameItem[] = [
    {
      id: 'chess',
      name: 'Chess',
      category: '1v1 • Strategy',
      plays: '12.4k plays',
      players: '12.4K',
      image: '/images/chess_3d.jpg',
      isRanked: true,
    },
    {
      id: 'ludo',
      name: 'Ludo',
      category: '4 Player • Board',
      plays: '15.6k plays',
      players: '15.6K',
      image: '/images/ludo_3d.jpg',
      isRanked: true,
    },
    {
      id: 'checkers',
      name: 'Checkers',
      category: '1v1 • Board Strategy',
      plays: '11.2k plays',
      players: '11.2K',
      image: '/images/checkers_3d.jpg',
      isRanked: true,
    },
  ];

  const filteredGames = games.filter((g) => {
    const matchesTab =
      activeTab === 'All' ||
      (activeTab === 'Ranked' && g.isRanked) ||
      (activeTab === 'Casual' && !g.isRanked) ||
      (activeTab === 'Practice');

    const matchesSearch =
      g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.category.toLowerCase().includes(searchQuery.toLowerCase());

    return matchesTab && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 04 Arcade</title>
      </Head>

      {/* Frame 04: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase">
              ARCADE
            </h1>
          </div>
          <button
            onClick={() => {}}
            className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Search Input */}
        <div className="relative flex items-center">
          <div className="absolute left-3.5 pointer-events-none text-[#6B7280]">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="Search games..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#0E1424] border border-[#1E293B] focus:border-[#2F69FF] text-white rounded-xl pl-10 pr-4 py-2.5 text-xs outline-none placeholder:text-[#6B7280]"
          />
        </div>

        {/* Frame 04: 4 Pill Tabs (All, Ranked, Casual, Practice) */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {['All', 'Ranked', 'Casual', 'Practice'].map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all text-center ${
                  isActive
                    ? 'bg-[#2F69FF] text-white shadow-sm'
                    : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Frame 04: Horizontal Game Rows */}
        <div className="space-y-2.5 pt-1">
          {filteredGames.map((game) => (
            <div
              key={game.id}
              onClick={() => router.push(`/game/${game.id}`)}
              className="p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] hover:border-[#2F69FF]/50 transition-all flex items-center justify-between gap-3 cursor-pointer shadow-sm group"
            >
              {/* Left 3D Thumbnail */}
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl overflow-hidden bg-[#080C14] border border-[#1E293B] flex-shrink-0">
                  <img
                    src={game.image}
                    alt={game.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>

                {/* Center Title & Meta */}
                <div className="space-y-0.5 text-left">
                  <h3 className="text-sm font-bold text-white group-hover:text-[#40A2FF] transition-colors">
                    {game.name}
                  </h3>
                  <p className="text-[11px] text-[#A0AEC0]">
                    {game.category}
                  </p>
                  <p className="text-[10px] text-[#6B7280]">
                    {game.plays}
                  </p>
                </div>
              </div>

              {/* Right [Play] Button */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  router.push(`/game/${game.id}`);
                }}
                className="px-5 py-2 rounded-xl bg-[#2F69FF] hover:bg-[#2557D6] text-white text-xs font-semibold shadow-sm transition-all active:scale-[0.98] flex-shrink-0"
              >
                Play
              </button>
            </div>
          ))}
        </div>

      </main>

      {/* Frame 04: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
