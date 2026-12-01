import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { usePrivy } from '@privy-io/react-auth';
import DesktopSidebar from './DesktopSidebar';
import DesktopTopBar from './DesktopTopBar';
import { BottomNav } from '@/components/ui/Navigation';
import { useTheme } from '@/providers/ThemeProvider';
import TapeOutDeWebBadge from '@/components/common/TapeOutDeWebBadge';
import { hasAuthToken } from '@/lib/authToken';

interface DesktopShellProps {
  children: React.ReactNode;
}

const PUBLIC_ROUTES = ['/onboarding', '/docs', '/404'];

export default function DesktopShell({ children }: DesktopShellProps) {
  const router = useRouter();
  const { isLush } = useTheme();
  const { authenticated, ready, user: privyUser } = usePrivy();
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);

  const isPublicRoute = PUBLIC_ROUTES.some((route) =>
    router.pathname === route || router.pathname.startsWith(`${route}/`)
  );
  const hasActiveSession = mounted && (hasAuthToken() || authenticated || Boolean(privyUser));

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('bsf_sidebar_collapsed');
      if (saved === 'true') {
        setIsCollapsed(true);
      }
    }
  }, []);

  useEffect(() => {
    if (!mounted || !ready) return;
    if (!isPublicRoute && !hasActiveSession) {
      router.replace('/onboarding');
    }
  }, [mounted, ready, isPublicRoute, hasActiveSession, router]);

  const handleToggleCollapse = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('bsf_sidebar_collapsed', String(next));
      }
      return next;
    });
  };

  const isGamePlay = router.pathname.startsWith('/game/') && (router.pathname.includes('/play') || router.pathname.includes('[id]/play'));
  const isOnboarding = router.pathname === '/onboarding';
  const isStudio = router.pathname.startsWith('/studio');
  const showBottomNav = !isGamePlay && !isOnboarding && !isStudio;

  // If onboarding, render clean full-screen flow
  if (isOnboarding) {
    return <>{children}</>;
  }

  // Block protected app routes from flashing Guest UI while checking/redirecting to /onboarding
  if (!isPublicRoute && (!mounted || !ready || !hasActiveSession)) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${
        isLush ? 'bg-[#F0FDF4] text-[#064E3B]' : 'bg-[#060A14] text-white'
      }`}>
        <div className="w-8 h-8 rounded-full border-4 border-[#22C55E] border-t-transparent animate-spin" />
      </div>
    );
  }

  // If dedicated game arena, provide full canvas
  if (isGamePlay) {
    return (
      <div className={`min-h-screen font-sans flex select-none ${
        isLush ? 'bg-[#F8FAFC] text-[#0F172A]' : 'bg-[#060A14] text-white'
      }`}>
        <DesktopSidebar isCollapsed={isCollapsed} onToggleCollapse={handleToggleCollapse} />
        <main className={`ml-0 ${isCollapsed ? 'md:ml-20' : 'md:ml-64'} flex-1 min-h-screen overflow-hidden flex flex-col transition-all duration-300`}>
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className={`min-h-screen font-sans flex flex-col md:flex-row select-none relative transition-colors duration-200 ${
      isLush ? 'bg-[#F8FAFC] text-[#0F172A]' : 'bg-[#060A14] text-white'
    }`}>
      {/* Fixed Left Navigation Sidebar (Desktop only: md:flex) */}
      <DesktopSidebar isCollapsed={isCollapsed} onToggleCollapse={handleToggleCollapse} />

      {/* Fixed Desktop Top Bar (Desktop only: md:flex) */}
      <DesktopTopBar isCollapsed={isCollapsed} />

      {/* Responsive Viewport Canvas: mobile has bottom padding for floating bottom nav; desktop has top bar offset */}
      <main className={`ml-0 ${isCollapsed ? 'md:ml-20' : 'md:ml-64'} pt-0 md:pt-16 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8 flex-1 min-h-screen overflow-x-hidden flex flex-col w-full transition-all duration-300`}>
        {/* Mobile DeWEB Status Top Strip (Only on root arcade lobby; other pages provide their own headers) */}
        {!isGamePlay && !isOnboarding && router.pathname === '/' && (
          <div className="md:hidden w-full px-4 pt-2 pb-1 flex items-center justify-center">
            <TapeOutDeWebBadge compact={true} />
          </div>
        )}

        <div className="flex-1 w-full max-w-7xl mx-auto p-3 sm:p-4 sm:px-6 lg:px-8 py-3 sm:py-6 md:py-8 flex flex-col">
          {children}
        </div>
      </main>

      {/* Mobile Native Bottom Navigation (Mobile only: md:hidden) */}
      {showBottomNav && <BottomNav />}
    </div>
  );
}
