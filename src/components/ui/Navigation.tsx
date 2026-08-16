import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { 
  Home, 
  Gamepad2, 
  Sparkles, 
  Trophy, 
  User, 
  ArrowLeft, 
  Search, 
  Bell 
} from 'lucide-react';

// Exact 5-tab Bottom Navigation from Master Sitemap
export function BottomNav() {
  const router = useRouter();

  const navItems = [
    { label: 'Home', path: '/', icon: Home },
    { label: 'Games', path: '/game', icon: Gamepad2 },
    { label: 'NFTs', path: '/nft', icon: Sparkles },
    { label: 'Tournaments', path: '/tournaments', icon: Trophy },
    { label: 'Profile', path: '/profile', icon: User },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-[#0E1424]/95 backdrop-blur-md border-t border-[#1E293B] py-2 px-4 select-none">
      <div className="max-w-md mx-auto flex items-center justify-between">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = 
            item.path === '/' 
              ? router.pathname === '/' 
              : router.pathname.startsWith(item.path);

          return (
            <Link
              key={item.label}
              href={item.path}
              className={`flex flex-col items-center gap-1 transition-colors touch-target justify-center ${
                isActive ? 'text-[#2F69FF]' : 'text-[#A0AEC0] hover:text-white'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
              <span className={`text-[10px] ${isActive ? 'font-bold text-[#2F69FF]' : 'font-medium'}`}>
                {item.label}
              </span>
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
  showBack = true,
  onBack,
  onSearch,
  onNotification,
  hasNotification = true,
  rightElement,
}: TopBarProps) {
  const router = useRouter();

  return (
    <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
      <div className="max-w-md mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3">
          {showBack && (
            <button
              onClick={onBack || (() => router.back())}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <h1 className="text-base font-bold text-white tracking-wide uppercase">{title}</h1>
        </div>

        <div className="flex items-center gap-2">
          {rightElement}

          {onSearch && (
            <button
              onClick={onSearch}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>
          )}

          {onNotification && (
            <button
              onClick={onNotification}
              className="relative p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <Bell className="w-4 h-4" />
              {hasNotification && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#2F69FF]" />
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

export interface SegmentedTabsProps {
  tabs?: string[];
  activeTab: string;
  onChange: (tab: string) => void;
}

export function SegmentedTabs({
  tabs = ['All', 'Ranked', 'Casual', 'Practice'],
  activeTab,
  onChange,
}: SegmentedTabsProps) {
  return (
    <div className="inline-flex p-1 rounded-xl bg-[#0E1424] border border-[#1E293B] gap-1 w-full justify-between">
      {tabs.map((tab) => {
        const isActive = activeTab === tab;
        return (
          <button
            key={tab}
            onClick={() => onChange(tab)}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap text-center ${
              isActive
                ? 'bg-[#2F69FF] text-white shadow-sm'
                : 'text-[#A0AEC0] hover:text-white hover:bg-white/5'
            }`}
          >
            {tab}
          </button>
        );
      })}
    </div>
  );
}
