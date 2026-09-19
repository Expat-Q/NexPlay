import React from 'react';

export interface XPProgressBarProps {
  currentXP: number;
  maxXP: number;
  level?: number;
  showDetails?: boolean;
  className?: string;
}

export default function XPProgressBar({
  currentXP,
  maxXP,
  level = 1,
  showDetails = true,
  className = '',
}: XPProgressBarProps) {
  const percentage = Math.min(100, Math.max(0, Math.round((currentXP / maxXP) * 100)));

  return (
    <div className={`space-y-1.5 w-full ${className}`}>
      {showDetails && (
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-white">
            LEVEL {level}
          </span>
          <span className="text-[#94A3B8]">
            {currentXP.toLocaleString()} / {maxXP.toLocaleString()} $NEX
          </span>
        </div>
      )}

      <div className="w-full h-2 rounded-full bg-[#080C14] overflow-hidden border border-[#1F2D4A]">
        <div
          className="h-full rounded-full bg-[#2F69FF] transition-all duration-300"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
