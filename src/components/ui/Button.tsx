import React from 'react';
import { Loader2 } from 'lucide-react';
import { playSound } from '@/utils/sound';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 
    | 'primary' 
    | 'secondary' 
    | 'outline' 
    | 'ghost' 
    | 'danger' 
    | 'success'
    | 'game-primary'
    | 'game-green'
    | 'game-gold'
    | 'game-purple'
    | 'game-danger';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  fullWidth?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
  playSoundOnClick?: boolean;
}

export default function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  icon,
  children,
  className = '',
  disabled,
  playSoundOnClick = true,
  onClick,
  ...props
}: ButtonProps) {
  const baseStyles = "relative inline-flex items-center justify-center font-bold rounded-2xl transition-all duration-150 active:scale-[0.96] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 select-none touch-target tracking-wide";

  const sizeStyles = {
    sm: "px-3.5 py-2 text-xs gap-1.5 min-h-[38px]",
    md: "px-5 py-2.5 text-[13px] gap-2 min-h-[44px]",
    lg: "px-6 py-3.5 text-sm gap-2.5 min-h-[50px]",
    xl: "px-8 py-4 text-base gap-3 min-h-[56px] font-game text-lg",
  };

  const variantStyles = {
    primary: "bg-[#2F69FF] hover:bg-[#2557D6] text-white shadow-sm hover:shadow-brand-glow border-t border-t-[#93C5FD]/40",
    secondary: "bg-[#1E293B] hover:bg-[#334155] text-white border border-[#334155]",
    outline: "bg-transparent border border-[#2F69FF] text-[#2F69FF] hover:bg-[#2F69FF]/10",
    ghost: "bg-transparent text-[#A0AEC0] hover:text-white hover:bg-white/5",
    danger: "bg-[#EF4444] hover:bg-[#DC2626] text-white shadow-sm",
    success: "bg-[#22C55E] hover:bg-[#16A34A] text-white shadow-sm",
    'game-primary': "bg-gradient-to-b from-[#38BDF8] to-[#1D4ED8] text-white border-t-2 border-t-[#BAE6FD] border-x border-[#1E40AF] shadow-[0_4px_0_#1E3A8A,0_8px_16px_rgba(0,0,0,0.4)] active:translate-y-1 active:shadow-[0_1px_0_#1E3A8A] font-game",
    'game-green': "bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white border-t-2 border-t-[#BBF7D0] border-x border-[#166534] shadow-[0_4px_0_#14532D,0_8px_16px_rgba(0,0,0,0.4)] active:translate-y-1 active:shadow-[0_1px_0_#14532D] font-game",
    'game-gold': "bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#78350F] border-t-2 border-t-[#FEF08A] border-x border-[#B45309] shadow-[0_4px_0_#78350F,0_8px_16px_rgba(0,0,0,0.4)] active:translate-y-1 active:shadow-[0_1px_0_#78350F] font-game",
    'game-purple': "bg-gradient-to-b from-[#C084FC] to-[#7E22CE] text-white border-t-2 border-t-[#E9D5FF] border-x border-[#6B21A8] shadow-[0_4px_0_#581C87,0_8px_16px_rgba(0,0,0,0.4)] active:translate-y-1 active:shadow-[0_1px_0_#581C87] font-game",
    'game-danger': "bg-gradient-to-b from-[#F87171] to-[#B91C1C] text-white border-t-2 border-t-[#FECACA] border-x border-[#991B1B] shadow-[0_4px_0_#7F1D1D,0_8px_16px_rgba(0,0,0,0.4)] active:translate-y-1 active:shadow-[0_1px_0_#7F1D1D] font-game",
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (playSoundOnClick && !disabled && !loading) {
      playSound('button');
    }
    if (onClick) {
      onClick(e);
    }
  };

  return (
    <button
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      disabled={disabled || loading}
      onClick={handleClick}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin text-current" />
      ) : (
        icon && <span className="flex items-center flex-shrink-0">{icon}</span>
      )}
      <span>{children}</span>
    </button>
  );
}
