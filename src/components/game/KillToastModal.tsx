import React, { useEffect } from 'react';
import { Swords, Skull, Flame } from 'lucide-react';

interface KillToastModalProps {
  isVisible: boolean;
  attackerAvatar?: string;
  attackerName: string;
  victimPiece: string;
  isOpponentKill?: boolean;
  onDismiss: () => void;
}

export default function KillToastModal({
  isVisible,
  attackerAvatar = '/images/chess_3d.jpg',
  attackerName,
  victimPiece,
  isOpponentKill = false,
  onDismiss,
}: KillToastModalProps) {
  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => {
        onDismiss();
      }, 2400);
      return () => clearTimeout(timer);
    }
  }, [isVisible, onDismiss]);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 z-50 pointer-events-none flex items-center justify-center p-4">
      {/* Dark vignette backdrop flash */}
      <div className="absolute inset-0 bg-red-950/20 backdrop-blur-[1px] animate-in fade-in duration-200" />

      {/* Centered Kill Banner Box */}
      <div className="relative z-10 max-w-sm w-full bg-[#080C14]/95 border-2 border-[#FACC15] rounded-3xl p-5 shadow-[0_0_50px_rgba(250,204,21,0.45)] text-center animate-in zoom-in-95 duration-200 space-y-3">
        
        {/* Top Flame / Skull Tag */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-950/80 border border-red-500/50 text-red-400 text-[10px] font-black uppercase tracking-widest animate-pulse">
          <Flame className="w-3.5 h-3.5 text-red-500 fill-red-500" />
          {isOpponentKill ? 'OPPONENT STRIKE' : 'FATAL CAPTURE'}
        </div>

        {/* Center: Glowing NFT Avatar */}
        <div className="relative mx-auto w-20 h-20">
          <div className="absolute inset-0 rounded-full bg-[#FACC15]/30 blur-md animate-ping" />
          <div className="relative w-full h-full rounded-full border-2 border-[#FACC15] p-1 bg-[#0E1424] shadow-inner overflow-hidden">
            <img
              src={attackerAvatar}
              alt={attackerName}
              className="w-full h-full object-cover rounded-full"
            />
          </div>
          <div className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-red-600 border border-white text-white shadow-md">
            <Skull className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Text Details */}
        <div className="space-y-1">
          <h3 className="text-sm font-black text-white uppercase tracking-tight flex items-center justify-center gap-1.5">
            <Swords className="w-4 h-4 text-[#FACC15]" />
            {attackerName}
          </h3>
          <p className="text-xs text-[#A0AEC0] font-medium">
            Executed opponent&apos;s <span className="text-[#FACC15] font-bold uppercase">{victimPiece}</span>!
          </p>
        </div>

        {/* Animated Slash Bar */}
        <div className="w-full h-1 bg-[#1E293B] rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-[#FACC15] via-red-500 to-[#FACC15] animate-pulse" />
        </div>
      </div>
    </div>
  );
}
