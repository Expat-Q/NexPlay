import React, { useState, useEffect } from 'react';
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
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { NETWORK_CHAIN_ID } from '@/lib/env';
import { resolveAppUsername, getCustomOnboardingUsername, resolveAppAvatar } from '@/utils/user';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';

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
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const [activeTab, setActiveTab] = useState<'all' | 'in_progress' | 'completed'>('all');
  const [liveUser, setLiveUser] = useState<any>(null);
  const [claimedList, setClaimedList] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('bsf_claimed_achievements');
        if (saved) setClaimedList(JSON.parse(saved));
      } catch (e) {}
    }
  }, []);

  useEffect(() => {
    if (!address || !mounted) return;
    const customUsername = getCustomOnboardingUsername() || privyUser?.farcaster?.username || privyUser?.twitter?.username || `player_${address.slice(2, 8)}`;
    const avatarUrl = resolveAppAvatar({ privyUser, address });

    api.auth.verifyWallet(address, NETWORK_CHAIN_ID, customUsername, avatarUrl)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch(console.warn);
  }, [address, privyUser, mounted]);

  const profile = liveUser?.profile || {};
  const wins = profile.wins || 0;
  const gamesPlayed = profile.gamesPlayed || 0;
  const streak = profile.currentStreak || 1;
  const elo = profile.elo || 1200;

  const rawAchievements: Omit<AchievementItem, 'status'>[] = [
    {
      id: 'first-win',
      title: 'First Victory',
      desc: 'Win your first ranked match on Base Sport Fantasy',
      progress: Math.min(1, wins),
      maxProgress: 1,
      xpReward: 50,
      icon: '🏆',
    },
    {
      id: 'five-wins',
      title: 'Tactical Striker',
      desc: 'Win 5 ranked 1v1 multiplayer matches',
      progress: Math.min(5, wins),
      maxProgress: 5,
      xpReward: 150,
      icon: '⚔️',
    },
    {
      id: 'ten-matches',
      title: 'Arena Veteran',
      desc: 'Complete 10 synchronous live games in any arcade title',
      progress: Math.min(10, gamesPlayed),
      maxProgress: 10,
      xpReward: 200,
      icon: '🎮',
    },
    {
      id: 'daily-streak-3',
      title: '3-Day Fire Streak',
      desc: 'Maintain a 3-day daily login reward streak',
      progress: Math.min(3, streak),
      maxProgress: 3,
      xpReward: 100,
      icon: '🔥',
    },
    {
      id: 'elo-1300',
      title: 'Rising Contender',
      desc: 'Reach an Elo rating of 1,300 in Chess, Checkers, or Ludo',
      progress: Math.min(1300, Math.max(1200, elo)),
      maxProgress: 1300,
      xpReward: 300,
      icon: '👑',
    },
    {
      id: 'streak-7',
      title: '7-Day Battle Master',
      desc: 'Reach a full 7-day daily check-in streak',
      progress: Math.min(7, streak),
      maxProgress: 7,
      xpReward: 500,
      icon: '✨',
    },
  ];

  const achievements: AchievementItem[] = rawAchievements.map((a) => {
    const isDone = a.progress >= a.maxProgress;
    const isClaimed = claimedList.includes(a.id);
    let status: AchievementItem['status'] = 'in_progress';
    if (isClaimed) {
      status = 'completed';
    } else if (isDone) {
      status = 'claimable';
    }
    return { ...a, status };
  });

  const handleClaimReward = (id: string, xp: number) => {
    playSound('button');
    const updated = [...claimedList, id];
    setClaimedList(updated);
    if (typeof window !== 'undefined') {
      localStorage.setItem('bsf_claimed_achievements', JSON.stringify(updated));
    }
    toast.success(`🎉 +${xp} XP Claimed! Bonus added to Level Progression!`, { icon: '🎁' });
  };

  const filteredAchievements = achievements.filter((a) => {
    if (activeTab === 'in_progress') return a.status === 'in_progress' || a.status === 'claimable';
    if (activeTab === 'completed') return a.status === 'completed';
    return true;
  });

  const totalCompleted = achievements.filter((a) => a.status === 'completed').length;

  return (
    <div className={`min-h-screen pb-24 font-sans selection:bg-[#2F69FF]/30 ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>Base Sport Fantasy | Achievements</title>
      </Head>

      {/* Top Bar */}
      <header className={`sticky top-0 z-40 px-4 py-3 select-none backdrop-blur-md transition-colors ${
        isLush ? 'bg-[#74B816]/90 border-b border-[#86EFAC]' : 'bg-[#080C14]/90 border-b border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                playSound('button');
                router.push('/level');
              }}
              className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90"
            >
              <img src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} alt="Back" className="w-full h-full object-contain filter drop-shadow" />
            </button>
            <h1 className={`text-base font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              ACHIEVEMENTS
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <span className="game-pill-btn game-pill-gold px-3 py-0.5 text-xs">
              {totalCompleted}/{achievements.length} Done
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Navigation Strip */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] text-xs">
          <div className="flex items-center gap-1.5 text-[#A0AEC0]">
            <Link href="/level" className="hover:text-white">Level Center</Link>
            <span>➔</span>
            <span className="text-[#FACC15] font-bold">Achievements</span>
          </div>

          <Link href="/customization" className="text-[11px] font-bold text-[#40A2FF] flex items-center gap-0.5 hover:underline">
            <span>Studio Loadout</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {[
            { id: 'all', label: `All (${achievements.length})` },
            { id: 'in_progress', label: 'In Progress' },
            { id: 'completed', label: `Completed (${totalCompleted})` },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setActiveTab(tab.id as any);
                }}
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

        {/* Achievements List */}
        <div className="space-y-3">
          {filteredAchievements.map((item) => {
            const isCompleted = item.status === 'completed';
            const isClaimable = item.status === 'claimable';
            const pct = Math.min(100, Math.round((item.progress / item.maxProgress) * 100));

            return (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border space-y-3 transition-all shadow-sm ${
                  isClaimable
                    ? 'bg-gradient-to-r from-[#131C31] to-[#0E1424] border-[#FACC15] shadow-[0_0_15px_rgba(250,204,21,0.2)]'
                    : isCompleted
                    ? 'bg-[#0E1424]/60 border-[#22C55E]/40'
                    : 'bg-[#0E1424] border-[#1E293B]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl border flex-shrink-0 ${
                      isClaimable
                        ? 'bg-[#FACC15]/20 border-[#FACC15]'
                        : isCompleted
                        ? 'bg-[#22C55E]/15 border-[#22C55E]'
                        : 'bg-[#131C31] border-[#1E293B]'
                    }`}>
                      {item.icon}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                        {item.title}
                        {isCompleted && <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" />}
                      </h4>
                      <p className="text-[11px] text-[#A0AEC0] mt-0.5">{item.desc}</p>
                    </div>
                  </div>

                  <span className="px-2 py-0.5 rounded-lg bg-[#2F69FF]/20 border border-[#2F69FF]/40 text-xs font-mono font-bold text-[#40A2FF] flex-shrink-0">
                    +{item.xpReward} XP
                  </span>
                </div>

                {/* Progress Bar & Actions */}
                <div className="space-y-1.5 pt-1 border-t border-[#1E293B]/60">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-[#A0AEC0]">
                      {item.progress} / {item.maxProgress} ({pct}%)
                    </span>
                    <span className={isCompleted ? 'text-[#22C55E] font-bold' : isClaimable ? 'text-[#FACC15] font-bold' : 'text-[#A0AEC0]'}>
                      {isCompleted ? 'Completed' : isClaimable ? 'Reward Ready' : 'In Progress'}
                    </span>
                  </div>

                  <div className="w-full h-2 rounded-full bg-[#080C14] overflow-hidden border border-[#1E293B]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isCompleted
                          ? 'bg-[#22C55E]'
                          : isClaimable
                          ? 'bg-gradient-to-r from-[#FACC15] to-[#EAB308]'
                          : 'bg-[#2F69FF]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {isClaimable && (
                    <button
                      onClick={() => handleClaimReward(item.id, item.xpReward)}
                      className="w-full mt-2 py-2 rounded-xl bg-gradient-to-r from-[#FACC15] to-[#EAB308] text-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-98 transition-transform"
                    >
                      <Gift className="w-4 h-4" /> Claim +{item.xpReward} XP Reward
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

      </main>

      <BottomNav />
    </div>
  );
}
