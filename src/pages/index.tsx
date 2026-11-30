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
  Zap,
  Bot,
  ArrowLeft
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
  resolveUserTotalXP,
  getScopedUserProfile,
  setScopedUserProfile
} from '@/utils/user';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import { useSocket } from '@/providers/SocketProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { formatPrizeBadge } from '@/lib/tournamentUtils';
import { DesktopHeroLanding } from '@/components/landing/DesktopHeroLanding';

export default function HomePage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { onlineStats } = useSocket();
  const { address, isConnected } = useAccount();
  const { user: privyUser } = useUser();

  const [mounted, setMounted] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isDailyBonusOpen, setIsDailyBonusOpen] = useState(false);
  const [isDailyRewardReady, setIsDailyRewardReady] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isJoinCodeModalOpen, setIsJoinCodeModalOpen] = useState(false);
  const [joinRoomCode, setJoinRoomCode] = useState('');
  const [joinRoomGame, setJoinRoomGame] = useState<'chess' | 'checkers' | 'ludo'>('chess');
  const [selectedGameForLobby, setSelectedGameForLobby] = useState<GameOption | null>(null);

  const [liveUser, setLiveUser] = useState<any>(null);
  const [liveLeaderboardStats, setLiveLeaderboardStats] = useState<any>(null);
  const [top3Players, setTop3Players] = useState<any[]>([]);
  const [liveTournaments, setLiveTournaments] = useState<any[]>([]);
  const [isClaimingReward, setIsClaimingReward] = useState(false);
  const [selectedChampion, setSelectedChampion] = useState<any>(null);
  const [desktopView, setDesktopView] = useState<'landing' | 'app'>('landing');

  useEffect(() => {
    if (router.query.app === 'true' || isConnected || Boolean(privyUser)) {
      setDesktopView('app');
    }
  }, [router.query.app, isConnected, privyUser]);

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

      if (hasAuth || isConnected || Boolean(privyUser) || isOnboarded || router.query.app === 'true') {
        setDesktopView('app');
      }

      if (hasAuth && !isOnboarded) {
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

    const scopedCached = getScopedUserProfile(effectiveAddress);
    if (scopedCached) setLiveUser(scopedCached);

    const customUsername = getCustomOnboardingUsername(effectiveAddress) || privyUser?.farcaster?.username || privyUser?.twitter?.username || `player_${effectiveAddress.slice(2, 8)}`;
    const avatarUrl = selectedChampion?.image || resolveAppAvatar({ privyUser, address: effectiveAddress });

    api.auth.verifyWallet(effectiveAddress, NETWORK_CHAIN_ID, customUsername, avatarUrl)
      .then((data) => {
        if (data?.user) {
          setLiveUser(data.user);
          if (data.user.username) {
            try {
              localStorage.setItem('bsf_custom_username', data.user.username);
              localStorage.setItem(`bsf_custom_username_${effectiveAddress}`, data.user.username);
            } catch (e) {}
          }
          if (data.user.avatarUrl) {
            try { localStorage.setItem('bsf_user_avatar', data.user.avatarUrl); } catch (e) {}
          }
          setScopedUserProfile(data.user, effectiveAddress);

          // Check if daily bonus is ready to claim today
          const lastCheckIn = data.user?.profile?.lastCheckIn;
          const claimed = lastCheckIn
            ? (Date.now() - new Date(lastCheckIn).getTime()) < 20 * 60 * 60 * 1000
            : false;
          setIsDailyRewardReady(!claimed);
        }
      })
      .catch((err) => {
        console.warn('Could not sync user profile:', err.message);
      });

    // Fetch authoritative live leaderboard match stats (XP, Rating, Win Rate)
    fetch(`/api/leaderboard?wallet=${encodeURIComponent(effectiveAddress)}&timeframe=all_time`)
      .then((r) => r.json())
      .then((data) => {
        if (data.players && Array.isArray(data.players)) {
          setTop3Players(data.players.slice(0, 3));
          const matched = data.players.find(
            (p: any) => (p.address && p.address.toLowerCase() === effectiveAddress.toLowerCase()) ||
                        (p.username && p.username.toLowerCase() === customUsername.toLowerCase())
          );
          if (matched) setLiveLeaderboardStats(matched);
        }
        if (data.currentUser) {
          setLiveLeaderboardStats(data.currentUser);
        }
      })
      .catch(console.warn);
  }, [address, privyUser, mounted, selectedChampion]);

  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  // Synchronize Live Tournaments & Global Leaderboard from Backend
  useEffect(() => {
    try {
      const cachedTourneys = localStorage.getItem('nexplay_cached_tournaments');
      if (cachedTourneys) {
        const parsed = JSON.parse(cachedTourneys);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setLiveTournaments(parsed);
        }
      }
    } catch (e) {}

    api.tournaments.list()
      .then((data) => {
        if (data.tournaments && Array.isArray(data.tournaments)) {
          setLiveTournaments(data.tournaments);
          try {
            localStorage.setItem('nexplay_cached_tournaments', JSON.stringify(data.tournaments));
          } catch (e) {}
        }
      })
      .catch(console.warn);

    fetch('/api/leaderboard?timeframe=all_time')
      .then((r) => r.json())
      .then((data) => {
        if (data.players && Array.isArray(data.players) && data.players.length > 0) {
          setTop3Players(data.players.slice(0, 3));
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
          icon: 'live',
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
            title: isCheckIn ? 'Daily Login Reward' : '$NEX & SR Update',
            desc: tx.description || `Awarded +${tx.amount} $NEX`,
            time: tx.createdAt ? new Date(tx.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently',
            icon: isCheckIn ? 'reward' : 'xp',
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
            title: `1v1 Battle Open: ${b.gameType || 'CHESS'}`,
            desc: `Challenger: @${b.challengerUsername || 'Challenger'} is waiting`,
            time: 'Open',
            icon: 'battle',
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
            title: `Tournament Cup: ${liveCup.name || 'BSF Championship'}`,
            desc: `Prize Pool: ${formatPrizeBadge(liveCup.prizePool)} • Registration Open`,
            time: 'Live',
            icon: 'cup',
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
          title: 'Welcome to NexPlay!',
          desc: 'Play ranked Chess, Checkers, and Ludo to earn $NEX and level up.',
          time: 'Now',
          icon: 'welcome',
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
        isLush ? 'bg-transparent text-[#0F172A]' : 'bg-[#080C14] text-white'
      }`}>
        <Head>
          <title>NexPlay | Command Center</title>
        </Head>
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-[0_0_25px_rgba(34,197,94,0.5)] animate-pulse mb-3 overflow-hidden">
          <img src="/NEXPLAY_logo.jpg" alt="NexPlay" className="w-full h-full object-cover rounded-[14px]" />
        </div>
        <div className="w-5 h-5 border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const avatarSrc = selectedChampion?.image || liveUser?.avatarUrl || liveUser?.profile?.avatarUrl;

  // Standalone Full-Screen Marketing Landing Page
  if (desktopView === 'landing') {
    return (
      <div className="w-full min-h-screen">
        <Head>
          <title>NexPlay | Onchain Arcade & Competitive Board Gaming on Base</title>
        </Head>
        <DesktopHeroLanding
          onLaunchApp={() => {
            playSound('button');
            router.push('/onboarding');
          }}
          onlineStats={onlineStats}
        />
      </div>
    );
  }

  return (
    <div className={`min-h-screen font-sans selection:bg-[#2F69FF]/30 select-none relative overflow-x-hidden flex flex-col flex-1 ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>NexPlay | Command Center</title>
      </Head>

      <main className="max-w-md md:max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2 sm:pt-safe-top md:pt-4 flex-1 flex flex-col w-full pb-8">
        
        {/* ========================================================================= */}
        {/* 1. MOBILE-ONLY VIEW (< md): ROOMY NATURAL SCROLLING MINIAPP LAYOUT        */}
        {/* ========================================================================= */}
        <div className="md:hidden space-y-4">
          {/* NexPlay Mobile Brand Header */}
          <div className="flex items-center justify-between pb-1 flex-shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-[0_0_12px_rgba(34,197,94,0.4)] overflow-hidden flex-shrink-0">
                <img
                  src="/NEXPLAY_logo.jpg"
                  alt="NexPlay Logo"
                  className="w-full h-full object-cover rounded-[12px]"
                />
              </div>
              <span className={`text-base font-black tracking-wider font-game uppercase ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                NEXPLAY
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setIsDailyBonusOpen(true);
                }}
                className={`h-9 px-3 rounded-2xl border flex items-center gap-1.5 font-game text-xs transition-all active:scale-95 shadow-sm ${
                  isDailyRewardClaimed
                    ? isLush
                      ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
                      : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8]'
                    : isLush 
                      ? 'bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] border-[#F59E0B] text-[#78350F] shadow-[0_0_10px_rgba(245,158,11,0.5)] animate-pulse' 
                      : 'bg-gradient-to-b from-[#B45309] to-[#78350F] border-[#F59E0B] text-[#FEF3C7] shadow-[0_0_10px_rgba(245,158,11,0.5)] animate-pulse'
                }`}
              >
                <Flame className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B]" />
                <span>{isDailyRewardClaimed ? `${liveUser?.profile?.currentStreak || 1}D` : 'SPIN'}</span>
              </button>

              <ThemeToggle />

              <button
                onClick={() => {
                  router.push('/notifications');
                }}
                className={`w-9 h-9 rounded-2xl border flex items-center justify-center transition-all relative active:scale-95 shadow-sm ${
                  isLush 
                    ? 'bg-white border-[#BBF7D0]' 
                    : 'bg-[#0E1626] border-[#1E293B]'
                }`}
              >
                <img src={isLush ? "/assets/cartoon_ui/green/mail.png" : "/assets/cartoon_ui/blue/mail.png"} alt="Notifications" className="w-4.5 h-4.5 object-contain" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#EF4444] border-2 border-white shadow-sm animate-pulse" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Profile & Level Hero Card */}
          <div className="theme-card-hero p-4 rounded-3xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <Link href="/profile">
                  <div className={`relative w-12 h-12 rounded-2xl flex items-center justify-center text-xs font-black shadow-md hover:scale-105 transition-all cursor-pointer overflow-hidden p-0.5 group flex-shrink-0 ${
                    isLush 
                      ? 'bg-[#ECFDF5] border-2 border-[#22C55E] text-[#15803D]' 
                      : 'bg-[#080E1C] border-2 border-[#38BDF8] text-white'
                  }`}>
                    {avatarSrc ? (
                      <img 
                        src={avatarSrc} 
                        alt={displayName} 
                        onError={(e: any) => { e.target.style.display = 'none'; }}
                        className="w-full h-full object-cover rounded-xl" 
                      />
                    ) : (
                      <span className="font-game text-base">{userInitials}</span>
                    )}
                    <div className="absolute bottom-0.5 right-0.5 w-3 h-3 rounded-full bg-[#22C55E] border-2 border-white shadow-[0_0_5px_#22C55E]" />
                  </div>
                </Link>

                <div className="min-w-0">
                  <h1 className={`text-base font-game tracking-wide truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    @{displayName}
                  </h1>
                  {address && (
                    <p className={`text-[10px] font-mono truncate opacity-75 ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                      {address.slice(0, 6)}...{address.slice(-4)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Mobile Level & XP Progress Bar */}
            {(() => {
              const rawXp = resolveUserTotalXP({ liveUser });
              const totalXp = liveLeaderboardStats?.xp ? Math.max(rawXp, Number(liveLeaderboardStats.xp)) : rawXp;
              const xpDetails = calculateLevelFromXP(totalXp);

              return (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className={`font-game uppercase tracking-wider flex items-center gap-1 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                      <Zap className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
                      <span>Level {xpDetails.level} • Progression</span>
                    </span>
                    <span className={`font-mono font-bold text-xs ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>
                      {xpDetails.currentLevelXP} / {xpDetails.levelXpNeeded} <span className="text-[#F59E0B] font-black">$NEX</span>
                    </span>
                  </div>
                  <div className={`h-3 rounded-full border p-0.5 overflow-hidden flex items-center relative ${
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
                  <div className={`flex items-center justify-between text-[10px] font-mono px-0.5 opacity-75 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                    <span>Next: Level {xpDetails.level + 1}</span>
                    <span>{xpDetails.totalLifetimeXP.toLocaleString()} Total $NEX</span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Daily Spin Readiness Hero Chip */}
          {isDailyRewardReady && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => {
                playSound('button');
                setIsDailyBonusOpen(true);
              }}
              className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer transition-all shadow-sm ${
                isLush
                  ? 'bg-gradient-to-r from-[#DCFCE7] to-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
                  : 'bg-gradient-to-r from-[#1E293B] to-[#0E1424] border-[#38BDF8]/40 text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                  isLush ? 'bg-[#16A34A] text-white' : 'bg-[#2563EB] text-white'
                }`}>
                  <Sparkles className="w-4 h-4 animate-spin" />
                </div>
                <div>
                  <h4 className="text-xs font-bold leading-tight">Daily Spin Ready</h4>
                  <p className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                    Tap to spin the wheel & claim free bonus $NEX
                  </p>
                </div>
              </div>
              <span className={`text-[10px] font-black px-2.5 py-1 rounded-xl uppercase ${
                isLush ? 'bg-[#16A34A] text-white' : 'bg-[#38BDF8] text-black'
              }`}>
                Spin
              </span>
            </motion.div>
          )}

          {/* Mobile Game Cards List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className={`text-sm font-game uppercase tracking-wider flex items-center gap-1.5 ${
                isLush ? 'text-[#14532D]' : 'text-white'
              }`}>
                <Gamepad2 className={`w-4.5 h-4.5 ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`} /> Arcade Arena
              </h3>
              <span className={`text-[11px] font-mono font-bold ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>
                3 Live Modes
              </span>
            </div>

            <div className="space-y-3">
              {ARCADE_GAMES.map((game, idx) => (
                <motion.div
                  key={game.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.05 + idx * 0.05, type: 'spring', damping: 22, stiffness: 260 }}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => {
                    setSelectedGameForLobby(game);
                  }}
                  className={`p-3.5 sm:p-4 rounded-3xl border flex items-center justify-between gap-3.5 transition-all duration-150 cursor-pointer group relative overflow-hidden select-none ${
                    isLush
                      ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] shadow-[0_4px_16px_rgba(20,83,45,0.08)] active:shadow-none'
                      : 'bg-[#0E1626] border-[#1E293B] hover:border-[#38BDF8]/60 shadow-[0_4px_16px_rgba(0,0,0,0.4)] active:shadow-none'
                  }`}
                >
                  <div className={`w-16 h-16 min-w-[64px] min-h-[64px] max-w-[64px] max-h-[64px] rounded-2xl border-2 overflow-hidden flex-shrink-0 group-hover:scale-105 transition-all relative shadow-md ${
                    isLush ? 'bg-[#F0FDF4] border-[#86EFAC]' : 'bg-[#080C14] border-[#1E293B]'
                  }`}>
                    <img
                      src={game.image}
                      alt={game.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1">
                    <h4 className={`text-sm sm:text-base font-game uppercase tracking-wide truncate ${
                      isLush ? 'text-[#0F172A] group-hover:text-[#15803D]' : 'text-white group-hover:text-[#38BDF8]'
                    }`}>
                      {game.name}
                    </h4>
                    <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      {game.tagline}
                    </p>
                    <div className="flex items-center gap-2 text-[10px] font-mono">
                      <span className={`flex items-center gap-1 ${isLush ? 'text-[#16A34A]' : 'text-[#22C55E]'}`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                        {game.players}
                      </span>
                    </div>
                  </div>

                  <div className="flex-shrink-0">
                    <button className="game-pill-btn game-pill-green px-3.5 py-2 text-xs font-bold shadow-md flex items-center justify-center gap-1">
                      <span>PLAY</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* 2. DESKTOP VIEW (>= md): ESPORTS WORKSTATION                                */}
        {/* ========================================================================= */}
        <div className="hidden md:block">
          {/* INTERACTIVE ESPORTS WORKSTATION APP */}
          <div className="space-y-8 max-w-7xl mx-auto px-4 py-2">
            {/* DESKTOP HERO BILLBOARD & QUICK COMMAND ROW */}
            <div className="grid grid-cols-12 gap-6 items-stretch">
            {/* Player Progression Billboard (Col 7) */}
            <div className={`col-span-7 p-6 rounded-3xl border flex flex-col justify-between relative overflow-hidden ${
              isLush 
                ? 'bg-gradient-to-br from-white via-[#F0FDF4] to-[#DCFCE7] border-[#86EFAC] shadow-[0_8px_30px_rgba(34,197,94,0.1)]' 
                : 'bg-gradient-to-br from-[#0E1626] via-[#0A101D] to-[#060A14] border-[#1E293B] shadow-[0_8px_30px_rgba(0,0,0,0.5)]'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <Link href="/profile">
                    <div className={`relative w-16 h-16 rounded-2xl flex items-center justify-center text-base font-black shadow-lg hover:scale-105 transition-all cursor-pointer overflow-hidden p-0.5 border-2 group ${
                      isLush ? 'border-[#22C55E] bg-[#DCFCE7]' : 'border-[#38BDF8] bg-[#080E1C]'
                    }`}>
                      {avatarSrc ? (
                        <img 
                          src={avatarSrc} 
                          alt={displayName} 
                          className="w-full h-full object-cover rounded-xl group-hover:scale-110 transition-transform" 
                        />
                      ) : (
                        <span className="font-game text-xl">{userInitials}</span>
                      )}
                      <div className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-[#22C55E] border-2 border-white shadow-[0_0_8px_#22C55E]" />
                    </div>
                  </Link>

                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className={`text-xl font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                        @{displayName}
                      </h2>
                    </div>
                    <p className={`text-xs font-mono mt-0.5 ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                      {address ? `${address.slice(0, 8)}...${address.slice(-6)}` : 'Guest Pilot'} • Rating: <strong className="text-[#22C55E]">{(liveUser?.profile?.elo || 1200).toLocaleString()} SR</strong>
                    </p>
                  </div>
                </div>

                {/* Daily Streak Trigger */}
                <button
                  onClick={() => {
                    playSound('button');
                    setIsDailyBonusOpen(true);
                  }}
                  className={`h-11 px-4 rounded-2xl border flex items-center gap-2 font-game text-xs transition-all hover:scale-105 active:scale-95 shadow-md ${
                    isDailyRewardClaimed
                      ? isLush ? 'bg-white border-[#86EFAC] text-[#15803D]' : 'bg-[#131C31] border-[#1E293B] text-[#94A3B8]'
                      : 'bg-gradient-to-r from-[#F59E0B] to-[#D97706] text-white border-transparent animate-pulse shadow-[0_0_15px_rgba(245,158,11,0.4)]'
                  }`}
                >
                  <Flame className="w-4 h-4 fill-current" />
                  <span>{isDailyRewardClaimed ? `${liveUser?.profile?.currentStreak || 1}D Streak` : 'SPIN DAILY WHEEL'}</span>
                </button>
              </div>

              {/* XP Progress */}
              {(() => {
                const rawXp = resolveUserTotalXP({ liveUser });
                const totalXp = liveLeaderboardStats?.xp ? Math.max(rawXp, Number(liveLeaderboardStats.xp)) : rawXp;
                const xpDetails = calculateLevelFromXP(totalXp);

                return (
                  <div className="space-y-2 pt-4">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className={`font-game uppercase tracking-wider flex items-center gap-1.5 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                        <Zap className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B]" />
                        <span>Level {xpDetails.level} Grandmaster Progression</span>
                      </span>
                      <span className="font-mono font-bold text-[#22C55E]">
                        {xpDetails.currentLevelXP.toLocaleString()} / {xpDetails.levelXpNeeded.toLocaleString()} <span className="text-[#F59E0B]">$NEX</span>
                      </span>
                    </div>
                    <div className={`h-3 rounded-full border p-0.5 overflow-hidden flex items-center ${
                      isLush ? 'bg-[#DCFCE7] border-[#86EFAC]' : 'bg-[#080E1C] border-[#1E293B]'
                    }`}>
                      <div 
                        className="h-full rounded-full bg-gradient-to-r from-[#22C55E] via-[#00E5FF] to-[#3B82F6] transition-all duration-500 shadow-sm"
                        style={{ width: `${Math.min(100, Math.max(5, xpDetails.progressPercent))}%` }}
                      />
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Featured Tournament & Direct Join Widget (Col 5) */}
            <div className={`col-span-5 p-5 rounded-3xl border flex flex-col justify-between ${
              isLush ? 'bg-white border-[#BBF7D0] shadow-sm' : 'bg-[#0E1626] border-[#1E293B] shadow-lg'
            }`}>
              <div className="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#F59E0B]" />
                  <span className={`text-xs font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    Active Esports League
                  </span>
                </div>
                <Link href="/tournaments">
                  <span className="text-[11px] font-game text-[#22C55E] hover:underline cursor-pointer flex items-center gap-1">
                    All Cups <ChevronRight className="w-3 h-3" />
                  </span>
                </Link>
              </div>

              <div className="py-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <h4 className={`text-sm font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    {activeTournament ? (activeTournament.name || activeTournament.title) : 'Lil Pudgys Global Open'}
                  </h4>
                  <span className="px-2 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] text-[10px] font-mono font-bold">
                    {activeTournament?.status || 'REGISTRATION OPEN'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className={isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}>
                    Prize Pool: <strong className="text-[#F59E0B] font-mono">{formatPrizeBadge(activeTournament?.prizePool)}</strong>
                  </span>
                  <span className={`font-mono text-[11px] ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                    {activeTournament?.participants?.length || 12} / {activeTournament?.maxParticipants || 16} Pilots
                  </span>
                </div>
              </div>

              {/* Action Buttons: Bracket & Join */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link href={`/tournaments/${activeTournament?._id || activeTournament?.id || 'tourney_lil_pudgys_16'}`}>
                  <button
                    onClick={() => playSound('button')}
                    className={`w-full py-2.5 px-3 rounded-xl border text-xs font-game uppercase tracking-wider transition-all hover:scale-102 active:scale-98 ${
                      isLush 
                        ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' 
                        : 'bg-[#080C14] hover:bg-[#131F38] border-[#1E293B] text-white'
                    }`}
                  >
                    Bracket & Rules
                  </button>
                </Link>
                <Link href={`/tournaments/${activeTournament?._id || activeTournament?.id || 'tourney_lil_pudgys_16'}`}>
                  <button
                    onClick={() => playSound('button')}
                    className="w-full py-2.5 px-3 game-pill-btn game-pill-green text-xs font-bold shadow-md hover:scale-102 active:scale-98 transition-transform text-center"
                  >
                    Join Tournament
                  </button>
                </Link>
              </div>
            </div>
          </div>

          {/* ANICHESS 3-CARD GAME WORKSTATION GRID */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className={`text-xl font-game uppercase tracking-wider flex items-center gap-2.5 ${
                isLush ? 'text-[#14532D]' : 'text-white'
              }`}>
                <Gamepad2 className="w-6 h-6 text-[#22C55E]" /> Arena Workstation
              </h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    playSound('button');
                    setIsGuideOpen(true);
                  }}
                  className={`h-9 px-3.5 rounded-xl border flex items-center gap-1.5 text-xs font-game transition-all hover:scale-105 active:scale-95 ${
                    isLush ? 'bg-white border-[#BBF7D0] text-[#15803D]' : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>How to Play & Rules</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-6">
              {ARCADE_GAMES.map((game, idx) => (
                <motion.div
                  key={game.id}
                  initial={{ opacity: 0, y: 25 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 + idx * 0.1, type: 'spring', damping: 24, stiffness: 240 }}
                  whileHover={{ y: -4 }}
                  className={`rounded-3xl border flex flex-col justify-between transition-all duration-200 overflow-hidden relative shadow-lg group ${
                    isLush 
                      ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] hover:shadow-[0_12px_32px_rgba(34,197,94,0.15)]' 
                      : 'bg-[#0E1626] border-[#1E293B] hover:border-[#22C55E]/60 hover:shadow-[0_12px_32px_rgba(0,0,0,0.6)]'
                  }`}
                >
                  {/* High-Impact 3D Card Artwork */}
                  <div className="relative h-48 w-full overflow-hidden bg-black/40">
                    <img
                      src={game.image}
                      alt={game.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    
                    {/* Live Online Badge */}
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-[10px] font-mono font-bold text-white flex items-center gap-1.5 shadow-md">
                      <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
                      <span>{game.players}</span>
                    </div>

                    {/* Game Category Badge */}
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-[#22C55E]/20 backdrop-blur-md border border-[#22C55E]/40 text-[10px] font-mono font-bold text-[#22C55E]">
                      {game.id === 'chess' ? 'FIDE STANDARDS' : game.id === 'checkers' ? 'RAPID JUMPS' : '4P PARTY RACE'}
                    </div>

                    {/* Bottom Title on Image */}
                    <div className="absolute bottom-3 left-4 right-4">
                      <h4 className="text-xl font-game uppercase tracking-wide text-white drop-shadow-md">
                        {game.name}
                      </h4>
                      <p className="text-xs text-white/80 line-clamp-1">
                        {game.tagline}
                      </p>
                    </div>
                  </div>

                  {/* Desktop Quick Mode Launcher Pills */}
                  <div className="p-5 space-y-4">
                    <div>
                      <span className={`text-[10px] font-game uppercase tracking-wider block mb-2 opacity-70 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                        Quick Matchmaking
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => {
                            playSound('button');
                            router.push(`/game/${game.id}/matchmaking`);
                          }}
                          className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all hover:scale-102 active:scale-98 ${
                            isLush 
                              ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' 
                              : 'bg-[#080C14] hover:bg-[#131F38] border-[#1E293B] text-white'
                          }`}
                        >
                          <Zap className="w-3.5 h-3.5 text-[#00E5FF]" />
                          <span>1v1 Ranked</span>
                        </button>

                        <button
                          onClick={() => {
                            playSound('button');
                            router.push(`/game/${game.id}/play?mode=practice`);
                          }}
                          className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all hover:scale-102 active:scale-98 ${
                            isLush 
                              ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' 
                              : 'bg-[#080C14] hover:bg-[#131F38] border-[#1E293B] text-[#94A3B8] hover:text-white'
                          }`}
                        >
                          <Bot className="w-3.5 h-3.5 text-[#FACC15]" />
                          <span>AI Practice</span>
                        </button>
                      </div>
                    </div>

                    {/* Primary CTA Play Button */}
                    <button
                      onClick={() => {
                        playSound('cardSelect');
                        setSelectedGameForLobby(game);
                      }}
                      className="w-full py-3 game-pill-btn game-pill-green text-xs font-bold shadow-md flex items-center justify-center gap-2 group-hover:scale-102 transition-transform"
                    >
                      <span>LAUNCH ARENA</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          {/* DESKTOP ESPORTS HUB: LIVE BATTLES & LEADERBOARD SPOTLIGHT */}
          <div className="grid grid-cols-12 gap-6 pt-2">
            {/* Live Activity & Victories Feed (Col 6) */}
            <div className={`col-span-6 p-5 rounded-3xl border space-y-3 ${
              isLush ? 'bg-white border-[#BBF7D0] shadow-sm' : 'bg-[#0E1626] border-[#1E293B]'
            }`}>
              <div className="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Swords className="w-4 h-4 text-[#22C55E]" />
                  <h4 className={`text-xs font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    Live Arena Activity Feed
                  </h4>
                </div>
                <span className="text-[10px] font-mono text-[#22C55E] flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
                  Realtime
                </span>
              </div>

              <div className="space-y-2">
                {notifications.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between text-xs transition-all ${
                      isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="text-base">{item.icon}</span>
                      <div>
                        <p className={`font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{item.title}</p>
                        <p className={`text-[11px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>{item.desc}</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-gray-400">{item.time}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Leaderboard Spotlight (Col 6) */}
            <div className={`col-span-6 p-5 rounded-3xl border flex flex-col justify-between ${
              isLush ? 'bg-white border-[#BBF7D0] shadow-sm' : 'bg-[#0E1626] border-[#1E293B]'
            }`}>
              <div className="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/5">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#F59E0B]" />
                  <h4 className={`text-xs font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    Grandmaster Standings
                  </h4>
                </div>
                <Link href="/leaderboard">
                  <span className="text-[11px] font-game text-[#22C55E] hover:underline cursor-pointer flex items-center gap-1">
                    Full Leaderboard <ChevronRight className="w-3 h-3" />
                  </span>
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-3 py-3">
                {(top3Players.length > 0 ? top3Players : [
                  { rank: 1, username: 'Satoshi.eth', score: 2450, avatar: '/images/nfts/lil_pudgy.png' },
                  { rank: 2, username: 'GrandmasterX', score: 2320, avatar: '/assets/heroes/hero_knight.png' },
                  { rank: 3, username: 'QueenGambit', score: 2190, avatar: '/images/nfts/cryptopunk.png' },
                ]).map((pilot, idx) => {
                  const rank = idx + 1;
                  const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉';
                  const pName = pilot.username || pilot.name || `Pilot ${pilot.address ? pilot.address.slice(0, 6) : idx + 1}`;
                  const pAvatar = pilot.avatar || pilot.avatarUrl || (rank === 1 ? '/images/nfts/lil_pudgy.png' : rank === 2 ? '/assets/heroes/hero_knight.png' : '/images/nfts/cryptopunk.png');
                  const pRating = pilot.score || pilot.elo || 1200;

                  return (
                    <div
                      key={pilot.id || pilot.address || idx}
                      className={`p-3 rounded-2xl border text-center space-y-1 relative overflow-hidden transition-all hover:scale-102 ${
                        isLush ? 'bg-[#F0FDF4] border-[#86EFAC]' : 'bg-[#080C14] border-[#1E293B]'
                      }`}
                    >
                      <span className="absolute top-1 right-2 text-sm">{medal}</span>
                      <div className="w-10 h-10 rounded-xl overflow-hidden mx-auto border border-white/20">
                        <img src={pAvatar} alt={pName} className="w-full h-full object-cover" />
                      </div>
                      <p className={`text-xs font-bold truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{pName}</p>
                      <p className="text-[10px] font-mono text-[#22C55E] font-bold">{pRating.toLocaleString()} SR</p>
                    </div>
                  );
                })}
              </div>

              <Link href="/leaderboard">
                <button className={`w-full py-2.5 rounded-xl border text-xs font-game uppercase tracking-wider transition-all ${
                  isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D] hover:bg-[#BBF7D0]' : 'bg-[#131C31] hover:bg-[#1E293B] border-[#1E293B] text-white'
                }`}>
                  Compete for Weekly $NEX Prize Pool
                </button>
              </Link>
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
        <div className="fixed inset-0 z-50 flex justify-end bg-black/75 animate-in fade-in duration-150 select-none">
          <div className={`w-full max-w-sm h-full p-4 flex flex-col justify-between select-none shadow-2xl overflow-y-auto transform-gpu ${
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 animate-in fade-in select-none"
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
                    router.push(`/game/${joinRoomGame}/play?mode=live&roomId=${joinRoomCode.trim()}`);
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