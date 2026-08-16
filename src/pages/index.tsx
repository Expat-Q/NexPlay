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
  Zap, 
  CheckCircle2,
  Sparkles,
  Flame,
  Wallet,
  ArrowRight,
  Crown
} from 'lucide-react';
import Button from '@/components/ui/Button';
import { BottomNav } from '@/components/ui/Navigation';
import toast from 'react-hot-toast';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { resolveAppUsername, getCustomOnboardingUsername } from '@/utils/user';

export default function HomePage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const { user: privyUser } = useUser();

  const [mounted, setMounted] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [liveUser, setLiveUser] = useState<any>(null);
  const [liveTournaments, setLiveTournaments] = useState<any[]>([]);
  const [isClaimingReward, setIsClaimingReward] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const isOnboarded = localStorage.getItem('bsf_onboarding_completed') === 'true' || sessionStorage.getItem('bsf_onboarding_done') === 'true';
      if (!isOnboarded) {
        router.replace('/onboarding');
      }
    }
  }, [router]);

  // Synchronize Live User State from Backend
  useEffect(() => {
    if (!address || !mounted) return;

    const customUsername = getCustomOnboardingUsername() || privyUser?.farcaster?.username || privyUser?.twitter?.username || `player_${address.slice(2, 8)}`;
    const avatarUrl = privyUser?.farcaster?.pfp || privyUser?.twitter?.profilePictureUrl || '/images/chess_3d.jpg';

    api.auth.verifyWallet(address, 84532, customUsername, avatarUrl)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch((err) => {
        console.warn('Could not sync user profile:', err.message);
      });
  }, [address, privyUser, mounted]);

  // Synchronize Live Tournaments from Backend
  useEffect(() => {
    api.tournaments.list()
      .then((data) => {
        if (data.tournaments && Array.isArray(data.tournaments)) {
          setLiveTournaments(data.tournaments);
        }
      })
      .catch(console.warn);
  }, []);

  const displayName = mounted
    ? resolveAppUsername({ liveUser, privyUser, address, fallback: 'Challenger' })
    : 'Challenger';
  const userInitials = displayName.slice(0, 2).toUpperCase();
  const totalXp = mounted ? (liveUser?.profile?.xp || liveUser?.profile?.lifetimeXp || liveUser?.xp || 0) : 0;
  const currentLevel = Math.floor(totalXp / 200) + 1;
  const levelXpFloor = (currentLevel - 1) * 200;
  const xpInCurrentLevel = totalXp - levelXpFloor;
  const progressPercent = Math.min(100, Math.max(5, (xpInCurrentLevel / 200) * 100));

  // Determine if daily reward has been claimed today (within 20 hours)
  const lastCheckIn = liveUser?.profile?.lastCheckIn;
  const isDailyRewardClaimed = lastCheckIn
    ? (Date.now() - new Date(lastCheckIn).getTime()) < 20 * 60 * 60 * 1000
    : false;

  const handleClaimDailyReward = async () => {
    if (!liveUser?.id) {
      toast.error('Please connect wallet to claim rewards');
      return;
    }
    if (isDailyRewardClaimed) {
      toast.error('Daily reward already claimed today! Check back tomorrow.');
      return;
    }

    setIsClaimingReward(true);
    try {
      const res = await api.progression.claimDailyCheckIn(liveUser.id);
      const xpGained = res.xpAwarded || 50;
      toast.success(`🎉 +${xpGained} XP Claimed! Streak: ${res.currentStreak || 1} Days`, { icon: '🔥' });
      // Optimistically update live state immediately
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
      // Refresh profile to update XP from backend
      const updated = await api.auth.getUser(liveUser.id);
      if (updated?.user) setLiveUser(updated.user);
    } catch (err: any) {
      toast.error(err.message || 'Reward already claimed today');
    } finally {
      setIsClaimingReward(false);
    }
  };

  const activeTournament = liveTournaments.length > 0 ? liveTournaments[0] : null;

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans flex flex-col items-center justify-center">
        <Head>
          <title>Base Sport Fantasy | Command Center</title>
        </Head>
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 to-cyan-400 p-0.5 shadow-neon-purple animate-pulse mb-3">
          <div className="w-full h-full rounded-[10px] bg-black flex items-center justify-center">
            <span className="text-xs font-black text-white">BSF</span>
          </div>
        </div>
        <div className="w-5 h-5 border-2 border-[#6B5BFF] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | Command Center</title>
      </Head>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* 1. Header: Live User Greeting */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-3">
            <Link href="/profile">
              <div className="relative w-10 h-10 rounded-full bg-[#131C31] border border-[#6B5BFF]/40 flex items-center justify-center text-sm font-black text-white shadow-sm hover:border-[#6B5BFF] transition-colors cursor-pointer">
                {userInitials}
                <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-[#080C14]" />
              </div>
            </Link>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-bold text-white">GM, @{displayName}</h1>
                <span>👋</span>
              </div>
              <p className="text-xs text-[#A0AEC0] font-mono">
                {mounted ? (address ? `${address.slice(0, 6)}...${address.slice(-4)}` : 'Connect wallet to save progress') : 'Connect wallet to save progress'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isConnected && (
              <Link href="/profile">
                <button className="px-3 py-1.5 rounded-xl bg-[#6B5BFF] hover:bg-[#5B4BEA] text-white text-xs font-bold transition-all shadow-md">
                  Connect
                </button>
              </Link>
            )}
            <button
              onClick={() => setIsNotificationsOpen(true)}
              className="relative p-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#6B5BFF]" />
            </button>
          </div>
        </div>

        {/* 2. Real-Time Level & XP Progress Card */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#6B5BFF] fill-[#6B5BFF]" /> LEVEL {currentLevel}
            </span>
            <span className="text-xs text-[#A0AEC0] font-mono">
              {totalXp} XP Total
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-[#080C14] overflow-hidden border border-[#1E293B]/60">
            <div 
              className="h-full bg-gradient-to-r from-[#6B5BFF] to-[#00E5FF] rounded-full transition-all duration-500" 
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#6B7280] pt-0.5">
            <span>{200 - xpInCurrentLevel} XP to Level {currentLevel + 1}</span>
            <span className="text-[#00E5FF] font-semibold bg-[#131C31] px-2 py-0.5 rounded-md border border-[#1E293B]">
              {totalXp >= 1000 ? 'Master League' : totalXp >= 400 ? 'Gold Tier' : 'Novice'}
            </span>
          </div>
        </div>

        {/* 3. Live 1v1 Arena Quick Launch */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#080C14] overflow-hidden border border-[#1E293B] flex-shrink-0">
              <img
                src="/images/chess_3d.jpg"
                alt="Chess Battle"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-0.5">
              <span className="text-[10px] font-bold text-[#00E5FF] uppercase tracking-wider block">
                Instant 1v1 Battle
              </span>
              <h3 className="text-sm font-bold text-white">
                Live Multiplayer Arena
              </h3>
              <p className="text-[11px] text-[#A0AEC0]">
                Play Chess, Checkers & Ludo • Cross-Device
              </p>
            </div>
          </div>

          <Link href="/game/chess/play">
            <Button variant="primary" size="sm">
              Play Now
            </Button>
          </Link>
        </div>

        {/* 4. Tournament Card (No Mock Data: Shows Real State) */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-[#A0AEC0] uppercase tracking-wider flex items-center gap-1">
              <Trophy className="w-3 h-3 text-[#A0AEC0]" /> Tournament Status
            </span>
            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-lg border ${
              activeTournament
                ? 'text-[#FACC15] bg-[#FACC15]/10 border-[#FACC15]/30'
                : 'text-[#A0AEC0] bg-[#131C31] border-[#1E293B]'
            }`}>
              {activeTournament ? (activeTournament.prizePool || 'Sponsored Prize') : 'No Active Tournament'}
            </span>
          </div>

          {activeTournament ? (
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-white uppercase">
                  {activeTournament.name}
                </h2>
                <div className="flex items-center gap-2 text-xs text-[#A0AEC0] mt-1">
                  <Clock className="w-3.5 h-3.5 text-[#6B7280]" />
                  <span>Sponsored Non-Custodial Escrow ({activeTournament.entryType || 'Free Entry'})</span>
                </div>
              </div>

              <div className="w-14 h-14 flex items-center justify-center flex-shrink-0">
                <img
                  src="/images/gold_trophy.jpg"
                  alt="Trophy"
                  className="w-full h-full object-contain drop-shadow-[0_0_15px_rgba(250,204,21,0.4)]"
                />
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[#080C14] border border-[#1E293B] text-center space-y-1">
              <h4 className="text-xs font-bold text-white">No Tournaments Live Right Now</h4>
              <p className="text-[11px] text-[#A0AEC0]">
                Community founders can host sponsored prize tournaments from the Studio.
              </p>
            </div>
          )}

          <Link href={activeTournament ? "/tournaments" : "/studio"}>
            <button className="w-full py-2.5 rounded-xl bg-[#131C31] hover:bg-[#1E293B] border border-[#1E293B] text-xs font-semibold text-white transition-colors flex items-center justify-center gap-2">
              {activeTournament ? 'View Tournament' : 'Host Tournament in Studio'} <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </Link>
        </div>

        {/* 5. Daily Quests XP Tracker (Fully Synchronized with Profile) */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#EF4444]" /> Daily Quests
            </h3>
            <span className="text-[11px] text-[#A0AEC0]">
              Streak: {liveUser?.profile?.currentStreak || 0} Days
            </span>
          </div>

          <div className="space-y-2">
            {/* Quest 1: Real Daily Check-in */}
            <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className={`w-5 h-5 rounded-full flex items-center justify-center ${
                  isDailyRewardClaimed ? 'text-[#22C55E]' : 'text-[#6B7280]'
                }`}>
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-semibold text-white">Daily Login Reward</h5>
                  <span className="text-[10px] text-[#FACC15] font-semibold">+50 XP</span>
                </div>
              </div>

              <button
                disabled={isDailyRewardClaimed || isClaimingReward}
                onClick={handleClaimDailyReward}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                  isDailyRewardClaimed
                    ? 'bg-[#131C31] text-[#6B7280] cursor-not-allowed'
                    : 'bg-[#6B5BFF] text-white hover:bg-[#5B4BEA]'
                }`}
              >
                {isDailyRewardClaimed ? 'Claimed' : isClaimingReward ? 'Claiming...' : 'Claim'}
              </button>
            </div>

            {/* Quest 2: Play Ranked 1v1 */}
            <div className="p-2.5 rounded-xl bg-[#080C14] border border-[#1E293B] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-5 h-5 rounded-full flex items-center justify-center text-[#6B7280]">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <h5 className="text-xs font-semibold text-white">Win 1 Ranked 1v1 Match</h5>
                  <span className="text-[10px] text-[#FACC15] font-semibold">+100 XP</span>
                </div>
              </div>

              <Link href="/game/chess/play">
                <button className="px-3 py-1 rounded-lg text-[11px] font-semibold bg-[#131C31] text-[#00E5FF] hover:bg-[#1E293B] transition-colors border border-[#1E293B]">
                  Play
                </button>
              </Link>
            </div>
          </div>
        </div>

        {/* 6. Arcade Games Grid */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">Arcade Games</h3>
            <span className="text-xs text-[#00E5FF] font-medium">
              3 Modes Ready
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {[
              { id: 'chess', name: 'Chess', image: '/images/chess_3d.jpg' },
              { id: 'checkers', name: 'Checkers', image: '/images/checkers_3d.jpg' },
              { id: 'ludo', name: 'Ludo', image: '/images/ludo_3d.jpg' },
            ].map((game) => (
              <Link key={game.id} href={`/game/${game.id}/play`}>
                <div className="p-2.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] text-center space-y-2 hover:border-[#6B5BFF] transition-all cursor-pointer group">
                  <div className="aspect-square w-full rounded-xl overflow-hidden bg-[#080C14] border border-[#1E293B] group-hover:scale-105 transition-transform">
                    <img
                      src={game.image}
                      alt={game.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <h4 className="text-xs font-bold text-white">{game.name}</h4>
                </div>
              </Link>
            ))}
          </div>
        </div>

      </main>

      {/* Notifications Drawer */}
      {isNotificationsOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-sm h-full bg-[#080C14] border-l border-[#1E293B] p-4 flex flex-col justify-between select-none shadow-2xl">
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
                <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#6B5BFF]" /> Notifications
                </h3>
                <button
                  onClick={() => setIsNotificationsOpen(false)}
                  className="p-1 rounded-lg bg-[#0E1424] text-[#A0AEC0] hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-[#0E1424] border border-[#1E293B] space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">Base Sepolia Connected</span>
                    <span className="text-[10px] text-[#A0AEC0]">Active</span>
                  </div>
                  <p className="text-[11px] text-[#A0AEC0]">
                    Connected to non-custodial smart contracts on Base Sepolia (84532).
                  </p>
                </div>
              </div>
            </div>

            <Button
              variant="secondary"
              className="w-full py-2.5"
              onClick={() => setIsNotificationsOpen(false)}
            >
              Close
            </Button>
          </div>
        </div>
      )}

      {/* Bottom Nav */}
      <BottomNav />
    </div>
  );
}