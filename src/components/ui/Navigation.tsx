import React, { useState, useEffect } from 'react';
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

// Exact 4-tab Dynamic Morphing Bottom Navigation (Home, Leaderboard, Tournament, Wallet)
export function BottomNav() {
  const router = useRouter();
  const { isLush } = useTheme();
  const [isModalActive, setIsModalActive] = useState(false);

  useEffect(() => {
    const handleModalToggle = (e: any) => {
      setIsModalActive(Boolean(e.detail?.open));
    };
    window.addEventListener('nexplay_modal_active', handleModalToggle);
    window.addEventListener('bsf_modal_active', handleModalToggle);
    return () => {
      window.removeEventListener('nexplay_modal_active', handleModalToggle);
      window.removeEventListener('bsf_modal_active', handleModalToggle);
    };
  }, []);

  if (isModalActive) return null;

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
      label: 'Wallet', 
      path: '/wallet', 
      sprite: isLush ? '/assets/cartoon_ui/green/cart.png' : '/assets/cartoon_ui/blue/cart.png',
    },
  ];

  return (
    <nav className={`fixed bottom-0 left-0 right-0 z-[100] pt-2 pb-[max(12px,env(safe-area-inset-bottom))] px-4 select-none backdrop-blur-2xl transition-all duration-200 md:hidden pointer-events-auto ${
      isLush 
        ? 'bg-[#0E2818]/95 border-t-2 border-[#22C55E]/80 shadow-[0_-10px_30px_rgba(0,0,0,0.4)]' 
        : 'bg-[#060B16]/95 border-t-2 border-[#1E293B] shadow-[0_-10px_30px_rgba(0,0,0,0.9)]'
    }`}>
      <div className="max-w-md mx-auto flex items-center justify-around">
        {navItems.map((item) => {
          const isActive = 
            item.path === '/' 
              ? router.pathname === '/' 
              : router.pathname.startsWith(item.path);

          return (
            <Link
              key={item.label}
              href={item.path}
              onClick={() => playSound('tab')}
              className="flex-1 flex flex-col items-center justify-center py-0.5 group transition-all duration-200 active:scale-95 touch-target"
            >
              {/* Dynamic Enlarged Arcade Sprite Icon */}
              <div className={`w-12 h-12 flex items-center justify-center transition-all duration-300 relative ${
                isActive 
                  ? 'scale-125 -translate-y-1.5 filter drop-shadow-[0_4px_16px_rgba(34,197,94,0.9)]' 
                  : 'opacity-65 grayscale-[40%] contrast-90 group-hover:opacity-100 group-hover:grayscale-0 group-hover:scale-110'
              }`}>
                <img 
                  src={item.sprite} 
                  alt={item.label} 
                  className="w-10 h-10 object-contain drop-shadow-md" 
                />
              </div>

              {/* Dynamic White Active Label */}
              <div className={`overflow-hidden transition-all duration-300 flex flex-col items-center ${
                isActive ? 'max-h-6 opacity-100 mt-0.5' : 'max-h-0 opacity-0'
              }`}>
                <span className="text-[11px] font-game tracking-wider uppercase font-black truncate text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                  {item.label}
                </span>
                <div className={`w-2 h-1 rounded-full mt-0.5 ${
                  isLush 
                    ? 'bg-[#4ADE80] shadow-[0_0_8px_#4ADE80]' 
                    : 'bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]'
                }`} />
              </div>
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
