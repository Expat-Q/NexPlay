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
    <div className="absolute -inset-1.5 pointer-events-none z-40 rounded-3xl overflow-hidden">
      {/* Electric Neon Perimeter Box */}
      <div 
        className="absolute inset-0 rounded-2xl border-3 border-[#00E5FF] shadow-[0_0_25px_rgba(0,229,255,0.9),inset_0_0_15px_rgba(0,229,255,0.7)] animate-pulse"
        style={{ borderColor: color }}
      />

      {/* Lightning Bolt Running Top Border: Left -> Right */}
      <div className="absolute top-0 left-0 right-0 h-1 overflow-hidden">
        <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-white to-transparent blur-[1px] animate-[lightningTop_0.6s_linear_infinite]" />
      </div>

      {/* Lightning Bolt Running Right Border: Top -> Bottom */}
      <div className="absolute top-0 right-0 bottom-0 w-1 overflow-hidden">
        <div className="h-1/3 w-full bg-gradient-to-b from-transparent via-white to-transparent blur-[1px] animate-[lightningRight_0.6s_linear_infinite]" />
      </div>

      {/* Lightning Bolt Running Bottom Border: Right -> Left */}
      <div className="absolute bottom-0 left-0 right-0 h-1 overflow-hidden">
        <div className="w-1/3 h-full bg-gradient-to-r from-transparent via-white to-transparent blur-[1px] animate-[lightningBottom_0.6s_linear_infinite]" />
      </div>

      {/* Lightning Bolt Running Left Border: Bottom -> Top */}
      <div className="absolute top-0 left-0 bottom-0 w-1 overflow-hidden">
        <div className="h-1/3 w-full bg-gradient-to-b from-transparent via-white to-transparent blur-[1px] animate-[lightningLeft_0.6s_linear_infinite]" />
      </div>

      {/* 4 Corner Electric Sparks */}
      <div className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-white shadow-[0_0_15px_#00E5FF] animate-ping" />
      <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white shadow-[0_0_15px_#00E5FF] animate-ping" />
      <div className="absolute -bottom-1 -left-1 w-4 h-4 rounded-full bg-white shadow-[0_0_15px_#00E5FF] animate-ping" />
      <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-white shadow-[0_0_15px_#00E5FF] animate-ping" />

      <style jsx>{`
        @keyframes lightningTop {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(300%); }
        }
        @keyframes lightningRight {
          0% { transform: translateY(-100%); }
          100% { transform: translateY(300%); }
        }
        @keyframes lightningBottom {
          0% { transform: translateX(300%); }
          100% { transform: translateX(-100%); }
        }
        @keyframes lightningLeft {
          0% { transform: translateY(300%); }
          100% { transform: translateY(-100%); }
        }
      `}</style>
    </div>
  );
}
