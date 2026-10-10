import React, { useEffect, useState } from 'react';

interface BoardLightningBorderProps {
  isActive: boolean;
  color?: string; // e.g. '#00E5FF' or '#38BDF8'
  durationMs?: number;
}

export default function BoardLightningBorder({
  isActive,
  color = '#00E5FF',
  durationMs = 950,
}: BoardLightningBorderProps) {
  const [isFiring, setIsFiring] = useState(false);

  useEffect(() => {
    if (!isActive) {
      setIsFiring(false);
      return;
    }

    setIsFiring(true);
    const timer = setTimeout(() => {
      setIsFiring(false);
    }, durationMs);

    return () => clearTimeout(timer);
  }, [isActive, durationMs]);

  if (!isFiring) return null;

  return (
    <div className="absolute -inset-1.5 pointer-events-none z-40 rounded-3xl overflow-hidden gpu-layer">
      {/* Electric Neon Perimeter Box */}
      <div 
        className="absolute inset-0 rounded-2xl border-2 sm:border-3 shadow-[0_0_18px_rgba(0,229,255,0.7),inset_0_0_10px_rgba(0,229,255,0.5)] animate-pulse gpu-layer"
        style={{ borderColor: color }}
      />

      {/* Lightning Bolt Running Top Border: Left -> Right */}
      <div className="absolute top-0 left-0 right-0 h-1 overflow-hidden pointer-events-none">
        <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-white to-transparent blur-[0.5px] will-change-transform transform-gpu animate-[lightningTop_0.6s_linear_infinite]" />
      </div>

      {/* Lightning Bolt Running Right Border: Top -> Bottom */}
      <div className="absolute top-0 right-0 bottom-0 w-1 overflow-hidden pointer-events-none">
        <div className="h-1/3 w-full bg-gradient-to-b from-transparent via-white to-transparent blur-[0.5px] will-change-transform transform-gpu animate-[lightningRight_0.6s_linear_infinite]" />
      </div>

      {/* Lightning Bolt Running Bottom Border: Right -> Left */}
      <div className="absolute bottom-0 left-0 right-0 h-1 overflow-hidden pointer-events-none">
        <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-white to-transparent blur-[0.5px] will-change-transform transform-gpu animate-[lightningBottom_0.6s_linear_infinite]" />
      </div>

      {/* Lightning Bolt Running Left Border: Bottom -> Top */}
      <div className="absolute top-0 left-0 bottom-0 w-1 overflow-hidden pointer-events-none">
        <div className="h-1/3 w-full bg-gradient-to-b from-transparent via-white to-transparent blur-[0.5px] will-change-transform transform-gpu animate-[lightningLeft_0.6s_linear_infinite]" />
      </div>

      {/* 4 Corner Electric Sparks */}
      <div className="absolute -top-1 -left-1 w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_12px_#00E5FF] animate-ping pointer-events-none" />
      <div className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_12px_#00E5FF] animate-ping pointer-events-none" />
      <div className="absolute -bottom-1 -left-1 w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_12px_#00E5FF] animate-ping pointer-events-none" />
      <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_12px_#00E5FF] animate-ping pointer-events-none" />
    </div>
  );
}
