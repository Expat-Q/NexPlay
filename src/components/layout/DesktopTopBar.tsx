import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import { useSocket } from '@/providers/SocketProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';
import { 
  Flame, 
  Bell
} from 'lucide-react';
import Link from 'next/link';

const WalletConnector = dynamic(() => import('@/components/WalletConnector'), {
  ssr: false,
  loading: () => (
    <div className="h-9 px-4 rounded-xl bg-white/10 text-xs font-bold flex items-center animate-pulse text-white/60">
      Connecting...
    </div>
  )
});

const ROUTE_TITLES: Record<string, { title: string; subtitle: string }> = {
  '/': { title: 'ARCADE LOBBY', subtitle: 'Real-Time 1v1 Onchain Battles' },
  '/tournaments': { title: 'TOURNAMENT ARENA', subtitle: 'Single Elimination & Leaderboard Brackets' },
  '/leaderboard': { title: 'GLOBAL STANDINGS', subtitle: 'Top Rated Players & Server Champions' },
  '/customization': { title: 'ARMORY & SKINS', subtitle: 'Equip Verified NFT Avatars & Boards' },
  '/profile': { title: 'PLAYER PROFILE', subtitle: 'Career Performance, Win Rates & Badges' },
  '/wallet': { title: 'VAULT & ESCROW', subtitle: 'USDC Balances & Match Payout Ledger' },
  '/docs': { title: 'GAME RULES & PROTOCOL', subtitle: 'Chess, Checkers & Ludo Mechanics' },
  '/notifications': { title: 'NOTIFICATIONS', subtitle: 'Real-Time Match Alerts & Reward Ledger' },
  '/studio': { title: 'GAME STUDIO', subtitle: 'Developer & Tournament Operator Tools' }
};

interface DesktopTopBarProps {
  isCollapsed?: boolean;
}

export default function DesktopTopBar({ isCollapsed = false }: DesktopTopBarProps) {
  const router = useRouter();
  const { isLush } = useTheme();
  const { onlineStats } = useSocket();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  // Don't render topbar on full-screen dedicated game matches if they provide their own HUD
  if (router.pathname.startsWith('/game/[id]/play') || router.pathname.startsWith('/game/play')) {
    return null;
  }

  const currentMeta = ROUTE_TITLES[router.pathname] || {
    title: 'NEXPLAY ARCADE',
    subtitle: 'Competitive Board Gaming Protocol'
  };

  const onlineCount = onlineStats?.total || 18;

  return (
    <header 
      className={`hidden md:flex fixed top-0 right-0 h-16 z-40 px-6 items-center justify-between border-b backdrop-blur-xl select-none transition-all duration-300 ${
        isCollapsed ? 'left-20' : 'left-64'
      } ${
        isLush
          ? 'bg-white/90 border-[#BBF7D0] text-[#0F172A] shadow-sm'
          : 'bg-[#060A14]/90 border-[#1E293B] text-white shadow-[0_4px_24px_rgba(0,0,0,0.4)]'
      }`}
    >
      {/* Left Section: Breadcrumb Title & Live Online Indicator */}
      <div className="flex items-center gap-5">
        <div className="flex flex-col">
          <h2 className={`text-sm font-black tracking-wider uppercase font-game flex items-center gap-2 ${
            isLush ? 'text-[#0F172A]' : 'text-white'
          }`}>
            <span>{currentMeta.title}</span>
          </h2>
          <span className={`text-[11px] font-medium truncate hidden lg:inline ${
            isLush ? 'text-[#166534]' : 'text-[#94A3B8]'
          }`}>
            {currentMeta.subtitle}
          </span>
        </div>

        <div className={`h-6 w-px hidden sm:block ${isLush ? 'bg-[#BBF7D0]' : 'bg-white/10'}`} />

        {/* Live Online Ticker */}
        <div className={`flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-mono shadow-sm ${
          isLush 
            ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]' 
            : 'bg-white/[0.04] border-white/10 text-white'
        }`}>
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22C55E]" />
          </span>
          <span className="font-bold text-[11px]">
            {onlineCount} ONLINE
          </span>
        </div>
      </div>

      {/* Right Section: Daily Bonus, Notification Bell & Wallet Connector */}
      <div className="flex items-center gap-3">
        {/* Daily Bonus Streak Indicator */}
        <Link
          href="/"
          onClick={() => playSound('button')}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-95 shadow-sm ${
            isLush
              ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#78350F] hover:bg-[#FDE68A]'
              : 'bg-gradient-to-r from-[#F59E0B]/15 to-[#D97706]/15 hover:from-[#F59E0B]/25 hover:to-[#D97706]/25 border-[#F59E0B]/30 text-[#FBBF24]'
          }`}
          title="Daily Check-in Streak Active"
        >
          <Flame className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]" />
          <span className="font-mono text-[11px]">DAILY BONUS</span>
        </Link>

        {/* Notifications Shortcut */}
        <Link
          href="/notifications"
          onClick={() => playSound('button')}
          className={`w-9 h-9 rounded-xl flex items-center justify-center border transition-all active:scale-95 relative shadow-sm ${
            isLush
              ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#BBF7D0] text-[#166534]'
              : 'bg-white/5 hover:bg-white/10 border-white/10 text-[#94A3B8] hover:text-white'
          }`}
          title="Notifications"
        >
          <Bell className="w-4 h-4" />
          <div className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
        </Link>

        {/* Web3 / Privy Wallet Connector */}
        <div className="flex items-center">
          <WalletConnector />
        </div>
      </div>
    </header>
  );
}
