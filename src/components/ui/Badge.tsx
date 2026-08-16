import React from 'react';
import { Flame, ShieldCheck, Radio, Crown } from 'lucide-react';

export interface BadgeProps {
  variant?: 'ranked' | 'new' | 'hot' | 'live' | 'official' | 'gold' | 'default';
  size?: 'sm' | 'md';
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export default function Badge({
  variant = 'default',
  size = 'md',
  icon,
  children,
  className = '',
}: BadgeProps) {
  const sizeStyles = {
    sm: 'px-2 py-0.5 text-[10px] gap-1',
    md: 'px-2.5 py-1 text-xs gap-1.5',
  };

  const variantStyles = {
    ranked: 'bg-[#8A43FF]/20 text-[#8A43FF] border border-[#8A43FF]/30',
    new: 'bg-[#40A2FF]/20 text-[#40A2FF] border border-[#40A2FF]/30',
    hot: 'bg-[#EF4444]/20 text-[#EF4444] border border-[#EF4444]/30',
    live: 'bg-[#EF4444]/20 text-[#EF4444] border border-[#EF4444]/40 animate-pulse',
    official: 'bg-[#2F69FF]/20 text-[#2F69FF] border border-[#2F69FF]/30',
    gold: 'bg-[#FACC15]/20 text-[#FACC15] border border-[#FACC15]/40',
    default: 'bg-[#1E293B] text-[#94A3B8] border border-[#334155]',
  };

  const defaultIcons = {
    hot: <Flame className="w-3 h-3 text-[#EF4444]" />,
    live: <Radio className="w-3 h-3 text-[#EF4444]" />,
    official: <ShieldCheck className="w-3 h-3 text-[#2F69FF]" />,
    gold: <Crown className="w-3 h-3 text-[#FACC15]" />,
    ranked: null,
    new: null,
    default: null,
  };

  const renderIcon = icon || defaultIcons[variant];

  return (
    <span className={`inline-flex items-center font-medium rounded-lg select-none ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}>
      {renderIcon && <span className="flex-shrink-0">{renderIcon}</span>}
      <span>{children}</span>
    </span>
  );
}
