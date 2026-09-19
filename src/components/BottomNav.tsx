import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { playSound } from '@/utils/sound';

export default function BottomNav() {
  const router = useRouter();
  const path = router.pathname;
  const [mounted, setMounted] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isModalActive, setIsModalActive] = useState(false);

  useEffect(() => {
    setMounted(true);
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

  useEffect(() => {
    const handleResize = () => {
      if (window.visualViewport) {
        const isKeyboard = window.visualViewport.height < window.innerHeight * 0.75;
        setIsKeyboardOpen(isKeyboard);
      }
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleResize);
    }
    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleResize);
      }
    };
  }, []);

  if (!mounted || isKeyboardOpen || isModalActive) return null;

  const isActive = (targetPath: string) => {
    if (targetPath === '/' && path === '/') return true;
    if (targetPath !== '/' && path.startsWith(targetPath)) return true;
    return false;
  };

  const navItems = [
    { 
      label: 'Home', 
      path: '/', 
      sprite: '/assets/cartoon_ui/blue/home.png',
    },
    { 
      label: 'Leaderboard', 
      path: '/leaderboard', 
      sprite: '/assets/cartoon_ui/blue/star.png',
    },
    { 
      label: 'Tournament', 
      path: '/tournaments', 
      sprite: '/assets/cartoon_ui/blue/trophy.png',
    },
    { 
      label: 'Studio', 
      path: '/studio', 
      sprite: '/assets/cartoon_ui/blue/cart.png',
    },
    { 
      label: 'Wallet', 
      path: '/wallet', 
      sprite: '/assets/cartoon_ui/blue/check.png',
    },
  ];

  return (
    <div className="fixed bottom-2 left-0 right-0 z-50 px-3 max-w-md mx-auto pointer-events-none md:hidden">
      <nav className="pointer-events-auto h-16 rounded-3xl bg-[#080E1C]/95 border-t border-t-[#38BDF8]/30 border-x border-b border-[#1E293B] backdrop-blur-2xl shadow-[0_12px_32px_rgba(0,0,0,0.85),0_0_20px_rgba(56,189,248,0.15)] flex items-center justify-between px-1.5 sm:px-2 relative">
        {navItems.map((item) => {
          const active = isActive(item.path);

          return (
            <Link
              key={item.label}
              href={item.path}
              onClick={() => playSound('button')}
              className="flex-1 flex flex-col items-center justify-center py-1 group transition-transform active:scale-95 touch-target"
            >
              <div className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-all duration-200 relative ${
                active 
                  ? 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] shadow-[0_0_14px_rgba(56,189,248,0.6)] border-t border-t-[#93C5FD] scale-105 -translate-y-1' 
                  : 'bg-transparent group-hover:bg-[#0E1626] group-hover:scale-105'
              }`}>
                <img 
                  src={item.sprite} 
                  alt={item.label} 
                  className={`w-5 h-5 object-contain transition-all ${
                    active ? 'brightness-125 filter drop-shadow' : 'opacity-60 grayscale contrast-75 group-hover:opacity-90 group-hover:grayscale-0'
                  }`} 
                />
              </div>
              <span className={`text-[9px] font-black tracking-tight mt-0.5 transition-colors uppercase ${
                active ? 'text-[#38BDF8] font-game' : 'text-[#64748B] group-hover:text-[#94A3B8]'
              }`}>
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}