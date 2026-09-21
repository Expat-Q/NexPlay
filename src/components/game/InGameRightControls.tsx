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
  isPractice = false,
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
      <div className="w-36 sm:w-44 md:w-52 h-full flex flex-col justify-between p-2 sm:p-3 bg-[#080E1C]/95 backdrop-blur-xl border-l border-[#1E293B] select-none flex-shrink-0">
        
        {/* Top Header */}
        <div className="space-y-1 text-center">
          <span className="text-[10px] font-game text-[#94A3B8] uppercase tracking-wider block truncate">
            {currentTurn === 'player' ? 'YOUR TURN' : 'OPPONENT TURN'}
          </span>
          <div className={`flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-mono font-bold shadow-inner transition-colors ${
            turnCountdown <= 5 
              ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444] animate-pulse'
              : turnCountdown <= 15
                ? 'bg-[#F59E0B]/20 border-[#F59E0B] text-[#F59E0B]'
                : 'bg-[#0E1626] border-[#1E293B] text-white'
          }`}>
            <Clock className={`w-3.5 h-3.5 ${turnCountdown <= 5 ? 'text-[#EF4444]' : turnCountdown <= 15 ? 'text-[#F59E0B]' : 'text-[#FACC15]'}`} />
            <span>{turnCountdown}s</span>
          </div>
        </div>

        {/* 3D Dice Box */}
        <div className="my-auto text-center space-y-3">
          <div 
            onClick={onRollDice}
            className={`w-18 h-18 sm:w-22 sm:h-22 mx-auto rounded-3xl p-2.5 bg-[#0E1626] border-3 border-[#38BDF8] shadow-[0_0_25px_rgba(56,189,248,0.5)] flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${
              isRollingDice ? 'animate-spin' : 'hover:scale-105'
            }`}
          >
            {/* 3D Acrylic Die Body */}
            <div className="w-full h-full rounded-2xl bg-gradient-to-br from-white via-[#F8FAFC] to-[#CBD5E1] border-2 border-[#64748B] shadow-[inset_0_2px_4px_rgba(255,255,255,0.95),0_8px_16px_rgba(0,0,0,0.5)] flex items-center justify-center relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-2/5 bg-gradient-to-b from-white/90 to-transparent pointer-events-none" />
              {(() => {
                const v = Math.min(6, Math.max(1, ludoDiceValue || 6));
                switch (v) {
                  case 1:
                    return <div className="w-4 h-4 rounded-full bg-[#DC2626] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />;
                  case 2:
                    return (
                      <div className="w-full h-full p-2 flex flex-col justify-between">
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] self-start shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] self-end shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                      </div>
                    );
                  case 3:
                    return (
                      <div className="w-full h-full p-2 flex flex-col justify-between">
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] self-start shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] self-center shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] self-end shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                      </div>
                    );
                  case 4:
                    return (
                      <div className="w-full h-full p-2 grid grid-cols-2 grid-rows-2 place-items-center">
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                      </div>
                    );
                  case 5:
                    return (
                      <div className="w-full h-full p-1.5 grid grid-cols-3 grid-rows-3 place-items-center">
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div />
                        <div className="w-3 h-3 rounded-full bg-[#DC2626] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                      </div>
                    );
                  case 6:
                  default:
                    return (
                      <div className="w-full h-full p-1.5 grid grid-cols-2 grid-rows-3 gap-y-1 place-items-center">
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                        <div className="w-2.5 h-2.5 rounded-full bg-[#0F172A] shadow-[inset_0_1px_2px_rgba(0,0,0,0.8)]" />
                      </div>
                    );
                }
              })()}
            </div>
          </div>

          <Button
            variant="game-green"
            size="md"
            fullWidth
            onClick={onRollDice}
            disabled={isRollingDice || currentTurn !== 'player'}
            icon={<img src="/assets/cartoon_ui/green/play.png" alt="Roll" className="w-4 h-4 object-contain" />}
          >
            {isRollingDice ? 'ROLLING...' : 'ROLL DICE'}
          </Button>
        </div>

        {/* Bottom Resign / Leave Game Button */}
        <div className="pt-2 border-t border-[#1E293B]">
          <button
            onClick={onResign}
            className="w-full py-2.5 rounded-2xl bg-gradient-to-b from-[#F87171]/20 to-[#B91C1C]/20 hover:from-[#F87171]/30 hover:to-[#B91C1C]/30 border border-[#EF4444]/40 text-xs font-game text-[#EF4444] transition-all flex items-center justify-center gap-1.5 active:scale-95 touch-target"
          >
            <img src="/assets/cartoon_ui/red/close.png" alt="Leave" className="w-3.5 h-3.5 object-contain" />
            <span>{isPractice ? 'LEAVE GAME' : 'RESIGN'}</span>
          </button>
        </div>

      </div>
    );
  }

  // Chess & Checkers Controls (Move History Log + Draw / Resign)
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
