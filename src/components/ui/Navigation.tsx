import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import { 
  ArrowLeft, 
  Search, 
  Bell,
  Sparkles,
  Layers,
  Wallet
} from 'lucide-react';

// Exact 5-tab Sprite Bottom Navigation (Home, Leaderboard, Tournament, NFT, Wallet)
export function BottomNav() {
  const router = useRouter();
  const { isLush } = useTheme();

  const navItems = [
    { 
      label: 'Home', 
      path: '/', 
      sprite: isLush ? '/assets/cartoon_ui/green/home.png' : '/assets/cartoon_ui/blue/home.png',
    },
    { 
      label: 'Leaderboard', 
      path: '/leaderboard', 
      sprite: isLush ? '/assets/cartoon_ui/green/star.png' : '/assets/cartoon_ui/blue/star.png',
    },
    { 
      label: 'Tournament', 
      path: '/tournaments', 
      sprite: isLush ? '/assets/cartoon_ui/green/trophy.png' : '/assets/cartoon_ui/blue/trophy.png',
    },
    { 
      label: 'NFT', 
      path: '/nft', 
      sprite: isLush ? '/assets/cartoon_ui/green/cart.png' : '/assets/cartoon_ui/blue/cart.png',
    },
    { 
      label: 'Wallet', 
      path: '/wallet', 
      sprite: '/assets/ui/gold_coins.png',
    },
  ];

  return (
    <nav className={`md:hidden fixed bottom-0 left-0 right-0 z-40 py-2 px-2 select-none backdrop-blur-xl transition-colors duration-300 ${
      isLush 
        ? 'bg-white/95 border-t border-[#BBF7D0] shadow-[0_-4px_25px_rgba(20,83,45,0.15)]' 
        : 'bg-[#080D1A]/95 border-t border-[#1E293B] shadow-[0_-4px_25px_rgba(0,0,0,0.8)]'
    }`}>
      <div className="max-w-md mx-auto flex items-center justify-between">
        {navItems.map((item) => {
          const isActive = 
            item.path === '/' 
              ? router.pathname === '/' 
              : router.pathname.startsWith(item.path);

          return (
            <Link
              key={item.label}
              href={item.path}
              onClick={() => playSound('button')}
              className="flex-1 flex flex-col items-center justify-center py-0.5 group transition-transform active:scale-95 touch-target"
            >
              <div className={`w-8 h-8 flex items-center justify-center transition-all duration-200 relative ${
                isActive 
                  ? isLush
                    ? 'scale-110 -translate-y-0.5 filter drop-shadow-[0_0_10px_rgba(34,197,94,0.7)]'
                    : 'scale-110 -translate-y-0.5 filter drop-shadow-[0_0_10px_rgba(56,189,248,0.7)]' 
                  : 'opacity-55 grayscale contrast-75 group-hover:opacity-90 group-hover:grayscale-0 group-hover:scale-105'
              }`}>
                <img 
                  src={item.sprite} 
                  alt={item.label} 
                  className="w-6 h-6 object-contain" 
                />
              </div>
              <span className={`text-[10px] font-game tracking-wider uppercase mt-0.5 transition-colors ${
                isActive 
                  ? isLush ? 'text-[#15803D] font-bold' : 'text-[#38BDF8] font-bold' 
                  : isLush ? 'text-[#64748B] group-hover:text-[#0F172A]' : 'text-[#64748B] group-hover:text-[#94A3B8]'
              }`}>
                {item.label}
              </span>
              {isActive && (
                <div className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                  isLush 
                    ? 'bg-[#22C55E] shadow-[0_0_6px_#22C55E]' 
                    : 'bg-[#38BDF8] shadow-[0_0_6px_#38BDF8]'
                }`} />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export interface TopBarProps {
  title?: string;
  showBack?: boolean;
  onBack?: () => void;
  onSearch?: () => void;
  onNotification?: () => void;
  hasNotification?: boolean;
  rightElement?: React.ReactNode;
}

export function TopBar({
  title = "Title",
  showBack = false,
  onBack,
  onSearch,
  onNotification,
  hasNotification = false,
  rightElement,
}: TopBarProps) {
  const router = useRouter();
  const { isLush } = useTheme();

  return (
    <header className={`sticky top-0 z-30 px-4 py-3 select-none backdrop-blur-md transition-colors ${
      isLush ? 'bg-[#74B816]/90 border-b border-[#86EFAC]' : 'bg-[#080C14]/90 border-b border-[#1E293B]'
    }`}>
      <div className="max-w-md mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          {showBack && (
            <button
              onClick={() => {
                playSound('button');
                if (onBack) onBack();
                else router.back();
              }}
              className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90"
            >
              <img 
                src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} 
                alt="Back" 
                className="w-full h-full object-contain filter drop-shadow" 
              />
            </button>
          )}

          <h1 className={`text-base font-game uppercase tracking-wide truncate ${
            isLush ? 'text-[#0F172A]' : 'text-white'
          }`}>
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {rightElement}

          {onSearch && (
            <button
              onClick={() => {
                playSound('button');
                onSearch();
              }}
              className="p-2 rounded-xl bg-white/10 border border-white/20 hover:scale-105 transition-all"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {onNotification && (
            <button
              onClick={() => {
                playSound('button');
                onNotification();
              }}
              className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all relative active:scale-90"
            >
              <img 
                src={isLush ? "/assets/cartoon_ui/green/mail.png" : "/assets/cartoon_ui/blue/mail.png"} 
                alt="Notifications" 
                className="w-5 h-5 object-contain filter drop-shadow" 
              />
              {hasNotification && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
