import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { ShieldCheck, Globe } from 'lucide-react';
import { playSound } from '@/utils/sound';

const DeWebInspectorModal = dynamic(() => import('./DeWebInspectorModal'), {
  ssr: false,
});

export interface TapeOutDeWebBadgeProps {
  compact?: boolean;
  className?: string;
  showIcon?: boolean;
}

export default function TapeOutDeWebBadge({
  compact = false,
  className = '',
  showIcon = true,
}: TapeOutDeWebBadgeProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      playSound('button');
    } catch {}
    setIsModalOpen(true);
  };

  return (
    <>
      <button
        onClick={handleOpen}
        type="button"
        title="TapeOut DeWEB: Cryptographically Verified & Tamper-Proof on nexplay.tape"
        className={`group relative inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-mono font-bold select-none cursor-pointer border transition-all duration-200 active:scale-95 shadow-sm backdrop-blur-md ${
          className ||
          'bg-emerald-950/40 hover:bg-emerald-900/60 border-emerald-500/40 hover:border-emerald-400 text-emerald-300 hover:text-emerald-200 shadow-[0_0_15px_rgba(16,185,129,0.15)] hover:shadow-[0_0_20px_rgba(16,185,129,0.3)]'
        }`}
      >
        {/* Pulsing Green DeWEB Indicator Dot */}
        <span className="relative flex h-2 w-2 flex-shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
        </span>

        {/* Badge Text */}
        <span className="tracking-tight flex items-center gap-1">
          <span className="font-extrabold text-emerald-400">DeWEB</span>
          <span className="opacity-40">•</span>
          <span className="text-white group-hover:text-cyan-200 transition-colors">nexplay.tape</span>
          {!compact && (
            <>
              <span className="opacity-40 hidden xs:inline">•</span>
              <span className="hidden xs:inline text-emerald-300/90 font-medium">Tamper-Proof</span>
            </>
          )}
        </span>

        {/* Subtle Shield or Micro Icon */}
        {showIcon && (
          <ShieldCheck className="w-3 h-3 text-emerald-400 opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all flex-shrink-0" />
        )}
      </button>

      {/* Interactive Verification Modal */}
      {isModalOpen && (
        <DeWebInspectorModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
        />
      )}
    </>
  );
}
