import React, { useState, useRef, useEffect } from 'react';
import { 
  Clock, 
  Send, 
  MessageSquare, 
  ListOrdered, 
  Handshake, 
  Flag,
  Smile,
  Flame,
  Maximize2,
  Cpu
} from 'lucide-react';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import MoveTrajectoryRelicCard from './MoveTrajectoryRelicCard';

export interface MoveHistoryItem {
  num: number;
  white: string;
  black: string;
}

export interface ChatMessageItem {
  id: number | string;
  sender: string;
  text: string;
  time?: string;
  isMe: boolean;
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
  // Chat integration
  chatMessages?: ChatMessageItem[];
  onSendMessage?: (text: string) => void;
  onOpenEmotes?: () => void;
  // Live Heatmap Relic Integration
  liveMoves?: Array<{ from: any; to: any; isCapture?: boolean }>;
  isTournament?: boolean;
  onOpenHeatmapModal?: () => void;
}

export default function InGameRightControls({
  gameKey,
  moveHistory = [
    { num: 1, white: 'e4', black: 'e5' },
    { num: 2, white: 'Nf3', black: 'Nc6' },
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
  chatMessages = [],
  onSendMessage,
  onOpenEmotes,
  liveMoves = [],
  isTournament = false,
  onOpenHeatmapModal,
}: InGameRightControlsProps) {
  const { isLush } = useTheme();
  const [activeTab, setActiveTab] = useState<'moves' | 'chat' | 'relic'>('moves');
  const [chatInput, setChatInput] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeTab === 'chat') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, activeTab]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !onSendMessage) return;
    playSound('button');
    onSendMessage(chatInput.trim());
    setChatInput('');
  };

  const quickPhrases = ['Good game! 👏', 'Nice move! 🎯', 'Well played! ⚡', 'Rematch? 🔄'];

  return (
    <div 
      className={`w-64 sm:w-72 md:w-80 h-full flex flex-col justify-between p-3 select-none flex-shrink-0 border-l transition-colors ${
        isLush
          ? 'bg-[#0B2317]/95 border-[#15803D]/30 text-white'
          : 'bg-[#060A14]/95 border-[#1E293B] text-white shadow-2xl backdrop-blur-xl'
      }`}
    >
      {/* Top Header & Tab Selector */}
      <div className="space-y-2 pb-2 border-b border-white/10">
        <div className="flex items-center justify-between">
          <span className="text-xs font-black tracking-wider uppercase font-game text-white flex items-center gap-1.5">
            <span>{gameKey.toUpperCase()} ARENA</span>
          </span>
          <span className={`text-[10px] font-black px-2 py-0.5 rounded-md border font-mono ${
            isPractice 
              ? 'text-[#38BDF8] bg-[#38BDF8]/15 border-[#38BDF8]/30' 
              : 'text-[#22C55E] bg-[#22C55E]/15 border-[#22C55E]/30 animate-pulse'
          }`}>
            {isPractice ? 'PRACTICE' : 'LIVE MATCH'}
          </span>
        </div>

        {/* Tab Buttons: Moves Log vs Live Chat vs Heatmap Relic */}
        <div className="grid grid-cols-3 gap-1 bg-white/5 p-1 rounded-xl border border-white/10 text-[11px] font-bold font-mono">
          <button
            onClick={() => {
              playSound('button');
              setActiveTab('moves');
            }}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all ${
              activeTab === 'moves'
                ? 'bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white shadow-md'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <ListOrdered className="w-3 h-3" />
            <span>MOVES</span>
          </button>

          <button
            onClick={() => {
              playSound('button');
              setActiveTab('chat');
            }}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all relative ${
              activeTab === 'chat'
                ? 'bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white shadow-md'
                : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <MessageSquare className="w-3 h-3" />
            <span>CHAT</span>
            {chatMessages.length > 0 && activeTab !== 'chat' && (
              <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-ping absolute top-1 right-2" />
            )}
          </button>

          <button
            onClick={() => {
              playSound('button');
              setActiveTab('relic');
            }}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1 transition-all relative ${
              activeTab === 'relic'
                ? isLush
                  ? 'bg-gradient-to-r from-[#22C55E] to-[#15803D] text-white shadow-md font-bold'
                  : 'bg-gradient-to-r from-[#10B981] to-[#059669] text-white shadow-md font-bold'
                : isLush
                  ? 'text-[#166534] hover:text-[#15803D]'
                  : 'text-[#34D399]/80 hover:text-[#34D399]'
            }`}
          >
            <Cpu className="w-3 h-3 animate-pulse" />
            <span>CIRCUIT</span>
            {liveMoves.length > 0 && activeTab !== 'relic' && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] absolute top-1 right-1" />
            )}
          </button>
        </div>
      </div>

      {/* Main Tab Content */}
      <div className="flex-1 my-2 overflow-hidden flex flex-col min-h-0">
        {activeTab === 'moves' ? (
          /* ================= MOVES LOG NOTATION TABLE ================= */
          <div className="flex-1 overflow-y-auto pr-1 space-y-1 scrollbar-thin scrollbar-thumb-white/10">
            {moveHistory.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-4 text-[#64748B]">
                <ListOrdered className="w-8 h-8 mb-2 opacity-40" />
                <p className="text-xs font-bold font-mono">No moves yet</p>
                <p className="text-[10px]">Moves will be recorded in real-time</p>
              </div>
            ) : (
              moveHistory.map((m) => (
                <div
                  key={m.num}
                  className="flex items-center justify-between py-1.5 px-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 text-xs font-mono transition-colors"
                >
                  <span className="text-[#64748B] font-bold w-6">{m.num}.</span>
                  <span className="text-white flex-1 text-center font-bold">{m.white}</span>
                  <span className="text-[#94A3B8] flex-1 text-center font-bold">{m.black}</span>
                </div>
              ))
            )}
          </div>
        ) : activeTab === 'chat' ? (
          /* ================= LIVE IN-GAME CHAT STREAM ================= */
          <div className="flex-1 flex flex-col justify-between overflow-hidden">
            {/* Messages Feed */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-2 scrollbar-thin scrollbar-thumb-white/10 text-xs">
              {chatMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-4 text-[#64748B]">
                  <MessageSquare className="w-8 h-8 mb-2 opacity-40" />
                  <p className="text-xs font-bold font-mono">Arena Chat Ready</p>
                  <p className="text-[10px]">Send a message or quick reaction</p>
                </div>
              ) : (
                chatMessages.map((msg, i) => (
                  <div
                    key={msg.id || i}
                    className={`flex flex-col ${msg.isMe ? 'items-end' : 'items-start'}`}
                  >
                    <span className="text-[9px] font-mono text-[#64748B] px-1">
                      {msg.isMe ? 'You' : msg.sender}
                    </span>
                    <div
                      className={`max-w-[85%] px-3 py-1.5 rounded-2xl text-xs font-medium ${
                        msg.isMe
                          ? 'bg-[#22C55E] text-white rounded-br-none shadow-md'
                          : 'bg-white/10 text-white rounded-bl-none border border-white/10'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                ))
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Quick Phrase Pills */}
            <div className="flex items-center gap-1 overflow-x-auto py-1 scrollbar-none">
              {quickPhrases.map((phrase) => (
                <button
                  key={phrase}
                  onClick={() => onSendMessage && onSendMessage(phrase)}
                  className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] text-[#94A3B8] hover:text-white whitespace-nowrap transition-all"
                >
                  {phrase}
                </button>
              ))}
            </div>

            {/* Chat Input Box */}
            <form onSubmit={handleSend} className="flex items-center gap-1.5 pt-1.5">
              {onOpenEmotes && (
                <button
                  type="button"
                  onClick={onOpenEmotes}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#FACC15] transition-all"
                  title="Send Emote"
                >
                  <Smile className="w-4 h-4" />
                </button>
              )}
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Type message..."
                className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#22C55E]"
              />
              <button
                type="submit"
                disabled={!chatInput.trim()}
                className="p-2 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-40 text-white transition-all shadow-md"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        ) : (
          /* ================= LIVE DYNAMIC HEATMAP RELIC VIEW ================= */
          <div className="flex-1 overflow-y-auto pr-1 space-y-2 scrollbar-thin scrollbar-thumb-white/10">
            <div className="flex items-center justify-between px-1 pt-1">
              <span className={`text-[10px] font-mono font-bold flex items-center gap-1.5 ${
                isLush ? 'text-[#15803D]' : 'text-[#34D399]'
              }`}>
                <Cpu className="w-3.5 h-3.5 animate-pulse" />
                <span>TAPEOUT SILICON NETLIST</span>
              </span>
              {onOpenHeatmapModal && (
                <button
                  type="button"
                  onClick={onOpenHeatmapModal}
                  className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[10px] text-gray-200 flex items-center gap-1 transition"
                  title="Open Fullscreen Heatmap Inspector"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Inspect</span>
                </button>
              )}
            </div>

            <div className="transform scale-[0.92] origin-top -mt-2">
              <MoveTrajectoryRelicCard
                gameKey={gameKey}
                liveMoves={liveMoves}
                isTournament={isTournament}
                isDraw={false}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Match Actions: Draw & Resign */}
      <div className="space-y-2 pt-2 border-t border-white/10">
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onOfferDraw}
            className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-[#FACC15] hover:text-yellow-300 transition-all flex items-center justify-center gap-1.5 active:scale-95"
          >
            <Handshake className="w-3.5 h-3.5" />
            <span>OFFER DRAW</span>
          </button>

          {onUndo && (
            <button
              onClick={onUndo}
              className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-[#38BDF8] transition-all flex items-center justify-center gap-1.5 active:scale-95"
            >
              <span>UNDO</span>
            </button>
          )}
        </div>

        <button
          onClick={onResign}
          className="w-full py-2.5 px-4 rounded-xl bg-[#EF4444]/15 hover:bg-[#EF4444]/25 border border-[#EF4444]/30 hover:border-[#EF4444]/60 text-[#EF4444] text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 active:scale-95"
        >
          <Flag className="w-3.5 h-3.5" />
          <span>{isPractice ? 'LEAVE GAME' : 'RESIGN MATCH'}</span>
        </button>
      </div>
    </div>
  );
}
