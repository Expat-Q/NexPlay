import React from 'react';
import toast from 'react-hot-toast';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';

interface EmotesTrayProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectEmote: (emoji: string) => void;
}

export default function EmotesTray({
  isOpen,
  onClose,
  onSelectEmote,
}: EmotesTrayProps) {
  const { isLush } = useTheme();
  if (!isOpen) return null;

  const emotes = ['😀', '😎', '😡', '👑', '👍', '👏', '❤️', '🔥', '🏆', '♟️', '🎲', '⚡'];

  const handleSend = (em: string) => {
    playSound('button');
    onSelectEmote(em);
    toast.success(`Sent emote: ${em}`, { duration: 1500 });
    onClose();
  };

  return (
    <div className={`fixed bottom-14 right-4 z-50 p-3 rounded-3xl border-2 space-y-2 animate-in slide-in-from-bottom-2 duration-150 select-none shadow-2xl ${
      isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1424] border-[#1E293B] text-white'
    }`}>
      <div className={`flex items-center justify-between gap-3 pb-1.5 border-b ${
        isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
      }`}>
        <span className={`text-[10px] font-game uppercase tracking-wider ${
          isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'
        }`}>
          Reaction Emotes
        </span>
        <button 
          onClick={() => {
            playSound('button');
            onClose();
          }} 
          className="w-6 h-6 flex items-center justify-center hover:scale-110 active:scale-90 transition-transform"
        >
          <img src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/red/close.png"} alt="Close" className="w-5 h-5 object-contain filter drop-shadow" />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {emotes.map((em, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(em)}
            className={`w-10 h-10 rounded-2xl flex items-center justify-center text-xl hover:scale-110 active:scale-95 transition-transform ${
              isLush ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0]' : 'bg-[#080C14] hover:bg-[#131C31] border border-[#1E293B]'
            }`}
          >
            {em}
          </button>
        ))}
      </div>
    </div>
  );
}
