import React, { useEffect } from 'react';
import { Swords, Skull, Flame } from 'lucide-react';
import { useTheme } from '@/providers/ThemeProvider';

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
  const { isLush } = useTheme();
  useEffect(() => {
    if (isVisible) {
      const timer = setTimeout(() => {
        onDismiss();
      }, 750); // Fast auto-dismiss
      return () => clearTimeout(timer);
    }
  }, [isVisible, onDismiss]);

  if (!isVisible) return null;

  return (
    <aside 
      aria-label="Capture Notification"
      className="fixed top-14 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 w-full max-w-xs select-none"
    >
      <div 
        className={`relative flex items-center gap-2.5 px-3 py-2 rounded-2xl border shadow-2xl backdrop-blur-md animate-in slide-in-from-top-3 fade-in duration-150 pointer-events-none ${
          isLush
            ? isOpponentKill
              ? 'bg-red-50/95 border-red-300 shadow-md text-[#0F172A]'
              : 'bg-white/95 border-2 border-[#BBF7D0] shadow-md text-[#0F172A]'
            : isOpponentKill
            ? 'bg-[#180A0A]/95 border-red-500/60 shadow-[0_0_20px_rgba(239,68,68,0.4)] text-white'
            : 'bg-[#0A1628]/95 border-[#00E5FF]/60 shadow-[0_0_20px_rgba(0,229,255,0.35)] text-white'
        }`}
      >
        {/* Attacker Avatar with Mini Badge */}
        <div className="relative flex-shrink-0 w-8 h-8 pointer-events-none">
          <img
            src={attackerAvatar}
            alt={attackerName}
            className="w-full h-full object-cover rounded-xl border border-white/20"
          />
          <div 
            className={`absolute -bottom-1 -right-1 p-0.5 rounded-full border border-black ${
              isOpponentKill ? 'bg-red-600 text-white' : 'bg-[#22C55E] text-white'
            }`}
          >
            {isOpponentKill ? <Skull className="w-2.5 h-2.5" /> : <Flame className="w-2.5 h-2.5" />}
          </div>
        </div>

        {/* Text Details */}
        <div className="flex-1 min-w-0 pointer-events-none">
          <div className="flex items-center gap-1.5">
            <span 
              className={`text-[8px] font-black uppercase tracking-wider px-1 py-0.5 rounded ${
                isLush
                  ? isOpponentKill ? 'bg-red-200 text-red-800' : 'bg-[#DCFCE7] text-[#15803D]'
                  : isOpponentKill ? 'bg-red-500/20 text-red-400' : 'bg-[#00E5FF]/20 text-[#00E5FF]'
              }`}
            >
              {isOpponentKill ? 'STRIKE' : 'CAPTURE'}
            </span>
            <h4 className={`text-xs font-bold truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              {attackerName}
            </h4>
          </div>
          <p className={`text-[10px] truncate mt-0.5 ${isLush ? 'text-[#475569]' : 'text-gray-300'}`}>
            Captured <span className={`font-bold uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{victimPiece}</span>
          </p>
        </div>

        {/* Right Icon */}
        <div className="flex-shrink-0 pointer-events-none">
          <Swords className={`w-3.5 h-3.5 ${isOpponentKill ? 'text-red-500' : isLush ? 'text-[#22C55E]' : 'text-[#00E5FF]'}`} />
        </div>
      </div>
    </aside>
  );
}
