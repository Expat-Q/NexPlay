import React, { useState, useEffect } from 'react';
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
  Award,
  Layers,
  MapPin
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { NETWORK_CHAIN_ID } from '@/lib/env';
import { 
  resolveAppUsername, 
  getCustomOnboardingUsername, 
  resolveAppAvatar, 
  calculateLevelFromXP, 
  resolveUserTotalXP 
} from '@/utils/user';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import toast from 'react-hot-toast';

export default function LevelCenterPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const [liveUser, setLiveUser] = useState<any>(null);
  const [activeView, setActiveView] = useState<'map' | 'perks'>('map');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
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

  const userTotalXp = resolveUserTotalXP({ liveUser });
  const { 
    level: currentLevel, 
    progressPercent, 
    currentLevelXP: xpInCurrentLevel, 
    levelXpNeeded: nextLevelXP, 
    totalLifetimeXP 
  } = calculateLevelFromXP(userTotalXp);
  const xpNeeded = Math.max(0, nextLevelXP - xpInCurrentLevel);

  const levelPerks = [
    { 
      level: 1, 
      title: 'Rookie Tactician', 
      status: currentLevel >= 1 ? 'unlocked' : 'locked', 
      desc: 'Access to ranked Chess, Checkers, and Ludo 1v1 arenas' 
    },
    { 
      level: 3, 
      title: 'Unlock Tournament Arena', 
      status: currentLevel >= 3 ? 'unlocked' : (currentLevel === 2 ? 'current' : 'locked'), 
      desc: 'Entry to all official Base tournament elimination cups' 
    },
    { 
      level: 5, 
      title: '5% Tournament Fee Discount', 
      status: currentLevel >= 5 ? 'unlocked' : (currentLevel === 4 ? 'current' : 'locked'), 
      desc: 'Reduced entry fees on high-stakes prize pools' 
    },
    { 
      level: 10, 
      title: 'Silver Badge & Animated Loadout', 
      status: currentLevel >= 10 ? 'unlocked' : (currentLevel === 9 ? 'current' : 'locked'), 
      desc: 'Equip exclusive silver frames and piece themes in matches' 
    },
    { 
      level: 15, 
      title: 'Gold Avatar Aura & 1.3x XP Boost', 
      status: currentLevel >= 15 ? 'unlocked' : (currentLevel === 14 ? 'current' : 'locked'), 
      desc: 'Golden particle border in live match HUDs' 
    },
    { 
      level: 20, 
      title: 'Grandmaster Champion Podium', 
      status: currentLevel >= 20 ? 'unlocked' : 'locked', 
      desc: 'Verified Hall of Fame profile badge and tournament host privileges' 
    },
  ];

  const earnXPTasks = [
    { title: 'Win Ranked 1v1 Match', xp: '+100 XP', desc: 'Play Chess, Ludo, or Checkers', action: () => router.push('/game') },
    { title: 'Daily Check-in Streak', xp: '+50 XP', desc: 'Claim your daily login bonus', action: () => router.push('/') },
    { title: 'Win Tournament Match', xp: '+250 XP', desc: 'Climb the elimination bracket', action: () => router.push('/tournaments') },
  ];

  // Generate 33 numbered level pucks (from reference mockup)
  const totalStages = 33;
  const stageNumbers = Array.from({ length: totalStages }, (_, i) => i + 1);

  const handlePuckClick = (lvl: number) => {
    playSound('button');
    if (lvl < currentLevel) {
      toast.success(`Level ${lvl} Completed! Mastered tier benefits active.`, { icon: '⭐' });
    } else if (lvl === currentLevel) {
      toast(`Level ${lvl} Active! Need ${xpNeeded} XP to reach Level ${lvl + 1}.`, { icon: '🎯' });
    } else {
      toast(`Level ${lvl} Locked. Reach Level ${lvl} to unlock next rewards.`, { icon: '🔒' });
    }
  };

  return (
    <div className={`min-h-screen pb-24 font-sans selection:bg-[#2F69FF]/30 select-none ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>NexPlay | Levels & Road Map</title>
      </Head>

      {/* Top Bar (Matching Mockup with Levels Pill & Back Sprite) */}
      <header className={`sticky top-0 z-40 backdrop-blur-md px-4 py-3 select-none ${
        isLush ? 'bg-[#74B816]/90 border-b border-[#86EFAC]' : 'bg-[#080C14]/90 border-b border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto flex items-center justify-between">
          <button
            onClick={() => {
              playSound('button');
              router.push('/');
            }}
            className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90"
          >
            <img 
              src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} 
              alt="Back" 
              className="w-full h-full object-contain filter drop-shadow" 
            />
          </button>

          {/* Central Orange Levels Pill Capsule */}
          <div className="game-pill-btn game-pill-orange px-6 py-1.5 text-base tracking-wider shadow-lg">
            LEVELS
          </div>

          <div className="flex items-center gap-2">
            <Link href="/achievements">
              <button 
                onClick={() => playSound('button')}
                className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90"
              >
                <img 
                  src={isLush ? "/assets/cartoon_ui/green/trophy.png" : "/assets/cartoon_ui/blue/trophy.png"} 
                  alt="Badges" 
                  className="w-full h-full object-contain filter drop-shadow" 
                />
              </button>
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* View Switcher Tabs (Road Map vs Perks List) */}
        <div className={`flex items-center p-1 rounded-2xl border gap-1 ${
          isLush ? 'bg-white/80 border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
        }`}>
          <button
            onClick={() => {
              playSound('button');
              setActiveView('map');
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-game transition-all text-center flex items-center justify-center gap-1.5 ${
              activeView === 'map'
                ? isLush ? 'game-pill-btn game-pill-green text-white shadow-sm' : 'bg-[#2563EB] text-white shadow-sm'
                : isLush ? 'text-[#166534] hover:text-black' : 'text-[#A0AEC0] hover:text-white'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" /> Stage Map
          </button>

          <button
            onClick={() => {
              playSound('button');
              setActiveView('perks');
            }}
            className={`flex-1 py-2 rounded-xl text-xs font-game transition-all text-center flex items-center justify-center gap-1.5 ${
              activeView === 'perks'
                ? isLush ? 'game-pill-btn game-pill-blue text-white shadow-sm' : 'bg-[#2563EB] text-white shadow-sm'
                : isLush ? 'text-[#166534] hover:text-black' : 'text-[#A0AEC0] hover:text-white'
            }`}
          >
            <Crown className="w-3.5 h-3.5" /> Tier Perks
          </button>
        </div>

        {/* Level Progress Hero Capsule (Matching Mockup Top Bar) */}
        <div className="theme-card-hero p-5 space-y-3 shadow-xl text-center">
          <div className="flex items-center justify-between">
            <span className={`text-xs font-game uppercase tracking-wider ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
              Current Tier
            </span>
            <span className="game-pill-btn game-pill-green px-3 py-0.5 text-xs">
              STAGE {currentLevel}
            </span>
          </div>

          <div className="space-y-1">
            <h2 className="text-3xl font-game tracking-tight">
              LEVEL {currentLevel}
            </h2>
            <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#A0AEC0]'}`}>
              {xpNeeded} XP needed to advance to <strong>Level {currentLevel + 1}</strong>
            </p>
          </div>

          {/* Progress Capsule with Star Icon */}
          <div className="space-y-1.5 pt-1">
            <div className={`w-full h-4 rounded-full border p-0.5 overflow-hidden relative shadow-inner ${
              isLush ? 'bg-[#DCFCE7] border-[#86EFAC]' : 'bg-[#080C14] border-[#1E293B]'
            }`}>
              <div
                className={`h-full rounded-full transition-all duration-500 shadow-sm ${
                  isLush 
                    ? 'bg-gradient-to-r from-[#86EFAC] via-[#22C55E] to-[#15803D]' 
                    : 'bg-gradient-to-r from-[#2F69FF] via-[#40A2FF] to-[#FACC15]'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[9px] font-game text-white drop-shadow font-mono">
                {xpInCurrentLevel} / {nextLevelXP} XP ({Math.round(progressPercent)}%)
              </span>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* VIEW 1: NUMBERED LEVEL PUCKS GRID (From Reference Mockup) */}
        {/* ======================================================== */}
        {activeView === 'map' && (
          <div className={`p-5 rounded-3xl border shadow-xl ${
            isLush ? 'bg-white/95 border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
          }`}>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3.5 place-items-center">
              {stageNumbers.map((lvl) => {
                const isCompleted = lvl < currentLevel;
                const isCurrent = lvl === currentLevel;
                const isLocked = lvl > currentLevel;

                let puckClass = 'level-puck-locked';
                if (isCurrent) puckClass = 'level-puck-current animate-pulse';
                else if (isCompleted) puckClass = 'level-puck-active-blue';

                return (
                  <button
                    key={lvl}
                    onClick={() => handlePuckClick(lvl)}
                    className={`${puckClass} transition-all transform active:scale-90 hover:scale-105 cursor-pointer relative group`}
                    title={`Stage ${lvl}`}
                  >
                    <span>{lvl}</span>
                    {isCurrent && (
                      <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[#FACC15] border border-white shadow-sm flex items-center justify-center text-[7px] text-black">
                        ⭐
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 2: TIER PERKS & HOW TO EARN XP                      */}
        {/* ======================================================== */}
        {activeView === 'perks' && (
          <div className="space-y-4">
            {/* How to Earn XP */}
            <div className="space-y-2">
              <h3 className={`text-xs font-game uppercase tracking-wider px-1 flex items-center gap-1.5 ${
                isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'
              }`}>
                <Zap className="w-3.5 h-3.5 text-[#FACC15]" /> How to Earn XP
              </h3>

              <div className="space-y-2">
                {earnXPTasks.map((task, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      playSound('button');
                      task.action();
                    }}
                    className={`p-3.5 rounded-3xl border flex items-center justify-between gap-3 transition-all cursor-pointer group shadow-sm ${
                      isLush 
                        ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E]' 
                        : 'bg-[#0E1424] border-[#1E293B] hover:border-[#2F69FF]/50'
                    }`}
                  >
                    <div>
                      <h4 className={`text-xs font-game uppercase transition-colors ${
                        isLush ? 'text-[#0F172A] group-hover:text-[#15803D]' : 'text-white group-hover:text-[#40A2FF]'
                      }`}>{task.title}</h4>
                      <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#A0AEC0]'}`}>{task.desc}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="game-pill-btn game-pill-green px-2.5 py-0.5 text-xs">
                        {task.xp}
                      </span>
                      <ChevronRight className="w-4 h-4 text-[#A0AEC0] group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Level Perks Unlocks */}
            <div className="space-y-2">
              <h3 className={`text-xs font-game uppercase tracking-wider px-1 flex items-center gap-1.5 ${
                isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'
              }`}>
                <Crown className="w-3.5 h-3.5 text-[#2F69FF]" /> Tier Privileges
              </h3>

              <div className="space-y-2">
                {levelPerks.map((perk, idx) => {
                  const isUnlocked = perk.status === 'unlocked';
                  const isCurrent = perk.status === 'current';

                  return (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-3xl border flex items-center justify-between gap-3 transition-all shadow-sm ${
                        isUnlocked
                          ? isLush ? 'bg-white border-[#86EFAC]' : 'bg-[#0E1424] border-[#22C55E]/40'
                          : isCurrent
                          ? isLush ? 'bg-[#F0FDF4] border-[#22C55E]' : 'bg-[#131C31] border-[#2F69FF]'
                          : isLush ? 'bg-white/60 border-[#E2E8F0] opacity-80' : 'bg-[#0E1424]/50 border-[#1E293B] opacity-75'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-2xl flex items-center justify-center font-game text-xs border flex-shrink-0 ${
                          isUnlocked
                            ? 'bg-[#22C55E] text-white border-white shadow-sm'
                            : isCurrent
                            ? 'bg-[#0284C7] text-white border-white shadow-sm'
                            : 'bg-[#CBD5E1] text-[#475569] border-[#94A3B8]'
                        }`}>
                          LV{perk.level}
                        </div>

                        <div>
                          <h4 className={`text-xs font-game uppercase ${isUnlocked || isCurrent ? (isLush ? 'text-[#0F172A]' : 'text-white') : 'text-[#64748B]'}`}>
                            {perk.title}
                          </h4>
                          <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#A0AEC0]'}`}>{perk.desc}</p>
                        </div>
                      </div>

                      <div className="flex-shrink-0">
                        {isUnlocked ? (
                          <span className="p-1.5 rounded-full bg-[#22C55E]/20 text-[#22C55E] flex items-center justify-center">
                            <CheckCircle2 className="w-4 h-4" />
                          </span>
                        ) : isCurrent ? (
                          <span className="game-pill-btn game-pill-orange px-2 py-0.5 text-[9px]">
                            ACTIVE
                          </span>
                        ) : (
                          <span className="p-1.5 rounded-full bg-[#1E293B]/20 text-[#64748B] flex items-center justify-center">
                            <Lock className="w-4 h-4" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

      </main>

      <BottomNav />
    </div>
  );
}
