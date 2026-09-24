import React, { useEffect, useState } from 'react';

export interface ShatterEvent {
  id: string;
  pieceName?: string;
  pieceImage?: string;
  pieceColor?: 'light' | 'dark' | 'white' | 'black' | 'red' | 'blue' | 'green' | 'yellow';
  // Exact percentage coordinates (0 - 100) relative to the board square
  xPercent: number;
  yPercent: number;
}

// 8 Fractured Piece Quadrants / Wedges that start as a unified piece and crack outward
const CHUNK_CONFIGS = [
  // 1. Top North-West Wedge
  {
    id: 1,
    clipPath: 'polygon(50% 50%, 22% 28%, 0% 0%, 50% 0%, 48% 26%)',
  },
  // 2. Top North-East Wedge
  {
    id: 2,
    clipPath: 'polygon(50% 50%, 48% 26%, 50% 0%, 100% 0%, 78% 28%)',
  },
  // 3. Right East-North Wedge
  {
    id: 3,
    clipPath: 'polygon(50% 50%, 78% 28%, 100% 0%, 100% 50%, 74% 48%)',
  },
  // 4. Right East-South Wedge
  {
    id: 4,
    clipPath: 'polygon(50% 50%, 74% 48%, 100% 50%, 100% 100%, 76% 74%)',
  },
  // 5. Bottom South-East Wedge
  {
    id: 5,
    clipPath: 'polygon(50% 50%, 76% 74%, 100% 100%, 50% 100%, 52% 74%)',
  },
  // 6. Bottom South-West Wedge
  {
    id: 6,
    clipPath: 'polygon(50% 50%, 52% 74%, 50% 100%, 0% 100%, 24% 74%)',
  },
  // 7. Left West-South Wedge
  {
    id: 7,
    clipPath: 'polygon(50% 50%, 24% 74%, 0% 100%, 0% 50%, 26% 48%)',
  },
  // 8. Left West-North Wedge
  {
    id: 8,
    clipPath: 'polygon(50% 50%, 26% 48%, 0% 50%, 0% 0%, 22% 28%)',
  },
];

export default function PieceShatterFX({
  event,
  onComplete,
}: {
  event: ShatterEvent | null;
  onComplete?: () => void;
}) {
  const [activeEvent, setActiveEvent] = useState<ShatterEvent | null>(null);

  useEffect(() => {
    if (!event || !event.id) {
      setActiveEvent(null);
      return;
    }

    setActiveEvent(event);

    const timer = setTimeout(() => {
      setActiveEvent(null);
      onComplete?.();
    }, 900);

    return () => clearTimeout(timer);
  }, [event?.id]);

  if (!activeEvent) return null;

  const isDarkPiece = activeEvent.pieceColor === 'dark' || activeEvent.pieceColor === 'black';
  const isRedPiece = activeEvent.pieceColor === 'red';
  const isBluePiece = activeEvent.pieceColor === 'blue';
  const isYellowPiece = activeEvent.pieceColor === 'yellow';
  const isGreenPiece = activeEvent.pieceColor === 'green';

  const pieceTexture = isDarkPiece
    ? 'bg-gradient-to-br from-[#334155] via-[#1E293B] to-[#090D16] border border-slate-600/90 shadow-[inset_0_2px_4px_rgba(255,255,255,0.25),0_4px_10px_rgba(0,0,0,0.9)]'
    : isRedPiece
    ? 'bg-gradient-to-br from-[#F87171] via-[#DC2626] to-[#7F1D1D] border border-red-300/90 shadow-[inset_0_2px_4px_rgba(255,255,255,0.35),0_4px_10px_rgba(0,0,0,0.8)]'
    : isBluePiece
    ? 'bg-gradient-to-br from-[#38BDF8] via-[#2563EB] to-[#1E1B4B] border border-cyan-200/90 shadow-[inset_0_2px_4px_rgba(255,255,255,0.35),0_4px_10px_rgba(0,0,0,0.8)]'
    : isYellowPiece
    ? 'bg-gradient-to-br from-[#FDE047] via-[#EAB308] to-[#713F12] border border-amber-200/90 shadow-[inset_0_2px_4px_rgba(255,255,255,0.35),0_4px_10px_rgba(0,0,0,0.8)]'
    : isGreenPiece
    ? 'bg-gradient-to-br from-[#4ADE80] via-[#16A34A] to-[#064E3B] border border-emerald-200/90 shadow-[inset_0_2px_4px_rgba(255,255,255,0.35),0_4px_10px_rgba(0,0,0,0.8)]'
    : 'bg-gradient-to-br from-[#FFFFFF] via-[#F1F5F9] to-[#CBD5E1] border border-white/95 shadow-[inset_0_2px_4px_rgba(255,255,255,0.9),0_6px_12px_rgba(0,0,0,0.6)]';

  return (
    <div className="absolute inset-0 pointer-events-none z-50 overflow-visible select-none">
      <style>{`
        @keyframes shatterChunk8_1 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); opacity: 1; }
          20% { transform: translate3d(-3px, -5px, 0) rotate(-2deg) scale(0.98); opacity: 1; }
          70% { transform: translate3d(-14px, -26px, 0) rotate(-14deg) scale(0.88); opacity: 0.85; }
          100% { transform: translate3d(-20px, -36px, 0) rotate(-20deg) scale(0.75); opacity: 0; }
        }

        @keyframes shatterChunk8_2 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); opacity: 1; }
          20% { transform: translate3d(3px, -5px, 0) rotate(2deg) scale(0.98); opacity: 1; }
          70% { transform: translate3d(14px, -26px, 0) rotate(14deg) scale(0.88); opacity: 0.85; }
          100% { transform: translate3d(20px, -36px, 0) rotate(20deg) scale(0.75); opacity: 0; }
        }

        @keyframes shatterChunk8_3 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); opacity: 1; }
          20% { transform: translate3d(5px, -3px, 0) rotate(3deg) scale(0.98); opacity: 1; }
          70% { transform: translate3d(26px, -14px, 0) rotate(16deg) scale(0.88); opacity: 0.85; }
          100% { transform: translate3d(36px, -20px, 0) rotate(24deg) scale(0.75); opacity: 0; }
        }

        @keyframes shatterChunk8_4 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); opacity: 1; }
          20% { transform: translate3d(5px, 3px, 0) rotate(3deg) scale(0.98); opacity: 1; }
          70% { transform: translate3d(26px, 14px, 0) rotate(20deg) scale(0.88); opacity: 0.85; }
          100% { transform: translate3d(36px, 20px, 0) rotate(28deg) scale(0.75); opacity: 0; }
        }

        @keyframes shatterChunk8_5 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); opacity: 1; }
          20% { transform: translate3d(3px, 5px, 0) rotate(2deg) scale(0.98); opacity: 1; }
          70% { transform: translate3d(14px, 26px, 0) rotate(14deg) scale(0.88); opacity: 0.85; }
          100% { transform: translate3d(20px, 36px, 0) rotate(20deg) scale(0.75); opacity: 0; }
        }

        @keyframes shatterChunk8_6 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); opacity: 1; }
          20% { transform: translate3d(-3px, 5px, 0) rotate(-2deg) scale(0.98); opacity: 1; }
          70% { transform: translate3d(-14px, 26px, 0) rotate(-14deg) scale(0.88); opacity: 0.85; }
          100% { transform: translate3d(-20px, 36px, 0) rotate(-20deg) scale(0.75); opacity: 0; }
        }

        @keyframes shatterChunk8_7 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); opacity: 1; }
          20% { transform: translate3d(-5px, 3px, 0) rotate(-3deg) scale(0.98); opacity: 1; }
          70% { transform: translate3d(-26px, 14px, 0) rotate(-20deg) scale(0.88); opacity: 0.85; }
          100% { transform: translate3d(-36px, 20px, 0) rotate(-28deg) scale(0.75); opacity: 0; }
        }

        @keyframes shatterChunk8_8 {
          0% { transform: translate3d(0, 0, 0) rotate(0deg) scale(1); opacity: 1; }
          20% { transform: translate3d(-5px, -3px, 0) rotate(-3deg) scale(0.98); opacity: 1; }
          70% { transform: translate3d(-26px, -14px, 0) rotate(-16deg) scale(0.88); opacity: 0.85; }
          100% { transform: translate3d(-36px, -20px, 0) rotate(-24deg) scale(0.75); opacity: 0; }
        }
      `}</style>

      {/* Shatter Node (54px x 54px centered over the captured tile) */}
      <div
        key={activeEvent.id}
        className="absolute w-14 h-14 -ml-7 -mt-7"
        style={{
          left: `${activeEvent.xPercent}%`,
          top: `${activeEvent.yPercent}%`,
        }}
      >
        {/* 8 Divided Piece Quadrant Chunks playing CSS Keyframes directly on mount */}
        {CHUNK_CONFIGS.map((chunk, index) => (
          <div
            key={chunk.id}
            className="absolute inset-0 will-change-transform"
            style={{
              clipPath: chunk.clipPath,
              animation: `shatterChunk8_${index + 1} 0.9s cubic-bezier(0.25, 1, 0.5, 1) forwards`,
            }}
          >
            {/* Realistic Fractured Piece Texture & Bevels */}
            <div className={`w-full h-full rounded-full relative overflow-hidden ${pieceTexture}`}>
              {/* Inner Gloss / Highlight */}
              <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/20 to-transparent pointer-events-none" />
              <div className="absolute top-1 left-2 w-6 h-3 bg-white/40 rounded-full blur-[0.5px] pointer-events-none" />
              {/* Fissure / Crack Depth Shadow */}
              <div className="absolute inset-0 border-2 border-black/30 rounded-full pointer-events-none" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
