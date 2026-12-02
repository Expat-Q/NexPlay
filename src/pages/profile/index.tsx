import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Award, 
  Settings, 
  Zap, 
  Sparkles,
  Flame,
  Share2,
  Gift,
  LogOut,
  Swords,
  TrendingUp,
  Medal,
  Shield,
  Briefcase,
  User,
  Star,
  Tag,
  Gamepad2,
  Check
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import { useAccount, useBalance, useDisconnect, usePublicClient } from 'wagmi';
import { useUser, usePrivy } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { NETWORK_CHAIN_ID, NETWORK_LABEL, NETWORK_NAME } from '@/lib/env';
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
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import toast from 'react-hot-toast';
import EquipNftAvatarModal from '@/components/profile/EquipNftAvatarModal';
import ClaimTapeNameModal from '@/components/profile/ClaimTapeNameModal';
import { lookupPrimaryTapeName } from '@/lib/tapeResolver';
import { resolveNftImageUrl, NFT_PLACEHOLDER_IMAGE } from '@/lib/nftMedia';
import { clearAppAuthSession, hasAuthToken } from '@/lib/authToken';

export default function ProfilePage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { user: privyUser } = useUser();
  const { logout: privyLogout } = usePrivy();
  const [activeTab, setActiveTab] = useState<'badges' | 'matches'>('badges');

  const [mounted, setMounted] = useState(false);
  const [liveUser, setLiveUser] = useState<any>(null);
  const [isClaimingCheckIn, setIsClaimingCheckIn] = useState(false);
  const [isNftAvatarModalOpen, setIsNftAvatarModalOpen] = useState(false);
  const [isInventoryModalOpen, setIsInventoryModalOpen] = useState(false);
  const [customAvatar, setCustomAvatar] = useState<string>('');
  const [tapeName, setTapeName] = useState<string | null>(null);
  const [isClaimTapeModalOpen, setIsClaimTapeModalOpen] = useState(false);
  const publicClient = usePublicClient({ chainId: 1952 });
  
  // Settings & Social Links State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [xHandle, setXHandle] = useState('');
  const [discordHandle, setDiscordHandle] = useState('');
  const [telegramHandle, setTelegramHandle] = useState('');
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Live onchain ETH balance query on the active chain
  const { data: balanceData } = useBalance({
    address: address ? (address as `0x${string}`) : undefined,
    chainId: NETWORK_CHAIN_ID,
  });

  // Hydrate from address-scoped localStorage immediately on mount
  useEffect(() => {
    const effAddr = resolveEffectiveWalletAddress({ address, privyUser });
    const cached = getScopedUserProfile(effAddr);
    if (cached) setLiveUser(cached);
  }, [address, privyUser]);

  const [liveLeaderboardStats, setLiveLeaderboardStats] = useState<any>(null);

  // Live .tape Onchain and Cached Name Resolution
  useEffect(() => {
    let isMounted = true;
    const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser, liveUser });
    if (!effectiveAddress) {
      setTapeName(null);
      return;
    }
    lookupPrimaryTapeName(effectiveAddress, publicClient)
      .then((name) => {
        if (isMounted) setTapeName(name);
      })
      .catch(() => {
        if (isMounted) setTapeName(null);
      });
    return () => {
      isMounted = false;
    };
  }, [address, privyUser, liveUser, publicClient]);

  // Fetch live backend profile
  useEffect(() => {
    if (!mounted) return;

    const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser, liveUser });
    if (!effectiveAddress) return;

    const customUsername = getCustomOnboardingUsername(effectiveAddress) || privyUser?.farcaster?.username || privyUser?.twitter?.username || `player_${effectiveAddress.slice(2, 8)}`;
    const avatarUrl = resolveAppAvatar({ privyUser, address: effectiveAddress });

    api.auth.verifyWallet(effectiveAddress, NETWORK_CHAIN_ID, customUsername, avatarUrl)
      .then((data) => {
        if (data?.user) {
          setLiveUser(data.user);
          setScopedUserProfile(data.user, effectiveAddress);
          setEditUsername(data.user.username || '');
          setEditDisplayName(data.user.displayName || data.user.username || '');
          setEditBio(data.user.profile?.bio || '');
          
          if (data.user.username) {
            try { localStorage.setItem('bsf_custom_username', data.user.username); } catch (e) {}
          }
          if (data.user.avatarUrl) {
            try { localStorage.setItem('bsf_user_avatar', data.user.avatarUrl); } catch (e) {}
          }
          try { localStorage.setItem('bsf_user_profile', JSON.stringify(data.user)); } catch (e) {}

          // Populate existing social accounts if connected
          const xAcc = data.user.socialAccounts?.find((s: any) => s.provider === 'x' || s.provider === 'twitter');
          const discAcc = data.user.socialAccounts?.find((s: any) => s.provider === 'discord');
          const tgAcc = data.user.socialAccounts?.find((s: any) => s.provider === 'telegram');
          if (xAcc) setXHandle(xAcc.username || xAcc.providerUserId || '');
          if (discAcc) setDiscordHandle(discAcc.username || discAcc.providerUserId || '');
          if (tgAcc) setTelegramHandle(tgAcc.username || tgAcc.providerUserId || '');
        }
      })
      .catch((err) => {
        console.warn('Could not fetch live profile:', err.message);
      });

    // Fetch authoritative live leaderboard match stats (Rating, Win Rate, Matches, Rank)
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
  }, [address, privyUser, mounted]);

  const profile = liveUser?.profile || {};
  const currentUsername = mounted
    ? resolveAppUsername({ liveUser, privyUser, address, fallback: 'NexPlay Player' })
    : 'Loading...';
  
  const rawXp = resolveUserTotalXP({ liveUser });
  const totalXp = liveLeaderboardStats?.xp ? Math.max(rawXp, Number(liveLeaderboardStats.xp)) : rawXp;
  const levelDetails = calculateLevelFromXP(totalXp);

  const userWins = liveLeaderboardStats?.wins ?? profile?.wins ?? liveUser?.wins ?? liveUser?.stats?.games_won ?? 0;
  const userLosses = liveLeaderboardStats?.losses ?? profile?.losses ?? liveUser?.losses ?? liveUser?.stats?.games_lost ?? 0;
  const userTotalGames = liveLeaderboardStats?.games ?? profile?.games ?? (userWins + userLosses);
  const userWinRate = liveLeaderboardStats?.winRate || (userTotalGames > 0
    ? `${Math.round((userWins / userTotalGames) * 100)}%`
    : '0%');

  const userRating = liveLeaderboardStats?.rating ?? liveLeaderboardStats?.score ?? liveUser?.ratings?.[0]?.rating ?? profile?.elo ?? profile?.rating ?? liveUser?.rating ?? 1200;
  const userGlobalRank = liveLeaderboardStats?.rank ? `#${liveLeaderboardStats.rank}` : (profile?.rank ? `#${profile.rank}` : '#1');

  const userStats = {
    username: currentUsername,
    handle: `@${currentUsername.toLowerCase()}`,
    level: levelDetails.level,
    rank: levelDetails.level >= 10 ? 'Grandmaster' : levelDetails.level >= 5 ? 'Gold III' : levelDetails.level >= 3 ? 'Silver II' : 'Bronze I',
    globalRank: userGlobalRank,
    rating: userRating,
    wins: userWins,
    losses: userLosses,
    games: userTotalGames,
    winRate: userWinRate,
    currentXP: levelDetails.currentLevelXP,
    nextXP: levelDetails.levelXpNeeded,
    totalXP: totalXp,
    progressPercent: levelDetails.progressPercent,
    avatar: customAvatar || resolveAppAvatar({ liveUser, privyUser, address }),
    equippedNft: 'Cyber Grandmaster #104',
  };

  const rawEth = mounted && balanceData ? parseFloat(balanceData.formatted).toFixed(3) : '0.000';

  // Check if daily check-in is claimed
  const lastCheckIn = profile?.lastCheckIn;
  const isDailyRewardClaimed = lastCheckIn
    ? (Date.now() - new Date(lastCheckIn).getTime()) < 20 * 60 * 60 * 1000
    : false;

  const handleDailyCheckIn = async () => {
    if (!liveUser?.id) {
      toast.error('Please connect your wallet first.');
      return;
    }
    if (isDailyRewardClaimed) {
      toast.error('Daily reward already claimed today! Check back tomorrow.');
      return;
    }

    setIsClaimingCheckIn(true);
    try {
      const res = await api.progression.claimDailyCheckIn(liveUser.id);
      const xpGained = res.xpAwarded || 50;
      toast.success(`🎉 Claimed +${xpGained} $NEX! Streak: ${res.currentStreak || 1} Days`, { icon: '🔥' });
      // Optimistic update
      setLiveUser((prev: any) => {
        if (!prev) return prev;
        const newXp = (prev.profile?.xp || prev.profile?.lifetimeXp || prev.xp || 0) + xpGained;
        return {
          ...prev,
          xp: newXp,
          profile: {
            ...prev.profile,
            xp: newXp,
            lifetimeXp: newXp,
            currentStreak: res.currentStreak || 1,
            lastCheckIn: new Date().toISOString()
          }
        };
      });
      // Refresh profile from backend
      const updated = await api.auth.getUser(liveUser.id);
      if (updated?.user) setLiveUser(updated.user);
    } catch (err: any) {
      toast.error(err.message || 'Already claimed today!');
    } finally {
      setIsClaimingCheckIn(false);
    }
  };

  const showcaseBadges = [
    { title: 'Challenger', Icon: Gamepad2, unlocked: (userStats.games > 0), desc: 'Play your first 1v1 match' },
    { title: 'Onchain Pioneer', Icon: Shield, unlocked: !!address, desc: 'Connect verified Web3 wallet' },
    { title: 'Tactician', Icon: Trophy, unlocked: (userStats.wins >= 3), desc: 'Win 3 competitive matches' },
    { title: 'Streak Master', Icon: Flame, unlocked: ((profile?.currentStreak || 0) >= 3), desc: '3-day daily streak' },
  ];

  const handleShareProfile = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`Check out @${userStats.username}'s profile on NexPlay!`);
      toast.success('Profile link copied to clipboard!');
    }
  };

  const handleSignOut = async () => {
    try {
      if (disconnect) disconnect();
      await privyLogout();
    } catch (e) {
      console.warn('Privy logout error:', e);
    }
    clearAppAuthSession();
    toast.success('Signed out successfully');
    router.push('/onboarding');
  };

  if (!mounted) {
    return (
      <div className="h-full min-h-0 flex flex-col items-center justify-center select-none text-[#0F172A] dark:text-white">
        <Head>
          <title>NexPlay | Player Profile</title>
        </Head>
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-[0_0_25px_rgba(34,197,94,0.5)] animate-pulse mb-3 overflow-hidden">
          <img src="/NEXPLAY_logo.jpg" alt="NexPlay" className="w-full h-full object-cover rounded-[14px]" />
        </div>
        <div className="w-5 h-5 border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen font-sans selection:bg-[#22C55E]/30 text-[#0F172A] dark:text-white">
      <Head>
        <title>NexPlay | Player Profile</title>
      </Head>

      {/* Top Header Bar (Mobile Only; Desktop uses DesktopTopBar) */}
      <header className="md:hidden sticky top-0 z-40 px-4 py-3 select-none bg-white/90 dark:bg-[#080C14]/90 backdrop-blur-xl border-b border-[#86EFAC]/40 dark:border-white/10 transition-colors shadow-sm">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#DCFCE7] dark:bg-emerald-500/15 border border-[#86EFAC] dark:border-emerald-500/30 flex items-center justify-center text-[#16A34A] dark:text-[#4ADE80] shadow-sm">
              <User className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-base font-game font-black text-[#064E3B] dark:text-white uppercase tracking-tight">
                PLAYER PROFILE
              </h1>
              <p className="text-[10px] font-bold text-[#15803D] dark:text-[#A0AEC0]">Player Command Center</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 rounded-xl bg-white dark:bg-white/10 border border-[#86EFAC] dark:border-white/20 text-[#15803D] dark:text-white hover:scale-105 active:scale-95 transition-all shadow-sm"
              title="Profile Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={() => setIsLogoutModalOpen(true)}
              className="p-2 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 hover:bg-red-500 hover:text-white hover:scale-105 active:scale-95 transition-all shadow-sm"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Grid Layout */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* ======================================================== */}
          {/* LEFT COLUMN: HERO IDENTITY & STATS (Cols 12 -> 5)       */}
          {/* ======================================================== */}
          <div className="lg:col-span-5 space-y-5">
            
            {/* Profile Hero Card */}
            <div className="rounded-3xl p-6 space-y-5 bg-white/95 dark:bg-[#0E1424] border-2 border-[#86EFAC] dark:border-[#1E293B] shadow-[0_12px_35px_rgba(22,163,74,0.12)] text-[#0F172A] dark:text-white relative overflow-hidden">
              
              {/* Identity Header */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3.5">
                  {/* Avatar - Clickable to Equip Wallet NFT */}
                  <div 
                    onClick={() => setIsNftAvatarModalOpen(true)}
                    className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden cursor-pointer group hover:scale-105 transition-all bg-[#DCFCE7] dark:bg-[#080C14] border-2 border-[#22C55E] shadow-[0_4px_16px_rgba(34,197,94,0.25)] ring-2 ring-[#86EFAC] flex-shrink-0"
                    title="Click to Change NFT Avatar"
                  >
                    <img
                      src={resolveNftImageUrl(userStats.avatar)}
                      alt={userStats.username}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = NFT_PLACEHOLDER_IMAGE;
                      }}
                    />
                    <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Sparkles className="w-4 h-4 text-[#4ADE80] animate-pulse" />
                      <span className="text-[8px] font-black text-white uppercase tracking-wider">Change</span>
                    </div>
                    <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md bg-[#16A34A] text-white text-[9px] font-black border border-[#86EFAC] shadow flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 text-yellow-300 fill-yellow-300" />
                      <span>{userStats.level}</span>
                    </div>
                  </div>

                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-black text-[#064E3B] dark:text-white truncate">
                      {userStats.username}
                    </h2>
                    <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                      <p className="text-xs font-semibold text-[#15803D] dark:text-[#A0AEC0] truncate">
                        {userStats.handle}
                      </p>
                      {tapeName && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-mono text-[10px] font-bold">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <span>{tapeName}</span>
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#DCFCE7] dark:bg-white/10 text-[#15803D] dark:text-[#4ADE80] border border-[#86EFAC]">
                      <span>{userStats.rank}</span>
                    </div>
                  </div>
                </div>

                {/* Profile Actions */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setIsSettingsOpen(true)}
                    className="p-2 rounded-xl bg-[#F0FDF4] dark:bg-white/5 border border-[#86EFAC] dark:border-white/10 text-[#15803D] dark:text-[#4ADE80] hover:scale-105 active:scale-95 transition-all shadow-sm"
                    title="Profile Settings"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleShareProfile}
                    className="p-2 rounded-xl bg-[#F0FDF4] dark:bg-white/5 border border-[#86EFAC] dark:border-white/10 text-[#15803D] dark:text-[#4ADE80] hover:scale-105 active:scale-95 transition-all shadow-sm"
                    title="Share Profile"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setIsLogoutModalOpen(true)}
                    className="hidden md:flex p-2 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 hover:scale-105 active:scale-95 transition-all shadow-sm"
                    title="Sign Out"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Web3 Identity & TapeOut .tape Domain Card */}
              <div className="p-3.5 rounded-2xl bg-[#DCFCE7]/50 dark:bg-black/30 border border-[#86EFAC] dark:border-white/10 flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white dark:bg-white/10 border border-[#86EFAC] dark:border-white/10 flex items-center justify-center text-[#16A34A] dark:text-[#4ADE80] flex-shrink-0 shadow-sm">
                    <Tag className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#15803D] dark:text-gray-400 block">
                      TapeOut Identity
                    </span>
                    <span className="text-xs font-mono font-black text-[#064E3B] dark:text-white truncate block">
                      {tapeName ? tapeName : "No .tape username linked"}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsClaimTapeModalOpen(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#16A34A] to-[#22C55E] hover:from-[#15803D] hover:to-[#16A34A] text-white text-xs font-game font-bold uppercase tracking-wider shadow-sm hover:scale-105 active:scale-95 transition-all flex-shrink-0"
                >
                  {tapeName ? "Change" : "Claim .tape"}
                </button>
              </div>

              {/* $NEX Level Progress Bar */}
              <div className="space-y-2 pt-1 bg-[#F0FDF4] dark:bg-black/20 p-3.5 rounded-2xl border border-[#86EFAC]/60">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold flex items-center gap-1.5 text-[#15803D] dark:text-[#4ADE80]">
                    <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                    Level {userStats.level} Progress
                  </span>
                  <span className="font-mono font-black text-[#064E3B] dark:text-white">
                    {userStats.currentXP} / {userStats.nextXP} $NEX
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full overflow-hidden bg-[#DCFCE7] dark:bg-[#080C14] border border-[#86EFAC]">
                  <div 
                    className="h-full rounded-full transition-all duration-500 bg-gradient-to-r from-[#4ADE80] via-[#22C55E] to-[#16A34A] shadow-[0_0_8px_rgba(74,222,128,0.6)]" 
                    style={{ width: `${Math.min(100, Math.max(5, userStats.progressPercent))}%` }}
                  />
                </div>
              </div>

              {/* Clean 4-Card Metrics Grid with Lucide Vector Icons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 text-center">
                {/* Rating */}
                <div className="p-3 rounded-2xl bg-[#F0FDF4] dark:bg-[#080C14]/60 border-2 border-[#86EFAC] dark:border-[#1E293B] shadow-sm flex flex-col items-center justify-center">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-500 mb-1" />
                  <span className="text-[10px] uppercase font-bold text-[#15803D] dark:text-[#A0AEC0]">
                    Rating
                  </span>
                  <div className="text-sm font-black font-mono mt-0.5 text-[#064E3B] dark:text-white">
                    {userStats.rating}
                  </div>
                </div>

                {/* Win Rate */}
                <div className="p-3 rounded-2xl bg-[#F0FDF4] dark:bg-[#080C14]/60 border-2 border-[#86EFAC] dark:border-[#1E293B] shadow-sm flex flex-col items-center justify-center">
                  <Trophy className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80] mb-1" />
                  <span className="text-[10px] uppercase font-bold text-[#15803D] dark:text-[#A0AEC0]">
                    Win Rate
                  </span>
                  <div className="text-sm font-black text-[#16A34A] font-mono mt-0.5">
                    {userStats.winRate}
                  </div>
                </div>

                {/* Matches */}
                <div className="p-3 rounded-2xl bg-[#F0FDF4] dark:bg-[#080C14]/60 border-2 border-[#86EFAC] dark:border-[#1E293B] shadow-sm flex flex-col items-center justify-center">
                  <Gamepad2 className="w-4 h-4 text-[#16A34A] dark:text-[#4ADE80] mb-1" />
                  <span className="text-[10px] uppercase font-bold text-[#15803D] dark:text-[#A0AEC0]">
                    Matches
                  </span>
                  <div className="text-sm font-black font-mono mt-0.5 text-[#064E3B] dark:text-white">
                    {userStats.games}
                  </div>
                </div>

                {/* Global Rank */}
                <div className="p-3 rounded-2xl bg-[#F0FDF4] dark:bg-[#080C14]/60 border-2 border-[#86EFAC] dark:border-[#1E293B] shadow-sm flex flex-col items-center justify-center">
                  <Award className="w-4 h-4 text-[#15803D] dark:text-[#FACC15] mb-1" />
                  <span className="text-[10px] uppercase font-bold text-[#15803D] dark:text-[#A0AEC0]">
                    Rank
                  </span>
                  <div className="text-sm font-black font-mono mt-0.5 text-[#15803D] dark:text-[#FACC15]">
                    {userStats.globalRank}
                  </div>
                </div>
              </div>

            </div>

            {/* Daily Streak Card */}
            <div className="p-5 rounded-3xl bg-white/95 dark:bg-[#0E1424] border-2 border-[#86EFAC] dark:border-[#1E293B] shadow-[0_8px_25px_rgba(22,163,74,0.1)] flex items-center justify-between text-[#0F172A] dark:text-white">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] border-2 border-[#FCD34D] flex items-center justify-center shadow-sm flex-shrink-0">
                  <Flame className="w-6 h-6 text-[#D97706] fill-[#F59E0B]" />
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-[#064E3B] dark:text-white">
                    Daily Streak: {profile?.currentStreak || 0} Days
                  </h4>
                  <p className="text-[11px] font-bold text-[#15803D] dark:text-[#A0AEC0]">
                    {isDailyRewardClaimed ? 'Reward Claimed for Today' : 'Claim daily +50 $NEX reward'}
                  </p>
                </div>
              </div>

              <button
                disabled={isDailyRewardClaimed || isClaimingCheckIn}
                onClick={handleDailyCheckIn}
                className={`py-2.5 px-4 rounded-2xl font-game font-black text-xs uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                  isDailyRewardClaimed
                    ? 'bg-[#E2E8F0] dark:bg-white/10 text-[#94A3B8] cursor-not-allowed border border-[#CBD5E1]'
                    : 'bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white border-2 border-[#86EFAC] shadow-[0_4px_0_#15803D,0_8px_16px_rgba(22,163,74,0.3)] hover:brightness-105 active:translate-y-0.5'
                }`}
              >
                <Gift className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{isClaimingCheckIn ? 'Claiming...' : isDailyRewardClaimed ? 'Claimed' : 'Check In'}</span>
              </button>
            </div>

          </div>

          {/* ======================================================== */}
          {/* RIGHT COLUMN: BADGES & MATCH HISTORY TABS (Cols 12 -> 7) */}
          {/* ======================================================== */}
          <div className="lg:col-span-7 space-y-5">
            
            {/* 3D Lush Navigation Tabs */}
            <div className="flex items-center p-1.5 rounded-3xl bg-white/95 dark:bg-[#0E1424] border-2 border-[#86EFAC] dark:border-[#1E293B] shadow-sm gap-2">
              {[
                { id: 'badges', label: 'Badges & Achievements', Icon: Trophy },
                { id: 'matches', label: 'Recent Matches', Icon: Gamepad2 },
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`flex-1 py-3 px-3 rounded-2xl text-xs font-game uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                      isActive
                        ? 'bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white border-2 border-[#86EFAC] shadow-[0_4px_0_#15803D,0_8px_16px_rgba(22,163,74,0.25)] font-black'
                        : 'text-[#15803D] dark:text-[#A0AEC0] hover:bg-[#F0FDF4] dark:hover:bg-white/5 font-bold'
                    }`}
                  >
                    <tab.Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Badges Tab */}
            {activeTab === 'badges' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {showcaseBadges.map((b, i) => (
                  <div 
                    key={i} 
                    className={`p-4 rounded-3xl border-2 space-y-2 text-center transition-all ${
                      b.unlocked 
                        ? 'bg-white/95 dark:bg-[#0E1424] border-[#86EFAC] dark:border-[#22C55E]/60 shadow-[0_8px_20px_rgba(22,163,74,0.12)] text-[#0F172A] dark:text-white'
                        : 'bg-[#F0FDF4]/60 dark:bg-[#080C14]/60 border-[#BBF7D0] dark:border-[#1E293B] opacity-60 text-[#166534] dark:text-[#A0AEC0]'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-2xl bg-[#DCFCE7] dark:bg-black/30 border border-[#86EFAC] p-2 mx-auto flex items-center justify-center shadow-sm">
                      <b.Icon className="w-6 h-6 text-[#16A34A] dark:text-[#4ADE80]" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-black text-[#064E3B] dark:text-white">{b.title}</h4>
                      <p className="text-[11px] font-medium text-[#15803D] dark:text-[#A0AEC0] mt-0.5">{b.desc}</p>
                    </div>
                    <span className={`text-[10px] font-bold block ${b.unlocked ? 'text-[#16A34A]' : 'text-[#94A3B8]'}`}>
                      {b.unlocked ? '✓ Unlocked' : 'Locked'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Recent Matches Tab */}
            {activeTab === 'matches' && (
              <div className="p-5 rounded-3xl bg-white/95 dark:bg-[#0E1424] border-2 border-[#86EFAC] dark:border-[#1E293B] space-y-4 shadow-[0_8px_25px_rgba(22,163,74,0.1)]">
                <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] dark:border-white/10">
                  <h3 className="text-xs font-game uppercase tracking-wider text-[#064E3B] dark:text-[#A0AEC0] font-black">
                    Match History
                  </h3>
                  <span className="text-[11px] font-mono text-[#15803D] font-bold">Total: {userStats.games}</span>
                </div>

                {userStats.games > 0 ? (
                  <div className="space-y-2.5">
                    <div className="p-3.5 rounded-2xl bg-[#F0FDF4] dark:bg-[#080C14] border-2 border-[#86EFAC] dark:border-[#1E293B] flex items-center justify-between shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#DCFCE7] dark:bg-[#22C55E]/15 border border-[#86EFAC] flex items-center justify-center text-[#22C55E] p-1.5">
                          <Gamepad2 className="w-5 h-5 text-[#16A34A] dark:text-[#4ADE80]" />
                        </div>
                        <div>
                          <h5 className="text-xs sm:text-sm font-black text-[#064E3B] dark:text-white">Ranked 1v1 Battle</h5>
                          <span className="text-[10px] font-bold text-[#15803D] dark:text-[#A0AEC0]">Completed Match Session</span>
                        </div>
                      </div>
                      <span className="text-xs font-black text-[#16A34A] bg-[#DCFCE7] px-2.5 py-1 rounded-full border border-[#86EFAC]">
                        +{userStats.wins} Wins
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="py-8 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#DCFCE7] border border-[#86EFAC] p-2.5 mx-auto flex items-center justify-center shadow-sm">
                      <Swords className="w-full h-full text-[#15803D]" />
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-black text-[#064E3B] dark:text-white">No matches recorded yet</p>
                      <p className="text-[11px] font-medium text-[#15803D] dark:text-[#A0AEC0] mt-0.5">Play a 1v1 match to start climbing the leaderboard!</p>
                    </div>
                    <Link href="/game/chess/play">
                      <button className="px-5 py-2.5 rounded-2xl text-white font-game text-xs font-black uppercase tracking-wider bg-gradient-to-b from-[#4ADE80] to-[#16A34A] border-2 border-[#86EFAC] shadow-[0_4px_0_#15803D,0_8px_16px_rgba(22,163,74,0.3)] hover:brightness-105 active:translate-y-0.5 transition-all">
                        Play 1v1 Now
                      </button>
                    </Link>
                  </div>
                )}
              </div>
            )}

          </div>

        </div>

        {/* Settings Modal */}
        {isSettingsOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 select-none animate-in fade-in duration-150">
            <div className="w-full max-w-md rounded-3xl border-2 border-[#86EFAC] bg-white dark:bg-[#0E1424] p-6 shadow-2xl max-h-[85vh] flex flex-col text-[#0F172A] dark:text-white transform-gpu">
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0] dark:border-white/10 flex-shrink-0">
                <h3 className="text-sm font-game font-black uppercase text-[#064E3B] dark:text-white flex items-center gap-2">
                  <Settings className="w-4 h-4 text-[#16A34A]" /> Account Settings
                </h3>
                <button 
                  onClick={() => setIsSettingsOpen(false)} 
                  className="w-7 h-7 flex items-center justify-center transition-transform hover:scale-110 active:scale-90"
                >
                  <img src="/assets/cartoon_ui/red/close.png" alt="Close" className="w-5 h-5 object-contain filter drop-shadow" />
                </button>
              </div>

              {/* Scrollable Form Body */}
              <div className="flex-1 overflow-y-auto space-y-4 py-3 pr-1">
                {/* NFT Avatar Section */}
                <div className="p-3 rounded-2xl border-2 border-[#86EFAC] bg-[#F0FDF4] dark:bg-[#080C14] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img
                      src={resolveNftImageUrl(userStats.avatar)}
                      alt="Avatar"
                      className="w-12 h-12 rounded-2xl object-cover border-2 border-[#22C55E] shadow-sm"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = NFT_PLACEHOLDER_IMAGE;
                      }}
                    />
                    <div>
                      <h4 className="text-xs font-bold text-[#064E3B] dark:text-white">Champion Avatar</h4>
                      <p className="text-[10px] text-[#15803D] dark:text-[#A0AEC0]">Verified Onchain NFT</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSettingsOpen(false);
                      setIsNftAvatarModalOpen(true);
                    }}
                    className="px-4 py-2 rounded-2xl font-game text-xs uppercase font-black bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white border border-[#86EFAC] shadow-sm hover:brightness-105"
                  >
                    Change
                  </button>
                </div>

                {/* Edit Username */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#064E3B] dark:text-[#94A3B8]">Display Username</label>
                  <input
                    type="text"
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    placeholder="e.g. MasterGamer"
                    className="w-full px-3.5 py-2.5 rounded-2xl border-2 border-[#86EFAC] bg-[#F0FDF4] dark:bg-[#080C14] text-xs font-bold focus:outline-none focus:ring-2 focus:ring-[#22C55E]"
                  />
                </div>

                {/* Edit Bio */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#064E3B] dark:text-[#94A3B8]">Bio</label>
                  <input
                    type="text"
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    placeholder="Chess & Checkers Grandmaster on Base"
                    className="w-full px-3.5 py-2.5 rounded-2xl border-2 border-[#86EFAC] bg-[#F0FDF4] dark:bg-[#080C14] text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#22C55E]"
                  />
                </div>

                {/* Social Accounts Section */}
                <div className="pt-2 space-y-2.5 border-t border-[#E2E8F0] dark:border-[#1E293B]">
                  <span className="text-[11px] font-game uppercase font-bold tracking-wider block text-[#064E3B] dark:text-[#94A3B8]">
                    Connected Socials
                  </span>

                  {/* X (Twitter) */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-[#15803D] dark:text-[#A0AEC0]">𝕏 X (Twitter) Handle</label>
                    <input
                      type="text"
                      value={xHandle}
                      onChange={(e) => setXHandle(e.target.value)}
                      placeholder="@username"
                      className="w-full px-3.5 py-2 rounded-2xl border-2 border-[#86EFAC] bg-[#F0FDF4] dark:bg-[#080C14] text-xs focus:outline-none focus:ring-2 focus:ring-[#22C55E]"
                    />
                  </div>

                  {/* Discord */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-[#15803D] dark:text-[#A0AEC0]">🎮 Discord Tag</label>
                    <input
                      type="text"
                      value={discordHandle}
                      onChange={(e) => setDiscordHandle(e.target.value)}
                      placeholder="username or handle"
                      className="w-full px-3.5 py-2 rounded-2xl border-2 border-[#86EFAC] bg-[#F0FDF4] dark:bg-[#080C14] text-xs focus:outline-none focus:ring-2 focus:ring-[#22C55E]"
                    />
                  </div>

                  {/* Telegram */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-[#15803D] dark:text-[#A0AEC0]">✈️ Telegram Handle</label>
                    <input
                      type="text"
                      value={telegramHandle}
                      onChange={(e) => setTelegramHandle(e.target.value)}
                      placeholder="@telegram_handle"
                      className="w-full px-3.5 py-2 rounded-2xl border-2 border-[#86EFAC] bg-[#F0FDF4] dark:bg-[#080C14] text-xs focus:outline-none focus:ring-2 focus:ring-[#22C55E]"
                    />
                  </div>
                </div>
              </div>

              {/* Sticky Footer Save Button */}
              <div className="pt-3 border-t border-[#E2E8F0] dark:border-white/10 flex-shrink-0">
                <button
                  onClick={async () => {
                    const effectiveAddr = resolveEffectiveWalletAddress({ address, privyUser, liveUser });
                    if (!effectiveAddr && !liveUser?.id) return toast.error('Please connect your wallet');
                    const userId = liveUser?.id || effectiveAddr;
                    setIsSavingSettings(true);
                    try {
                      // Ensure a valid backend JWT exists before calling protected update endpoints
                      if (!hasAuthToken() && effectiveAddr) {
                        const isPrivySocialOrEmbedded = Boolean(
                          privyUser?.google ||
                            privyUser?.twitter ||
                            privyUser?.farcaster ||
                            privyUser?.discord ||
                            privyUser?.email ||
                            privyUser?.apple ||
                            privyUser?.github ||
                            privyUser?.wallet?.walletClientType === 'privy'
                        );
                        await api.auth.verifyWallet(
                          effectiveAddr,
                          NETWORK_CHAIN_ID,
                          undefined,
                          undefined,
                          !isPrivySocialOrEmbedded,
                          isPrivySocialOrEmbedded
                        );
                      }

                      if (editUsername) {
                        const cleanName = editUsername.trim().replace(/[@\s]/g, '');
                        if (cleanName.toLowerCase() !== (liveUser?.username || '').toLowerCase()) {
                          const check = await api.users.checkUsername(cleanName);
                          if (!check.available) {
                            setIsSavingSettings(false);
                            return toast.error('Username is already taken by another player.');
                          }
                        }
                        const updatedRes = await api.users.updateProfile(userId, {
                          username: cleanName,
                          displayName: cleanName,
                          bio: editBio.trim(),
                        });
                        if (updatedRes?.user) {
                          setLiveUser(updatedRes.user);
                          setScopedUserProfile(updatedRes.user, effectiveAddr);
                        }
                        if (typeof window !== 'undefined') {
                          localStorage.setItem('bsf_custom_username', cleanName);
                          if (effectiveAddr) {
                            localStorage.setItem(`bsf_custom_username_${effectiveAddr}`, cleanName);
                          }
                        }
                      }

                      if (xHandle.trim()) {
                        await api.users.linkSocialAccount(userId, 'x', xHandle.replace('@', '').trim());
                      }
                      if (discordHandle.trim()) {
                        await api.users.linkSocialAccount(userId, 'discord', discordHandle.trim());
                      }
                      if (telegramHandle.trim()) {
                        await api.users.linkSocialAccount(userId, 'telegram', telegramHandle.replace('@', '').trim());
                      }

                      toast.success('Profile and socials updated successfully!');
                      setIsSettingsOpen(false);
                      const updated = await api.auth.getUser(userId);
                      if (updated?.user) setLiveUser(updated.user);
                    } catch (err: any) {
                      toast.error(err.message || 'Failed to update profile');
                    } finally {
                      setIsSavingSettings(false);
                    }
                  }}
                  disabled={isSavingSettings}
                  className="w-full py-3.5 rounded-2xl font-game text-xs font-black uppercase tracking-wider bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white border-2 border-[#86EFAC] shadow-[0_4px_0_#15803D,0_8px_16px_rgba(22,163,74,0.3)] hover:brightness-105 active:translate-y-0.5 transition-all"
                >
                  {isSavingSettings ? 'Saving Changes...' : 'Save Profile Changes'}
                </button>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Logout Confirmation Modal */}
      {isLogoutModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-3xl p-6 bg-white dark:bg-[#0E1424] border-2 border-[#86EFAC] dark:border-[#1E293B] shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-[#FEE2E2] dark:bg-[#EF4444]/20 text-[#DC2626] border border-[#FCA5A5] dark:border-[#EF4444]/40">
              <LogOut className="w-6 h-6" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-black text-[#0F172A] dark:text-white uppercase tracking-tight">
                Disconnect & Log Out?
              </h3>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                Are you sure you want to sign out of this wallet session? Any unlinked guest data may be cleared.
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setIsLogoutModalOpen(false)}
                className="flex-1 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider bg-[#F1F5F9] dark:bg-white/10 text-[#475569] dark:text-white hover:bg-[#E2E8F0] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setIsLogoutModalOpen(false);
                  handleSignOut();
                }}
                className="flex-1 py-3 rounded-2xl font-bold text-xs uppercase tracking-wider bg-[#DC2626] text-white hover:bg-[#B91C1C] transition-colors shadow-sm"
              >
                Log Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Equip Wallet NFT Avatar Modal */}
      <EquipNftAvatarModal
        isOpen={isNftAvatarModalOpen}
        onClose={() => setIsNftAvatarModalOpen(false)}
        currentAvatar={userStats.avatar}
        onAvatarEquipped={(newUrl) => {
          setCustomAvatar(newUrl);
          setLiveUser((prev: any) => prev ? {
            ...prev,
            avatarUrl: newUrl,
            profile: {
              ...prev.profile,
              avatar: newUrl,
            }
          } : prev);
        }}
        username={userStats.username}
        liveUser={liveUser}
      />

      {/* Claim / Manage .tape Name Modal */}
      <ClaimTapeNameModal
        isOpen={isClaimTapeModalOpen}
        onClose={() => setIsClaimTapeModalOpen(false)}
        onSuccess={(registeredName) => {
          setTapeName(registeredName);
          toast.success(`🎉 Registered ${registeredName}!`);
        }}
      />
    </div>
  );
}
