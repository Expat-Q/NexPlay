import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';
import { resolveAppAvatar } from '@/utils/user';
import { 
  Gamepad2, 
  Trophy, 
  BarChart3, 
  Sparkles, 
  BookOpen, 
  Sun, 
  Moon,
  Bell,
} from 'lucide-react';
import TapeOutDeWebBadge from '@/components/common/TapeOutDeWebBadge';

const WalletConnector = dynamic(() => import('@/components/WalletConnector'), {
  ssr: false,
  loading: () => (
    <div className="h-9 px-3 rounded-xl bg-white/10 text-xs font-medium flex items-center animate-pulse">
      Connecting...
    </div>
  )
});

export default function DesktopNavbar() {
  const router = useRouter();
  const { isLush, toggleTheme } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = useUser();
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
    { label: 'Studio', path: '/studio', icon: Sparkles },
    { label: 'Docs', path: '/docs', icon: BookOpen },
  ];

  const isActive = (targetPath: string) => {
    if (targetPath === '/' && router.pathname === '/') return true;
    if (targetPath !== '/' && router.pathname.startsWith(targetPath)) return true;
    return false;
  };

  const userAvatar = resolveAppAvatar({ privyUser, address });

  return (
    <header className={`hidden md:block sticky top-0 z-40 w-full transition-colors backdrop-blur-xl border-b select-none ${
      isLush 
        ? 'bg-white/95 border-[#E2E8F0] shadow-sm text-[#0F172A]' 
        : 'bg-[#080C14]/90 border-[#1E293B]/80 shadow-[0_4px_24px_rgba(0,0,0,0.4)] text-white'
    }`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        
        {/* Brand Logo & Name */}
        <Link 
          href="/" 
          onClick={() => playSound('button')}
          className="flex items-center gap-2.5 group flex-shrink-0"
        >
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-sm overflow-hidden flex-shrink-0 group-hover:scale-105 transition-transform">
            <img
              src="/NEXPLAY_logo.jpg"
              alt="NexPlay Logo"
              className="w-full h-full object-cover rounded-[10px]"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className={`text-base font-bold tracking-tight ${
              isLush ? 'text-[#0F172A]' : 'text-white'
            }`}>
              NexPlay
            </span>
          </div>
        </Link>

        {/* TapeOut DeWEB Cryptographic Badge */}
        <div className="hidden lg:block">
          <TapeOutDeWebBadge compact={true} />
        </div>

        {/* Center Navigation Links */}
        <nav className="flex items-center gap-1 lg:gap-1.5">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const active = isActive(link.path);

            return (
              <Link
                key={link.path}
                href={link.path}
                onClick={() => playSound('button')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 ${
                  active
                    ? isLush
                      ? 'bg-[#DCFCE7] text-[#15803D] font-bold shadow-xs'
                      : 'bg-white/10 text-[#38BDF8] font-bold shadow-xs'
                    : isLush
                    ? 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? (isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]') : 'opacity-70'}`} />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Tools & Wallet */}
        <div className="flex items-center gap-2.5 flex-shrink-0">
          
          {/* Notification Bell Link */}
          <Link
            href="/notifications"
            onClick={() => playSound('button')}
            className={`relative w-9 h-9 rounded-xl flex items-center justify-center border transition-all active:scale-95 ${
              isLush 
                ? 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-white' 
                : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8] hover:text-white hover:bg-[#131F38]'
            }`}
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#EF4444] ring-1 ring-white dark:ring-black" />
          </Link>

          {/* Theme Toggle Button */}
          <button
            onClick={() => {
              playSound('button');
              toggleTheme();
            }}
            className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all active:scale-95 ${
              isLush 
                ? 'bg-[#F8FAFC] border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A] hover:bg-white' 
                : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8] hover:text-[#FACC15] hover:bg-[#131F38]'
            }`}
            title={isLush ? 'Switch to Cyber Midnight' : 'Switch to Lush Green'}
          >
            {isLush ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          {/* User Profile Avatar Link */}
          <Link
            href="/profile"
            onClick={() => playSound('button')}
            className={`relative w-9 h-9 rounded-xl overflow-hidden border transition-all hover:scale-105 active:scale-95 flex items-center justify-center ${
              isLush 
                ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E]' 
                : 'bg-[#0E1626] border-[#1E293B] hover:border-[#38BDF8]'
            }`}
            title="My Profile"
          >
            <img 
              src={userAvatar || '/assets/cartoon_ui/profile.jpg'} 
              alt="Profile" 
              className="w-full h-full object-cover" 
            />
            <div className="absolute bottom-0.5 right-0.5 w-2 h-2 rounded-full bg-[#22C55E] ring-1 ring-white" />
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