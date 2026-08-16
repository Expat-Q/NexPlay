import React from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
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
  ...props
}: ButtonProps) {
  const baseStyles = "inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-150 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100 select-none touch-target text-[13px]";

  const sizeStyles = {
    sm: "px-3.5 py-2 text-xs gap-1.5",
    md: "px-5 py-2.5 text-[13px] gap-2",
    lg: "px-6 py-3.5 text-sm gap-2.5",
  };

  const variantStyles = {
    primary: "bg-[#2F69FF] hover:bg-[#2557D6] text-white shadow-sm hover:shadow-brand-glow",
    secondary: "bg-[#1E293B] hover:bg-[#334155] text-white border border-[#334155]",
    outline: "bg-transparent border border-[#2F69FF] text-[#2F69FF] hover:bg-[#2F69FF]/10",
    ghost: "bg-transparent text-[#A0AEC0] hover:text-white hover:bg-white/5",
    danger: "bg-[#EF4444] hover:bg-[#DC2626] text-white",
    success: "bg-[#22C55E] hover:bg-[#16A34A] text-white",
  };

  return (
    <button
      className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
      disabled={disabled || loading}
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
