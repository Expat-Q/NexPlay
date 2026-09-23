import React from 'react';
import { 
  Clock, 
} from 'lucide-react';
import Button from '@/components/ui/Button';

interface MoveHistoryItem {
  num: number;
  white: string;
  black: string;
}

interface InGameRightControlsProps {
  gameKey: 'chess' | 'checkers' | 'ludo';
  moveHistory?: MoveHistoryItem[];
  currentTurn: 'player' | 'opponent';
  isPractice?: boolean;
  onOfferDraw: () => void;
  onResign: () => void;
  onUndo?: () => void;
  // Ludo specific props
  ludoDiceValue?: number | [number, number];
  isRollingDice?: boolean;
  onRollDice?: () => void;
  turnCountdown?: number;
}

export default function InGameRightControls({
  gameKey,
  moveHistory = [
    { num: 1, white: 'e4', black: 'e5' },
    { num: 2, white: 'Nf3', black: 'Nc6' },
    { num: 3, white: 'Bc4', black: 'Bc5' },
    { num: 4, white: 'c3', black: 'Nf6' },
    { num: 5, white: 'd4', black: 'exd4' },
    { num: 6, white: 'e5', black: '...' },
  ],
  currentTurn,
  isPractice = false,
  onOfferDraw,
  onResign,
  onUndo,
  ludoDiceValue = 6,
  isRollingDice = false,
  onRollDice,
  turnCountdown = 20,
}: InGameRightControlsProps) {

  // Unified Controls (Move/Game Log + Draw / Resign)
  return (
    <div className="w-36 sm:w-44 md:w-52 h-full flex flex-col justify-between p-2 sm:p-3 bg-[#080E1C]/95 backdrop-blur-xl border-l border-[#1E293B] select-none flex-shrink-0">
      
      {/* Top Title */}
      <div className="flex items-center justify-between pb-2 border-b border-[#1E293B]">
        <span className="text-xs font-game text-white uppercase tracking-wider truncate">
          {gameKey === 'chess' ? 'MOVES LOG' : 'GAME LOG'}
        </span>
        <span className={`text-[10px] font-game px-1.5 py-0.5 rounded-md border ${
          isPractice 
            ? 'text-[#38BDF8] bg-[#38BDF8]/15 border-[#38BDF8]/30' 
            : 'text-[#22C55E] bg-[#22C55E]/15 border-[#22C55E]/30'
        }`}>
          {isPractice ? 'PRACTICE' : 'LIVE'}
        </span>
      </div>

      {/* Move History Table */}
      <div className="flex-1 my-2 overflow-y-auto scrollbar-thin scrollbar-thumb-[#1E293B] pr-0.5 space-y-1 text-xs font-mono">
        {moveHistory.map((m) => (
          <div
            key={m.num}
            className="flex items-center justify-between py-1 px-2 rounded-xl bg-[#0E1626] border border-[#1E293B]/60 text-[10px] sm:text-xs"
          >
            <span className="text-[#64748B] font-bold w-5">{m.num}.</span>
            <span className="text-white flex-1 text-center font-bold">{m.white}</span>
            <span className="text-[#94A3B8] flex-1 text-center font-bold">{m.black}</span>
          </div>
        ))}
      </div>

      {/* Action Buttons: Offer Draw & Resign */}
      <div className="space-y-2 pt-2 border-t border-[#1E293B]">
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={onOfferDraw}
            className="py-2.5 rounded-2xl bg-gradient-to-b from-[#1E293B] to-[#0F172A] border-t border-t-[#334155] border-x border-[#0F172A] shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-none text-[10px] sm:text-xs font-game text-[#FACC15] transition-all flex items-center justify-center gap-1.5 truncate touch-target"
          >
            <img src="/assets/cartoon_ui/yellow/refresh.png" alt="Draw" className="w-3.5 h-3.5 object-contain" />
            <span>DRAW</span>
          </button>

          {onUndo && (
            <button
              onClick={onUndo}
              className="py-2.5 rounded-2xl bg-gradient-to-b from-[#1E293B] to-[#0F172A] border-t border-t-[#334155] border-x border-[#0F172A] shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-none text-[10px] sm:text-xs font-game text-[#38BDF8] transition-all flex items-center justify-center gap-1.5 truncate touch-target"
            >
              <img src="/assets/cartoon_ui/blue/undo.png" alt="Undo" className="w-3.5 h-3.5 object-contain" />
              <span>UNDO</span>
            </button>
          )}
        </div>

        <button
          onClick={onResign}
          className="w-full py-3 rounded-2xl bg-gradient-to-b from-[#F87171] to-[#B91C1C] text-white font-game text-xs uppercase tracking-wider border-t-2 border-t-[#FECACA] border-x border-[#991B1B] shadow-[0_4px_0_#7F1D1D] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2 touch-target"
        >
          <img src="/assets/cartoon_ui/red/close.png" alt="Resign" className="w-4 h-4 object-contain drop-shadow" />
          <span>{isPractice ? 'LEAVE GAME' : 'RESIGN'}</span>
        </button>
      </div>

    </div>
  );
}
