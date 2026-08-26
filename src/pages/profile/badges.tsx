import React, { useState, useEffect } from 'react';
import { NETWORK_NAME } from '@/lib/env';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Award, 
  Trophy, 
  CheckCircle2, 
  Lock, 
  Sparkles, 
  Crown, 
  Flame, 
  Zap,
  X
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { useAccount } from 'wagmi';
import { api } from '@/lib/api';
import { useTheme } from '@/providers/ThemeProvider';

export interface BadgeItem {
  id: string;
  title: string;
  desc: string;
  category: string;
  unlocked: boolean;
  icon: string;
  glowColor: string;
  unlockedDate?: string;
  rarity: string;
}

export default function BadgesRoomPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const [selectedBadge, setSelectedBadge] = useState<BadgeItem | null>(null);
  const [liveUser, setLiveUser] = useState<any>(null);

  useEffect(() => {
    if (!address) return;
    api.auth.verifyWallet(address)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch(console.warn);
  }, [address]);

  const userElo = liveUser?.profile?.elo || 1200;
  const userWins = liveUser?.profile?.wins || 0;
  const userStreak = liveUser?.profile?.longestStreak || liveUser?.profile?.currentStreak || 0;
  const userTournamentsWon = liveUser?.profile?.tournamentsWon || 0;

  const badges: BadgeItem[] = [
    {
      id: 'grandmaster',
      title: 'Grandmaster Elite',
      desc: 'Achieve 1,200+ Elo rating in ranked competitive play',
      category: 'Skill',
      unlocked: userElo >= 1200,
      icon: '👑',
      glowColor: '#FACC15',
      unlockedDate: userElo >= 1200 ? 'Active' : undefined,
      rarity: 'Legendary (Top 3%)',
    },
    {
      id: 'tourney-titan',
      title: 'Tournament Titan',
      desc: 'Win 1st place in an official Base Community Cup',
      category: 'Tournament',
      unlocked: userTournamentsWon >= 1,
      icon: '🏆',
      glowColor: '#2F69FF',
      unlockedDate: userTournamentsWon >= 1 ? 'Unlocked' : undefined,
      rarity: 'Mythic (Top 1%)',
    },
    {
      id: 'speed-demon',
      title: 'Tactical Champion',
      desc: 'Win 10 or more competitive match victories',
      category: 'Tactics',
      unlocked: userWins >= 10,
      icon: '⚡',
      glowColor: '#40A2FF',
      unlockedDate: userWins >= 10 ? 'Unlocked' : undefined,
      rarity: 'Epic (Top 8%)',
    },
    {
      id: 'realm-pioneer',
      title: 'Base Pioneer',
      desc: `Connect a verified Web3 wallet on ${NETWORK_NAME}`,
      category: 'Community',
      unlocked: !!address,
      icon: '🛡️',
      glowColor: '#22C55E',
      unlockedDate: address ? 'Connected' : undefined,
      rarity: 'Rare (Pioneer)',
    },
    {
      id: 'streak-14',
      title: 'Streak Master',
      desc: 'Achieve a 7+ day consecutive login check-in streak',
      category: 'Loyalty',
      unlocked: userStreak >= 7,
      icon: '🔥',
      glowColor: '#FB923C',
      unlockedDate: userStreak >= 7 ? 'Unlocked' : undefined,
      rarity: 'Epic',
    },
    {
      id: 'whale-tactician',
      title: 'First Blood',
      desc: 'Win your first competitive or practice match',
      category: 'Earnings',
      unlocked: userWins >= 1,
      icon: '💎',
      glowColor: '#8A43FF',
      unlockedDate: userWins >= 1 ? 'Unlocked' : undefined,
      rarity: 'Common',
    },
  ];

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <div className={`min-h-screen pb-24 font-sans selection:bg-[#2F69FF]/30 ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>Base Sport Fantasy | Badges & Achievements</title>
      </Head>

      {/* Top Bar */}
      <header className={`sticky top-0 z-40 px-4 py-3 select-none backdrop-blur-md transition-colors ${
        isLush ? 'bg-[#74B816]/90 border-b border-[#86EFAC]' : 'bg-[#080C14]/90 border-b border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/profile')}
              className={`p-2 rounded-xl border transition-colors ${
                isLush ? 'bg-white/10 border-white/20 text-[#0F172A] hover:bg-white/20' : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0] hover:text-white'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className={`text-base font-bold tracking-wide uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              BADGES & TROPHIES
            </h1>
          </div>

          <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
            isLush ? 'bg-white/20 border-white/30 text-[#0F172A]' : 'bg-[#131C31] border-[#1E293B] text-[#FACC15]'
          }`}>
            <Award className="w-3.5 h-3.5" />
            <span>{unlockedCount}/{badges.length}</span>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Hero Banner */}
        <div className={`p-4 rounded-2xl border text-center space-y-2 ${
          isLush 
            ? 'bg-white/95 border-2 border-[#BBF7D0] shadow-sm text-[#0F172A]' 
            : 'bg-gradient-to-r from-[#0E1424] via-[#131C31] to-[#0E1424] border border-[#1E293B] text-white'
        }`}>
          <span className={`text-xs font-bold uppercase tracking-wider block ${
            isLush ? 'text-[#15803D]' : 'text-[#FACC15]'
          }`}>
            Achievements Hall
          </span>
          <h2 className={`text-xl font-black ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Your Onchain Accomplishments</h2>
          <p className={`text-xs max-w-xs mx-auto ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
            Badges grant multiplier bonuses, special cosmetics, and leaderboard flair.
          </p>
        </div>

        {/* Badges Grid (2 Columns) */}
        <div className="grid grid-cols-2 gap-3">
          {badges.map((b) => (
            <div
              key={b.id}
              onClick={() => setSelectedBadge(b)}
              className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between space-y-2 relative overflow-hidden ${
                b.unlocked
                  ? isLush
                    ? 'bg-white/95 border-2 border-[#86EFAC] shadow-sm text-[#0F172A] hover:border-[#22C55E]'
                    : 'bg-[#0E1424] border-[#1E293B] hover:border-[#6B5BFF] shadow-sm text-white'
                  : isLush
                    ? 'bg-[#F0FDF4]/60 border border-[#BBF7D0] opacity-50 grayscale hover:opacity-70 text-[#166534]'
                    : 'bg-[#080C14] border-[#1E293B]/40 opacity-50 grayscale hover:opacity-70 text-white'
              }`}
            >
              <div className="flex items-start justify-between">
                <div 
                  className="w-10 h-10 rounded-2xl flex items-center justify-center text-xl shadow-inner"
                  style={{
                    backgroundColor: b.unlocked ? `${b.glowColor}20` : (isLush ? '#DCFCE7' : '#131C31'),
                    border: `1px solid ${b.unlocked ? b.glowColor : (isLush ? '#86EFAC' : '#1E293B')}`,
                  }}
                >
                  {b.icon}
                </div>

                {b.unlocked ? (
                  <span className="text-[10px] font-bold text-[#22C55E] bg-[#22C55E]/10 px-1.5 py-0.5 rounded border border-[#22C55E]/30">
                    Unlocked
                  </span>
                ) : (
                  <Lock className={`w-3.5 h-3.5 ${isLush ? 'text-[#94A3B8]' : 'text-[#6B7280]'}`} />
                )}
              </div>

              <div>
                <h4 className={`text-xs font-bold truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{b.title}</h4>
                <p className={`text-[10px] line-clamp-2 mt-0.5 leading-tight ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>{b.desc}</p>
              </div>

              <div className={`pt-1 border-t flex items-center justify-between text-[9px] ${
                isLush ? 'border-[#BBF7D0] text-[#166534]' : 'border-[#1E293B]/40 text-[#6B7280]'
              }`}>
                <span>{b.category}</span>
                <span className={`font-mono ${isLush ? 'text-[#0F172A]' : 'text-[#A0AEC0]'}`}>{b.rarity.split(' ')[0]}</span>
              </div>
            </div>
          ))}
        </div>

      </main>

      {/* Selected Badge Modal */}
      {selectedBadge && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-6 space-y-4 shadow-2xl relative ${
            isLush ? 'bg-white border-2 border-[#86EFAC] text-[#0F172A]' : 'bg-[#0E1424] border border-[#1E293B] text-white'
          }`}>
            <button
              onClick={() => setSelectedBadge(null)}
              className="absolute top-4 right-4 w-7 h-7 flex items-center justify-center hover:scale-110 active:scale-90 transition-transform"
            >
              <img src="/assets/cartoon_ui/red/close.png" alt="Close" className="w-5 h-5 object-contain filter drop-shadow" />
            </button>

            <div className="text-center space-y-3 pt-2">
              <div 
                className="w-20 h-20 mx-auto rounded-3xl flex items-center justify-center text-4xl shadow-2xl"
                style={{
                  backgroundColor: `${selectedBadge.glowColor}25`,
                  border: `2px solid ${selectedBadge.glowColor}`,
                }}
              >
                {selectedBadge.icon}
              </div>

              <div>
                <span className={`text-[10px] font-bold uppercase tracking-wider block ${
                  isLush ? 'text-[#15803D]' : 'text-[#FACC15]'
                }`}>
                  {selectedBadge.category} • {selectedBadge.rarity}
                </span>
                <h3 className={`text-lg font-black ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{selectedBadge.title}</h3>
                <p className={`text-xs mt-1 ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>{selectedBadge.desc}</p>
              </div>

              <div className={`p-3 rounded-xl border text-xs ${
                isLush ? 'bg-[#F0FDF4] border-[#86EFAC]' : 'bg-[#080C14] border-[#1E293B]'
              }`}>
                <span className={`block text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#6B7280]'}`}>Status:</span>
                <span className={`font-bold ${selectedBadge.unlocked ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                  {selectedBadge.unlocked ? 'Unlocked & Active on Profile' : 'Locked (Complete requirement to unlock)'}
                </span>
              </div>

              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => setSelectedBadge(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Nav */}
      <BottomNav />
    </div>
  );
}
