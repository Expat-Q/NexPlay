import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound, audioManager } from '@/utils/sound';
import { resolveAppAvatar, resolveAppUsername, calculateLevelFromXP } from '@/utils/user';
import { 
  Gamepad2, 
  Trophy, 
  BarChart3, 
  Sparkles, 
  User, 
  Wallet, 
  BookOpen, 
  Volume2, 
  VolumeX, 
  Sun, 
  Moon,
  ChevronLeft,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import TapeOutDeWebBadge from '@/components/common/TapeOutDeWebBadge';

interface DesktopSidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export default function DesktopSidebar({ isCollapsed = false, onToggleCollapse }: DesktopSidebarProps) {
  const router = useRouter();
  const { isLush, toggleTheme } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const [soundOn, setSoundOn] = useState(true);
  const [storedProfile, setStoredProfile] = useState<any>(null);

  useEffect(() => {
    setSoundOn(audioManager.isSoundEnabled());

    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('bsf_user_profile');
        if (raw) setStoredProfile(JSON.parse(raw));
      } catch (e) {}
    }
  }, []);

  const handleToggleSound = () => {
    const next = audioManager.toggleSound();
    setSoundOn(next);
    if (next) playSound('button');
  };

  const navItems = [
    { 
      label: 'Arcade', 
      path: '/', 
      icon: Gamepad2, 
      tag: 'HOT',
      tagColor: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30' 
    },
    { 
      label: 'Tournaments', 
      path: '/tournaments', 
      icon: Trophy,
      tag: 'LIVE',
      tagColor: 'bg-[#F59E0B]/15 text-[#F59E0B] border-[#F59E0B]/30'
    },
    { 
      label: 'Leaderboard', 
      path: '/leaderboard', 
      icon: BarChart3 
    },
    { 
      label: 'Armory & Skins', 
      path: '/customization', 
      icon: Sparkles 
    },
    { 
      label: 'Profile & Stats', 
      path: '/profile', 
      icon: User 
    },
    { 
      label: 'Wallet & Vault', 
      path: '/wallet', 
      icon: Wallet 
    },
    { 
      label: 'Rules & Learn', 
      path: '/docs', 
      icon: BookOpen 
    }
  ];

  const isCurrentRoute = (path: string) => {
    if (path === '/' && router.pathname === '/') return true;
    if (path !== '/' && router.pathname.startsWith(path)) return true;
    return false;
  };

  const userAvatar = resolveAppAvatar({ privyUser, address });
  const username = resolveAppUsername({ privyUser, address }) || 'Player';
  const levelData = calculateLevelFromXP(storedProfile?.xp || storedProfile?.lifetimeXp || 0);
  const userLevel = typeof levelData === 'object' && levelData !== null ? levelData.level : (levelData || 1);
  const userElo = storedProfile?.elo || 1200;

  return (
    <aside 
      className={`hidden md:flex fixed top-0 left-0 bottom-0 z-50 flex-col justify-between border-r select-none transition-all duration-300 ${
        isCollapsed ? 'w-20' : 'w-64'
      } ${
        isLush
          ? 'bg-white/95 border-[#BBF7D0] text-[#0F172A] shadow-sm backdrop-blur-md'
          : 'bg-[#060A14] border-[#1E293B] text-white shadow-[4px_0_24px_rgba(0,0,0,0.5)]'
      }`}
    >
      {/* Top Section: Brand Logo Header + Collapse Toggle */}
      <div>
        <div className={`h-16 px-4 flex items-center justify-between border-b ${
          isLush ? 'border-[#BBF7D0]' : 'border-white/5'
        }`}>
          <Link 
            href="/"
            onClick={() => playSound('button')}
            className={`flex items-center gap-3 group overflow-hidden ${isCollapsed ? 'justify-center w-full' : ''}`}
            title="NexPlay Arcade"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#22C55E] via-[#4ADE80] to-[#00E5FF] p-0.5 shadow-[0_0_15px_rgba(34,197,94,0.4)] overflow-hidden group-hover:scale-105 transition-transform flex-shrink-0">
              <img
                src="/NEXPLAY_logo.jpg"
                alt="NexPlay Logo"
                className="w-full h-full object-cover rounded-[10px]"
                onError={(e) => { (e.target as any).src = '/NEXPLAY_logo.jpg'; }}
              />
            </div>
            {!isCollapsed && (
              <div className="flex flex-col truncate">
                <span className={`text-base font-black tracking-wider uppercase font-game ${
                  isLush ? 'text-[#0F172A]' : 'text-white'
                }`}>
                  NEXPLAY
                </span>
                <span className={`text-[10px] font-bold tracking-wider uppercase ${
                  isLush ? 'text-[#15803D]' : 'text-[#94A3B8]'
                }`}>
                  Arcade Workstation
                </span>
              </div>
            )}
          </Link>

          {!isCollapsed && onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className={`p-1.5 rounded-xl border transition-all active:scale-95 ${
                isLush 
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534] hover:bg-[#DCFCE7]' 
                  : 'bg-white/5 border-white/10 text-[#94A3B8] hover:text-white hover:bg-white/10'
              }`}
              title="Collapse Sidebar"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Collapsed Re-expand Button */}
        {isCollapsed && onToggleCollapse && (
          <div className="px-3 pt-2">
            <button
              onClick={onToggleCollapse}
              className={`w-full py-2 rounded-xl border flex items-center justify-center transition-all active:scale-95 ${
                isLush 
                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534] hover:bg-[#DCFCE7]' 
                  : 'bg-white/5 border-white/10 text-[#94A3B8] hover:text-white hover:bg-white/10'
              }`}
              title="Expand Sidebar"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Item List */}
        <nav className="p-3 space-y-1">
          {!isCollapsed && (
            <div className={`px-3 pt-2 pb-1.5 text-[10px] font-bold tracking-widest uppercase font-mono ${
              isLush ? 'text-[#166534]' : 'text-[#64748B]'
            }`}>
              Navigation
            </div>
          )}
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isCurrentRoute(item.path);

            return (
              <Link
                key={item.path}
                href={item.path}
                onClick={() => playSound('button')}
                className={`group flex items-center ${isCollapsed ? 'justify-center px-2 py-3' : 'justify-between px-3.5 py-2.5'} rounded-2xl text-xs font-bold transition-all duration-150 relative ${
                  active
                    ? 'bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white shadow-[0_4px_16px_rgba(34,197,94,0.35)]'
                    : isLush
                    ? 'text-[#475569] hover:text-[#0F172A] hover:bg-[#F0FDF4]'
                    : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                }`}
                title={isCollapsed ? item.label : undefined}
              >
                <div className="flex items-center gap-3">
                  <Icon 
                    className={`w-4 h-4 transition-transform duration-150 group-hover:scale-110 ${
                      active 
                        ? 'text-white' 
                        : isLush ? 'text-[#15803D] group-hover:text-[#16A34A]' : 'text-[#64748B] group-hover:text-[#4ADE80]'
                    }`} 
                  />
                  {!isCollapsed && <span className="tracking-wide">{item.label}</span>}
                </div>

                {!isCollapsed && item.tag && !active && (
                  <span className={`text-[9px] font-black px-1.5 py-0.5 rounded-md border font-mono ${item.tagColor}`}>
                    {item.tag}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section: Controls & Player Profile Summary */}
      <div className={`p-3 border-t space-y-3 ${
        isLush ? 'border-[#BBF7D0]' : 'border-white/5'
      }`}>
        {/* Quick Utilities (Audio & Theme) */}
        <div className={`flex items-center ${isCollapsed ? 'flex-col gap-2' : 'justify-between px-1'}`}>
          <div className={`flex items-center gap-1.5 ${isCollapsed ? 'flex-col' : ''}`}>
            <button
              onClick={handleToggleSound}
              className={`p-2 rounded-xl border text-xs font-bold transition-all active:scale-95 flex items-center gap-1.5 ${
                isLush
                  ? soundOn
                    ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D]'
                    : 'bg-white border-[#BBF7D0] text-[#64748B]'
                  : soundOn
                    ? 'bg-white/5 border-white/10 text-[#4ADE80] hover:bg-white/10'
                    : 'bg-white/5 border-white/10 text-[#64748B] hover:text-white'
              }`}
              title={soundOn ? 'Mute Sound Effects' : 'Unmute Sound Effects'}
            >
              {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              {!isCollapsed && <span className="text-[10px] font-mono">{soundOn ? 'SFX ON' : 'MUTED'}</span>}
            </button>

            <button
              onClick={() => {
                playSound('button');
                toggleTheme();
              }}
              className={`p-2 rounded-xl border transition-all active:scale-95 ${
                isLush
                  ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#15803D] hover:bg-[#DCFCE7]'
                  : 'bg-white/5 border-white/10 text-[#94A3B8] hover:text-[#FACC15]'
              }`}
              title={isLush ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
            >
              {isLush ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
          </div>

          {!isCollapsed && (
            <div className={`text-[10px] font-mono tracking-wider ${isLush ? 'text-[#166534]' : 'text-[#64748B]'}`}>
              v2.4
            </div>
          )}
        </div>

        {/* TapeOut DeWEB Cryptographic Integrity Badge */}
        <div className={`flex ${isCollapsed ? 'justify-center' : 'w-full'}`}>
          <TapeOutDeWebBadge compact={isCollapsed} className={isCollapsed ? 'p-2' : 'w-full justify-center'} />
        </div>

        {/* User Mini Profile Card */}
        <Link
          href="/profile"
          onClick={() => playSound('button')}
          className={`group block p-2 rounded-2xl border transition-all active:scale-[0.98] ${
            isLush
              ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#BBF7D0] hover:border-[#22C55E]'
              : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10 hover:border-[#22C55E]/40'
          }`}
          title={isCollapsed ? `@${username} (${userElo} SR)` : undefined}
        >
          <div className="flex items-center justify-between">
            <div className={`flex items-center gap-2.5 overflow-hidden ${isCollapsed ? 'justify-center w-full' : ''}`}>
              <div className="relative w-9 h-9 rounded-xl overflow-hidden border border-white/20 flex-shrink-0">
                <img 
                  src={userAvatar || '/assets/cartoon_ui/profile.jpg'} 
                  alt={username}
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] ring-1 ring-black" />
              </div>
              {!isCollapsed && (
                <div className="flex flex-col truncate">
                  <span className={`text-xs font-black truncate transition-colors ${
                    isLush ? 'text-[#0F172A] group-hover:text-[#15803D]' : 'text-white group-hover:text-[#4ADE80]'
                  }`}>
                    @{username}
                  </span>
                  <span className={`text-[10px] font-mono font-bold ${
                    isLush ? 'text-[#15803D]' : 'text-[#94A3B8]'
                  }`}>
                    {userElo} SR • Lv. {userLevel}
                  </span>
                </div>
              )}
            </div>

            {!isCollapsed && (
              <ChevronRight className={`w-4 h-4 group-hover:translate-x-0.5 transition-all flex-shrink-0 ${
                isLush ? 'text-[#166534]' : 'text-[#64748B]'
              }`} />
            )}
          </div>
        </Link>
      </div>
    </aside>
  );
}
