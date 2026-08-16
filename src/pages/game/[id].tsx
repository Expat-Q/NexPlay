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
import { getCustomOnboardingUsername } from '@/utils/user';

export default function GameDetailsPage() {
  const router = useRouter();
  const { id } = router.query;
  const { address } = useAccount();
  const { user: privyUser } = useUser();

  const [activeTab, setActiveTab] = useState<string>('Ranked');
  const [mounted, setMounted] = useState<boolean>(false);
  const [liveUser, setLiveUser] = useState<any>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!address || !mounted) return;
    const customUsername = getCustomOnboardingUsername() || privyUser?.farcaster?.username || privyUser?.twitter?.username || `player_${address.slice(2, 8)}`;
    const avatarUrl = privyUser?.farcaster?.pfp || privyUser?.twitter?.profilePictureUrl || '/images/chess_3d.jpg';

    api.auth.verifyWallet(address, 84532, customUsername, avatarUrl)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch(console.warn);
  }, [address, privyUser, mounted]);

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
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | {game.title} Details</title>
      </Head>

      {/* Frame 05: Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/game')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base font-bold text-white tracking-wide uppercase">
              {game.title}
            </h1>
          </div>
          <button
            onClick={() => {}}
            className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Frame 05: Top Stats Banner with 3D Artwork Background */}
        <div className="relative rounded-2xl bg-[#0E1424] border border-[#1E293B] p-4 overflow-hidden shadow-sm">
          {/* 3D background image */}
          <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-25 pointer-events-none overflow-hidden">
            <img
              src={game.image}
              alt={game.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0E1424] via-transparent to-transparent" />
          </div>

          <div className="relative z-10 space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] text-[#A0AEC0] uppercase tracking-wider block">
                  Global Rating
                </span>
                <span className="text-xl font-bold text-white font-mono">
                  {game.rating}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-[#A0AEC0] uppercase tracking-wider block">
                  Global Rank
                </span>
                <span className="text-xl font-bold text-[#FACC15] font-mono">
                  {game.rank}
                </span>
              </div>
            </div>

            <div className="pt-2 border-t border-[#1E293B]/70 grid grid-cols-2 gap-4">
              <div>
                <span className="text-[10px] text-[#6B7280] uppercase tracking-wider block">
                  Wins
                </span>
                <span className="text-sm font-bold text-white">
                  {game.wins}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-[#6B7280] uppercase tracking-wider block">
                  Win Rate
                </span>
                <span className="text-sm font-bold text-[#22C55E]">
                  {game.winRate}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Frame 05: Segmented Mode Tabs (Ranked, Casual, Practice) */}
        <div className="flex items-center p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1">
          {['Ranked', 'Casual', 'Practice'].map((tab) => {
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

        {/* Frame 05: Recent Matches Section */}
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Recent Matches</h3>
            <span className="text-xs text-[#A0AEC0] font-medium">{game.recentMatches.length}</span>
          </div>

          <div className="space-y-2">
            {game.recentMatches.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#0E1424] border border-[#1E293B] text-center text-xs text-[#A0AEC0]">
                No match history yet — play your first 1v1!
              </div>
            ) : (
              game.recentMatches.map((match) => (
                <div
                  key={match.id}
                  className="p-3 rounded-xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between"
                >
                  {/* Player info */}
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-xs font-bold text-white">
                      {match.avatar}
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-white">@{match.opponent}</h5>
                      <span className="text-[10px] text-[#6B7280]">{game.title} • {match.time}</span>
                    </div>
                  </div>

                  {/* Rating delta badge */}
                  <div className="text-right">
                    <span className={`text-xs font-bold ${
                      match.result === 'win' ? 'text-[#22C55E]' : 'text-[#EF4444]'
                    }`}>
                      {match.delta}
                    </span>
                    <span className="text-[10px] text-[#6B7280] block">Rating</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Primary [Play Now] Action CTA Button */}
        <div className="pt-2">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleStartMatch}
          >
            Play Now • {activeTab.toUpperCase()}
          </Button>
        </div>

      </main>

      {/* Frame 05: Bottom Navigation Bar */}
      <BottomNav />

    </div>
  );
}
