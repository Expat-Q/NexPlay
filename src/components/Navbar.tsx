import Link from "next/link";
import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { useRouter } from "next/router";
import { ArrowLeft, Bell, Search, Zap, Shield } from "lucide-react";
import { getPfpUrl } from "@/utils/pfp";
import { getAvatarSvg } from "@/utils/avatarSvg";

const WalletConnector = dynamic(() => import("./WalletConnector"), {
  ssr: false,
  loading: () => (
    <div className="px-3 py-1.5 bg-white/5 rounded-xl text-gray-400 text-xs font-bold animate-pulse">
      Loading...
    </div>
  )
});

export default function Navbar() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const { address } = useAccount();
  const userProfile = useUserProfile(address);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <header className="fixed top-0 left-0 right-0 z-50 py-3.5 px-4 flex items-center justify-between backdrop-blur-xl bg-[#080C14]/90 border-b border-[#22C55E]/20 text-white">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-md">
            <div className="w-full h-full rounded-[10px] bg-[#052E16] flex items-center justify-center">
              <span className="text-xs font-black text-white">NP</span>
            </div>
          </div>
          <p className="font-black text-base text-white tracking-wider uppercase">NEXPLAY</p>
        </div>
      </header>
    );
  }

  return (
    <header className="fixed top-0 left-0 right-0 z-50 py-3 px-4 flex items-center justify-between backdrop-blur-2xl bg-[#0B0813]/95 border-b border-purple-500/20 text-white shadow-[0_4px_30px_rgba(0,0,0,0.5)]">
      
      {/* Left: User Identity or Back Navigation */}
      <div className="flex items-center gap-3">
        {router.pathname !== '/' ? (
          <button
            onClick={() => router.back()}
            className="p-2 rounded-xl bg-white/5 border border-white/10 hover:border-purple-500/40 text-gray-300 hover:text-white transition-all active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        ) : (
          <Link href="/profile" className="flex items-center gap-2.5 group">
            <div className="relative">
              <div className="w-10 h-10 rounded-2xl overflow-hidden border-2 border-purple-500/50 group-hover:border-purple-400 p-0.5 bg-black shadow-neon-purple transition-all group-hover:scale-105">
                <img
                  src={
                    address
                      ? getPfpUrl(userProfile?.x_handle || userProfile?.twitterHandle, userProfile?.avatar)
                      : '/NEXPLAY_logo.jpg'
                  }
                  alt="Player"
                  className="w-full h-full rounded-[12px] object-cover"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    if (!target.src.startsWith('data:image/svg+xml')) {
                      target.src = getAvatarSvg(userProfile?.x_handle || address || 'guest');
                    }
                  }}
                />
              </div>
              <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-[#0B0813] flex items-center justify-center">
                <div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              </div>
            </div>

            <div className="hidden sm:block text-left">
              <div className="flex items-center gap-1">
                <h4 className="font-black text-xs text-white uppercase tracking-tight group-hover:text-purple-300 transition-colors">
                  {userProfile?.username || (address ? `${address.slice(0, 6)}...` : 'Vortex_Striker')}
                </h4>
                <Shield className="w-3 h-3 text-cyan-400" />
              </div>
              <span className="text-[9px] font-extrabold text-purple-400 tracking-wider uppercase block">
                PRO LEAGUE TIER
              </span>
            </div>
          </Link>
        )}

        <Link href="/" className="flex items-center gap-2">
          <p className="font-black text-sm sm:text-base tracking-wider uppercase text-transparent bg-clip-text bg-gradient-to-r from-white via-purple-200 to-cyan-300">
            {router.pathname !== '/' ? 'PROBATTLE' : ''}
          </p>
        </Link>
      </div>

      {/* Right: XP, Notifications, Wallet */}
      <div className="flex items-center gap-2 sm:gap-3">
        
        {/* Combat $NEX Pill */}
        <Link href="/profile">
          <div className="flex items-center gap-1 px-3 py-1 rounded-xl bg-purple-950/60 border border-purple-500/30 text-xs font-black text-yellow-300 hover:border-yellow-400/50 transition-all shadow-sm">
            <Zap className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
            <span>{userProfile?.xp !== undefined ? userProfile.xp.toLocaleString() : '2,420'}</span>
            <span className="text-[9px] text-purple-300 uppercase">$NEX</span>
          </div>
        </Link>

        {/* Notification Bell */}
        <button className="relative p-2 rounded-xl bg-white/5 border border-white/10 hover:border-purple-500/40 text-gray-300 hover:text-white transition-all active:scale-95">
          <Bell className="w-4 h-4" />
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-pink-500 animate-ping" />
          <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-pink-500" />
        </button>

        {/* Wallet Connector */}
        <div className="scale-90 sm:scale-100 origin-right">
          <WalletConnector />
        </div>
      </div>

    </header>
  );
}

function useUserProfile(address?: string) {
  const [profile, setProfile] = useState<any>(null);

  useEffect(() => {
    if (!address) return;
    const fetchProfile = async () => {
      try {
        const { getUserProfile } = await import('@/lib/backendApi');
        const data = await getUserProfile(address);
        if (data?.user) {
          setProfile(data.user);
        }
      } catch (e) {
        console.error("Failed to fetch Profile", e);
      }
    };
    fetchProfile();
    const interval = setInterval(fetchProfile, 10000);
    return () => clearInterval(interval);
  }, [address]);

  return profile;
}