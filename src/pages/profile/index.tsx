import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Award, 
  Wallet, 
  Settings, 
  Users, 
  SlidersHorizontal, 
  Zap, 
  Crown, 
  ExternalLink,
  ChevronRight,
  Sparkles,
  Flame,
  CheckCircle2,
  Share2,
  Gift,
  Check,
  LogOut,
  X
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { useAccount, useBalance, useDisconnect } from 'wagmi';
import { useUser, usePrivy } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { NETWORK_CHAIN_ID, NETWORK_LABEL, NETWORK_NAME } from '@/lib/env';
import { 
  resolveAppUsername, 
  getCustomOnboardingUsername, 
  resolveAppAvatar, 
  resolveEffectiveWalletAddress,
  calculateLevelFromXP, 
  resolveUserTotalXP 
} from '@/utils/user';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import toast from 'react-hot-toast';
import EquipNftAvatarModal from '@/components/profile/EquipNftAvatarModal';

export default function ProfilePage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { user: privyUser } = useUser();
  const { logout: privyLogout } = usePrivy();
  const [activeTab, setActiveTab] = useState<'overview' | 'games' | 'nfts' | 'achievements'>('overview');

  const [mounted, setMounted] = useState(false);
  const [liveUser, setLiveUser] = useState<any>(null);
  const [isClaimingCheckIn, setIsClaimingCheckIn] = useState(false);
  const [isNftAvatarModalOpen, setIsNftAvatarModalOpen] = useState(false);
  const [customAvatar, setCustomAvatar] = useState<string>('');
  
  // Settings & Social Links State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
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

  // Fetch live backend profile
  useEffect(() => {
    if (!mounted) return;

    const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });
    if (!effectiveAddress) return;

    const customUsername = getCustomOnboardingUsername() || privyUser?.farcaster?.username || privyUser?.twitter?.username || `player_${effectiveAddress.slice(2, 8)}`;
    const avatarUrl = resolveAppAvatar({ privyUser, address: effectiveAddress });

    api.auth.verifyWallet(effectiveAddress, NETWORK_CHAIN_ID, customUsername, avatarUrl)
      .then((data) => {
        if (data.user) {
          setLiveUser(data.user);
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
  }, [address, privyUser, mounted]);

  const profile = liveUser?.profile || {};
  const currentUsername = mounted
    ? resolveAppUsername({ liveUser, privyUser, address, fallback: 'Guest Player' })
    : 'Guest Player';
  const totalXp = resolveUserTotalXP({ liveUser });
  const levelDetails = calculateLevelFromXP(totalXp);
  const userStats = {
    username: currentUsername,
    handle: `@${currentUsername.toLowerCase()}`,
    level: levelDetails.level,
    rank: levelDetails.level >= 10 ? 'Grandmaster' : levelDetails.level >= 5 ? 'Gold III' : levelDetails.level >= 3 ? 'Silver II' : 'Bronze I',
    globalRank: '#1',
    rating: liveUser?.ratings?.[0]?.rating || profile?.elo || profile?.rating || 1200,
    wins: profile?.wins || liveUser?.wins || 0,
    losses: profile?.losses || liveUser?.losses || 0,
    games: (profile?.wins || liveUser?.wins || 0) + (profile?.losses || liveUser?.losses || 0),
    winRate: ((profile?.wins || liveUser?.wins || 0) + (profile?.losses || liveUser?.losses || 0)) > 0 
      ? `${Math.round(((profile?.wins || liveUser?.wins || 0) / ((profile?.wins || liveUser?.wins || 0) + (profile?.losses || liveUser?.losses || 0))) * 100)}%` 
      : '0%',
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
      toast.success(`🎉 Claimed +${xpGained} XP! Streak: ${res.currentStreak || 1} Days`, { icon: '🔥' });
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
    { title: 'Challenger', icon: '⚔️', unlocked: (userStats.games > 0), desc: 'Play your first 1v1 match' },
    { title: 'Onchain Pioneer', icon: '🔵', unlocked: !!address, desc: 'Connect verified Web3 wallet' },
    { title: 'Tactician', icon: '👑', unlocked: (userStats.wins >= 3), desc: 'Win 3 competitive matches' },
    { title: 'Streak Master', icon: '🔥', unlocked: ((profile?.currentStreak || 0) >= 3), desc: '3-day daily streak' },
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
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('bsf_onboarding_done');
      localStorage.removeItem('bsf_onboarding_completed');
      localStorage.removeItem('bsf_custom_username');
      localStorage.removeItem('bsf_user_profile');
    }
    toast.success('Signed out successfully');
    router.push('/onboarding');
  };

  if (!mounted) {
    return (
      <div className={`min-h-screen pb-24 font-sans flex flex-col items-center justify-center select-none ${
        isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
      }`}>
        <Head>
          <title>NexPlay | Player Profile</title>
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

  return (
    <div className={`min-h-screen pb-24 font-sans selection:bg-[#2F69FF]/30 ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>NexPlay | Player Profile</title>
      </Head>

      {/* Top Header Bar */}
      <header className={`sticky top-0 z-40 px-4 pb-3 pt-safe-top select-none backdrop-blur-md transition-colors ${
        isLush ? 'bg-[#74B816]/90 border-b border-[#86EFAC]' : 'bg-[#080C14]/90 border-b border-[#1E293B]'
      }`}>
        <div className="max-w-md md:max-w-4xl mx-auto flex items-center justify-between">
          <div>
            <h1 className={`text-base font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              PROFILE
            </h1>
            <p className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>Player Command Center</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="p-2 rounded-xl bg-white/10 border border-white/20 hover:scale-105 transition-all"
              title="Profile Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              onClick={() => router.push('/studio')}
              className="p-2 rounded-xl bg-white/10 border border-white/20 text-[#FACC15] hover:scale-105 transition-all"
              title="Founder Studio (GaaS)"
            >
              <Crown className="w-4 h-4" />
            </button>
            <button
              onClick={() => router.push('/wallet')}
              className="p-2 rounded-xl bg-white/10 border border-white/20 text-[#00E5FF] hover:scale-105 transition-all"
              title="Wallet Hub"
            >
              <Wallet className="w-4 h-4" />
            </button>
            <button
              onClick={handleSignOut}
              className="p-2 rounded-xl bg-[#EF4444]/20 border border-[#EF4444]/40 text-[#EF4444] hover:bg-[#EF4444] hover:text-white transition-all"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md md:max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 space-y-4 md:space-y-6 pb-8 md:pb-16">
        
        {/* Profile Hero Card */}
        <div className={`rounded-3xl p-5 space-y-4 transition-all ${
          isLush 
            ? 'bg-white/95 border-2 border-[#BBF7D0] shadow-[0_4px_16px_rgba(22,101,52,0.12)] text-[#0F172A]' 
            : 'bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#1E293B] shadow-xl text-white'
        }`}>
          
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              {/* Avatar - Clickable to Equip Wallet NFT */}
              <div 
                onClick={() => setIsNftAvatarModalOpen(true)}
                className={`relative w-16 h-16 rounded-2xl overflow-hidden cursor-pointer group hover:scale-105 transition-all ${
                  isLush 
                    ? 'bg-[#DCFCE7] border-2 border-[#22C55E] shadow-[0_0_15px_rgba(34,197,94,0.3)] ring-2 ring-[#86EFAC]' 
                    : 'bg-[#080C14] border-2 border-[#6B5BFF] ring-2 ring-[#00E5FF]/30 shadow-[0_0_20px_rgba(107,91,255,0.4)]'
                }`}
                title="Click to Change NFT Avatar"
              >
                <img
                  src={userStats.avatar}
                  alt={userStats.username}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/bottts/svg?seed=${address || 'player'}`;
                  }}
                />
                <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Sparkles className="w-4 h-4 text-[#00E5FF] animate-pulse" />
                  <span className="text-[8px] font-black text-white uppercase tracking-wider">Change</span>
                </div>
                <div className="absolute bottom-1 right-1 w-3 h-3 rounded-full bg-[#22C55E] border-2 border-white" />
              </div>

              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className={`text-base font-black ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    {userStats.username}
                  </h2>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                    isLush 
                      ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' 
                      : 'bg-[#6B5BFF]/20 text-[#00E5FF] border-[#6B5BFF]/30'
                  }`}>
                    LVL {userStats.level}
                  </span>
                </div>
                <p className={`text-xs ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
                  {userStats.handle}
                </p>
                <button
                  onClick={() => setIsNftAvatarModalOpen(true)}
                  className={`inline-flex items-center gap-1 text-[10px] font-bold hover:underline mt-0.5 ${
                    isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'
                  }`}
                >
                  <Sparkles className="w-3 h-3" /> Change NFT PFP
                </button>
              </div>
            </div>

            <button
              onClick={handleShareProfile}
              className={`p-2 rounded-xl border transition-colors ${
                isLush 
                  ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#166534] hover:text-[#0F172A]' 
                  : 'bg-[#080C14] border-[#1E293B] text-[#A0AEC0] hover:text-white'
              }`}
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>

          {/* XP Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className={`font-medium flex items-center gap-1 ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
                <Zap className={`w-3.5 h-3.5 ${isLush ? 'text-[#EAB308] fill-[#EAB308]' : 'text-[#6B5BFF] fill-[#6B5BFF]'}`} /> XP Progress (Level {userStats.level})
              </span>
              <span className={`font-mono font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                {userStats.currentXP} / {userStats.nextXP} XP <span className="text-[10px] font-normal opacity-70">({userStats.totalXP.toLocaleString()} Total)</span>
              </span>
            </div>
            <div className={`w-full h-2 rounded-full overflow-hidden border ${
              isLush ? 'bg-[#DCFCE7] border-[#86EFAC]' : 'bg-[#080C14] border-[#1E293B]'
            }`}>
              <div 
                className={`h-full rounded-full transition-all duration-500 ${
                  isLush 
                    ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981]' 
                    : 'bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF]'
                }`} 
                style={{ width: `${Math.min(100, Math.max(5, userStats.progressPercent))}%` }}
              />
            </div>
          </div>

          {/* Core Metrics Grid */}
          <div className={`grid grid-cols-3 gap-2 pt-2 border-t text-center ${
            isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]/60'
          }`}>
            <div className={`p-2 rounded-xl border ${
              isLush ? 'bg-[#F0FDF4] border-[#86EFAC]' : 'bg-[#080C14]/60 border-[#1E293B]'
            }`}>
              <span className={`text-[10px] uppercase block ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>Rating</span>
              <div className={`text-sm font-black font-mono ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{userStats.rating}</div>
            </div>
            <div className={`p-2 rounded-xl border ${
              isLush ? 'bg-[#F0FDF4] border-[#86EFAC]' : 'bg-[#080C14]/60 border-[#1E293B]'
            }`}>
              <span className={`text-[10px] uppercase block ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>Win Rate</span>
              <div className="text-sm font-black text-[#22C55E] font-mono">{userStats.winRate}</div>
            </div>
            <div className={`p-2 rounded-xl border ${
              isLush ? 'bg-[#F0FDF4] border-[#86EFAC]' : 'bg-[#080C14]/60 border-[#1E293B]'
            }`}>
              <span className={`text-[10px] uppercase block ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>Matches</span>
              <div className={`text-sm font-black font-mono ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{userStats.games}</div>
            </div>
          </div>

        </div>

        {/* Daily Streak Card */}
        <div className={`p-4 rounded-2xl border flex items-center justify-between shadow-sm transition-all ${
          isLush 
            ? 'bg-white/95 border-2 border-[#BBF7D0] text-[#0F172A]' 
            : 'bg-[#0E1424] border border-[#1E293B] text-white'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 flex items-center justify-center text-[#EF4444]">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                Daily Streak: {profile?.currentStreak || 0} Days
              </h4>
              <p className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
                {isDailyRewardClaimed ? 'Reward Claimed for Today' : 'Claim daily +50 XP reward'}
              </p>
            </div>
          </div>

          <Button
            variant={isDailyRewardClaimed ? 'secondary' : 'primary'}
            size="sm"
            disabled={isDailyRewardClaimed || isClaimingCheckIn}
            loading={isClaimingCheckIn}
            onClick={handleDailyCheckIn}
            icon={<Gift className="w-3.5 h-3.5" />}
          >
            {isDailyRewardClaimed ? 'Claimed' : 'Check In'}
          </Button>
        </div>

        {/* Sub-Tabs */}
        <div className={`flex items-center p-1 rounded-xl border gap-1 ${
          isLush ? 'bg-white/90 border-2 border-[#BBF7D0]' : 'bg-[#0E1424] border border-[#1E293B]'
        }`}>
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'games', label: 'Games' },
            { id: 'nfts', label: 'NFTs' },
            { id: 'achievements', label: 'Badges' },
          ].map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all text-center ${
                  isActive
                    ? isLush
                      ? 'bg-[#22C55E] text-white shadow-sm font-bold'
                      : 'bg-[#6B5BFF] text-white shadow-sm'
                    : isLush
                      ? 'text-[#166534] hover:text-[#0F172A]'
                      : 'text-[#A0AEC0] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Overview (Badges + Clean Match History) */}
        {activeTab === 'overview' && (
          <div className="space-y-3">
            <div className={`p-4 rounded-2xl border space-y-2.5 ${
              isLush ? 'bg-white/95 border-2 border-[#BBF7D0]' : 'bg-[#0E1424] border border-[#1E293B]'
            }`}>
              <h3 className={`text-xs font-bold uppercase tracking-wider ${
                isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'
              }`}>
                Earned Badges
              </h3>
              <div className="grid grid-cols-4 gap-2">
                {showcaseBadges.map((b, i) => (
                  <div 
                    key={i} 
                    className={`p-2 rounded-xl border flex flex-col items-center space-y-1 text-center ${
                      isLush ? 'bg-[#F0FDF4] border-[#86EFAC]' : 'bg-[#080C14] border border-[#1E293B]'
                    }`}
                  >
                    <span className="text-lg">{b.icon}</span>
                    <span className={`text-[9px] truncate w-full ${isLush ? 'text-[#166534] font-medium' : 'text-[#A0AEC0]'}`}>{b.title}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Match History: Clean Real State */}
            <div className={`p-4 rounded-2xl border space-y-2.5 ${
              isLush ? 'bg-white/95 border-2 border-[#BBF7D0]' : 'bg-[#0E1424] border border-[#1E293B]'
            }`}>
              <h3 className={`text-xs font-bold uppercase tracking-wider ${
                isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'
              }`}>
                Recent Matches
              </h3>
              {userStats.games > 0 ? (
                <div className="space-y-2">
                  <div className={`p-3 rounded-xl border flex items-center justify-between ${
                    isLush ? 'bg-[#F0FDF4] border-[#86EFAC]' : 'bg-[#080C14] border border-[#1E293B]'
                  }`}>
                    <div>
                      <h5 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Ranked 1v1 Battle</h5>
                      <span className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>Completed Match</span>
                    </div>
                    <span className="text-xs font-bold text-[#22C55E]">+{userStats.wins} Wins</span>
                  </div>
                </div>
              ) : (
                <div className="py-4 text-center space-y-2">
                  <p className={`text-xs ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>No matches played yet.</p>
                  <Link href="/game/chess/play">
                    <button className={`px-3 py-1.5 rounded-xl text-white text-xs font-bold shadow-md ${
                      isLush ? 'bg-[#22C55E] hover:bg-[#16A34A]' : 'bg-[#6B5BFF]'
                    }`}>
                      Play 1v1 Now
                    </button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Games */}
        {activeTab === 'games' && (
          <div className="space-y-2">
            {[
              { name: 'Chess', mode: '1v1 Rapid', rating: userStats.rating, href: '/game/chess/play' },
              { name: 'Checkers', mode: '1v1 Draughts', rating: 1200, href: '/game/checkers/play' },
              { name: 'Ludo', mode: '4-Player Blitz', rating: 1200, href: '/game/ludo/play' },
            ].map((g, i) => (
              <div key={i} className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                isLush ? 'bg-white/95 border-2 border-[#BBF7D0]' : 'bg-[#0E1424] border border-[#1E293B]'
              }`}>
                <div>
                  <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{g.name}</h4>
                  <span className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>{g.mode} • Rating: {g.rating}</span>
                </div>
                <Link href={g.href}>
                  <button className={`px-3 py-1 rounded-lg border text-xs font-bold ${
                    isLush 
                      ? 'bg-[#DCFCE7] hover:bg-[#BBF7D0] border-[#86EFAC] text-[#15803D]' 
                      : 'bg-[#131C31] hover:bg-[#1E293B] border-[#1E293B] text-[#00E5FF]'
                  }`}>
                    Play
                  </button>
                </Link>
              </div>
            ))}
          </div>
        )}

        {/* Tab 3: NFTs */}
        {activeTab === 'nfts' && (
          <div className="space-y-3">
            {liveUser?.equippedNft ? (
              <div className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                isLush ? 'bg-white/95 border-2 border-[#BBF7D0]' : 'bg-[#0E1424] border border-[#1E293B]'
              }`}>
                <div className="flex items-center gap-3">
                  <img src={liveUser.equippedNft.image || "/images/chess_3d.jpg"} alt="NFT" className={`w-12 h-12 rounded-xl object-cover border ${
                    isLush ? 'border-[#86EFAC]' : 'border-[#1E293B]'
                  }`} />
                  <div>
                    <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{liveUser.equippedNft.name}</h4>
                    <span className={`text-[10px] block font-bold ${isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'}`}>+35% Holder Boost</span>
                    <span className={`text-[9px] ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>{NETWORK_LABEL}</span>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E]">
                  EQUIPPED
                </span>
              </div>
            ) : (
              <div className={`p-6 rounded-2xl border text-center space-y-3 ${
                isLush ? 'bg-white/95 border-2 border-[#BBF7D0]' : 'bg-[#0E1424] border border-[#1E293B]'
              }`}>
                <div className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center text-xl border ${
                  isLush ? 'bg-[#DCFCE7] border-[#86EFAC]' : 'bg-[#131C31] border-[#1E293B]'
                }`}>
                  🖼️
                </div>
                <div>
                  <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>No NFTs Equipped</h4>
                  <p className={`text-[10px] mt-0.5 ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>Explore community NFT collections and equip custom skins.</p>
                </div>
                <Link href="/nft">
                  <button className={`px-4 py-2 rounded-xl text-white text-xs font-bold transition-all shadow-sm ${
                    isLush ? 'bg-[#22C55E] hover:bg-[#16A34A]' : 'bg-[#6B5BFF] hover:bg-[#5847EB]'
                  }`}>
                    Explore NFT Gallery
                  </button>
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Badges */}
        {activeTab === 'achievements' && (
          <div className="grid grid-cols-2 gap-2.5">
            {showcaseBadges.map((b, i) => (
              <div 
                key={i} 
                className={`p-3.5 rounded-2xl border space-y-1.5 text-center transition-all ${
                  b.unlocked 
                    ? isLush
                      ? 'bg-white/95 border-2 border-[#86EFAC] shadow-sm text-[#0F172A]'
                      : 'bg-[#0E1424] border-[#6B5BFF]/40 shadow-sm text-white'
                    : isLush
                      ? 'bg-[#F0FDF4]/60 border border-[#BBF7D0] opacity-60 text-[#166534]'
                      : 'bg-[#080C14]/60 border-[#1E293B] opacity-60 text-[#A0AEC0]'
                }`}
              >
                <span className="text-2xl block">{b.icon}</span>
                <div>
                  <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{b.title}</h4>
                  <p className={`text-[9px] mt-0.5 ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>{b.desc}</p>
                </div>
                <span className={`text-[10px] font-bold block ${b.unlocked ? 'text-[#22C55E]' : isLush ? 'text-[#94A3B8]' : 'text-[#64748B]'}`}>
                  {b.unlocked ? '✓ Unlocked' : '🔒 Locked'}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Settings Modal */}
        {isSettingsOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className={`w-full max-w-sm rounded-3xl border p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto ${
              isLush ? 'bg-white border-2 border-[#86EFAC] text-[#0F172A]' : 'bg-[#0E1424] border border-[#1E293B] text-white'
            }`}>
              <div className="flex items-center justify-between">
                <h3 className={`text-sm font-bold flex items-center gap-2 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  <Settings className={`w-4 h-4 ${isLush ? 'text-[#22C55E]' : 'text-[#6B5BFF]'}`} /> Account Settings
                </h3>
                <button 
                  onClick={() => setIsSettingsOpen(false)} 
                  className="w-7 h-7 flex items-center justify-center transition-transform hover:scale-110 active:scale-90"
                >
                  <img src="/assets/cartoon_ui/red/close.png" alt="Close" className="w-5 h-5 object-contain filter drop-shadow" />
                </button>
              </div>

              {/* Edit Username */}
              <div className="space-y-1">
                <label className={`text-[11px] font-bold ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Display Username</label>
                <input
                  type="text"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  placeholder="e.g. MasterGamer"
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold focus:outline-none ${
                    isLush 
                      ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#0F172A] focus:border-[#22C55E]' 
                      : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#6B5BFF]'
                  }`}
                />
              </div>

              {/* Edit Bio */}
              <div className="space-y-1">
                <label className={`text-[11px] font-bold ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Bio</label>
                <input
                  type="text"
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  placeholder="Chess & Checkers Grandmaster on Base"
                  className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                    isLush 
                      ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#0F172A] focus:border-[#22C55E]' 
                      : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#6B5BFF]'
                  }`}
                />
              </div>

              {/* Social Accounts Section */}
              <div className={`pt-2 space-y-2.5 border-t ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
                <span className={`text-[11px] font-bold uppercase tracking-wider block ${
                  isLush ? 'text-[#166534]' : 'text-[#94A3B8]'
                }`}>
                  Connected Socials
                </span>

                {/* X (Twitter) */}
                <div className="space-y-1">
                  <label className={`text-[10px] flex items-center gap-1.5 ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
                    <span className={`font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>𝕏</span> X (Twitter) Handle
                  </label>
                  <input
                    type="text"
                    value={xHandle}
                    onChange={(e) => setXHandle(e.target.value)}
                    placeholder="@username"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      isLush 
                        ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#0F172A] focus:border-[#22C55E]' 
                        : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#6B5BFF]'
                    }`}
                  />
                </div>

                {/* Discord */}
                <div className="space-y-1">
                  <label className={`text-[10px] flex items-center gap-1.5 ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
                    <span className="text-[#5865F2] font-bold">🎮</span> Discord Username / Tag
                  </label>
                  <input
                    type="text"
                    value={discordHandle}
                    onChange={(e) => setDiscordHandle(e.target.value)}
                    placeholder="user#1234 or username"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      isLush 
                        ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#0F172A] focus:border-[#22C55E]' 
                        : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#6B5BFF]'
                    }`}
                  />
                </div>

                {/* Telegram */}
                <div className="space-y-1">
                  <label className={`text-[10px] flex items-center gap-1.5 ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
                    <span className="text-[#229ED9] font-bold">✈️</span> Telegram Handle
                  </label>
                  <input
                    type="text"
                    value={telegramHandle}
                    onChange={(e) => setTelegramHandle(e.target.value)}
                    placeholder="@telegram_handle"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      isLush 
                        ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#0F172A] focus:border-[#22C55E]' 
                        : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#6B5BFF]'
                    }`}
                  />
                </div>
              </div>

              {/* Save Button */}
              <button
                onClick={async () => {
                  if (!address && !liveUser?.id) return toast.error('Please connect your wallet');
                  const userId = liveUser?.id || address;
                  setIsSavingSettings(true);
                  try {
                    // Update user handle & bio
                    if (editUsername) {
                      const cleanName = editUsername.trim().replace(/[@\s]/g, '');
                      if (cleanName.toLowerCase() !== (liveUser?.username || '').toLowerCase()) {
                        const check = await api.users.checkUsername(cleanName);
                        if (!check.available) {
                          setIsSavingSettings(false);
                          return toast.error('Username is already taken by another player. Please choose another.');
                        }
                      }
                      await api.users.updateProfile(userId, {
                        username: cleanName,
                        displayName: cleanName,
                        bio: editBio.trim(),
                      });
                      if (typeof window !== 'undefined') {
                        localStorage.setItem('bsf_custom_username', cleanName);
                      }
                    }

                    // Link Socials
                    if (xHandle.trim()) {
                      await api.users.linkSocialAccount(userId, 'x', xHandle.replace('@', '').trim());
                    }
                    if (discordHandle.trim()) {
                      await api.users.linkSocialAccount(userId, 'discord', discordHandle.trim());
                    }
                    if (telegramHandle.trim()) {
                      await api.users.linkSocialAccount(userId, 'telegram', telegramHandle.replace('@', '').trim());
                    }

                    toast.success('Profile and socials updated successfully!', { icon: '✨' });
                    setIsSettingsOpen(false);
                    // Refresh profile
                    const updated = await api.auth.getUser(userId);
                    if (updated?.user) setLiveUser(updated.user);
                  } catch (err: any) {
                    toast.error(err.message || 'Failed to update profile');
                  } finally {
                    setIsSavingSettings(false);
                  }
                }}
                disabled={isSavingSettings}
                className={`w-full py-2.5 rounded-xl text-white text-xs font-bold transition-all shadow-md disabled:opacity-50 ${
                  isLush ? 'bg-[#22C55E] hover:bg-[#16A34A]' : 'bg-[#6B5BFF] hover:bg-[#5847EB]'
                }`}
              >
                {isSavingSettings ? 'Saving Changes...' : 'Save Profile Changes'}
              </button>
            </div>
          </div>
        )}

      </main>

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

      {/* Bottom Nav */}
      <BottomNav />
    </div>
  );
}
