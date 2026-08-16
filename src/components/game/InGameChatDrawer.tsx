import React, { useState, useEffect } from 'react';
import { X, Send, MessageSquare } from 'lucide-react';
import { useSocket } from '@/providers/SocketProvider';
import toast from 'react-hot-toast';

interface ChatMessage {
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
}

export default function InGameChatDrawer({
  isOpen,
  onClose,
  opponentName,
  roomId = 'room-live-01',
  playerName = 'You',
}: InGameChatDrawerProps) {
  const { socket } = useSocket();
  const [inputVal, setInputVal] = useState('');
  
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 1, sender: opponentName, text: 'Good luck! Have fun!', time: '08:41', isMe: false },
    { id: 2, sender: 'You', text: 'Thanks! You too 🤝', time: '08:42', isMe: true },
  ]);

  // Listen for incoming live chat messages over WebSockets
  useEffect(() => {
    if (!socket) return;

    const handleReceiveChat = (data: { sender: string; message: string; timestamp: string }) => {
      const isMe = data.sender === playerName || data.sender === 'You';
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          sender: isMe ? 'You' : data.sender,
          text: data.message,
          time: new Date(data.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isMe,
        },
      ]);
    };

    socket.on('game:receive-chat', handleReceiveChat);
    return () => {
      socket.off('game:receive-chat', handleReceiveChat);
    };
  }, [socket, playerName]);

  if (!isOpen) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim()) return;

    const textToSend = inputVal.trim();
    if (socket) {
      socket.emit('game:send-chat', {
        roomId,
        message: textToSend,
        sender: playerName,
      });
    }

    setInputVal('');
  };

  const quickMessages = [
    'Good game! 👏',
    'Well played! ⚡',
    'Nice move! 🎯',
    'Rematch after this? 🔄',
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-sm h-full bg-[#080C14] border-l border-[#1E293B] flex flex-col justify-between p-3.5 select-none shadow-2xl">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-[#1E293B]">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#2F69FF]" />
            <div>
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                In-Game Live Chat
              </h3>
              <p className="text-[10px] text-[#A0AEC0]">With {opponentName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Chat Stream */}
        <div className="flex-1 overflow-y-auto space-y-2.5 my-3 pr-1">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.isMe ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-1 mb-0.5 text-[10px] text-[#6B7280]">
                <span className="font-semibold text-[#A0AEC0]">{m.sender}</span>
                <span>• {m.time}</span>
              </div>
              <div
                className={`max-w-[80%] px-3 py-1.5 rounded-2xl text-xs font-medium break-words ${
                  m.isMe
                    ? 'bg-[#2F69FF] text-white rounded-br-none'
                    : 'bg-[#0E1424] text-white border border-[#1E293B] rounded-bl-none'
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}
        </div>

        {/* Quick Chat Buttons & Input Form */}
        <div className="space-y-2 pt-2 border-t border-[#1E293B]">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {quickMessages.map((msg, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  if (socket) {
                    socket.emit('game:send-chat', {
                      roomId,
                      message: msg,
                      sender: playerName,
                    });
                  }
                }}
                className="whitespace-nowrap px-2 py-1 rounded-lg bg-[#0E1424] border border-[#1E293B] text-[10px] text-[#A0AEC0] hover:text-white hover:border-[#2F69FF] transition-colors"
              >
                {msg}
              </button>
            ))}
          </div>

          <form onSubmit={handleSend} className="flex items-center gap-1.5">
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              placeholder="Type in-game message..."
              className="flex-1 px-3 py-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-white text-xs placeholder-[#6B7280] focus:outline-none focus:border-[#2F69FF]"
            />
            <button
              type="submit"
              className="p-2 rounded-xl bg-[#2F69FF] text-white hover:bg-[#2055E0] transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}
