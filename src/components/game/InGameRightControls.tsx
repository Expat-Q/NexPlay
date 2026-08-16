import React from 'react';
import { 
  Dices, 
  RotateCcw, 
  Flag, 
  Handshake, 
  Clock, 
  MessageSquare, 
  Smile, 
  Mic, 
  Volume2 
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
  onOfferDraw: () => void;
  onResign: () => void;
  onUndo?: () => void;
  // Ludo specific props
  ludoDiceValue?: number;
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
  onOfferDraw,
  onResign,
  onUndo,
  ludoDiceValue = 6,
  isRollingDice = false,
  onRollDice,
  turnCountdown = 20,
}: InGameRightControlsProps) {

  // Ludo Controls (3D Dice Roll + Turn Countdown)
  if (gameKey === 'ludo') {
    return (
      <div className="w-32 sm:w-44 md:w-52 h-full flex flex-col justify-between p-1.5 sm:p-3 bg-[#0E1424]/90 backdrop-blur-md border-l border-[#1E293B] select-none flex-shrink-0">
        
        {/* Top Header */}
        <div className="space-y-0.5 sm:space-y-1 text-center">
          <span className="text-[9px] sm:text-[10px] text-[#A0AEC0] uppercase tracking-wider block truncate">
            {currentTurn === 'player' ? 'YOUR TURN' : 'OPPONENT TURN'}
          </span>
          <div className="flex items-center justify-center gap-1 text-[10px] sm:text-xs font-mono font-bold text-white">
            <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FACC15]" />
            <span>{turnCountdown}s</span>
          </div>
        </div>

        {/* 3D Dice Box */}
        <div className="my-auto text-center space-y-2 sm:space-y-3">
          <div 
            onClick={onRollDice}
            className={`w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 mx-auto rounded-2xl sm:rounded-3xl bg-gradient-to-br from-white to-[#E2E8F0] border-3 sm:border-4 border-[#2F69FF] shadow-[0_0_25px_rgba(47,105,255,0.4)] flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
              isRollingDice ? 'animate-spin' : 'hover:scale-105'
            }`}
          >
            <span className="text-3xl sm:text-4xl md:text-5xl font-black text-black font-mono select-none">
              {ludoDiceValue}
            </span>
          </div>

          <Button
            variant="primary"
            size="sm"
            fullWidth
            onClick={onRollDice}
            disabled={isRollingDice || currentTurn !== 'player'}
            icon={<Dices className="w-3.5 h-3.5" />}
          >
            {isRollingDice ? 'Rolling...' : 'Roll Dice'}
          </Button>
        </div>

        {/* Bottom Resign Button */}
        <div className="pt-1.5 sm:pt-2 border-t border-[#1E293B]">
          <button
            onClick={onResign}
            className="w-full py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#EF4444]/15 hover:bg-[#EF4444]/25 border border-[#EF4444]/30 text-[10px] sm:text-xs font-bold text-[#EF4444] transition-colors flex items-center justify-center gap-1"
          >
            <Flag className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> Leave Game
          </button>
        </div>

      </div>
    );
  }

  // Chess & Checkers Controls (Move History Log + Draw / Resign)
  return (
    <div className="w-32 sm:w-44 md:w-52 h-full flex flex-col justify-between p-1.5 sm:p-3 bg-[#0E1424]/90 backdrop-blur-md border-l border-[#1E293B] select-none flex-shrink-0">
      
      {/* Top Title */}
      <div className="flex items-center justify-between pb-1.5 sm:pb-2 border-b border-[#1E293B]">
        <span className="text-[10px] sm:text-xs font-bold text-white uppercase tracking-wider truncate">
          {gameKey === 'chess' ? 'Moves' : 'Game Log'}
        </span>
        <span className="text-[9px] sm:text-[10px] text-[#22C55E] font-mono">Live</span>
      </div>

      {/* Move History Table */}
      <div className="flex-1 my-1.5 sm:my-2 overflow-y-auto scrollbar-thin scrollbar-thumb-[#1E293B] pr-0.5 space-y-1 text-xs font-mono">
        {moveHistory.map((m) => (
          <div
            key={m.num}
            className="flex items-center justify-between py-0.5 sm:py-1 px-1 sm:px-2 rounded-md sm:rounded-lg bg-[#080C14] border border-[#1E293B]/60 text-[9px] sm:text-[11px]"
          >
            <span className="text-[#6B7280] font-bold w-4 sm:w-5">{m.num}.</span>
            <span className="text-white flex-1 text-center font-semibold">{m.white}</span>
            <span className="text-[#A0AEC0] flex-1 text-center">{m.black}</span>
          </div>
        ))}
      </div>

      {/* Action Buttons: Offer Draw & Resign */}
      <div className="space-y-1.5 sm:space-y-2 pt-1.5 sm:pt-2 border-t border-[#1E293B]">
        <div className="grid grid-cols-2 gap-1 sm:gap-2">
          <button
            onClick={onOfferDraw}
            className="py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#080C14] hover:bg-[#131C31] border border-[#1E293B] text-[9px] sm:text-[11px] font-bold text-[#A0AEC0] hover:text-white transition-colors flex items-center justify-center gap-1 truncate"
          >
            <Handshake className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#40A2FF]" /> Draw
          </button>

          {onUndo && (
            <button
              onClick={onUndo}
              className="py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#080C14] hover:bg-[#131C31] border border-[#1E293B] text-[9px] sm:text-[11px] font-bold text-[#A0AEC0] hover:text-white transition-colors flex items-center justify-center gap-1 truncate"
            >
              <RotateCcw className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#FACC15]" /> Undo
            </button>
          )}
        </div>

        <button
          onClick={onResign}
          className="w-full py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl bg-[#EF4444]/15 hover:bg-[#EF4444]/25 border border-[#EF4444]/30 text-[10px] sm:text-xs font-bold text-[#EF4444] transition-colors flex items-center justify-center gap-1 sm:gap-1.5 shadow-sm"
        >
          <Flag className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> Resign
        </button>
      </div>

    </div>
  );
}
