import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'interactive';
  children: React.ReactNode;
}

export default function Card({
  variant = 'default',
  children,
  className = '',
  ...props
}: CardProps) {
  const variantStyles = {
    default: 'bg-[#0E1424] border border-[#1F2D4A]',
    elevated: 'bg-[#131C31] border border-[#1F2D4A] shadow-card-subtle',
    interactive: 'bg-[#0E1424] border border-[#1F2D4A] hover:border-[#2F69FF]/60 hover:bg-[#131C31] transition-all duration-200 cursor-pointer active:scale-[0.99]',
  };

  return (
    <div
      className={`rounded-2xl p-4 sm:p-5 ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
