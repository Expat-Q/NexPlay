import React from 'react';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';

export interface GameBackButtonProps {
  onClick: (e?: React.MouseEvent) => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function GameBackButton({
  onClick,
  className = '',
  size = 'md',
}: GameBackButtonProps) {
  const { isLush } = useTheme();

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-9 h-9',
    lg: 'w-10 h-10',
  };

  return (
    <button
      type="button"
      onClick={(e) => {
        playSound('button');
        onClick(e);
      }}
      className={`relative ${sizeClasses[size]} rounded-2xl flex items-center justify-center transition-all hover:scale-105 active:scale-90 flex-shrink-0 cursor-pointer select-none group p-0.5 ${className}`}
      title="Back"
    >
      <img
        src={isLush ? '/assets/cartoon_ui/green/backward.png' : '/assets/cartoon_ui/blue/backward.png'}
        alt="Back"
        className="w-full h-full object-contain filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.4)] transition-transform group-hover:scale-110"
        onError={(e) => {
          (e.target as HTMLImageElement).style.display = 'none';
        }}
      />
    </button>
  );
}
