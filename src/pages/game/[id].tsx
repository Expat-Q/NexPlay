import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  ArrowLeft, 
  Share2, 
  Trophy, 
  Swords, 
  TrendingUp, 
  Clock, 
  ShieldCheck,
  Zap,
  CheckCircle2,
  XCircle,
  Users
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { resolveEffectiveWalletAddress, resolveAppUsername, resolveAppAvatar } from '@/utils/user';

export interface GameInfo {
  title: string;
  category: string;
  image: string;
  rating: string;
  rank: string;
  wins: number;
  winRate: string;
  description: string;
  rules: string[];
  recentMatches: {
    id: number;
    opponent: string;
    avatar: string;
    result: 'win' | 'loss';
    delta: string;
    time: string;
  }[];
}

import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { NETWORK_CHAIN_ID } from '@/lib/env';
import { getCustomOnboardingUsername } from '@/utils/user';

export default function GameDetailsPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { id } = router.query;
  const { address } = useAccount();
  const { user: privyUser } = useUser();

  const [activeTab, setActiveTab] = useState<string>('Ranked');
  const [mounted, setMounted] = useState<boolean>(false);
  const [liveUser, setLiveUser] = useState<any>(null);

  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser, liveUser });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!effectiveAddress || !mounted) return;
    const customUsername = resolveAppUsername({ liveUser, privyUser, address: effectiveAddress });
    const avatarUrl = resolveAppAvatar({ liveUser, privyUser, address: effectiveAddress });

    api.auth.verifyWallet(effectiveAddress, NETWORK_CHAIN_ID, customUsername, avatarUrl)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch(console.warn);
  }, [effectiveAddress, mounted]);

  const userWins = liveUser?.profile?.wins || 0;
  const userLosses = liveUser?.profile?.losses || 0;
  const userTotalGames = userWins + userLosses;
  const userWinRate = userTotalGames > 0 ? `${Math.round((userWins / userTotalGames) * 100)}% (${userWins}/${userTotalGames})` : '0% (0/0)';
  const userRating = (liveUser?.profile?.elo || 1200).toLocaleString();
  const userRank = `#${liveUser?.profile?.rank || 1}`;

  const gamesData: Record<string, GameInfo> = {
    chess: {
      title: 'CHESS',
      category: '1v1 • Strategy',
      image: '/images/chess_3d.jpg',
      rating: userRating,
      rank: userRank,
      wins: userWins,
      winRate: userWinRate,
      description: 'The classic game of kings and masters on Base.',
      rules: ['Standard FIDE rules', 'Clock: 5m Rapid', 'Win by checkmate or time'],
      recentMatches: []
    },
    ludo: {
      title: 'LUDO',
      category: '4 Player • Board',
      image: '/images/ludo_3d.jpg',
      rating: userRating,
      rank: userRank,
      wins: userWins,
      winRate: userWinRate,
      description: 'High-speed 4-token race with capture multipliers.',
      rules: ['Roll 6 to launch', 'Safe zones protected', 'First home wins total pot'],
      recentMatches: []
    },
    checkers: {
      title: 'CHECKERS',
      category: '1v1 • Strategy',
      image: '/images/checkers_3d.jpg',
      rating: userRating,
      rank: userRank,
      wins: userWins,
      winRate: userWinRate,
      description: 'Classic draughts jumping and crowning mechanics.',
      rules: ['Diagonal captures mandatory', 'King moves multi-directional', 'Capture all pieces to win'],
      recentMatches: []
    },
    arcade: {
      title: 'ARCADE RETRO',
      category: 'Single / 1v1 • Rush',
      image: '/images/arcade_3d.jpg',
      rating: userRating,
      rank: userRank,
      wins: userWins,
      winRate: userWinRate,
      description: 'Retro illuminated neon arcade challenges with weekly tournaments.',
      rules: ['High-score multiplier rounds', 'Fast reaction time', 'Weekly USDC leaderboards'],
      recentMatches: []
    }
  };

  const gameKey = (typeof id === 'string' && gamesData[id]) ? id : 'chess';
  const game = gamesData[gameKey];

  const handleStartMatch = () => {
    if (activeTab.toLowerCase() === 'practice') {
      router.push(`/game/${gameKey}/play?mode=practice`);
    } else {
      router.push(`/game/${gameKey}/matchmaking?mode=${activeTab.toLowerCase()}`);
    }
  };

  return (
    <div className={`min-h-screen pb-24 font-sans selection:bg-[#2F69FF]/30 ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>NexPlay | {game.title} Details</title>
      </Head>

      {/* Top Bar */}
      <header className={`sticky top-0 z-40 px-4 py-3 select-none backdrop-blur-xl transition-colors ${
        isLush ? 'bg-[#74B816]/90 border-b border-[#86EFAC]' : 'bg-[#080E1C]/90 border-b border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                playSound('button');
                router.push('/').catch(() => {
                  window.location.href = '/';
                });
              }}
              className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90 touch-target cursor-pointer touch-manipulation relative z-30"
              title="Back to Home"
              aria-label="Back to Home"
            >
              <img src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} alt="Back" className="w-full h-full object-contain filter drop-shadow pointer-events-none select-none" />
            </button>
            <h1 className={`text-lg font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              {game.title}
            </h1>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                playSound('button');
                if (navigator.share) {
                  navigator.share({ title: `Play ${game.title} on Base`, url: window.location.href }).catch(() => {});
                }
              }}
              className="w-10 h-10 rounded-2xl bg-white/10 border border-white/20 hover:scale-105 active:scale-95 flex items-center justify-center transition-all p-1.5"
            >
              <img src="/assets/cartoon_ui/purple/forward.png" alt="Share" className="w-full h-full object-contain" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Top Stats Banner with 3D Artwork Background */}
        <div className="relative rounded-3xl bg-gradient-to-b from-[#0E1626] to-[#080E1C] border-t-2 border-t-[#38BDF8]/40 border-x border-b border-[#1E293B] p-4.5 overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.6)]">
          {/* 3D background image */}
          <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-25 pointer-events-none overflow-hidden">
            <img
              src={game.image}
              alt={game.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0E1626] via-transparent to-transparent" />
          </div>

          <div className="relative z-10 space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] font-game text-[#94A3B8] uppercase tracking-wider block">
                  Global Rating
                </span>
                <span className="text-2xl font-game text-white">
                  {game.rating} ELO
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-game text-[#94A3B8] uppercase tracking-wider block">
                  Global Rank
                </span>
                <span className="text-2xl font-game text-[#FACC15]">
                  {game.rank}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#1E293B] grid grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] font-game text-[#94A3B8] uppercase tracking-wider block">
                  Total Victories
                </span>
                <span className="text-sm font-game text-white">
                  {game.wins} Wins
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-game text-[#94A3B8] uppercase tracking-wider block">
                  Win Rate
                </span>
                <span className="text-sm font-game text-[#22C55E]">
                  {game.winRate}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Segmented Mode Tabs (Ranked, Casual, Practice) */}
        <div className="flex items-center p-1.5 rounded-2xl bg-[#080E1C] border border-[#1E293B] gap-1.5 shadow-inner">
          {['Ranked', 'Casual', 'Practice'].map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => {
                  playSound('button');
                  setActiveTab(tab);
                }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-game transition-all text-center uppercase tracking-wider touch-target ${
                  isActive
                    ? 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t border-t-[#93C5FD] shadow-[0_2px_8px_rgba(37,99,235,0.6)]'
                    : 'text-[#94A3B8] hover:text-white hover:bg-[#0E1626]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Game Rules / Description */}
        <div className="p-4 rounded-3xl bg-[#0E1626] border border-[#1E293B] space-y-2">
          <h4 className="text-xs font-game text-[#38BDF8] uppercase tracking-wider">
            Match Format & Rules
          </h4>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            {game.description}
          </p>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {game.rules.map((r, i) => (
              <span key={i} className="px-2.5 py-1 rounded-lg bg-[#080E1C] border border-[#1E293B] text-[10px] font-medium text-white flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
                {r}
              </span>
            ))}
          </div>
        </div>

        {/* Primary [Play Now] Action CTA Button */}
        <div className="pt-2">
          <Button
            variant="game-green"
            size="xl"
            fullWidth
            onClick={handleStartMatch}
            icon={<img src="/assets/cartoon_ui/blue/play.png" alt="Play" className="w-6 h-6 object-contain drop-shadow" />}
          >
            PLAY NOW • {activeTab.toUpperCase()}
          </Button>
        </div>

      </main>

      {/* Frame 05: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}

export async function getStaticPaths() {
  return {
    paths: [
      { params: { id: 'chess' } },
      { params: { id: 'checkers' } },
      { params: { id: 'ludo' } },
    ],
    fallback: false,
  };
}

export async function getStaticProps() {
  return {
    props: {},
  };
}
