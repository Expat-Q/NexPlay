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
      }, 1400); // Quick 1.4s auto-dismiss
      return () => clearTimeout(timer);
    }
  }, [isVisible, onDismiss]);

  if (!isVisible) return null;

  return (
    <aside 
      aria-label="Capture Notification"
      className="fixed top-14 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 w-full max-w-sm"
    >
      <div 
        className={`relative flex items-center gap-3 px-4 py-2.5 rounded-2xl border shadow-2xl backdrop-blur-md animate-in slide-in-from-top-4 fade-in duration-200 ${
          isOpponentKill
            ? 'bg-[#180A0A]/95 border-red-500/60 shadow-[0_0_25px_rgba(239,68,68,0.4)]'
            : 'bg-[#0A1628]/95 border-[#00E5FF]/60 shadow-[0_0_25px_rgba(0,229,255,0.35)]'
        }`}
      >
        {/* Attacker Avatar with Mini Badge */}
        <div className="relative flex-shrink-0 w-9 h-9">
          <img
            src={attackerAvatar}
            alt={attackerName}
            className="w-full h-full object-cover rounded-xl border border-white/20"
          />
          <div 
            className={`absolute -bottom-1 -right-1 p-0.5 rounded-full border border-black ${
              isOpponentKill ? 'bg-red-600 text-white' : 'bg-[#00E5FF] text-black'
            }`}
          >
            {isOpponentKill ? <Skull className="w-2.5 h-2.5" /> : <Flame className="w-2.5 h-2.5" />}
          </div>
        </div>

        {/* Text Details */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span 
              className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded ${
                isOpponentKill ? 'bg-red-500/20 text-red-400' : 'bg-[#00E5FF]/20 text-[#00E5FF]'
              }`}
            >
              {isOpponentKill ? 'STRIKE' : 'CAPTURE'}
            </span>
            <h4 className="text-xs font-bold text-white truncate">
              {attackerName}
            </h4>
          </div>
          <p className="text-[11px] text-gray-300 truncate mt-0.5">
            Captured <span className="font-bold text-white uppercase">{victimPiece}</span>
          </p>
        </div>

        {/* Right Icon */}
        <div className="flex-shrink-0">
          <Swords className={`w-4 h-4 ${isOpponentKill ? 'text-red-400' : 'text-[#00E5FF]'}`} />
        </div>
      </div>
    </aside>
  );
}
