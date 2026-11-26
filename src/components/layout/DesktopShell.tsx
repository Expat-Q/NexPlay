import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import DesktopSidebar from './DesktopSidebar';
import DesktopTopBar from './DesktopTopBar';
import { BottomNav } from '@/components/ui/Navigation';
import { useTheme } from '@/providers/ThemeProvider';
import TapeOutDeWebBadge from '@/components/common/TapeOutDeWebBadge';

interface DesktopShellProps {
  children: React.ReactNode;
}

export default function DesktopShell({ children }: DesktopShellProps) {
  const router = useRouter();
  const { isLush } = useTheme();
  const { isConnected } = useAccount();
  const { user: privyUser } = useUser();
  const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
  const [hasAuth, setHasAuth] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('bsf_sidebar_collapsed');
      if (saved === 'true') {
        setIsCollapsed(true);
      }
      const auth = Boolean(
        localStorage.getItem('bsf_auth_token') ||
        localStorage.getItem('bsf_user_profile') ||
        localStorage.getItem('bsf_onboarding_completed') === 'true' ||
        sessionStorage.getItem('bsf_onboarding_done') === 'true' ||
        document.cookie.includes('privy-token') ||
        document.cookie.includes('bsf_session')
      );
      setHasAuth(auth);
    }
  }, [isConnected, privyUser]);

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
  const isAuthenticated = hasAuth || isConnected || Boolean(privyUser) || router.query.app === 'true';
  const isLanding = router.pathname === '/' && !isAuthenticated;
  const showBottomNav = !isGamePlay && !isOnboarding && !isStudio && !isLanding;

  // If onboarding, render clean full-screen flow
  if (isOnboarding) {
    return <>{children}</>;
  }

  // If landing/marketing page, render clean full-screen layout (it has its own navbar)
  if (isLanding) {
    return <>{children}</>;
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
