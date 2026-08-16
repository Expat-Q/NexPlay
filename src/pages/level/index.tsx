import React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Zap, 
  Trophy, 
  Crown, 
  ShieldCheck, 
  Flame, 
  Sparkles, 
  CheckCircle2, 
  Lock,
  ChevronRight,
  Swords,
  Gift,
  SlidersHorizontal,
  Award
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';

export default function LevelCenterPage() {
  const router = useRouter();

  const currentLevel = 18;
  const currentXP = 3240;
  const nextLevelXP = 3800;
  const xpNeeded = nextLevelXP - currentXP;
  const progressPercent = (currentXP / nextLevelXP) * 100;

  const levelPerks = [
    { level: 10, title: 'Unlock Tournament Arena', status: 'unlocked', desc: 'Entry to all official Base tournament cups' },
    { level: 15, title: '5% Tournament Fee Discount', status: 'unlocked', desc: 'Reduced entry on high-stakes tournaments' },
    { level: 18, title: 'Silver Badge & Animated Frame', status: 'current', desc: 'Current active tier privilege' },
    { level: 20, title: 'Gold Avatar Aura & 1.3x XP Boost', status: 'locked', desc: 'Exclusive golden particle aura in live matches' },
    { level: 25, title: 'Private High-Stakes Battle Rooms', status: 'locked', desc: 'Host custom 1v1 rooms with custom USDC pots' },
  ];

  const earnXPTasks = [
    { title: 'Win Ranked 1v1 Match', xp: '+120 XP', desc: 'Play Chess, Ludo, or Checkers', action: () => router.push('/game') },
    { title: 'Complete Daily Quests', xp: '+50 XP', desc: 'Log in and win 1 battle', action: () => router.push('/') },
    { title: 'Win Tournament Match', xp: '+200 XP', desc: 'Climb the elimination bracket', action: () => router.push('/tournaments') },
  ];

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | 24 Level & Perks Center</title>
      </Head>

      {/* Frame 24: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/profile')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase">
              LEVEL & XP CENTER
            </h1>
          </div>

          <Link href="/achievements">
            <button className="px-3 py-1.5 rounded-xl bg-[#FACC15]/15 border border-[#FACC15]/40 text-[#FACC15] text-xs font-semibold flex items-center gap-1 shadow-sm hover:bg-[#FACC15] hover:text-black transition-all">
              <Award className="w-3.5 h-3.5" /> Badges (25)
            </button>
          </Link>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Flow Progress Strip */}
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] text-xs">
          <div className="flex items-center gap-1.5 text-[#A0AEC0]">
            <Link href="/customization" className="hover:text-white">22. Studio</Link>
            <span>➔</span>
            <span className="text-[#2F69FF] font-bold">24. Level Center</span>
          </div>

          <Link href="/achievements" className="text-[11px] font-bold text-[#FACC15] flex items-center gap-0.5 hover:underline">
            <span>Next: 25. Achievements</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Frame 24: Level Progress Hero Card */}
        <div className="p-5 rounded-3xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#1E293B] space-y-4 shadow-xl text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#2F69FF]/20 border border-[#2F69FF]/40 text-xs font-bold text-[#40A2FF]">
            <Crown className="w-3.5 h-3.5" /> LEVEL PROGRESSION
          </div>

          <div className="space-y-1">
            <h2 className="text-3xl font-black text-white font-mono tracking-tight">
              LEVEL {currentLevel}
            </h2>
            <p className="text-xs text-[#A0AEC0]">
              {xpNeeded} XP needed to reach <strong>Level 19</strong>
            </p>
          </div>

          {/* Progress Bar with Exact Satoshi Styling */}
          <div className="space-y-1.5">
            <div className="w-full h-3 rounded-full bg-[#080C14] overflow-hidden border border-[#1E293B] p-0.5">
              <div
                className="h-full bg-gradient-to-r from-[#2F69FF] via-[#40A2FF] to-[#FACC15] rounded-full transition-all duration-500 shadow-sm"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-[#A0AEC0]">
              <span>{currentXP.toLocaleString()} XP</span>
              <span className="text-white font-bold">{nextLevelXP.toLocaleString()} XP</span>
            </div>
          </div>
        </div>

        {/* Achievements Banner linking to Frame 25 */}
        <div 
          onClick={() => router.push('/achievements')}
          className="p-3.5 rounded-2xl bg-gradient-to-r from-[#131C31] via-[#0E1424] to-[#131C31] border border-[#FACC15]/40 flex items-center justify-between cursor-pointer hover:border-[#FACC15] transition-colors shadow-sm"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FACC15]/10 border border-[#FACC15]/30 flex items-center justify-center text-lg">
              🏆
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h4 className="text-xs font-bold text-white">Milestone Achievements</h4>
                <span className="w-2 h-2 rounded-full bg-[#FACC15] animate-ping" />
              </div>
              <p className="text-[10px] text-[#A0AEC0]">Claim rewards & level up faster</p>
            </div>
          </div>

          <div className="flex items-center gap-1 text-xs font-bold text-[#FACC15]">
            <span>View (Frame 25)</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>

        {/* Level Perks Timeline (Frame 24) */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold text-[#A0AEC0] uppercase tracking-wider">
            Tier Privileges & Perks
          </h3>

          <div className="space-y-2">
            {levelPerks.map((p) => {
              const isUnlocked = p.status === 'unlocked' || p.status === 'current';
              const isCurrent = p.status === 'current';
              return (
                <div
                  key={p.level}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition-colors ${
                    isCurrent 
                      ? 'bg-[#131C31] border-[#2F69FF] shadow-sm' 
                      : isUnlocked
                      ? 'bg-[#0E1424] border-[#1E293B]'
                      : 'bg-[#080C14]/60 border-[#1E293B]/40 opacity-70'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black ${
                      isCurrent 
                        ? 'bg-[#2F69FF] text-white' 
                        : isUnlocked
                        ? 'bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/40'
                        : 'bg-[#131C31] text-[#6B7280]'
                    }`}>
                      L{p.level}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-bold text-white">{p.title}</h4>
                        {isCurrent && (
                          <span className="text-[9px] font-bold text-[#2F69FF] bg-[#2F69FF]/20 px-1.5 py-0.5 rounded">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#A0AEC0]">{p.desc}</p>
                    </div>
                  </div>

                  <div className="flex-shrink-0">
                    {isUnlocked ? (
                      <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                    ) : (
                      <Lock className="w-4 h-4 text-[#6B7280]" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* How to Earn XP Section */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold text-[#A0AEC0] uppercase tracking-wider">
            Ways to Earn XP
          </h3>

          <div className="space-y-2">
            {earnXPTasks.map((t, idx) => (
              <div
                key={idx}
                onClick={t.action}
                className="p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] hover:border-[#2F69FF]/50 transition-all flex items-center justify-between cursor-pointer shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#FACC15]/10 border border-[#FACC15]/30 flex items-center justify-center text-[#FACC15]">
                    <Zap className="w-4 h-4 fill-[#FACC15]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">{t.title}</h4>
                    <p className="text-[10px] text-[#6B7280]">{t.desc}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#FACC15]">{t.xp}</span>
                  <ChevronRight className="w-4 h-4 text-[#A0AEC0]" />
                </div>
              </div>
            ))}
          </div>
        </div>

      </main>

      {/* Frame 24: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
