import React, { useState, useEffect } from 'react';
import { Terminal, X, ChevronUp, ChevronDown, Copy, Check, Bug } from 'lucide-react';
import toast from 'react-hot-toast';

export interface DebugEventLog {
  id: string;
  timestamp: number;
  turnNumber?: number;
  player?: string;
  action: string;
  details?: any;
}

interface GameDebugTrayProps {
  gameKey: string;
  isPlayerTurn: boolean;
  playerSide: string;
  currentTurn?: string;
  diceValue?: [number, number] | number | null;
  remainingDice?: number[] | null;
  tokens?: any[];
  roomId?: string;
  isPractice?: boolean;
}

export default function GameDebugTray({
  gameKey,
  isPlayerTurn,
  playerSide,
  currentTurn,
  diceValue,
  remainingDice,
  tokens,
  roomId,
  isPractice = false,
}: GameDebugTrayProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [logs, setLogs] = useState<DebugEventLog[]>([]);
  const [copied, setCopied] = useState(false);

  // Shortcut: Ctrl+Shift+D to toggle debug tray
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Track state transitions
  useEffect(() => {
    const event: DebugEventLog = {
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      timestamp: Date.now(),
      player: currentTurn || playerSide,
      action: 'STATE_UPDATE',
      details: {
        isPlayerTurn,
        turn: currentTurn,
        playerSide,
        dice: diceValue,
        remainingDice,
        tokenCount: tokens?.length || 0,
      },
    };

    setLogs((prev) => [event, ...prev.slice(0, 49)]);
  }, [isPlayerTurn, currentTurn, diceValue, remainingDice]);

  const handleCopyLogs = () => {
    try {
      const payload = {
        gameKey,
        matchId: roomId || 'practice',
        playerSide,
        currentTurn,
        dice: diceValue,
        remainingDice,
        tokens,
        recentLogs: logs,
        exportedAt: new Date().toISOString(),
      };
      navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopied(true);
      toast.success('Debug logs copied to clipboard!', { id: 'debug-copy' });
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      toast.error('Failed to copy debug logs');
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        title="Open Match Debug Tray (Ctrl+Shift+D)"
        className="fixed bottom-2 left-2 z-50 p-2 rounded-xl bg-black/70 hover:bg-black/90 backdrop-blur-md border border-white/20 text-white/70 hover:text-white shadow-lg transition-all active:scale-95 flex items-center gap-1.5 text-xs font-mono"
      >
        <Bug className="w-3.5 h-3.5 text-[#00E5FF]" />
        <span className="hidden sm:inline">Debug HUD</span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-2 left-2 z-50 w-80 sm:w-96 max-h-[380px] rounded-2xl bg-[#080C14]/95 backdrop-blur-xl border border-white/20 shadow-2xl flex flex-col font-mono text-xs text-slate-200 overflow-hidden select-text">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-black/40 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-[#00E5FF]" />
          <span className="font-semibold text-white uppercase tracking-wider">{gameKey} Debugger</span>
          {isPractice && <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-[10px]">AI Match</span>}
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handleCopyLogs}
            title="Copy snapshot to clipboard"
            className="p-1 rounded hover:bg-white/10 text-white/70 hover:text-white transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={() => setIsOpen(false)}
            title="Close Debug Tray"
            className="p-1 rounded hover:bg-white/10 text-white/70 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live State Snapshot Bar */}
      <div className="grid grid-cols-2 gap-2 p-2.5 bg-black/20 border-b border-white/10 text-[11px]">
        <div>
          <span className="text-slate-400">Turn: </span>
          <span className={`font-bold ${isPlayerTurn ? 'text-emerald-400' : 'text-amber-400'}`}>
            {currentTurn || 'N/A'} {isPlayerTurn ? '(You)' : '(Opponent)'}
          </span>
        </div>
        <div>
          <span className="text-slate-400">Your Side: </span>
          <span className="font-bold text-sky-400">{playerSide || 'N/A'}</span>
        </div>
        {gameKey === 'ludo' && (
          <>
            <div>
              <span className="text-slate-400">Dice: </span>
              <span className="font-bold text-yellow-300">
                {Array.isArray(diceValue) ? `[${diceValue.join(', ')}]` : (diceValue ?? 'None')}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Remaining: </span>
              <span className="font-bold text-cyan-300">
                {Array.isArray(remainingDice) ? `[${remainingDice.join(', ')}]` : (remainingDice ?? '[]')}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Event Timeline Log */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5 max-h-[220px] text-[10.5px]">
        {logs.length === 0 ? (
          <div className="text-center text-slate-500 py-4">No events logged yet.</div>
        ) : (
          logs.map((l) => (
            <div key={l.id} className="p-1.5 rounded bg-white/5 border border-white/5 flex flex-col gap-0.5">
              <div className="flex items-center justify-between text-slate-400 text-[9.5px]">
                <span className="text-sky-400 font-semibold">{l.action}</span>
                <span>{new Date(l.timestamp).toLocaleTimeString()}</span>
              </div>
              <div className="text-slate-300 truncate">
                {l.player ? `Side: ${l.player}` : ''} | Turn: {l.details?.isPlayerTurn ? 'Active' : 'Waiting'} | Rem: {JSON.stringify(l.details?.remainingDice ?? [])}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
