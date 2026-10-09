import React, { useState, useEffect, useRef } from 'react';
import { Send, MessageSquare } from 'lucide-react';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';

export interface ChatMessage {
  id: number | string;
  sender: string;
  avatar?: string;
  text: string;
  time: string;
  isMe: boolean;
}

interface InGameChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  opponentName: string;
  roomId?: string;
  playerName?: string;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
}

export default function InGameChatDrawer({
  isOpen,
  onClose,
  opponentName,
  playerName = 'You',
  messages,
  onSendMessage,
}: InGameChatDrawerProps) {
  const { isLush } = useTheme();
  const [inputVal, setInputVal] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest message
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  if (!isOpen) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim()) return;

    playSound('button');
    onSendMessage(inputVal.trim());
    setInputVal('');
  };

  const quickMessages = [
    'Good game! 👏',
    'Well played! ⚡',
    'Nice move! 🎯',
    'Rematch after this? 🔄',
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 animate-in fade-in duration-150 select-none">
      <div className={`w-full max-w-sm h-full flex flex-col justify-between p-3.5 select-none shadow-2xl transform-gpu ${
        isLush 
          ? 'bg-gradient-to-b from-[#FFFFFF] to-[#F0FDF4] border-l-2 border-[#BBF7D0] text-[#0F172A]' 
          : 'bg-[#080C14] border-l border-[#1E293B] text-white'
      }`}>
        
        {/* Header */}
        <div className={`flex items-center justify-between pb-2 border-b ${
          isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-2">
            <MessageSquare className={`w-4 h-4 ${isLush ? 'text-[#15803D]' : 'text-[#2F69FF]'}`} />
            <div>
              <h3 className={`text-xs font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                In-Game Live Chat
              </h3>
              <p className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>With @{opponentName}</p>
            </div>
          </div>
          <button
            onClick={() => {
              playSound('button');
              onClose();
            }}
            className="w-8 h-8 flex items-center justify-center transition-transform hover:scale-110 active:scale-90"
          >
            <img src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/red/close.png"} alt="Close" className="w-6 h-6 object-contain filter drop-shadow" />
          </button>
        </div>

        {/* Chat History */}
        <div className="flex-1 overflow-y-auto py-3 space-y-2.5 custom-scrollbar pr-1">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2 select-none opacity-60">
              <MessageSquare className="w-10 h-10 text-[#64748B]" />
              <p className="text-xs font-bold text-[#94A3B8]">No messages yet</p>
              <p className="text-[10px] text-[#64748B]">Send a quick greeting or cheer to start the chat!</p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.isMe ? 'items-end' : 'items-start'}`}
              >
                <span className={`text-[9px] px-1 font-mono ${isLush ? 'text-[#64748B]' : 'text-[#6B7280]'}`}>
                  {msg.sender} • {msg.time}
                </span>
                <div
                  className={`max-w-[80%] rounded-2xl px-3 py-2 text-xs font-sans mt-0.5 shadow-sm break-words ${
                    msg.isMe
                      ? isLush
                        ? 'bg-gradient-to-r from-[#22C55E] to-[#15803D] text-white rounded-br-none'
                        : 'bg-gradient-to-r from-[#2F69FF] to-[#00E5FF] text-white rounded-br-none'
                      : isLush
                      ? 'bg-white border border-[#BBF7D0] text-[#0F172A] rounded-bl-none shadow-sm'
                      : 'bg-[#0E1424] border border-[#1E293B] text-white rounded-bl-none'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Bottom Quick Chips + Input Field */}
        <div className="space-y-2 pt-2">
          {/* Quick Emote / Text Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {quickMessages.map((quickText, idx) => (
              <button
                key={idx}
                onClick={() => {
                  playSound('button');
                  onSendMessage(quickText);
                }}
                className={`text-[10px] font-game whitespace-nowrap px-2.5 py-1 rounded-xl border transition-all active:scale-95 flex-shrink-0 ${
                  isLush 
                    ? 'bg-white border-[#BBF7D0] text-[#15803D] hover:bg-[#F0FDF4] shadow-sm' 
                    : 'bg-[#0E1424] border-[#1E293B] text-[#94A3B8] hover:text-white'
                }`}
              >
                {quickText}
              </button>
            ))}
          </div>

          <form onSubmit={handleSend} className="flex gap-2">
            <input
              type="text"
              placeholder="Send a chat message..."
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              className={`flex-1 border rounded-2xl px-3.5 py-2.5 text-xs outline-none ${
                isLush 
                  ? 'bg-white border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E] shadow-inner' 
                  : 'bg-[#0E1424] border-[#1E293B] text-white focus:border-[#2F69FF]'
              }`}
            />
            <button
              type="submit"
              className="p-2.5 game-pill-btn game-pill-green rounded-2xl flex items-center justify-center shadow-md active:scale-95"
            >
              <Send className="w-4 h-4 text-white" />
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}
