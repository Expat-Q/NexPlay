import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Crown, 
  Sparkles, 
  Clock, 
  Info, 
  Users, 
  Flame, 
  ShieldCheck, 
  ArrowLeft, 
  Swords, 
  X, 
  ExternalLink,
  ChevronRight,
  Gift
} from 'lucide-react';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { BottomNav } from '@/components/ui/Navigation';
import GameCloseButton from '@/components/ui/GameCloseButton';
import { playSound } from '@/utils/sound';
import { resolveAppUsername, resolveAppAvatar } from '@/utils/user';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import toast from 'react-hot-toast';

export interface LeaderboardPlayerItem {
  rank: number;
  address: string;
  username: string;
  avatar: string;
  level: number;
  score: number;
  winRate: string;
  wins: number;
  losses: number;
  games: number;
  nftProject?: string;
  nftBadge?: string;
  country?: string;
  isCurrentUser?: boolean;
}

export interface NFTGuildItem {
  rank: number;
  id: string;
  name: string;
  symbol: string;
  logo: string;
  membersCount: number;
  totalScore: number;
  winRate: string;
  prizePoolShare: string;
  floorPrice: string;
  topPlayer: string;
}

export default function LeaderboardPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = useUser();

  const [timeframe, setTimeframe] = useState<'current' | 'last_week' | 'all_time'>('current');
  const [selectedGame, setSelectedGame] = useState<'ALL' | 'CHESS' | 'CHECKERS' | 'LUDO'>('ALL');
  
  const [playersList, setPlayersList] = useState<LeaderboardPlayerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [liveUser, setLiveUser] = useState<any>(null);

  // Modals
  const [isRewardModalOpen, setIsRewardModalOpen] = useState(false);
  const [selectedPlayerForDetails, setSelectedPlayerForDetails] = useState<LeaderboardPlayerItem | null>(null);

  useEffect(() => {
    if (!address) return;
    api.auth.verifyWallet(address)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch(console.warn);
  }, [address]);

  // Instant Cache Hydration: Render immediately from localStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(`nexplay_cached_leaderboard_${selectedGame}_${timeframe}`);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setPlayersList(parsed);
            setLoading(false);
          }
        }
      } catch (e) {}
    }
  }, [selectedGame, timeframe]);

  // Live Leaderboard Data Fetching from /api/leaderboard
  useEffect(() => {
    let mounted = true;

    const params = new URLSearchParams({
      type: 'players',
      timeframe,
      game: selectedGame,
      wallet: address || '',
      limit: '50',
      offset: '0',
    });

    fetch(`/api/leaderboard?${params.toString()}`)
      .then(r => r.json())
      .then((data) => {
        if (!mounted) return;
        const list = Array.isArray(data.players) ? data.players : (Array.isArray(data.leaderboard) ? data.leaderboard : []);
        if (list.length > 0) {
          setPlayersList(list);
          setHasMore(Boolean(data.hasMore));
          if (typeof window !== 'undefined') {
            try {
              localStorage.setItem(`nexplay_cached_leaderboard_${selectedGame}_${timeframe}`, JSON.stringify(list));
            } catch (e) {}
          }
        } else {
          setPlayersList([]);
          setHasMore(false);
        }
        if (data.currentUser) {
          setLiveUser((prev: any) => ({
            ...prev,
            ...data.currentUser,
          }));
        }
      })
      .catch((err) => {
        console.warn('Leaderboard fetch notice:', err);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [timeframe, selectedGame, address]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    playSound('button');
    try {
      const params = new URLSearchParams({
        type: 'players',
        timeframe,
        game: selectedGame,
        wallet: address || '',
        limit: '50',
        offset: String(playersList.length),
      });

      const res = await fetch(`/api/leaderboard?${params.toString()}`).then(r => r.json());
      const newItems = Array.isArray(res.players) ? res.players : (Array.isArray(res.leaderboard) ? res.leaderboard : []);
      if (newItems.length > 0) {
        setPlayersList(prev => {
          const existingAddrs = new Set(prev.map(p => p.address.toLowerCase()));
          const deduped = newItems.filter((p: any) => !existingAddrs.has(p.address.toLowerCase()));
          return [...prev, ...deduped];
        });
      }
      setHasMore(Boolean(res.hasMore));
    } catch (e) {
      console.warn('Failed to load more leaderboard items:', e);
    } finally {
      setLoadingMore(false);
    }
  };

  // Current Logged-in User Data
  const playerName = resolveAppUsername({ liveUser, privyUser, address, fallback: 'You' });
  const playerAvatar = resolveAppAvatar({ liveUser, privyUser, address });
  const userRankIndex = playersList.findIndex(p => p.isCurrentUser);
  const matchedPlayer = userRankIndex >= 0 ? playersList[userRankIndex] : null;
  const currentUserRank = matchedPlayer?.rank || (userRankIndex >= 0 ? userRankIndex + 1 : (liveUser?.profile?.rank || liveUser?.rank || 1));
  const currentUserScore = matchedPlayer?.score ?? liveUser?.score ?? liveUser?.rating ?? liveUser?.profile?.elo ?? 1200;
  const currentUserLevel = matchedPlayer?.level || liveUser?.profile?.level || liveUser?.level || 1;
  const realWins = Number(matchedPlayer?.wins ?? liveUser?.wins ?? liveUser?.profile?.wins ?? liveUser?.stats?.wins ?? 0);
  const realLosses = Number(matchedPlayer?.losses ?? liveUser?.losses ?? liveUser?.profile?.losses ?? liveUser?.stats?.losses ?? 0);
  const realGames = Number(matchedPlayer?.games ?? (realWins + realLosses));
  const realWinRate = matchedPlayer?.winRate ?? (realGames > 0 ? `${Math.round((realWins / realGames) * 100)}%` : '0%');
  const realNftProject = matchedPlayer?.nftProject || liveUser?.profile?.nftGuild || liveUser?.profile?.nftProject || undefined;
  const realNftBadge = matchedPlayer?.nftBadge || liveUser?.profile?.nftBadge || (realNftProject ? '🔵' : undefined);

  const currentUserItem: LeaderboardPlayerItem = {
    rank: currentUserRank,
    address: address || '0x...',
    username: playerName,
    avatar: playerAvatar,
    level: currentUserLevel,
    score: currentUserScore,
    winRate: realWinRate,
    wins: realWins,
    losses: realLosses,
    games: realGames,
    nftProject: realNftProject,
    nftBadge: realNftBadge,
    isCurrentUser: true,
  };

  return (
    <div className={`h-full min-h-0 md:min-h-screen pt-1 sm:pt-safe-top px-2 sm:px-3 relative overflow-hidden font-sans selection:bg-[#2F69FF]/30 flex flex-col flex-1 ${
      isLush ? 'text-[#0F172A]' : 'bg-[#070D1B] text-white'
    }`}>
      <Head>
        <title>NexPlay | Arena Leaderboard</title>
      </Head>

      {/* Top Ambient Glow Background */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[340px] bg-gradient-to-b from-[#1E3A8A]/30 via-[#1E1B4B]/20 to-transparent rounded-full blur-[120px] pointer-events-none" />
      )}

      <main className="max-w-md md:max-w-5xl lg:max-w-6xl mx-auto px-2 sm:px-6 lg:px-8 pt-1 sm:pt-safe-top md:pt-6 space-y-3 md:space-y-6 flex-1 h-full min-h-0 flex flex-col w-full">
        
        {/* ======================================================== */}
        {/* 1. TOP HEADER BAR WITH BRAND & CARTOON SPRITES           */}
        {/* ======================================================== */}
        <div className="flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="md:hidden">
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
            </div>
            <div>
              <h1 className={`text-base font-game uppercase tracking-wide flex items-center gap-1.5 ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                GLOBAL LEADERBOARDS
              </h1>
              <p className={`text-[10px] font-game ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                Real-time ELO & $NEX Rankings
              </p>
            </div>
          </div>

          {/* Right: 3D Trophy Reward Button */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                playSound('button');
                setIsRewardModalOpen(true);
              }}
              className="w-10 h-10 rounded-2xl bg-gradient-to-b from-[#FACC15] to-[#D97706] text-[#78350F] border-t-2 border-t-[#FEF08A] border-x border-[#B45309] shadow-[0_3px_0_#78350F] active:translate-y-0.5 active:shadow-none flex items-center justify-center transition-all p-1.5 touch-target"
              title="Season Rewards"
            >
              <Trophy className="w-5 h-5 text-[#78350F]" />
            </button>
          </div>
        </div>

        {/* 2. TIMEFRAME TABS (Current / Last Week / All-Time) */}
        <div className={`relative flex items-center p-1.5 rounded-2xl border shadow-inner gap-1 ${
          isLush ? 'bg-white/90 border-[#BBF7D0]' : 'bg-[#080E1C] border-[#1E293B]'
        }`}>
          {[
            { id: 'current', label: 'CURRENT SEASON' },
            { id: 'last_week', label: 'LAST WEEK' },
            { id: 'all_time', label: 'ALL-TIME' },
          ].map((tab) => {
            const isActive = timeframe === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setTimeframe(tab.id as any);
                }}
                className={`flex-1 py-2 px-2 rounded-xl text-[10px] font-game tracking-wider uppercase transition-all touch-target ${
                  isActive 
                    ? isLush
                      ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white shadow-md'
                      : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t border-t-[#93C5FD] shadow-[0_2px_8px_rgba(37,99,235,0.6)]' 
                    : isLush ? 'text-[#475569] hover:text-[#0F172A]' : 'text-[#94A3B8] hover:text-white hover:bg-[#0E1626]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 3. LEADERBOARD HEADER BAR: TOP 200 */}
        <div className="flex items-center justify-between pt-1">
          <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border shadow-sm ${
            isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
          }`}>
            <span className={`text-[10px] font-game tracking-wider uppercase ${
              isLush ? 'text-[#166534]' : 'text-[#38BDF8]'
            }`}>
              TOP 200 RANKINGS
            </span>
          </div>
        </div>

        {/* 3D Game Interface Filter Buttons (All, Chess, Checkers, Ludo) */}
        <div className="grid grid-cols-4 gap-2 pt-1 pb-1">
            {[
              { id: 'ALL', label: 'All', sprite: isLush ? '/assets/cartoon_ui/green/gamepad.png' : '/assets/cartoon_ui/blue/gamepad.png', isImage: true },
              { id: 'CHESS', label: 'Chess', sprite: '/images/chess_3d.jpg', isImage: true },
              { id: 'CHECKERS', label: 'Checkers', sprite: '/images/checkers_3d.jpg', isImage: true },
              { id: 'LUDO', label: 'Ludo', sprite: '/images/ludo_3d.jpg', isImage: true },
            ].map((g) => {
              const isSelected = selectedGame === g.id;
              return (
                <button
                  key={g.id}
                  onClick={() => {
                    playSound('button');
                    setSelectedGame(g.id as any);
                  }}
                  className={`py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all group active:scale-95 ${
                    isSelected
                      ? isLush
                        ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white border-2 border-[#86EFAC] shadow-md scale-[1.03]'
                        : 'bg-gradient-to-b from-[#2563EB] via-[#1D4ED8] to-[#1E40AF] text-white border-t-2 border-t-[#93C5FD] border-b-2 border-b-[#0F172A] border-x border-x-[#3B82F6] shadow-[0_4px_14px_rgba(37,99,235,0.6)] scale-[1.03] -translate-y-0.5'
                      : isLush
                      ? 'bg-white border-2 border-[#BBF7D0] text-[#0F172A] hover:border-[#22C55E]'
                      : 'bg-gradient-to-b from-[#131D33] to-[#0A1020] text-[#94A3B8] border-t border-t-[#1E293B] border-b-2 border-b-[#030712] border-x border-x-[#0F172A] hover:text-white hover:border-t-[#334155] shadow-[0_2px_4px_rgba(0,0,0,0.4)]'
                  }`}
                >
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center overflow-hidden transition-transform ${
                    isSelected ? 'scale-110 drop-shadow-md' : 'opacity-70 group-hover:opacity-100'
                  }`}>
                    <img 
                      src={g.sprite} 
                      alt={g.label} 
                      className="w-full h-full object-cover rounded-lg" 
                    />
                  </div>
                  <span className={`text-[10px] font-game uppercase tracking-wider ${
                    isSelected ? 'text-white' : isLush ? 'text-[#0F172A]' : 'text-[#64748B] group-hover:text-[#94A3B8]'
                  }`}>
                    {g.label}
                  </span>
                </button>
              );
            })}
          </div>

        {/* ======================================================== */}
        {/* 4. LEADERBOARD LIST ROWS & TOP 3 PODIUM                   */}
        {/* ======================================================== */}
        {loading ? (
          <div className="py-16 text-center space-y-2">
            <div className="w-6 h-6 mx-auto border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
            <p className="text-xs text-[#94A3B8]">Loading live onchain rankings...</p>
          </div>
        ) : playersList.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#0C1222] border border-[#1E293B] text-center space-y-2">
            <Trophy className="w-8 h-8 text-[#64748B] mx-auto" />
            <h4 className="text-xs font-bold text-white">No Ranked Players Yet</h4>
            <p className="text-[11px] text-[#94A3B8]">
              Play matches in the Arcade or Arena Battles to claim your spot on the season leaderboard!
            </p>
          </div>
        ) : (
          <div className="space-y-4 pt-1">
            {/* 🏆 3D CHAMPION PODIUM FOR TOP 3 */}
            {playersList.length >= 3 && (
              <div className="grid grid-cols-3 gap-2 md:gap-6 items-end pt-4 md:pt-8 pb-2 px-1 max-w-sm md:max-w-xl mx-auto">
                {/* #2 Silver (Left) */}
                {(() => {
                  const p2 = playersList[1];
                  return (
                    <div
                      onClick={() => {
                        playSound('button');
                        setSelectedPlayerForDetails(p2);
                      }}
                      className="flex flex-col items-center cursor-pointer group active:scale-95 transition-transform"
                    >
                      <div className="relative mb-2">
                        <div className="w-14 h-14 md:w-20 md:h-20 rounded-2xl bg-gradient-to-tr from-[#94A3B8] to-[#CBD5E1] p-0.5 md:p-1 shadow-md overflow-hidden">
                          <img
                            src={p2.avatar}
                            alt={p2.username}
                            className="w-full h-full object-cover rounded-[14px] md:rounded-xl group-hover:scale-105 transition-transform"
                            onError={(e) => { (e.target as any).src = '/images/chess_3d.jpg'; }}
                          />
                        </div>
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-1.5 md:px-2.5 py-0.5 rounded-full bg-[#64748B] text-white text-[9px] md:text-[10px] font-game shadow-sm flex items-center gap-0.5 border border-white/20">
                          <span>🥈</span>
                          <span>#2</span>
                        </div>
                      </div>
                      <span className="text-[11px] md:text-xs font-game truncate max-w-[80px] md:max-w-[130px] text-center">{p2.username}</span>
                      <span className="text-[10px] md:text-xs font-mono text-[#94A3B8] font-bold">{p2.score} ELO</span>
                      {/* Silver Pedestal */}
                      <div className="w-full h-16 md:h-28 mt-2 rounded-t-2xl bg-gradient-to-b from-[#64748B] to-[#334155] border-t-2 border-[#94A3B8] flex items-center justify-center shadow-md">
                        <span className="text-xl md:text-3xl font-black text-white/50 font-game">2</span>
                      </div>
                    </div>
                  );
                })()}

                {/* #1 Gold Champion (Center - Tallest) */}
                {(() => {
                  const p1 = playersList[0];
                  return (
                    <div
                      onClick={() => {
                        playSound('button');
                        setSelectedPlayerForDetails(p1);
                      }}
                      className="flex flex-col items-center cursor-pointer group active:scale-95 transition-transform z-10"
                    >
                      <div className="relative mb-2">
                        <div className="w-16 h-16 md:w-24 md:h-24 rounded-2xl bg-gradient-to-tr from-[#FACC15] via-[#F59E0B] to-[#FDE047] p-1 shadow-[0_0_20px_rgba(250,204,21,0.5)] overflow-hidden">
                          <img
                            src={p1.avatar}
                            alt={p1.username}
                            className="w-full h-full object-cover rounded-[14px] md:rounded-xl group-hover:scale-105 transition-transform"
                            onError={(e) => { (e.target as any).src = '/images/chess_3d.jpg'; }}
                          />
                        </div>
                        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-2 md:px-3 py-0.5 rounded-full bg-gradient-to-r from-[#FACC15] to-[#F59E0B] text-[#78350F] text-[10px] md:text-xs font-game shadow-md flex items-center gap-1 border border-white">
                          <Crown className="w-3 h-3 md:w-3.5 md:h-3.5 fill-[#78350F]" />
                          <span>#1</span>
                        </div>
                      </div>
                      <span className="text-xs md:text-sm font-game truncate max-w-[90px] md:max-w-[150px] text-center text-[#FACC15]">{p1.username}</span>
                      <span className="text-[10px] md:text-xs font-mono text-[#FDE68A] font-black">{p1.score} ELO</span>
                      {/* Gold Pedestal */}
                      <div className="w-full h-24 md:h-36 mt-2 rounded-t-2xl bg-gradient-to-b from-[#D97706] via-[#B45309] to-[#78350F] border-t-2 border-[#FDE047] flex items-center justify-center shadow-[0_4px_16px_rgba(245,158,11,0.3)]">
                        <span className="text-3xl md:text-5xl font-black text-white/60 font-game">1</span>
                      </div>
                    </div>
                  );
                })()}

                {/* #3 Bronze (Right) */}
                {(() => {
                  const p3 = playersList[2];
                  return (
                    <div
                      onClick={() => {
                        playSound('button');
                        setSelectedPlayerForDetails(p3);
                      }}
                      className="flex flex-col items-center cursor-pointer group active:scale-95 transition-transform"
                    >
                      <div className="relative mb-2">
                        <div className="w-14 h-14 md:w-20 md:h-20 rounded-2xl bg-gradient-to-tr from-[#D97706] to-[#FDE68A] p-0.5 md:p-1 shadow-md overflow-hidden">
                          <img
                            src={p3.avatar}
                            alt={p3.username}
                            className="w-full h-full object-cover rounded-[14px] md:rounded-xl group-hover:scale-105 transition-transform"
                            onError={(e) => { (e.target as any).src = '/images/chess_3d.jpg'; }}
                          />
                        </div>
                        <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-1.5 md:px-2.5 py-0.5 rounded-full bg-[#B45309] text-white text-[9px] md:text-[10px] font-game shadow-sm flex items-center gap-0.5 border border-white/20">
                          <span>🥉</span>
                          <span>#3</span>
                        </div>
                      </div>
                      <span className="text-[11px] md:text-xs font-game truncate max-w-[80px] md:max-w-[130px] text-center">{p3.username}</span>
                      <span className="text-[10px] md:text-xs font-mono text-[#FDE68A] font-bold">{p3.score} ELO</span>
                      {/* Bronze Pedestal */}
                      <div className="w-full h-12 md:h-20 mt-2 rounded-t-2xl bg-gradient-to-b from-[#92400E] to-[#451A03] border-t-2 border-[#D97706] flex items-center justify-center shadow-md">
                        <span className="text-lg md:text-2xl font-black text-white/50 font-game">3</span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* PINNED CURRENT USER STANDING CARD (Positioned below top 3 podium) */}
            <div className="rounded-2xl p-3 bg-gradient-to-r from-[#0D5C58]/90 via-[#0F766E]/90 to-[#14B8A6]/80 border-2 border-[#2DD4BF] shadow-[0_0_20px_rgba(45,212,191,0.35)] flex items-center justify-between relative overflow-hidden">
              {/* Subtle sheen highlight */}
              <div className="absolute top-0 right-0 w-36 h-full bg-white/10 skew-x-12 pointer-events-none" />

              {/* Left: Rank & Avatar */}
              <div className="flex items-center gap-2.5 relative z-10">
                <div className="w-8 h-8 rounded-xl bg-black/40 border border-white/40 text-white flex items-center justify-center font-mono font-black text-xs flex-shrink-0 shadow-inner">
                  #{currentUserItem.rank}
                </div>

                <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-black/60 border-2 border-white/80 shadow-md flex-shrink-0">
                  <img
                    src={currentUserItem.avatar}
                    alt={currentUserItem.username}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/images/chess_3d.jpg';
                    }}
                  />
                </div>

                {/* Name, Wallet */}
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-black text-white tracking-tight truncate max-w-[120px]">
                      {currentUserItem.username}
                    </h3>
                    <span className="text-[9px] font-black text-white bg-black/40 px-1.5 py-0.2 rounded-md border border-white/20">
                      YOU
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#A7F3D0]">
                    <span>{address ? `${address.slice(0, 6)}...${address.slice(-4)}` : ''}</span>
                  </div>
                </div>
              </div>

              {/* Right: Star Score & Info button */}
              <div className="flex items-center gap-2 relative z-10">
                <div className="flex items-center gap-1 font-mono font-black text-sm text-white">
                  <img 
                    src="/assets/cartoon_ui/yellow/star.png" 
                    alt="Score" 
                    className="w-4 h-4 object-contain flex-shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" 
                  />
                  <span>{currentUserItem.score.toLocaleString()}</span>
                </div>

                <button
                  onClick={() => {
                    playSound('button');
                    setSelectedPlayerForDetails(currentUserItem);
                  }}
                  className="p-1 text-white/70 hover:text-white transition-colors"
                  title="View Player Stats"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Remaining Ranked Rows */}
            <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-0.5 pb-3">
              {playersList.map((player) => {
                const isTop1 = player.rank === 1;
                const isTop2 = player.rank === 2;
                const isTop3 = player.rank === 3;

                return (
                  <div
                    key={player.rank + '-' + player.address}
                    onClick={() => {
                      playSound('button');
                      setSelectedPlayerForDetails(player);
                    }}
                    className={`rounded-2xl p-3 flex items-center justify-between transition-all cursor-pointer border relative overflow-hidden group hover:scale-[1.01] ${
                      isTop1
                        ? isLush
                          ? 'bg-gradient-to-r from-[#FEF9C3] via-[#FEF08A] to-[#FDE047] border-[#EAB308] text-[#713F12] shadow-[0_4px_16px_rgba(234,179,8,0.3)]'
                          : 'bg-gradient-to-r from-[#78350F]/70 via-[#451A03]/60 to-[#0F172A] border-[#FACC15] shadow-[0_0_15px_rgba(250,204,21,0.2)]'
                        : isTop2
                        ? isLush
                          ? 'bg-gradient-to-r from-[#F8FAFC] to-[#F1F5F9] border-[#CBD5E1] text-[#0F172A]'
                          : 'bg-gradient-to-r from-[#334155]/60 to-[#0F172A] border-[#94A3B8]'
                        : isTop3
                        ? isLush
                          ? 'bg-gradient-to-r from-[#FFFBEB] to-[#FEF3C7] border-[#FCD34D] text-[#78350F]'
                          : 'bg-gradient-to-r from-[#78350F]/40 to-[#0F172A] border-[#D97706]'
                        : isLush
                        ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E]'
                        : 'bg-[#0E1626]/90 hover:bg-[#131E33] border-[#1E293B]'
                    }`}
                  >
                    {/* Left Column: Rank + Avatar + Name */}
                    <div className="flex items-center gap-3">
                      {/* Rank Badge */}
                      <div className={`w-7 text-center font-mono font-black text-sm flex items-center justify-center ${
                        isTop1 ? 'text-[#FACC15]' : isTop2 ? 'text-[#94A3B8]' : isTop3 ? 'text-[#D97706]' : isLush ? 'text-[#15803D]' : 'text-[#64748B]'
                      }`}>
                        {isTop1 ? '🥇' : isTop2 ? '🥈' : isTop3 ? '🥉' : `#${player.rank}`}
                      </div>

                      {/* Avatar */}
                      <div className="relative w-10 h-10 rounded-2xl overflow-hidden bg-black/10 border border-black/10 flex-shrink-0">
                        <img 
                          src={player.avatar} 
                          alt={player.username} 
                          className="w-full h-full object-cover" 
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/bottts/svg?seed=${player.address || player.username}`;
                          }}
                        />
                      </div>

                      {/* Name, Wallet Address, Badge */}
                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className={`text-xs font-game uppercase tracking-tight truncate max-w-[110px] sm:max-w-[140px] ${
                            isLush ? 'text-[#0F172A]' : 'text-white'
                          }`}>
                            {player.username}
                          </h4>
                          {player.nftBadge && (
                            <span className="text-xs">{player.nftBadge}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px] font-mono">
                          <span className={isLush ? 'text-[#475569]' : 'text-[#64748B]'}>{player.address ? `${player.address.slice(0, 6)}...${player.address.slice(-4)}` : ''}</span>
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Score + Info Button */}
                    <div className="flex items-center gap-2">
                      <div className={`flex items-center gap-1 font-mono font-black text-xs sm:text-sm ${
                        isLush ? 'text-[#0F172A]' : 'text-white'
                      }`}>
                        <img 
                          src="/assets/cartoon_ui/yellow/star.png" 
                          alt="Score" 
                          className="w-3.5 h-3.5 object-contain flex-shrink-0 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]" 
                        />
                        <span>{player.score.toLocaleString()}</span>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          playSound('button');
                          setSelectedPlayerForDetails(player);
                        }}
                        className={`p-1 transition-colors ${
                          isLush ? 'text-[#15803D] hover:text-[#166534]' : 'text-[#64748B] hover:text-[#38BDF8]'
                        }`}
                      >
                        <Info className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Load More Button for Pagination */}
              {hasMore ? (
                <div className="pt-3 pb-4 flex justify-center">
                  <button
                    disabled={loadingMore}
                    onClick={handleLoadMore}
                    className={`w-full py-3.5 px-4 rounded-2xl font-game text-xs md:text-sm uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all active:translate-y-1 active:shadow-sm ${
                      isLush
                        ? 'bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white border-2 border-[#86EFAC] shadow-[0_4px_0_#15803D,0_8px_20px_rgba(22,163,74,0.35)] hover:brightness-105'
                        : 'bg-gradient-to-b from-[#1E293B] to-[#0F172A] text-[#38BDF8] border-2 border-[#38BDF8]/50 shadow-[0_4px_0_#0B1120,0_8px_20px_rgba(56,189,248,0.25)] hover:brightness-110'
                    }`}
                  >
                    {loadingMore ? (
                      <>
                        <img 
                          src="/assets/cartoon_ui/yellow/star.png" 
                          alt="Loading" 
                          className="w-4 h-4 object-contain animate-spin" 
                        />
                        <span className="font-bold drop-shadow-sm">Loading More Players...</span>
                      </>
                    ) : (
                      <>
                        <img 
                          src={isLush ? "/assets/cartoon_ui/green/refresh.png" : "/assets/cartoon_ui/blue/refresh.png"} 
                          alt="Load More" 
                          className="w-4 h-4 object-contain drop-shadow" 
                        />
                        <span className="font-bold drop-shadow-sm">Load More Ranked Players</span>
                      </>
                    )}
                  </button>
                </div>
              ) : playersList.length > 0 ? (
                <div className="pt-3 pb-4 flex justify-center">
                  <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-mono font-bold tracking-wider uppercase border shadow-sm ${
                    isLush
                      ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
                      : 'bg-[#1E293B]/80 text-[#94A3B8] border-[#334155]'
                  }`}>
                    <img 
                      src="/assets/cartoon_ui/yellow/star.png" 
                      alt="Star" 
                      className="w-3.5 h-3.5 object-contain" 
                    />
                    <span>All {playersList.length} Ranked Players Loaded</span>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}

      </main>

      {/* ======================================================== */}
      {/* 6. REWARD POOL PRIZES MODAL                              */}
      {/* ======================================================== */}
      {isRewardModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 animate-in fade-in duration-150 select-none">
          <div className="w-full max-w-sm rounded-3xl bg-[#0F172A] border border-[#38BDF8]/40 p-5 space-y-4 shadow-2xl relative overflow-hidden transform-gpu">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 flex items-center justify-center flex-shrink-0">
                  <img src="/assets/cartoon_ui/blue/trophy.png" alt="Rewards" className="w-7 h-7 object-contain drop-shadow" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-black text-white uppercase tracking-wide">
                      Season Rewards Pool
                    </h3>
                    <span className="bg-amber-500/20 text-amber-300 text-[8px] font-black px-1.5 py-0.2 rounded-md border border-amber-500/40">
                      SOON
                    </span>
                  </div>
                  <p className="text-[10px] text-[#94A3B8]">Automated Onchain Distributions</p>
                </div>
              </div>
              <GameCloseButton onClick={() => setIsRewardModalOpen(false)} />
            </div>

            {/* Coming Soon Notice Card */}
            <div className="p-3 rounded-2xl bg-gradient-to-b from-[#1E293B]/90 to-[#0F172A] border border-[#FACC15]/40 text-center space-y-1.5 shadow-md">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FACC15]/15 border border-[#FACC15]/40 text-[#FACC15] text-[10px] font-black uppercase tracking-wider">
                <span>🚀</span> Season 2 Tournament Feature
              </div>
              <p className="text-[11px] text-[#CBD5E1] leading-relaxed">
                Automated onchain prize pool distributions & exclusive NFT rewards are coming soon with Season 2. Rank up now to lock in your leaderboard standing!
              </p>
            </div>

            {/* Total Prize Pool Preview Banner */}
            <div className="p-3 rounded-2xl bg-gradient-to-r from-[#4338CA]/40 via-[#6366F1]/30 to-[#0F172A] border border-[#6366F1]/50 text-center space-y-0.5">
              <span className="text-[10px] text-[#A5B4FC] uppercase tracking-wider font-bold">Preview: Projected Season Prize Pool</span>
              <div className="text-xl font-black text-[#FACC15] font-mono tracking-tight">
                10.0 ETH + 50,000 $NEX
              </div>
            </div>

            {/* Tiers List */}
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#FACC15]/40 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-base">🥇</span>
                  <div>
                    <h4 className="text-xs font-bold text-white">Rank 1 (Champion)</h4>
                    <span className="text-[10px] text-[#94A3B8]">Legendary NFT Trophy + 2,500 $NEX</span>
                  </div>
                </div>
                <span className="text-xs font-mono font-black text-[#FACC15]">3.0 ETH</span>
              </div>

              <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-base">🥈</span>
                  <div>
                    <h4 className="text-xs font-bold text-white">Rank 2 - 3</h4>
                    <span className="text-[10px] text-[#94A3B8]">Rare NFT Avatar + 1,000 $NEX</span>
                  </div>
                </div>
                <span className="text-xs font-mono font-black text-[#38BDF8]">1.5 ETH</span>
              </div>

              <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-base">🥉</span>
                  <div>
                    <h4 className="text-xs font-bold text-white">Rank 4 - 10</h4>
                    <span className="text-[10px] text-[#94A3B8]">Exclusive Title + 500 $NEX</span>
                  </div>
                </div>
                <span className="text-xs font-mono font-black text-purple-300">0.5 ETH</span>
              </div>

              <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-base">🏅</span>
                  <div>
                    <h4 className="text-xs font-bold text-white">Top 50 Players</h4>
                    <span className="text-[10px] text-[#94A3B8]">Season Participation Badge</span>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-[#A7F3D0]">250 $NEX</span>
              </div>
            </div>

            {/* Action */}
            <button
              onClick={() => setIsRewardModalOpen(false)}
              className="w-full py-2.5 rounded-xl bg-[#6366F1] hover:bg-[#4F46E5] text-white font-bold text-xs uppercase tracking-wide transition-all shadow-md active:scale-95"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 7. PLAYER DETAILS & CHALLENGE MODAL                      */}
      {/* ======================================================== */}
      {selectedPlayerForDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 animate-in fade-in duration-150 select-none">
          <div className="w-full max-w-sm rounded-3xl bg-[#0F172A] border border-[#1E293B] p-5 space-y-4 shadow-2xl relative transform-gpu">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-black/60 border-2 border-[#38BDF8]">
                  <img src={selectedPlayerForDetails.avatar} alt={selectedPlayerForDetails.username} className="w-full h-full object-cover" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">{selectedPlayerForDetails.username}</h3>
                  <span className="text-xs font-mono text-[#38BDF8]">Rank #{selectedPlayerForDetails.rank}</span>
                </div>
              </div>
              <GameCloseButton onClick={() => setSelectedPlayerForDetails(null)} />
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B]">
                <span className="text-[9px] text-[#94A3B8] uppercase block">Rating</span>
                <span className="text-sm font-black text-white font-mono">{selectedPlayerForDetails.score}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B]">
                <span className="text-[9px] text-[#94A3B8] uppercase block">Win Rate</span>
                <span className="text-sm font-black text-[#22C55E] font-mono">{selectedPlayerForDetails.winRate}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B]">
                <span className="text-[9px] text-[#94A3B8] uppercase block">Matches</span>
                <span className="text-sm font-black text-white font-mono">{selectedPlayerForDetails.games}</span>
              </div>
            </div>

            {/* Guild Affiliation */}
            {selectedPlayerForDetails.nftProject && (
              <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] flex items-center justify-between text-xs">
                <span className="text-[#94A3B8]">NFT Project:</span>
                <span className="font-bold text-white flex items-center gap-1">
                  {selectedPlayerForDetails.nftBadge} {selectedPlayerForDetails.nftProject}
                </span>
              </div>
            )}

            {/* Challenge Button */}
            {!selectedPlayerForDetails.isCurrentUser ? (
              <button
                onClick={() => {
                  playSound('button');
                  toast.success(`Challenging @${selectedPlayerForDetails.username} to 1v1 Battle!`, { icon: '⚔️' });
                  const game = selectedGame !== 'ALL' ? selectedGame.toLowerCase() : 'chess';
                  router.push(`/battle/create?opponent=${encodeURIComponent(selectedPlayerForDetails.username)}&game=${game}`);
                }}
                className="w-full py-3 rounded-2xl bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] hover:bg-[#2563EB] text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all border-t border-t-[#93C5FD] border-b-2 border-b-[#1E3A8A]"
              >
                <Swords className="w-4 h-4" />
                Challenge 1v1 Battle
              </button>
            ) : (
              <div className="text-center text-xs text-[#22C55E] font-bold p-2.5 bg-[#22C55E]/10 rounded-2xl border border-[#22C55E]/30">
                This is your current ranked profile
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}