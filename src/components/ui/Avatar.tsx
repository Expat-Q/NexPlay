import React from 'react';
import { getAvatarSvg } from '@/utils/avatarSvg';

export interface AvatarProps {
  src?: string;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  level?: number;
  isOnline?: boolean;
  className?: string;
}

export default function Avatar({
  src,
  name = 'Player',
  size = 'md',
  level,
  isOnline = false,
  className = '',
}: AvatarProps) {
  const sizeStyles = {
    sm: 'w-8 h-8 rounded-full',
    md: 'w-10 h-10 rounded-full',
    lg: 'w-14 h-14 rounded-full',
    xl: 'w-20 h-20 sm:w-24 sm:h-24 rounded-full',
  };

  const imageSrc = src || getAvatarSvg(name);

  return (
    <div className={`relative inline-block flex-shrink-0 ${className}`}>
      <div className={`overflow-hidden bg-[#1E293B] border-2 border-[#1F2D4A] ${sizeStyles[size]}`}>
        <img
          src={imageSrc}
          alt={name}
          className="w-full h-full object-cover"
          onError={(e) => {
            const target = e.target as HTMLImageElement;
            if (!target.src.startsWith('data:image/svg+xml')) {
              target.src = getAvatarSvg(name);
            }
          }}
        />
      </div>

      {/* Online indicator */}
      {isOnline && (
        <div className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#22C55E] border-2 border-[#080C14]" />
      )}

      {/* Level Badge */}
      {level !== undefined && (
        <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-[#2F69FF] text-[9px] font-bold text-white uppercase tracking-wider shadow-sm">
          Lvl {level}
        </div>
      )}
    </div>
  );
}
