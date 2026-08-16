import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Home, Gamepad2, Swords, Trophy, User, Plus } from 'lucide-react';
import { useUIStore } from '@/store/uiStore';

export default function BottomNav() {
  const router = useRouter();
  const path = router.pathname;
  const [mounted, setMounted] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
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

  if (!mounted || isKeyboardOpen) return null;

  const isActive = (targetPath: string) => {
    if (targetPath === '/' && path === '/') return true;
    if (targetPath !== '/' && path.startsWith(targetPath)) return true;
    return false;
  };

  return (
    <div className="fixed bottom-3 left-0 right-0 z-50 px-4 max-w-md mx-auto pointer-events-none">
      <nav className="pointer-events-auto h-16 rounded-3xl bg-[#110D24]/95 border border-purple-500/30 backdrop-blur-2xl shadow-[0_10px_35px_-5px_rgba(0,0,0,0.8),0_0_20px_rgba(168,85,247,0.25)] flex items-center justify-between px-3 relative">
        
        {/* 1. Home */}
        <Link 
          href="/" 
          className="flex-1 flex flex-col items-center justify-center py-1 group transition-transform active:scale-95"
        >
          <div className={`p-1.5 rounded-xl transition-all duration-300 ${
            isActive('/') 
              ? 'text-white bg-purple-600/30 shadow-[0_0_12px_rgba(168,85,247,0.6)]' 
              : 'text-gray-400 group-hover:text-purple-300'
          }`}>
            <Home className="w-5 h-5" />
          </div>
          <span className={`text-[9px] font-black tracking-wider uppercase mt-0.5 transition-colors ${
            isActive('/') ? 'text-purple-300 font-extrabold' : 'text-gray-500'
          }`}>
            Home
          </span>
        </Link>

        {/* 2. Games / Arcade */}
        <Link 
          href="/game" 
          className="flex-1 flex flex-col items-center justify-center py-1 group transition-transform active:scale-95"
        >
          <div className={`p-1.5 rounded-xl transition-all duration-300 ${
            isActive('/game') 
              ? 'text-white bg-purple-600/30 shadow-[0_0_12px_rgba(168,85,247,0.6)]' 
              : 'text-gray-400 group-hover:text-purple-300'
          }`}>
            <Gamepad2 className="w-5 h-5" />
          </div>
          <span className={`text-[9px] font-black tracking-wider uppercase mt-0.5 transition-colors ${
            isActive('/game') ? 'text-purple-300 font-extrabold' : 'text-gray-500'
          }`}>
            Games
          </span>
        </Link>

        {/* 3. Center Action Button: QUICK PLAY / 1v1 BATTLE */}
        <div className="flex-1 flex justify-center relative -top-4">
          <Link
            href="/battle"
            className="group relative flex flex-col items-center"
          >
            <div className="w-13 h-13 p-3 rounded-2xl bg-gradient-to-tr from-purple-600 via-pink-500 to-cyan-400 text-white flex items-center justify-center shadow-[0_0_25px_rgba(168,85,247,0.6)] group-hover:shadow-[0_0_35px_rgba(236,72,153,0.8)] group-hover:scale-110 transition-all duration-300 border-2 border-white/20 active:scale-95">
              <Swords className="w-6 h-6 text-white" strokeWidth={2.5} />
            </div>
            <span className="text-[9px] font-black tracking-wider uppercase text-purple-300 mt-1 font-mono">
              Battle
            </span>
          </Link>
        </div>

        {/* 4. Tournaments & Compete */}
        <Link 
          href="/tournaments" 
          className="flex-1 flex flex-col items-center justify-center py-1 group transition-transform active:scale-95"
        >
          <div className={`p-1.5 rounded-xl transition-all duration-300 ${
            isActive('/tournaments') || isActive('/league') || isActive('/leaderboard')
              ? 'text-white bg-purple-600/30 shadow-[0_0_12px_rgba(168,85,247,0.6)]' 
              : 'text-gray-400 group-hover:text-purple-300'
          }`}>
            <Trophy className="w-5 h-5" />
          </div>
          <span className={`text-[9px] font-black tracking-wider uppercase mt-0.5 transition-colors ${
            isActive('/tournaments') || isActive('/league') || isActive('/leaderboard') ? 'text-purple-300 font-extrabold' : 'text-gray-500'
          }`}>
            Compete
          </span>
        </Link>

        {/* 5. Profile & Trophy Room */}
        <Link 
          href="/profile" 
          className="flex-1 flex flex-col items-center justify-center py-1 group transition-transform active:scale-95"
        >
          <div className={`p-1.5 rounded-xl transition-all duration-300 ${
            isActive('/profile') 
              ? 'text-white bg-purple-600/30 shadow-[0_0_12px_rgba(168,85,247,0.6)]' 
              : 'text-gray-400 group-hover:text-purple-300'
          }`}>
            <User className="w-5 h-5" />
          </div>
          <span className={`text-[9px] font-black tracking-wider uppercase mt-0.5 transition-colors ${
            isActive('/profile') ? 'text-purple-300 font-extrabold' : 'text-gray-500'
          }`}>
            Profile
          </span>
        </Link>

      </nav>
    </div>
  );
}