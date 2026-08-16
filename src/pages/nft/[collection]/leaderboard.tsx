import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Trophy, 
  Crown, 
  Flame, 
  Sparkles, 
  TrendingUp, 
  Users,
  Search
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import { useAccount } from 'wagmi';
import { usePrivy } from '@privy-io/react-auth';

export default function ProjectLeaderboardPage() {
  const router = useRouter();
  const { collection } = router.query;
  const collectionKey = typeof collection === 'string' ? collection : 'base-legends';

  const { address } = useAccount();
  const { user } = usePrivy();
  
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  
  const username = user?.farcaster?.username || user?.twitter?.username || (address ? address.slice(0, 6) : 'User');

  const [activeTimeframe, setActiveTimeframe] = useState<'weekly' | 'monthly' | 'allTime'>('weekly');

  const topPodium: any[] = [];
  const rankingsList: any[] = [];

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 23 Leaderboard</title>
      </Head>

      {/* Frame 23: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push(`/nft/${collectionKey}`)}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base font-bold text-white tracking-wide uppercase">
                LEADERBOARD
              </h1>
              <p className="text-[10px] text-[#A0AEC0]">Base Legends Realm</p>
            </div>
          </div>

          <span className="text-xs font-bold text-[#FACC15] bg-[#131C31] px-2.5 py-1 rounded-lg border border-[#1E293B]">
            Season 4
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Frame 23: Timeframe Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'weekly', label: 'Weekly' },
            { id: 'monthly', label: 'Monthly' },
            { id: 'allTime', label: 'All Time' },
          ].map((tab) => {
            const isActive = activeTimeframe === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTimeframe(tab.id as any)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all text-center ${
                  isActive
                    ? 'bg-[#2F69FF] text-white shadow-sm'
                    : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Frame 23: Top 3 Podium Presentation */}
        {topPodium.length > 0 && (
          <div className="p-4 rounded-3xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#1E293B] shadow-lg">
            <div className="flex items-end justify-center gap-3 pt-2 pb-1">
              
              {/* Rank 2 (Silver) */}
              <div className="flex-1 flex flex-col items-center space-y-1.5 text-center">
                <div className="relative w-12 h-12 rounded-full bg-[#131C31] border-2 border-[#94A3B8] flex items-center justify-center text-xs font-bold text-white shadow-md">
                  {topPodium[0]?.avatar}
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#94A3B8] text-black text-[10px] font-black flex items-center justify-center">
                    2
                  </span>
                </div>
                <h4 className="text-xs font-bold text-white truncate max-w-[80px]">@{topPodium[0]?.name}</h4>
                <span className="text-[10px] text-[#A0AEC0] font-mono">{topPodium[0]?.score} pts</span>
              </div>

              {/* Rank 1 (Gold / Crown) */}
              <div className="flex-1 flex flex-col items-center space-y-1.5 text-center -translate-y-2">
                <Crown className="w-5 h-5 text-[#FACC15] animate-bounce" />
                <div className="relative w-16 h-16 rounded-full bg-[#131C31] border-2 border-[#FACC15] flex items-center justify-center text-sm font-black text-white shadow-[0_0_20px_rgba(250,204,21,0.4)]">
                  {topPodium[1]?.avatar}
                  <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#FACC15] text-black text-xs font-black flex items-center justify-center">
                    1
                  </span>
                </div>
                <h4 className="text-xs font-bold text-white truncate max-w-[90px]">@{topPodium[1]?.name}</h4>
                <span className="text-xs text-[#FACC15] font-bold font-mono">{topPodium[1]?.score} pts</span>
              </div>

              {/* Rank 3 (Bronze) */}
              <div className="flex-1 flex flex-col items-center space-y-1.5 text-center">
                <div className="relative w-12 h-12 rounded-full bg-[#131C31] border-2 border-[#FB923C] flex items-center justify-center text-xs font-bold text-white shadow-md">
                  {topPodium[2]?.avatar}
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#FB923C] text-black text-[10px] font-black flex items-center justify-center">
                    3
                  </span>
                </div>
                <h4 className="text-xs font-bold text-white truncate max-w-[80px]">@{topPodium[2]?.name}</h4>
                <span className="text-[10px] text-[#A0AEC0] font-mono">{topPodium[2]?.score} pts</span>
              </div>

            </div>
          </div>
        )}

        {/* Frame 23: Leaderboard Rows Table */}
        <div className="space-y-2">
          {rankingsList.length === 0 ? (
            <div className="p-8 text-center text-[#A0AEC0] bg-[#0E1424] rounded-2xl border border-[#1E293B]">
              No leaderboard entries yet
            </div>
          ) : (
            rankingsList.map((item) => (
              <div
                key={item.rank}
                className="p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="w-5 text-center text-xs font-mono font-bold text-[#6B7280]">
                    #{item.rank}
                  </span>
                  <div className="w-8 h-8 rounded-full bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-xs font-bold text-white">
                    {item.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">@{item.name}</h4>
                    <span className="text-[10px] text-[#6B7280]">{item.matches} matches • {item.winRate} win</span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs font-bold text-white font-mono block">{item.score}</span>
                  <span className="text-[9px] text-[#22C55E]">XP Points</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Sticky You Row (Frame 23) */}
        {mounted && (
          <div className="p-3.5 rounded-2xl bg-[#131C31] border border-[#2F69FF] flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-3">
              <span className="w-5 text-center text-xs font-mono font-bold text-[#2F69FF]">
                -
              </span>
              <div className="w-8 h-8 rounded-full bg-[#2F69FF] text-white flex items-center justify-center text-xs font-bold shadow-sm">
                YOU
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">@{username} (You)</h4>
                <span className="text-[10px] text-[#A0AEC0]">0 matches • 0% win</span>
              </div>
            </div>

            <div className="text-right">
              <span className="text-xs font-bold text-[#FACC15] font-mono block">0</span>
              <span className="text-[9px] text-[#40A2FF]">Your Score</span>
            </div>
          </div>
        )}

      </main>

      {/* Frame 23: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
