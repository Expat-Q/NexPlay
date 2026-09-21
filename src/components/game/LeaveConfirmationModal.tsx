import React from 'react';
import { useTheme } from '@/providers/ThemeProvider';
import { LogOut, ArrowLeft } from 'lucide-react';

interface LeaveConfirmationModalProps {
  isOpen: boolean;
  isPractice?: boolean;
  onClose: () => void;
  onConfirmLeave: () => void;
}

export default function LeaveConfirmationModal({
  isOpen,
  isPractice = false,
  onClose,
  onConfirmLeave,
}: LeaveConfirmationModalProps) {
  const { isLush } = useTheme();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none animate-in fade-in duration-200">
      <div 
        className={`relative z-10 w-full max-w-sm rounded-[32px] p-6 text-center overflow-hidden space-y-4 shadow-2xl border-3 transition-all ${
          isLush 
            ? 'bg-white border-[#BBF7D0] shadow-[0_20px_50px_rgba(34,197,94,0.2)] text-[#0F172A]' 
            : 'bg-gradient-to-b from-[#131C31] via-[#0E1626] to-[#080E1C] border-[#38BDF8]/60 shadow-[0_0_50px_rgba(56,189,248,0.3)] text-white'
        }`}
      >
        {/* Top Glow Ambient Flare */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-40 h-16 bg-[#38BDF8]/20 blur-2xl pointer-events-none rounded-full" />

        {/* Icon Emblem */}
        <div className="w-16 h-16 mx-auto rounded-3xl bg-[#0E1424] border-2 border-[#38BDF8]/50 flex items-center justify-center shadow-lg relative">
          <img 
            src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} 
            alt="Exit" 
            className="w-10 h-10 object-contain drop-shadow" 
          />
        </div>

        {/* Text Content */}
        <div className="space-y-1.5">
          <h3 className={`text-xl font-black uppercase tracking-wider font-game ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
            {isPractice ? 'LEAVE PRACTICE?' : 'LEAVE MATCH?'}
          </h3>
          <p className={`text-xs px-2 leading-relaxed font-sans ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
            {isPractice 
              ? 'Are you sure you want to exit to the game lobby? Your solo practice match will be reset.' 
              : 'Leaving a live match in progress will count as an immediate forfeit.'}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className={`py-3 px-4 rounded-2xl border text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
              isLush 
                ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#BBF7D0] text-[#15803D]' 
                : 'bg-[#131C31] hover:bg-[#1E293B] border-[#1E293B] text-white hover:border-[#38BDF8]'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Stay</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onConfirmLeave();
            }}
            className="py-3 px-4 rounded-2xl bg-gradient-to-b from-[#F87171] to-[#DC2626] hover:from-[#EF4444] hover:to-[#B91C1C] border-t border-t-[#FECACA] border-b-2 border-b-[#991B1B] text-white font-game text-xs uppercase tracking-wider shadow-[0_4px_0_#7F1D1D] active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Leave</span>
          </button>
        </div>
      </div>
    </div>
  );
}
