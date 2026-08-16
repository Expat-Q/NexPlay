import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Award, 
  Trophy, 
  CheckCircle2, 
  Sparkles, 
  Flame, 
  Zap,
  Gift,
  Check,
  ChevronRight,
  SlidersHorizontal
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export interface AchievementItem {
  id: string;
  title: string;
  desc: string;
  progress: number;
  maxProgress: number;
  xpReward: number;
  status: 'completed' | 'claimable' | 'in_progress';
  icon: string;
}

export default function AchievementsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'all' | 'in_progress' | 'completed'>('all');

  const [achievements, setAchievements] = useState<AchievementItem[]>([
    {
      id: 'first-win',
      title: 'First Victory',
      desc: 'Win your first ranked match on Base Sport Fantasy',
      progress: 1,
      maxProgress: 1,
      xpReward: 50,
      status: 'completed',
      icon: '🏆',
    },
    {
      id: 'tournament-champ',
      title: 'Tournament Champion',
      desc: 'Win 1st place in an official Base tournament cup',
      progress: 1,
      maxProgress: 1,
      xpReward: 500,
      status: 'claimable',
      icon: '👑',
    },
    {
      id: 'chess-master',
      title: 'Chess Grandmaster',
      desc: 'Win 50 ranked Chess matches',
      progress: 42,
      maxProgress: 50,
      xpReward: 250,
      status: 'in_progress',
      icon: '♟️',
    },
    {
      id: 'daily-streak',
      title: '7-Day Battle Streak',
      desc: 'Play at least 1 match every day for 7 consecutive days',
      progress: 5,
      maxProgress: 7,
      xpReward: 300,
      status: 'in_progress',
      icon: '🔥',
    },
    {
      id: 'nft-collector',
      title: 'Realm Collector',
      desc: 'Hold 3 or more NFT avatars in your connected wallet',
      progress: 3,
      maxProgress: 3,
      xpReward: 150,
      status: 'claimable',
      icon: '🖼️',
    },
    {
      id: 'high-roller',
      title: 'High-Stakes Tactician',
      desc: 'Win 10 synchronous 1v1 matches with active stakes',
      progress: 6,
      maxProgress: 10,
      xpReward: 400,
      status: 'in_progress',
      icon: '💰',
    },
  ]);

  const handleClaimReward = (id: string, xp: number) => {
    setAchievements((prev) => 
      prev.map((a) => a.id === id ? { ...a, status: 'completed' as const } : a)
    );
    toast.success(`Claimed +${xp} XP bonus! Added to Level Progress!`, { icon: '🎉' });
  };

  const filteredAchievements = achievements.filter((a) => {
    if (activeTab === 'in_progress') return a.status === 'in_progress' || a.status === 'claimable';
    if (activeTab === 'completed') return a.status === 'completed';
    return true;
  });

  const totalCompleted = achievements.filter((a) => a.status === 'completed').length;

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 25 Achievements</title>
      </Head>

      {/* Frame 25: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/level')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase">
              ACHIEVEMENTS
            </h1>
          </div>

          <span className="text-xs font-bold text-[#FACC15] bg-[#131C31] px-2.5 py-1 rounded-lg border border-[#1E293B]">
            {totalCompleted}/{achievements.length} Done
          </span>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Flow Breadcrumb Strip */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] text-xs">
          <div className="flex items-center gap-1.5 text-[#A0AEC0]">
            <Link href="/level" className="hover:text-white">24. Level Center</Link>
            <span>➔</span>
            <span className="text-[#FACC15] font-bold">25. Achievements</span>
          </div>

          <Link href="/customization" className="text-[11px] font-bold text-[#40A2FF] flex items-center gap-0.5 hover:underline">
            <span>22. Studio</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Progress Header Card */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0E1424] via-[#131C31] to-[#0E1424] border border-[#1E293B] flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-[10px] text-[#A0AEC0] uppercase tracking-wider block">
              Trophy Milestone
            </span>
            <h3 className="text-sm font-bold text-white">Tier II Competitor</h3>
            <p className="text-xs text-[#22C55E]">Earn XP to level up to Level 19</p>
          </div>

          <div className="w-12 h-12 rounded-2xl bg-[#FACC15]/10 border border-[#FACC15]/30 flex items-center justify-center text-xl shadow-sm">
            🏆
          </div>
        </div>

        {/* Frame 25: Filter Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'all', label: 'All Badges' },
            { id: 'in_progress', label: 'In Progress' },
            { id: 'completed', label: 'Completed' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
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

        {/* Achievements Cards List */}
        <div className="space-y-3">
          {filteredAchievements.map((item) => {
            const progressPercent = (item.progress / item.maxProgress) * 100;
            return (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-3 shadow-sm"
              >
                {/* Title & Icon Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-lg flex-shrink-0">
                      {item.icon}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white">{item.title}</h4>
                      <p className="text-[11px] text-[#A0AEC0] leading-snug">{item.desc}</p>
                    </div>
                  </div>

                  <span className="text-xs font-bold text-[#FACC15] font-mono flex-shrink-0 bg-[#080C14] px-2 py-0.5 rounded border border-[#1E293B]">
                    +{item.xpReward} XP
                  </span>
                </div>

                {/* Progress Bar or Claim Button */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[10px] text-[#6B7280] font-mono">
                    <span>Progress</span>
                    <span className="text-white font-bold">{item.progress} / {item.maxProgress}</span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-[#080C14] overflow-hidden border border-[#1E293B]">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.status === 'completed' 
                          ? 'bg-[#22C55E]' 
                          : item.status === 'claimable' 
                          ? 'bg-[#FACC15]' 
                          : 'bg-[#2F69FF]'
                      }`}
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                {/* Action Row */}
                {item.status === 'claimable' && (
                  <Button
                    variant="primary"
                    size="sm"
                    fullWidth
                    onClick={() => handleClaimReward(item.id, item.xpReward)}
                    icon={<Gift className="w-3.5 h-3.5 text-[#FACC15]" />}
                  >
                    Claim +{item.xpReward} XP Reward
                  </Button>
                )}

                {item.status === 'completed' && (
                  <div className="py-1.5 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/20 text-[#22C55E] text-center text-xs font-semibold flex items-center justify-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Reward Claimed
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Action Button: Return to Level Center */}
        <div className="pt-2">
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onClick={() => router.push('/level')}
            icon={<Zap className="w-4 h-4 text-[#FACC15]" />}
          >
            Check Level 18 Progress (Frame 24)
          </Button>
        </div>

      </main>

      {/* Frame 25: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
