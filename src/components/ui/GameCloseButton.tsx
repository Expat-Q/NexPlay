import React from 'react';
import { playSound } from '@/utils/sound';

export interface GameCloseButtonProps {
  onClick: (e?: React.MouseEvent) => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function GameCloseButton({
  onClick,
  className = '',
  size = 'md',
}: GameCloseButtonProps) {
  const sizeClasses = {
    sm: 'w-7 h-7',
    md: 'w-8 h-8',
    lg: 'w-9 h-9',
  };

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-4.5 h-4.5',
  };

  return (
    <button
      type="button"
      onClick={(e) => {
        playSound('button');
        onClick(e);
      }}
      className={`relative ${sizeClasses[size]} rounded-full bg-gradient-to-b from-[#EF4444] via-[#DC2626] to-[#991B1B] border-2 border-[#FCA5A5]/80 shadow-[0_3px_10px_rgba(239,68,68,0.5),inset_0_2px_2px_rgba(255,255,255,0.7),inset_0_-2px_4px_rgba(0,0,0,0.5)] flex items-center justify-center transition-all hover:scale-110 active:scale-90 flex-shrink-0 cursor-pointer select-none ${className}`}
      title="Close"
    >
      <svg
        viewBox="0 0 24 24"
        className={`${iconSizes[size]} text-white stroke-[3.5] stroke-current fill-none stroke-linecap-round stroke-linejoin-round drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]`}
      >
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
  );
}

