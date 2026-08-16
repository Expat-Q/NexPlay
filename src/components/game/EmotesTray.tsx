import React from 'react';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';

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
  if (!isOpen) return null;

  const emotes = ['😀', '😎', '😡', '👑', '👍', '👏', '❤️', '🔥', '🏆', '♟️', '🎲', '⚡'];

  const handleSend = (em: string) => {
    onSelectEmote(em);
    toast.success(`Sent emote: ${em}`, { duration: 1500 });
    onClose();
  };

  return (
    <div className="fixed bottom-14 right-4 z-50 p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] shadow-2xl space-y-2 animate-in slide-in-from-bottom-2 duration-150 select-none">
      <div className="flex items-center justify-between gap-3 border-b border-[#1E293B] pb-1.5">
        <span className="text-[10px] font-bold text-[#A0AEC0] uppercase tracking-wider">
          Quick Reaction Emotes
        </span>
        <button onClick={onClose} className="p-0.5 text-[#A0AEC0] hover:text-white">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {emotes.map((em, idx) => (
          <button
            key={idx}
            onClick={() => handleSend(em)}
            className="w-10 h-10 rounded-xl bg-[#080C14] hover:bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-xl hover:scale-110 active:scale-95 transition-transform"
          >
            {em}
          </button>
        ))}
      </div>
    </div>
  );
}
