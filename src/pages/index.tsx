import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { 
  Bell, 
  Trophy, 
  Clock, 
  ChevronRight, 
  X, 
  Users, 
  Sparkles,
  Flame,
  Swords,
  Gamepad2,
  Gift,
  BookOpen,
  Zap
} from 'lucide-react';
import { motion } from 'framer-motion';
import Button from '@/components/ui/Button';
import { BottomNav } from '@/components/ui/Navigation';
import DailyBonusModal from '@/components/home/DailyBonusModal';
import GameGuideModal from '@/components/docs/GameGuideModal';
import GamePreLobbyModal, { GameOption } from '@/components/game/GamePreLobbyModal';
import toast from 'react-hot-toast';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { NETWORK_CHAIN_ID, NETWORK_LABEL, NETWORK_NAME, ONCHAIN_PRIZES_ENABLED } from '@/lib/env';
import { 
  resolveAppUsername, 
  getCustomOnboardingUsername, 
  resolveAppAvatar, 
  resolveEffectiveWalletAddress,
  calculateLevelFromXP,
  resolveUserTotalXP
} from '@/utils/user';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import { useSocket } from '@/providers/SocketProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';

export default function HomePage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { onlineStats } = useSocket();
  const { address, isConnected } = useAccount();
  const { user: privyUser } = useUser();

  const [mounted, setMounted] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isDailyBonusOpen, setIsDailyBonusOpen] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isJoinCodeModalOpen, setIsJoinCodeModalOpen] = useState(false);
  const [joinRoomCode, setJoinRoomCode] = useState('');
  const [joinRoomGame, setJoinRoomGame] = useState<'chess' | 'checkers' | 'ludo'>('chess');
  const [selectedGameForLobby, setSelectedGameForLobby] = useState<GameOption | null>(null);

  const [liveUser, setLiveUser] = useState<any>(null);
  const [liveLeaderboardStats, setLiveLeaderboardStats] = useState<any>(null);
  const [liveTournaments, setLiveTournaments] = useState<any[]>([]);
  const [isClaimingReward, setIsClaimingReward] = useState(false);
  const [selectedChampion, setSelectedChampion] = useState<any>(null);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const isOnboarded = localStorage.getItem('bsf_onboarding_completed') === 'true' || sessionStorage.getItem('bsf_onboarding_done') === 'true';
      const hasAuth = Boolean(
        localStorage.getItem('bsf_auth_token') ||
        localStorage.getItem('bsf_user_profile') ||
        document.cookie.includes('privy-token') ||
        document.cookie.includes('bsf_session')
      );

      if (!isOnboarded && !hasAuth) {
        router.replace('/onboarding');
        return;
      } else if (hasAuth && !isOnboarded) {
        localStorage.setItem('bsf_onboarding_completed', 'true');
      }

      try {
        const storedProfile = localStorage.getItem('bsf_user_profile');
        if (storedProfile) {
          const parsed = JSON.parse(storedProfile);
          if (parsed) setLiveUser(parsed);
        }
      } catch (e) {}

      try {
        const stored = localStorage.getItem('bsf_selected_champion');
        if (stored) setSelectedChampion(JSON.parse(stored));
      } catch (e) {}

      const handleAvatarUpdate = (e: any) => {
        const newImg = e.detail;
        if (newImg) {
          setSelectedChampion((prev: any) => ({ ...(prev || {}), image: newImg }));
          setLiveUser((prev: any) => prev ? {
            ...prev,
            avatarUrl: newImg,
            profile: {
              ...prev.profile,
              avatar: newImg,
            }
          } : prev);
        }
      };
      window.addEventListener('bsf_avatar_updated', handleAvatarUpdate);
      return () => window.removeEventListener('bsf_avatar_updated', handleAvatarUpdate);
    }
  }, [router]);

  // Synchronize Live User State & Leaderboard XP from Backend
  useEffect(() => {
    if (!mounted) return;

    const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });
    if (!effectiveAddress) return;

    const customUsername = getCustomOnboardingUsername() || privyUser?.farcaster?.username || privyUser?.twitter?.username || `player_${effectiveAddress.slice(2, 8)}`;
    const avatarUrl = selectedChampion?.image || resolveAppAvatar({ privyUser, address: effectiveAddress });

    api.auth.verifyWallet(effectiveAddress, NETWORK_CHAIN_ID, customUsername, avatarUrl)
      .then((data) => {
        if (data.user) {
          setLiveUser(data.user);
          if (data.user.username) {
            try { localStorage.setItem('bsf_custom_username', data.user.username); } catch (e) {}
          }
          if (data.user.avatarUrl) {
            try { localStorage.setItem('bsf_user_avatar', data.user.avatarUrl); } catch (e) {}
          }
          try { localStorage.setItem('bsf_user_profile', JSON.stringify(data.user)); } catch (e) {}

          // Auto-trigger daily bonus popup toast if not claimed today
          const lastCheckIn = data.user?.profile?.lastCheckIn;
          const claimed = lastCheckIn
            ? (Date.now() - new Date(lastCheckIn).getTime()) < 20 * 60 * 60 * 1000
            : false;
          if (!claimed) {
            setTimeout(() => setIsDailyBonusOpen(true), 800);
          }
        }
      })
      .catch((err) => {
        console.warn('Could not sync user profile:', err.message);
      });

    // Fetch authoritative live leaderboard match stats (XP, Rating, Win Rate)
    fetch(`/api/leaderboard?wallet=${encodeURIComponent(effectiveAddress)}&timeframe=all_time`)
      .then((r) => r.json())
      .then((data) => {
        if (data.currentUser) {
          setLiveLeaderboardStats(data.currentUser);
        } else if (data.players && Array.isArray(data.players)) {
          const matched = data.players.find(
            (p: any) => (p.address && p.address.toLowerCase() === effectiveAddress.toLowerCase()) ||
                        (p.username && p.username.toLowerCase() === customUsername.toLowerCase())
          );
          if (matched) setLiveLeaderboardStats(matched);
        }
      })
      .catch(console.warn);
  }, [address, privyUser, mounted, selectedChampion]);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  // Synchronize Live Tournaments & Real Notifications from Backend
  useEffect(() => {
    api.tournaments.list()
      .then((data) => {
        if (data.tournaments && Array.isArray(data.tournaments)) {
          setLiveTournaments(data.tournaments);
        }
      })
      .catch(console.warn);
  }, []);

  // Fetch real notifications for the authenticated user
  useEffect(() => {
    if (!liveUser?.id) {
      setNotifications([
        {
          id: 'network-connect',
          type: 'system',
          title: `${NETWORK_NAME} Live`,
          desc: `Connected to smart contracts on ${NETWORK_LABEL}`,
          time: 'Active',
          icon: '⚡',
          isRead: false,
        }
      ]);
      setUnreadCount(1);
      return;
    }

    Promise.allSettled([
      api.progression.getXpHistory(liveUser.id),
      api.matchmaking.getBattles(),
      api.tournaments.list(),
    ]).then(([xpRes, battlesRes, tourneysRes]) => {
      const items: any[] = [];

      // 1. XP / Reward Transactions
      if (xpRes.status === 'fulfilled' && xpRes.value?.history) {
        xpRes.value.history.slice(0, 5).forEach((tx: any, idx: number) => {
          const isCheckIn = tx.source === 'DAILY_CHECKIN' || tx.description?.includes('Daily');
          items.push({
            id: `xp-${tx._id || idx}`,
            type: 'xp',
            title: isCheckIn ? '🔥 Daily Login Reward' : '⚡ $NEX & Elo Update',
            desc: tx.description || `Awarded +${tx.amount} $NEX`,
            time: tx.createdAt ? new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently',
            icon: isCheckIn ? '🎁' : '🏆',
            isRead: false,
            actionRoute: '/profile',
          });
        });
      }

      // 2. Open Battles
      if (battlesRes.status === 'fulfilled' && battlesRes.value?.battles) {
        battlesRes.value.battles.slice(0, 3).forEach((b: any) => {
          items.push({
            id: `battle-${b.id}`,
            type: 'battle',
            title: `⚔️ 1v1 Battle Open: ${b.gameType || 'CHESS'}`,
            desc: `Challenger: @${b.challengerUsername || 'Challenger'} is waiting`,
            time: 'Open',
            icon: '⚔️',
            isRead: false,
            actionRoute: `/battle/${b.id}`,
          });
        });
      }

      // 3. Active Tournaments
      if (tourneysRes.status === 'fulfilled' && tourneysRes.value?.tournaments) {
        const liveCup = tourneysRes.value.tournaments.find((t: any) => t.status === 'LIVE' || t.status === 'REGISTRATION_OPEN');
        if (liveCup) {
          items.push({
            id: `cup-${liveCup._id || liveCup.id}`,
            type: 'tournament',
            title: `🏆 Tournament Cup: ${liveCup.name || 'BSF Championship'}`,
            desc: `Prize Pool: ${liveCup.prizePool || '0.25 ETH'} • Registration Open`,
            time: 'Live',
            icon: '👑',
            isRead: false,
            actionRoute: `/tournaments/${liveCup._id || liveCup.id}`,
          });
        }
      }

      // 4. Fallback system alert if no history yet
      if (items.length === 0) {
        items.push({
          id: 'welcome',
          type: 'system',
          title: '🎉 Welcome to NexPlay!',
          desc: 'Play ranked Chess, Checkers, and Ludo to earn $NEX and level up.',
          time: 'Now',
          icon: '✨',
          isRead: false,
          actionRoute: '/game',
        });
      }

      setNotifications(items);
      setUnreadCount(items.filter(n => !n.isRead).length);
    });
  }, [liveUser?.id]);

  const displayName = mounted
    ? resolveAppUsername({ liveUser, privyUser, address, fallback: 'Challenger' })
    : 'Challenger';
  const userInitials = displayName.slice(0, 2).toUpperCase();

  // Determine if daily reward has been claimed today (within 20 hours)
  const lastCheckIn = liveUser?.profile?.lastCheckIn;
  const isDailyRewardClaimed = lastCheckIn
    ? (Date.now() - new Date(lastCheckIn).getTime()) < 20 * 60 * 60 * 1000
    : false;

  const handleClaimDailyReward = async (reward: { type: 'nex' | 'skin' | 'none'; amount?: number; label: string }) => {
    playSound('button');
    const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser, liveUser });
    const targetUserId = liveUser?.id || effectiveAddress;

    if (!targetUserId) {
      toast.error('Please sign in or connect wallet to claim rewards');
      return;
    }
    if (isDailyRewardClaimed) {
      toast.error('Daily reward already claimed today! Check back tomorrow.');
      return;
    }

    setIsClaimingReward(true);
    try {
      let data: any = null;
      try {
        const res = await api.users.checkIn(targetUserId, reward);
        data = (res as any)?.data || res;
      } catch (errBackend) {
        // Fallback to local Next.js API route
        const resNext = await fetch('/api/users/check-in', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'check-in', address: targetUserId, reward }),
        });
        data = await resNext.json();
      }

      const nexGained = reward.type === 'nex' ? (reward.amount || 50) : (reward.type === 'skin' ? 50 : 0);
      const newStreak = data?.currentStreak || data?.streak || (liveUser?.profile?.currentStreak ? liveUser.profile.currentStreak + 1 : 1);
      
      setLiveUser((prev: any) => {
        const base = prev || { id: targetUserId, wallet: effectiveAddress };
        const oldXp = base.profile?.xp || base.profile?.lifetimeXp || base.xp || 0;
        const newXp = oldXp + nexGained;
        const updated = {
          ...base,
          xp: newXp,
          profile: {
            ...base.profile,
            xp: newXp,
            lifetimeXp: newXp,
            currentStreak: newStreak,
            lastCheckIn: new Date().toISOString()
          }
        };
        try { localStorage.setItem('bsf_user_profile', JSON.stringify(updated)); } catch (e) {}
        return updated;
      });

      // Also update leaderboard current user stats if present
      setLiveLeaderboardStats((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          xp: (prev.xp || 0) + nexGained,
          streak: newStreak,
        };
      });

      if (nexGained > 0) {
        toast.success(`+${nexGained} $NEX & XP Credited to your Profile!`);
      } else {
        toast.success('Daily Check-in Streak Updated!');
      }
    } catch (err: any) {
      console.warn('Checkin notice:', err.message);
    } finally {
      setIsClaimingReward(false);
    }
  };

  const [liveCatalogue, setLiveCatalogue] = useState<any[]>([]);

  // Synchronize Live Game Catalogue from Backend
  useEffect(() => {
    api.games.getCatalogue()
      .then((data) => {
        if (data.games && Array.isArray(data.games)) {
          setLiveCatalogue(data.games);
        }
      })
      .catch(console.warn);
  }, []);

  const activeTournament = liveTournaments.length > 0 ? liveTournaments[0] : null;

  const ARCADE_GAMES: GameOption[] = [
    {
      id: 'chess',
      name: 'Chess 3D',
      tagline: 'Grandmaster Tactical Arena',
      players: `${onlineStats?.chess ?? 1} Online`,
      image: '/images/chess_3d.jpg',
      route: '/game/chess/play'
    },
    {
      id: 'checkers',
      name: 'Checkers 3D',
      tagline: 'High-Speed Multi-Jump Battles',
      players: `${onlineStats?.checkers ?? 1} Online`,
      image: '/images/checkers_3d.jpg',
      route: '/game/checkers/play'
    },
    {
      id: 'ludo',
      name: 'Ludo 3D',
      tagline: 'Multiplayer Token Race',
      players: `${onlineStats?.ludo ?? 1} Online`,
      image: '/images/ludo_3d.jpg',
      route: '/game/ludo/play'
    }
  ];

  if (!mounted) {
    return (
      <div className={`min-h-screen pb-24 font-sans flex flex-col items-center justify-center select-none ${
        isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
      }`}>
        <Head>
          <title>NexPlay | Command Center</title>
        </Head>
        <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-[0_0_25px_rgba(34,197,94,0.5)] animate-pulse mb-3">
          <div className="w-full h-full rounded-[14px] bg-[#052E16] flex items-center justify-center">
            <span className="text-xs font-black text-white">NP</span>
          </div>
        </div>
        <div className="w-5 h-5 border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const avatarSrc = selectedChampion?.image || liveUser?.avatarUrl || liveUser?.profile?.avatarUrl;

  return (
    <div className={`min-h-screen pb-24 font-sans selection:bg-[#2F69FF]/30 select-none relative overflow-x-hidden ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>NexPlay | Command Center</title>
      </Head>

      <main className="max-w-md md:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-safe-top md:pt-6 space-y-6 pb-8 md:pb-16">
        
        {/* ======================================================== */}
        {/* 1. MOBILE TOP HEADER (BRAND, STREAK SPIN, THEME, NOTIFS) */}
        {/* ======================================================== */}
        <div className="md:hidden flex items-center justify-between pb-1">
          {/* NexPlay Logo & Name */}
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-[0_0_15px_rgba(34,197,94,0.4)] overflow-hidden flex-shrink-0">
              <img
                src="/NEXPLAY_logo.jpg"
                alt="NexPlay Logo"
                className="w-full h-full object-cover rounded-[14px]"
              />
            </div>
            <span className={`text-base font-black tracking-widest font-game uppercase ${
              isLush ? 'text-[#0F172A]' : 'text-white'
            }`}>
              NEXPLAY
            </span>
          </div>

          {/* Top Right Quick Actions (Cleanly Spaced) */}
          <div className="flex items-center gap-2">
            {/* Daily Streak & Roller Coaster Spin Button */}
            <button
              onClick={() => {
                playSound('button');
                setIsDailyBonusOpen(true);
              }}
              className={`h-9 px-3 rounded-2xl border flex items-center gap-1.5 font-game text-xs transition-all active:scale-95 shadow-sm ${
                isDailyRewardClaimed
                  ? isLush
                    ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
                    : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8]'
                  : isLush 
                    ? 'bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] border-[#F59E0B] text-[#78350F] shadow-[0_0_12px_rgba(245,158,11,0.5)] animate-pulse' 
                    : 'bg-gradient-to-b from-[#B45309] to-[#78350F] border-[#F59E0B] text-[#FEF3C7] shadow-[0_0_12px_rgba(245,158,11,0.5)] animate-pulse'
              }`}
            >
              <Flame className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B]" />
              <span>{isDailyRewardClaimed ? `${liveUser?.profile?.currentStreak || 1}D` : 'SPIN'}</span>
            </button>

            {/* Theme Switcher Toggle */}
            <ThemeToggle />

            {/* Mail/Notification Button */}
            <button
              onClick={() => {
                playSound('button');
                router.push('/notifications');
              }}
              className={`w-9 h-9 rounded-2xl border flex items-center justify-center transition-all relative active:scale-95 shadow-sm ${
                isLush 
                  ? 'bg-white border-[#BBF7D0]' 
                  : 'bg-[#0E1626] border-[#1E293B]'
              }`}
            >
              <img src={isLush ? "/assets/cartoon_ui/green/mail.png" : "/assets/cartoon_ui/blue/mail.png"} alt="Notifications" className="w-5 h-5 object-contain" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#EF4444] border-2 border-white shadow-sm animate-pulse" />
              )}
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* MAIN GAME LOBBY HUB                                      */}
        {/* ======================================================== */}
        <div className="space-y-6">
          <div className="space-y-6">
            
            {/* HERO: LIVE USER PROFILE, LEVEL BAR & PROGRESSION */}
            <div className="theme-card-hero p-4 sm:p-6 rounded-3xl space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                  <Link href="/profile">
                    <div className={`relative w-12 h-12 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center text-sm font-black shadow-md hover:scale-105 transition-all cursor-pointer overflow-hidden p-0.5 group flex-shrink-0 ${
                      isLush 
                        ? 'bg-[#ECFDF5] border-2 border-[#22C55E] text-[#15803D]' 
                        : 'bg-[#080E1C] border-2 border-[#38BDF8] text-white'
                    }`}>
                      {avatarSrc ? (
                        <img 
                          src={avatarSrc} 
                          alt={displayName} 
                          onError={(e: any) => { e.target.style.display = 'none'; }}
                          className="w-full h-full object-cover rounded-xl group-hover:scale-110 transition-transform" 
                        />
                      ) : (
                        <span className="font-game text-base sm:text-lg">{userInitials}</span>
                      )}
                      {/* Online Indicator Dot */}
                      <div className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-[#22C55E] border-2 border-white shadow-[0_0_6px_#22C55E]" />
                    </div>
                  </Link>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h1 className={`text-base sm:text-xl font-game tracking-wide truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                        @{displayName}
                      </h1>
                    </div>
                    {address && (
                      <div className="flex items-center gap-2 mt-0.5 sm:mt-1">
                        <p className={`text-[10px] sm:text-xs font-mono truncate ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                          {address.slice(0, 6)}...{address.slice(-4)}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Desktop Quick Streak / Guide link */}
                <div className="hidden sm:flex items-center gap-2">
                  <button
                    onClick={() => {
                      playSound('button');
                      setIsDailyBonusOpen(true);
                    }}
                    className={`h-11 px-4 rounded-2xl border flex items-center gap-2 font-game text-xs transition-all hover:scale-105 active:scale-95 shadow-sm ${
                      isLush 
                        ? 'bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] border-[#F59E0B] text-[#78350F]' 
                        : 'bg-gradient-to-b from-[#78350F]/80 to-[#451A03] border-[#78350F] text-[#FDE68A]'
                    }`}
                  >
                    <Flame className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B]" />
                    <span>{liveUser?.profile?.currentStreak || 1} Days Streak</span>
                  </button>
                  <button
                    onClick={() => {
                      playSound('button');
                      setIsGuideOpen(true);
                    }}
                    className={`h-11 px-3.5 rounded-2xl border flex items-center gap-2 font-game text-xs transition-all hover:scale-105 active:scale-95 shadow-sm ${
                      isLush 
                        ? 'bg-white border-[#BBF7D0] text-[#15803D] hover:bg-[#F0FDF4]' 
                        : 'bg-[#0E1626] border-[#1E293B] text-[#38BDF8] hover:bg-[#131F38]'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>Guide</span>
                  </button>
                </div>
              </div>

              {/* LEVEL & XP PROGRESSION BAR */}
              {(() => {
                const rawXp = resolveUserTotalXP({ liveUser });
                const totalXp = liveLeaderboardStats?.xp ? Math.max(rawXp, Number(liveLeaderboardStats.xp)) : rawXp;
                const xpDetails = calculateLevelFromXP(totalXp);

                return (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className={`font-game uppercase tracking-wider flex items-center gap-1.5 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                        <Zap className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                        <span>Level {xpDetails.level} • Progression</span>
                      </span>
                      <span className={`font-mono font-bold ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>
                        {xpDetails.currentLevelXP} / {xpDetails.levelXpNeeded} <span className="text-[#F59E0B] font-black">$NEX</span>
                      </span>
                    </div>
                    <div className={`h-3.5 rounded-full border p-0.5 overflow-hidden flex items-center relative ${
                      isLush 
                        ? 'bg-[#DCFCE7] border-[#86EFAC]' 
                        : 'bg-[#080E1C] border-[#1E293B]'
                    }`}>
                      <div 
                        className={`h-full rounded-full transition-all duration-500 shadow-sm ${
                          isLush 
                            ? 'bg-gradient-to-r from-[#F59E0B] via-[#22C55E] to-[#15803D]' 
                            : 'bg-gradient-to-r from-[#F59E0B] via-[#2563EB] to-[#38BDF8]'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(5, xpDetails.progressPercent))}%` }}
                      />
                    </div>
                    <div className={`flex items-center justify-between text-[10px] font-mono px-0.5 opacity-70 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                      <span>Next: Level {xpDetails.level + 1}</span>
                      <span>{xpDetails.totalLifetimeXP.toLocaleString()} Total $NEX</span>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* GAMES ARENA */}
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <h3 className={`text-base sm:text-lg font-game uppercase tracking-wider flex items-center gap-2.5 ${
                  isLush ? 'text-[#14532D]' : 'text-white'
                }`}>
                  <Gamepad2 className={`w-5 h-5 ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`} /> Games
                </h3>
              </div>

              {/* Responsive Grid: 1 col on mobile, 3 cols on desktop */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
                {ARCADE_GAMES.map((game, idx) => (
                  <motion.div
                    key={game.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 + idx * 0.08, type: 'spring', damping: 22, stiffness: 260 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      playSound('cardSelect');
                      setSelectedGameForLobby(game);
                    }}
                    className={`p-3.5 md:p-5 rounded-3xl border flex md:flex-col items-center md:items-stretch justify-between md:justify-start gap-3.5 md:gap-4 transition-all duration-150 cursor-pointer group relative overflow-hidden select-none ${
                      isLush
                        ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] shadow-[0_4px_16px_rgba(20,83,45,0.12)] active:shadow-none'
                        : 'bg-[#0E1626] border-[#1E293B] hover:border-[#38BDF8]/60 shadow-[0_4px_16px_rgba(0,0,0,0.4)] active:shadow-none'
                    }`}
                  >
                    {/* Game 3D Thumbnail */}
                    <div className={`w-18 h-18 min-w-[72px] min-h-[72px] max-w-[72px] max-h-[72px] md:w-full md:h-44 md:min-h-[176px] md:max-w-none md:max-h-none rounded-2xl border-2 overflow-hidden flex-shrink-0 group-hover:scale-105 transition-all relative shadow-md ${
                      isLush ? 'bg-[#F0FDF4] border-[#86EFAC]' : 'bg-[#080C14] border-[#1E293B]'
                    }`}>
                      <img
                        src={game.image}
                        alt={game.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Game Details */}
                    <div className="flex-1 min-w-0 space-y-1 md:mt-1">
                      <div className="flex items-center justify-between">
                        <h4 className={`text-base md:text-lg font-game uppercase tracking-wide truncate ${
                          isLush ? 'text-[#0F172A] group-hover:text-[#15803D]' : 'text-white group-hover:text-[#38BDF8]'
                        }`}>
                          {game.name}
                        </h4>
                      </div>
                      <p className={`text-[11px] md:text-xs line-clamp-1 md:line-clamp-2 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                        {game.tagline}
                      </p>
                    </div>

                    {/* 3D Action Play Button */}
                    <div className="flex-shrink-0 md:w-full md:pt-2">
                      <button className="game-pill-btn game-pill-green px-4 py-2 md:py-2.5 md:w-full text-xs md:text-sm font-bold shadow-md flex items-center justify-center gap-1.5 group-hover:scale-102 transition-transform">
                        <span>PLAY NOW</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

          </div>

        </div>

      </main>

      {/* ======================================================== */}
      {/* DIRECT GAME PRE-LOBBY DRAWER MODAL                       */}
      {/* ======================================================== */}
      <GamePreLobbyModal
        isOpen={Boolean(selectedGameForLobby)}
        onClose={() => setSelectedGameForLobby(null)}
        game={selectedGameForLobby}
      />

      {/* ======================================================== */}
      {/* DAILY BONUS ROLLER COASTER ROULETTE MODAL                */}
      {/* ======================================================== */}
      <DailyBonusModal
        isOpen={isDailyBonusOpen}
        onClose={() => setIsDailyBonusOpen(false)}
        currentStreak={liveUser?.profile?.currentStreak || 1}
        isClaimedToday={isDailyRewardClaimed}
        onClaimReward={handleClaimDailyReward}
      />

      {/* ======================================================== */}
      {/* GAME GUIDE & WHITEPAPER MODAL                            */}
      {/* ======================================================== */}
      <GameGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />

      {/* Notifications Drawer */}
      {isNotificationsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
          <div className={`w-full max-w-sm h-full p-4 flex flex-col justify-between select-none shadow-2xl overflow-y-auto ${
            isLush ? 'bg-gradient-to-b from-[#FFFFFF] to-[#F0FDF4] border-l-2 border-[#BBF7D0] text-[#0F172A]' : 'bg-[#080C14] border-l border-[#1E293B] text-white'
          }`}>
            <div className="space-y-4">
              <div className={`flex items-center justify-between pb-3 border-b ${
                isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
              }`}>
                <div className="flex items-center gap-2">
                  <h3 className={`text-sm font-game uppercase tracking-wider flex items-center gap-2 ${
                    isLush ? 'text-[#0F172A]' : 'text-white'
                  }`}>
                    <Bell className={`w-4 h-4 ${isLush ? 'text-[#15803D]' : 'text-[#2F69FF]'}`} /> Notifications
                  </h3>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#22C55E] text-[9px] font-mono font-bold text-white shadow-sm">
                      {unreadCount}
                    </span>
                  )}
                </div>
                <button
                  onClick={() => {
                    playSound('button');
                    setIsNotificationsOpen(false);
                  }}
                  className="w-8 h-8 flex items-center justify-center transition-transform hover:scale-110 active:scale-90"
                >
                  <img src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/red/close.png"} alt="Close" className="w-6 h-6 object-contain filter drop-shadow" />
                </button>
              </div>

              {/* Notification List */}
              <div className="space-y-2.5">
                {notifications.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      playSound('button');
                      if (item.actionRoute) {
                        setIsNotificationsOpen(false);
                        router.push(item.actionRoute);
                      }
                    }}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1.5 shadow-sm group ${
                      isLush ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E]' : 'bg-[#0E1424] border-[#1E293B] hover:border-[#2F69FF]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-bold flex items-center gap-1.5 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                        <span>{item.icon}</span> {item.title}
                      </span>
                      <span className={`text-[10px] font-bold font-mono ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>{item.time}</span>
                    </div>
                    <p className={`text-[11px] leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#A0AEC0]'}`}>
                      {item.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-4">
              <Link href="/notifications" onClick={() => setIsNotificationsOpen(false)}>
                <button className="w-full py-3.5 game-pill-btn game-pill-green text-xs shadow-md flex items-center justify-center gap-1">
                  View All Notifications <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </Link>
              <button
                className={`w-full py-3 rounded-2xl border text-xs font-game transition-all ${
                  isLush ? 'bg-white border-[#BBF7D0] text-[#166534] hover:bg-[#F0FDF4]' : 'bg-[#131C31] hover:bg-[#1E293B] border-[#1E293B] text-white'
                }`}
                onClick={() => {
                  playSound('button');
                  setIsNotificationsOpen(false);
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Direct Room Code Modal */}
      {isJoinCodeModalOpen && (
        <div 
          onClick={() => setIsJoinCodeModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl border-2 p-5 space-y-4 shadow-2xl text-left ${
              isLush ? 'bg-white border-[#22C55E] text-[#0F172A]' : 'bg-[#0E1626] border-[#38BDF8] text-white'
            }`}
          >
            <div className="flex items-center justify-between border-b pb-2.5 border-black/10 dark:border-white/10">
              <div className="flex items-center gap-2">
                <span className="text-xl">🔑</span>
                <h4 className="text-sm font-game uppercase tracking-wide">Enter Private Room Code</h4>
              </div>
              <button 
                onClick={() => setIsJoinCodeModalOpen(false)}
                className="text-xs text-gray-400 hover:text-white px-2.5 py-1 rounded-xl bg-black/10 dark:bg-white/10"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-game uppercase tracking-wider block mb-1 text-gray-400">Select Game</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['chess', 'checkers', 'ludo'] as const).map((g) => (
                    <button
                      key={g}
                      onClick={() => setJoinRoomGame(g)}
                      className={`py-2 rounded-xl text-xs font-game uppercase tracking-wider border transition-all ${
                        joinRoomGame === g
                          ? isLush ? 'bg-[#22C55E] text-white border-[#15803D] shadow-sm' : 'bg-[#38BDF8] text-black border-white shadow-sm'
                          : isLush ? 'bg-gray-100 text-gray-700 border-gray-200' : 'bg-[#080C14] text-gray-300 border-[#1E293B]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-game uppercase tracking-wider block mb-1 text-gray-400">6-Character Room Code</label>
                <input
                  type="text"
                  placeholder="e.g. X9K12A"
                  value={joinRoomCode}
                  onChange={(e) => setJoinRoomCode(e.target.value.toUpperCase())}
                  maxLength={6}
                  className={`w-full border rounded-2xl px-4 py-3 text-sm font-mono font-black uppercase outline-none ${
                    isLush 
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' 
                      : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#38BDF8]'
                  }`}
                />
              </div>

              <button
                disabled={joinRoomCode.trim().length < 3}
                onClick={() => {
                  if (joinRoomCode.trim()) {
                    playSound('button');
                    setIsJoinCodeModalOpen(false);
                    router.push(`/game/${joinRoomGame}/play?roomId=${joinRoomCode.trim()}`);
                  }
                }}
                className="w-full py-3.5 game-pill-btn game-pill-green text-sm shadow-xl flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>ENTER MATCH ARENA</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}