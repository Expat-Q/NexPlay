import React from 'react';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';
import { Sun, Moon, Sparkles } from 'lucide-react';

interface ThemeToggleProps {
  className?: string;
  variant?: 'icon' | 'badge' | 'switch';
}

export default function ThemeToggle({ className = '', variant = 'icon' }: ThemeToggleProps) {
  const { theme, toggleTheme, isLush } = useTheme();

  const handleToggle = () => {
    playSound('button');
    toggleTheme();
  };

  if (variant === 'badge') {
    return (
      <button
        onClick={handleToggle}
        className={`px-3 py-1.5 rounded-2xl flex items-center gap-1.5 text-xs font-game transition-all select-none shadow-sm active:scale-95 ${
          isLush
            ? 'bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] text-[#78350F] border-t-2 border-t-[#FFFBEB] border-x border-[#D97706] shadow-[0_2px_0_#78350F]'
            : 'bg-gradient-to-b from-[#1E293B] to-[#0F172A] text-white border-t border-t-[#334155] border-x border-[#0F172A] shadow-[0_2px_0_#020617]'
        } ${className}`}
        title={`Switch to ${isLush ? 'Cyber Midnight' : 'Lush Nature'} mode`}
      >
        {isLush ? (
          <>
            <span className="text-sm">☀️</span>
            <span>LUSH</span>
          </>
        ) : (
          <>
            <span className="text-sm">🌙</span>
            <span>CYBER</span>
          </>
        )}
      </button>
    );
  }

  return (
    <button
      onClick={handleToggle}
      className={`w-10 h-10 rounded-2xl flex items-center justify-center transition-all select-none relative group active:translate-y-0.5 active:shadow-none ${
        isLush
          ? 'bg-gradient-to-b from-[#FEF08A] via-[#FDE047] to-[#F59E0B] border-t-2 border-t-[#FFFBEB] border-x border-[#D97706] shadow-[0_3px_0_#78350F]'
          : 'bg-gradient-to-b from-[#1E293B] to-[#0F172A] border-t border-t-[#334155] border-x border-[#0F172A] shadow-[0_3px_0_#020617]'
      } ${className}`}
      title={`Switch to ${isLush ? 'Cyber Midnight' : 'Lush Nature'} mode`}
      aria-label="Toggle Theme"
    >
      {isLush ? (
        <span className="text-lg filter drop-shadow group-hover:scale-110 transition-transform">
          ☀️
        </span>
      ) : (
        <span className="text-lg filter drop-shadow group-hover:scale-110 transition-transform">
          🌙
        </span>
      )}
    </button>
  );
}
