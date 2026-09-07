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
  Mic
} from 'lucide-react';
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
import ThemeToggle from '@/components/ui/ThemeToggle';

export default function HomePage() {
  const router = useRouter();
  const { isLush } = useTheme();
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
  const [liveTournaments, setLiveTournaments] = useState<any[]>([]);
  const [isClaimingReward, setIsClaimingReward] = useState(false);
  const [selectedChampion, setSelectedChampion] = useState<any>(null);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const isOnboarded = localStorage.getItem('bsf_onboarding_completed') === 'true' || sessionStorage.getItem('bsf_onboarding_done') === 'true';
      if (!isOnboarded) {
        router.replace('/onboarding');
      }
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

  // Synchronize Live User State from Backend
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
            title: isCheckIn ? '🔥 Daily Login Reward' : '⚡ XP & Elo Update',
            desc: tx.description || `Awarded +${tx.amount} XP`,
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
          desc: 'Play ranked Chess, Checkers, and Ludo to earn XP and level up.',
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

  const handleClaimDailyReward = async () => {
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
      const res = await api.users.checkIn(targetUserId);
      const data = (res as any)?.data || res;

      const xpGained = data?.xpAwarded !== undefined ? data.xpAwarded : 50;
      const newStreak = data?.currentStreak || data?.streak || 1;
      toast.success(`🎉 +${xpGained} XP Claimed! Streak: ${newStreak} Days`, { icon: '🔥' });
      
      setLiveUser((prev: any) => {
        const base = prev || { id: targetUserId, wallet: effectiveAddress };
        const newXp = (base.profile?.xp || base.profile?.lifetimeXp || base.xp || 0) + xpGained;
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
      setIsDailyBonusOpen(false);
    } catch (err: any) {
      toast.error(err.message || 'Reward already claimed today');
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
      players: liveCatalogue.find((g) => g.id === 'chess')?.active ? 'Live Ranked' : '58 Online',
      image: '/images/chess_3d.jpg',
      route: '/game/chess/play'
    },
    {
      id: 'checkers',
      name: 'Checkers 3D',
      tagline: 'High-Speed Multi-Jump Battles',
      players: liveCatalogue.find((g) => g.id === 'checkers')?.active ? 'Live Ranked' : '42 Online',
      image: '/images/checkers_3d.jpg',
      route: '/game/checkers/play'
    },
    {
      id: 'ludo',
      name: 'Ludo 3D',
      tagline: 'Multiplayer Token Race',
      players: liveCatalogue.find((g) => g.id === 'ludo')?.active ? 'Live Ranked' : '76 Online',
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
        {/* 1. MOBILE TOP HEADER (BRAND, STREAK, THEME, NOTIFICATIONS)*/}
        {/* ======================================================== */}
        <div className="md:hidden flex flex-col gap-3">
          <div className="flex items-center justify-between">
            
            {/* NexPlay Logo */}
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-[0_0_15px_rgba(34,197,94,0.4)] overflow-hidden flex-shrink-0">
                <img
                  src="/NEXPLAY_logo.jpg"
                  alt="NexPlay Logo"
                  className="w-full h-full object-cover rounded-[14px]"
                />
              </div>
            </div>

            {/* Top Right Quick Actions */}
            <div className="flex items-center gap-1.5">
              {/* Whitepaper / Guide Button */}
              <button
                onClick={() => {
                  playSound('button');
                  setIsGuideOpen(true);
                }}
                className={`h-10 px-2.5 rounded-2xl border-t border-x shadow-[0_3px_0_rgba(0,0,0,0.3)] active:translate-y-0.5 active:shadow-none flex items-center gap-1 font-game text-[11px] transition-all touch-target ${
                  isLush 
                    ? 'bg-gradient-to-b from-[#DCFCE7] to-[#BBF7D0] border-t-[#F0FDF4] border-[#86EFAC] text-[#15803D]' 
                    : 'bg-gradient-to-b from-[#1E293B] to-[#0F172A] border-t-[#334155] border-[#1E293B] text-[#38BDF8]'
                }`}
                title="NexPlay Guide & Architecture"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Guide</span>
              </button>

              {/* Daily Streak Sprite Button */}
              <button
                onClick={() => {
                  playSound('button');
                  setIsDailyBonusOpen(true);
                }}
                className={`h-10 px-3 rounded-2xl border-t border-x shadow-[0_3px_0_rgba(0,0,0,0.3)] active:translate-y-0.5 active:shadow-none flex items-center gap-1.5 font-game text-xs transition-all touch-target ${
                  isLush 
                    ? 'bg-gradient-to-b from-[#FEF3C7] to-[#FDE68A] border-t-[#FFFBEB] border-[#F59E0B] text-[#78350F]' 
                    : 'bg-gradient-to-b from-[#78350F]/80 to-[#451A03] border-t-[#B45309] border-[#78350F] text-[#FDE68A]'
                }`}
              >
                <Flame className="w-4 h-4 text-[#78350F] fill-[#78350F]" />
                <span>{liveUser?.profile?.currentStreak || 1}D</span>
              </button>

              {/* Theme Switcher Toggle */}
              <ThemeToggle />

              {/* Mail/Notification Sprite Button */}
              <button
                onClick={() => {
                  playSound('button');
                  router.push('/notifications');
                }}
                className={`w-10 h-10 rounded-2xl border-t border-x shadow-[0_3px_0_rgba(0,0,0,0.3)] active:translate-y-0.5 active:shadow-none flex items-center justify-center transition-all relative touch-target ${
                  isLush 
                    ? 'bg-gradient-to-b from-[#E0F2FE] to-[#BAE6FD] border-t-[#F0F9FF] border-[#7DD3FC]' 
                    : 'bg-gradient-to-b from-[#1E293B] to-[#0F172A] border-t-[#334155] border-[#0F172A]'
                }`}
              >
                <img src={isLush ? "/assets/cartoon_ui/green/mail.png" : "/assets/cartoon_ui/blue/mail.png"} alt="Notifications" className="w-5 h-5 object-contain drop-shadow" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-[#EF4444] border border-white shadow-sm animate-pulse" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* ======================================================== */}
        {/* RESPONSIVE 2-COLUMN GRID ON DESKTOP                      */}
        {/* ======================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* ====================================================== */}
          {/* LEFT COLUMN: HERO USER CARD & 3D ARCADE GAME GRID      */}
          {/* ====================================================== */}
          <div className="lg:col-span-8 space-y-6">
            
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
                      <span className={`hidden sm:inline-flex px-2.5 py-0.5 rounded-lg text-[10px] font-game uppercase tracking-wider ${
                        isLush 
                          ? 'bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D]' 
                          : 'bg-[#2563EB]/25 border border-[#38BDF8]/40 text-[#38BDF8]'
                      }`}>
                        LVL {calculateLevelFromXP(resolveUserTotalXP({ liveUser })).level}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 sm:mt-1">
                      <span className={`sm:hidden px-2 py-0.5 rounded-md text-[9px] font-game uppercase tracking-wider ${
                        isLush 
                          ? 'bg-[#DCFCE7] border border-[#86EFAC] text-[#15803D]' 
                          : 'bg-[#2563EB]/25 border border-[#38BDF8]/40 text-[#38BDF8]'
                      }`}>
                        LVL {calculateLevelFromXP(resolveUserTotalXP({ liveUser })).level}
                      </span>
                      <p className={`text-[10px] sm:text-xs font-mono truncate ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                        {address ? `${address.slice(0, 6)}...${address.slice(-4)}` : NETWORK_NAME}
                      </p>
                    </div>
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

              {/* XP Progression Bar Capsule */}
              {(() => {
                const xpDetails = calculateLevelFromXP(resolveUserTotalXP({ liveUser }));
                return (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className={`font-game uppercase tracking-wider ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                        ⭐ XP PROGRESSION (LVL {xpDetails.level})
                      </span>
                      <span className={`font-mono font-bold ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>
                        {xpDetails.currentLevelXP} / {xpDetails.levelXpNeeded} XP <span className="opacity-70 font-normal">({xpDetails.totalLifetimeXP.toLocaleString()} Total XP)</span>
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
                            ? 'bg-gradient-to-r from-[#4ADE80] via-[#22C55E] to-[#15803D]' 
                            : 'bg-gradient-to-r from-[#2563EB] to-[#38BDF8]'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(5, xpDetails.progressPercent))}%` }}
                      />
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* ARCADE ARENA GAMES */}
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <h3 className={`text-sm sm:text-base font-game uppercase tracking-wider flex items-center gap-2 ${
                  isLush ? 'text-[#14532D]' : 'text-white'
                }`}>
                  <Gamepad2 className={`w-5 h-5 ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`} /> Arcade Arena
                </h3>
                
                {/* Direct Join with Friend Room Code Button */}
                <button
                  onClick={() => {
                    playSound('button');
                    setIsJoinCodeModalOpen(true);
                  }}
                  className={`text-xs font-game px-3.5 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all active:scale-95 shadow-sm hover:scale-105 ${
                    isLush 
                      ? 'bg-gradient-to-r from-[#DCFCE7] to-[#BBF7D0] border-[#86EFAC] text-[#15803D] hover:bg-[#86EFAC]' 
                      : 'bg-gradient-to-r from-[#1E293B] to-[#0F172A] border-[#38BDF8]/40 text-[#38BDF8] hover:border-[#38BDF8]'
                  }`}
                >
                  <span>🔑 Enter Code</span>
                </button>
              </div>

              {/* Responsive Grid: 1 col on mobile, 3 cols on desktop */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
                {ARCADE_GAMES.map((game) => (
                  <div
                    key={game.id}
                    onClick={() => {
                      playSound('button');
                      setSelectedGameForLobby(game);
                    }}
                    className={`p-3.5 md:p-5 rounded-3xl border flex md:flex-col items-center md:items-stretch justify-between md:justify-start gap-3.5 md:gap-4 transition-all duration-200 cursor-pointer group hover:-translate-y-1 relative overflow-hidden ${
                      isLush
                        ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] shadow-[0_4px_16px_rgba(20,83,45,0.12)] hover:shadow-[0_8px_24px_rgba(34,197,94,0.25)]'
                        : 'bg-[#0E1626] border-[#1E293B] hover:border-[#38BDF8]/60 shadow-[0_4px_16px_rgba(0,0,0,0.4)] hover:shadow-[0_8px_24px_rgba(56,189,248,0.25)]'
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
                      <div className="hidden md:flex absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-sm text-[10px] font-game text-[#22C55E] border border-white/10">
                        {game.players}
                      </div>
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
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* ====================================================== */}
          {/* RIGHT COLUMN: TOURNAMENTS & HIGHLIGHTS ON DESKTOP      */}
          {/* ====================================================== */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* TOURNAMENT SPOTLIGHT CENTER */}
            <div className={`p-5 rounded-3xl space-y-4 shadow-md ${
              isLush 
                ? 'bg-white border-2 border-[#BBF7D0] shadow-[0_4px_20px_rgba(20,83,45,0.1)]' 
                : 'bg-[#0E1626] border-t-2 border-t-[#FACC15]/40 border-x border-b border-[#1E293B] shadow-[0_6px_20px_rgba(0,0,0,0.5)]'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs sm:text-sm font-game uppercase tracking-wider flex items-center gap-1.5 ${
                  isLush ? 'text-[#B45309]' : 'text-[#FACC15]'
                }`}>
                  <Trophy className={`w-4 h-4 ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`} /> Tournament Center
                </span>
                <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-lg border ${
                  activeTournament
                    ? isLush
                      ? 'text-[#B45309] bg-[#FEF08A] border-[#FDE047]'
                      : 'text-[#FACC15] bg-[#FACC15]/10 border-[#FACC15]/30'
                    : isLush
                    ? 'text-[#64748B] bg-[#F1F5F9] border-[#E2E8F0]'
                    : 'text-[#94A3B8] bg-[#0E1626] border-[#1E293B]'
                }`}>
                  {activeTournament ? (activeTournament.prizePool || 'Prize Pool TBA') : 'No Active Tournament'}
                </span>
              </div>

              {activeTournament ? (
                <div className="space-y-3">
                  <div className="w-full h-36 rounded-2xl overflow-hidden border border-[#FACC15]/30 relative bg-black/40">
                    <img
                      src={(() => {
                        if (activeTournament.logo && typeof activeTournament.logo === 'string' && (activeTournament.logo.startsWith('http') || activeTournament.logo.startsWith('/'))) return activeTournament.logo;
                        if (activeTournament.bannerImage && typeof activeTournament.bannerImage === 'string' && (activeTournament.bannerImage.startsWith('http') || activeTournament.bannerImage.startsWith('/'))) return activeTournament.bannerImage;
                        const name = (activeTournament.name || activeTournament.title || '').toLowerCase();
                        const contract = (activeTournament.contractAddress || '').toLowerCase();
                        if (name.includes('pudgy') || contract === '0x524cab2ec69124574082676e6f654a18df49a048') return '/images/nfts/lil_pudgy.png';
                        if (name.includes('dino') || contract === '0x16fa56bd08ade1e549b01637e2691bb3d7a046ca') return '/images/nfts/dinos_of_wallstreet.png';
                        if (name.includes('beyond') || contract === '0x112aabdf4038a93616c4cfd72de4f9ec84754d16') return '/images/nfts/beyond_hands.jpeg';
                        if (name.includes('mfer') || contract === '0x79fcdef22feed20eddacbb2587640e45491b757f') return '/images/nfts/mfer.png';
                        if (name.includes('fella') || contract === '0x08e3328e67a783709b1109927dc02e1b10a905be') return '/images/nfts/based_fella.png';
                        if (name.includes('punk') || contract === '0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb') return '/images/nfts/cryptopunk.png';
                        return '/images/nfts/lil_pudgy.png';
                      })()}
                      alt={activeTournament.name || "Tournament"}
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).src = '/images/nfts/lil_pudgy.png'; }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-3">
                      <div className="space-y-0.5">
                        <h2 className="text-base font-game uppercase tracking-wide text-white">
                          {activeTournament.name}
                        </h2>
                        <div className="flex items-center gap-1.5 text-xs text-[#38BDF8]">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{ONCHAIN_PRIZES_ENABLED ? 'Smart Prize Escrow Locked' : 'Bracket Tournament'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className={`p-4 rounded-2xl text-center space-y-1.5 border ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14]/90 border-[#1E293B]'
                }`}>
                  <h4 className={`text-sm font-game ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    {ONCHAIN_PRIZES_ENABLED ? 'Community Cups & Wagers' : 'Community Cups'}
                  </h4>
                  <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    {ONCHAIN_PRIZES_ENABLED
                      ? 'Host and compete in trustless escrow-backed bracket tournaments on Base.'
                      : 'Host and compete in community bracket tournaments.'}
                  </p>
                </div>
              )}

              <Link href={activeTournament ? "/tournaments" : "/studio"}>
                <button 
                  onClick={() => playSound('button')}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#78350F] font-game text-xs uppercase tracking-wider border-t-2 border-t-[#FEF08A] border-x border-[#B45309] shadow-[0_4px_0_#78350F,0_8px_16px_rgba(0,0,0,0.4)] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2 touch-target hover:scale-102"
                >
                  <img src="/assets/cartoon_ui/yellow/trophy.png" alt="Tournament" className="w-5 h-5 object-contain" />
                  <span>{activeTournament ? 'Enter Tournament Cup' : 'Host Tournament in Studio'}</span>
                  <ChevronRight className="w-4 h-4 text-[#78350F]" />
                </button>
              </Link>
            </div>

            {/* QUICK DOCS & ONCHAIN STATS BOX */}
            <div className={`p-5 rounded-3xl space-y-3 border ${
              isLush 
                ? 'bg-[#F0FDF4] border-[#BBF7D0]' 
                : 'bg-[#0E1626] border-[#1E293B]'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-game uppercase tracking-wide flex items-center gap-1.5 ${
                  isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'
                }`}>
                  <Sparkles className="w-4 h-4" /> NexPlay Ecosystem
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30">
                  Base Mainnet
                </span>
              </div>
              <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                Play Chess, Checkers, and Ludo in real-time. Connect your wallet or socials, customize boards with your NFT collection artwork, and climb global ELO rankings.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link href="/leaderboard" className={`p-2.5 rounded-2xl border text-center font-game text-xs transition-all hover:scale-102 ${
                  isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#080C14] border-[#1E293B] text-white hover:border-[#38BDF8]'
                }`}>
                  🏆 Leaderboard
                </Link>
                <Link href="/nft" className={`p-2.5 rounded-2xl border text-center font-game text-xs transition-all hover:scale-102 ${
                  isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#080C14] border-[#1E293B] text-white hover:border-[#38BDF8]'
                }`}>
                  🎨 NFT Market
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
      {/* DAILY BONUS TOAST POPUP MODAL                            */}
      {/* ======================================================== */}
      <DailyBonusModal
        isOpen={isDailyBonusOpen}
        onClose={() => setIsDailyBonusOpen(false)}
        currentStreak={liveUser?.profile?.currentStreak || 1}
        isClaimedToday={isDailyRewardClaimed}
        onClaim={handleClaimDailyReward}
        isClaiming={isClaimingReward}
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

      {/* Bottom Nav */}
      <BottomNav />
    </div>
  );
}