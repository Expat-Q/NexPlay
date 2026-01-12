import Link from "next/link";
import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { useAccount } from "wagmi";
import { useRouter } from "next/router";
import { ArrowLeft } from "lucide-react";
import { getPfpUrl } from "@/utils/pfp";
import { getAvatarSvg } from "@/utils/avatarSvg";

// Dynamically import the wallet connector to prevent SSR issues
const WalletConnector = dynamic(() => import("./WalletConnector"), {
  ssr: false,
  loading: () => (
    <div className="px-4 py-2 bg-gray-200 rounded-lg text-gray-500 text-sm">
      Loading...
    </div>
  )
});

import ThemeToggle from "./ThemeToggle";

export default function Navbar() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme } = useTheme();
  const { address } = useAccount();
  const userProfile = useUserProfile(address);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = resolvedTheme === 'dark';

  // Prevent hydration mismatch
  if (!mounted) {
    return (
      <header className="fixed top-0 left-0 right-0 z-50 py-4 px-5 flex items-center justify-between backdrop-blur-lg border-b bg-white border-gray-200 text-gray-900">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 p-0.5">
            <div className="w-full h-full rounded-full bg-black flex items-center justify-center">
              <span className="text-xs font-black text-white">BSF</span>
            </div>
          </div>
          <p className="font-bold text-lg cursor-pointer bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 hidden md:block">Base Sport Fantasy</p>
        </div>
        <div className="flex items-center gap-3">
        </div>
      </header>
    );
  }

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 py-4 px-5 flex items-center justify-between backdrop-blur-lg transition-all duration-300 border-b ${isDark
        ? 'bg-[#0a0b1e]/90 border-white/10 text-white'
        : 'bg-white border-gray-200 text-gray-900'
        }`}
    >

      {/* Left section (title or logo) */}
      <Link href="/" className="flex items-center gap-3">
        {router.pathname !== '/' && (
          <button onClick={(e) => { e.preventDefault(); router.back(); }} className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 mr-1 transiton-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}

        <div className="relative w-12 h-12">
          <img
            src="/logo.jpg"
            alt="BSF"
            className="w-full h-full rounded-full object-cover bg-black"
            onError={(e) => {
              const target = e.currentTarget;
              // Fallback to png if jpg fails, then to text
              if (target.src.endsWith('logo.jpg')) {
                target.src = '/logo.png';
              } else {
                target.style.display = 'none';
                const fallback = document.getElementById('navbar-logo-fallback');
                if (fallback) fallback.style.display = 'flex';
              }
            }}
          />
          <div id="navbar-logo-fallback" className="hidden absolute inset-0 w-full h-full rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 p-0.5 items-center justify-center" style={{ display: 'none' }}>
            <div className="w-full h-full rounded-full bg-black flex items-center justify-center">
              <span className="text-xs font-black text-white">BSF</span>
            </div>
          </div>
        </div>
      </Link>
      <Link href="/">
        <p className={`font-bold text-lg cursor-pointer bg-clip-text text-transparent bg-gradient-to-r ${isDark ? 'from-white to-gray-200' : 'from-blue-600 to-purple-600'} hidden md:block`}>
          Base Sport Fantasy
        </p>
      </Link>

      {/* Right section (wallet connector) */}
      <div className="flex items-center gap-3">
        {mounted && address && (
          <div className="flex items-center gap-3">
            {/* XP Badge */}
            <div className="hidden sm:flex items-center px-3 py-1.5 bg-yellow-500/10 border border-yellow-500/20 rounded-full">
              <span className="text-yellow-600 dark:text-yellow-400 font-black text-xs mr-1">XP</span>
              <span className="text-yellow-700 dark:text-yellow-300 font-bold text-sm">{userProfile?.xp !== undefined ? userProfile.xp : '...'}</span>
            </div>

            {/* Profile Avatar Link */}
            <Link href="/profile">
              <div className="w-9 h-9 rounded-full border border-gray-200 dark:border-white/20 overflow-hidden cursor-pointer hover:scale-105 transition-transform shadow-sm">
                <img
                  src={getPfpUrl(userProfile?.userDetails?.twitterHandle, userProfile?.avatar)}
                  alt="Profile"
                  className="w-full h-full object-cover bg-gray-100 dark:bg-black"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    if (!target.src.startsWith('data:image/svg+xml')) {
                      target.src = getAvatarSvg(userProfile?.userDetails?.twitterHandle || address);
                    }
                  }}
                />
              </div>
            </Link>
          </div>
        )}
        <ThemeToggle />
        <div className="scale-90 origin-right">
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
    // Poll for updates (e.g. after games)
    const interval = setInterval(fetchProfile, 10000);
    return () => clearInterval(interval);
  }, [address]);

  return profile;
}