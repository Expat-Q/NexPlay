import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import { useAccount } from 'wagmi';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';
import { 
  Gamepad2, 
  Trophy, 
  BarChart3, 
  ShoppingBag, 
  Wallet, 
  BookOpen, 
  Sun, 
  Moon,
  Sparkles,
  ExternalLink,
  Flame
} from 'lucide-react';

const WalletConnector = dynamic(() => import('@/components/WalletConnector'), {
  ssr: false,
  loading: () => (
    <div className="h-10 px-4 rounded-2xl bg-white/10 text-xs font-bold flex items-center animate-pulse">
      Connecting...
    </div>
  )
});

export default function DesktopNavbar() {
  const router = useRouter();
  const { isLush, toggleTheme } = useTheme();
  const { isConnected } = useAccount();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  // Don't render on dedicated in-game play arena pages
  if (router.pathname.startsWith('/game/[id]/play')) {
    return null;
  }

  const navLinks = [
    { label: 'Arcade', path: '/', icon: Gamepad2 },
    { label: 'Tournaments', path: '/tournaments', icon: Trophy },
    { label: 'Leaderboard', path: '/leaderboard', icon: BarChart3 },
    { label: 'NFT Market', path: '/nft', icon: ShoppingBag },
    { label: 'Wallet', path: '/wallet', icon: Wallet },
    { label: 'Docs', path: '/docs', icon: BookOpen },
  ];

  const isActive = (targetPath: string) => {
    if (targetPath === '/' && router.pathname === '/') return true;
    if (targetPath !== '/' && router.pathname.startsWith(targetPath)) return true;
    return false;
  };

  return (
    <header className={`hidden md:block sticky top-0 z-40 w-full transition-colors backdrop-blur-xl border-b select-none ${
      isLush 
        ? 'bg-[#FFFFFF]/90 border-[#BBF7D0] shadow-sm text-[#0F172A]' 
        : 'bg-[#080C14]/90 border-[#1E293B] shadow-[0_4px_30px_rgba(0,0,0,0.5)] text-white'
    }`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* Brand Logo & Name */}
        <Link 
          href="/" 
          onClick={() => playSound('button')}
          className="flex items-center gap-3 group"
        >
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-[0_0_15px_rgba(34,197,94,0.4)] overflow-hidden flex-shrink-0 group-hover:scale-105 transition-transform">
            <img
              src="/NEXPLAY_logo.jpg"
              alt="NexPlay Logo"
              className="w-full h-full object-cover rounded-[14px]"
            />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className={`text-base font-game uppercase tracking-wider ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                NEXPLAY
              </span>
              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-md bg-[#22C55E]/15 text-[#16A34A] border border-[#22C55E]/30">
                BASE
              </span>
            </div>
            <p className={`text-[10px] font-game ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
              Onchain Arcade & Esports
            </p>
          </div>
        </Link>

        {/* Center Navigation Links */}
        <nav className="flex items-center gap-1 lg:gap-2">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = isActive(link.path);

            return (
              <Link
                key={link.path}
                href={link.path}
                onClick={() => playSound('button')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-game tracking-wider uppercase transition-all duration-200 ${
                  active
                    ? isLush
                      ? 'bg-gradient-to-b from-[#DCFCE7] to-[#BBF7D0] text-[#15803D] border border-[#86EFAC] shadow-sm scale-105'
                      : 'bg-gradient-to-b from-[#2563EB]/40 to-[#1D4ED8]/20 text-[#38BDF8] border border-[#38BDF8]/40 shadow-[0_0_15px_rgba(56,189,248,0.3)] scale-105'
                    : isLush
                    ? 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F0FDF4]'
                    : 'text-[#94A3B8] hover:text-white hover:bg-[#0E1626]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? (isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]') : 'opacity-70'}`} />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Tools & Wallet */}
        <div className="flex items-center gap-3">
          
          {/* Theme Toggle Button */}
          <button
            onClick={() => {
              playSound('button');
              toggleTheme();
            }}
            className={`w-10 h-10 rounded-2xl flex items-center justify-center border transition-all active:scale-95 ${
              isLush 
                ? 'bg-white border-[#BBF7D0] text-[#15803D] hover:bg-[#F0FDF4]' 
                : 'bg-[#0E1626] border-[#1E293B] text-[#FACC15] hover:bg-[#131F38]'
            }`}
            title={isLush ? 'Switch to Cyber Midnight' : 'Switch to Lush Green'}
          >
            {isLush ? <Moon className="w-4 h-4 text-[#15803D]" /> : <Sun className="w-4 h-4 text-[#FACC15]" />}
          </button>

          {/* User Profile Avatar Link */}
          <Link
            href="/profile"
            onClick={() => playSound('button')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border transition-all hover:scale-105 active:scale-95 ${
              isLush 
                ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E]' 
                : 'bg-[#0E1626] border-[#1E293B] hover:border-[#38BDF8]'
            }`}
          >
            <div className="w-7 h-7 rounded-xl overflow-hidden bg-black/10 flex-shrink-0">
              <img src="/assets/cartoon_ui/profile.jpg" alt="Profile" className="w-full h-full object-cover" />
            </div>
            <span className={`text-xs font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              Profile
            </span>
          </Link>

          {/* Connected Web3 / Privy Wallet */}
          <div className="flex items-center">
            <WalletConnector />
          </div>

        </div>

      </div>
    </header>
  );
}