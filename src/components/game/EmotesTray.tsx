import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';
import { Sparkles, Smile, Flame } from 'lucide-react';

interface EmotesTrayProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectEmote: (emojiOrNftUrl: string) => void;
}

export const NFT_EMOTES = [
  { id: 'pudgy-wave', name: 'Pudgy Hype', image: '/images/nfts/lil_pudgy.png', tag: 'PUDGY' },
  { id: 'fella-cool', name: 'Based Cool', image: '/images/nfts/based_fella.png', tag: 'BASED' },
  { id: 'mfer-chill', name: 'mfer Chill', image: '/images/nfts/mfer.png', tag: 'MFER' },
  { id: 'starlight-glow', name: 'Starlight Glow', image: '/images/nfts/starlight.png', tag: 'STARLIGHT' },
  { id: 'punk-laser', name: 'Punk Focus', image: '/images/nfts/cryptopunk.png', tag: 'PUNK' },
  { id: 'argonaut-vibe', name: 'Argonaut Vibe', image: '/images/nfts/argonaut.svg', tag: 'ARGONAUT' },
  { id: 'blokyz-box', name: 'Blokyz Power', image: '/images/nfts/blokyz.png', tag: 'BLOKYZ' },
  { id: 'pudgy-king', name: 'King Pudgy', image: '/images/nfts/pudgy_penguin.png', tag: 'KING' },
];

export const CLASSIC_EMOTES = ['👑', '🔥', '⚡', '🏆', '💎', '🎯', '🚀', '🤝', '😎', '💀', '😱', '👏'];

export default function EmotesTray({
  isOpen,
  onClose,
  onSelectEmote,
}: EmotesTrayProps) {
  const { isLush } = useTheme();
  const [tab, setTab] = useState<'nft' | 'classic'>('nft');

  if (!isOpen) return null;

  const handleSend = (emoteValue: string) => {
    playSound('button');
    onSelectEmote(emoteValue);
    toast.success('Reaction sent to match!', { duration: 1200 });
    onClose();
  };

  return (
    <div className={`fixed bottom-14 right-4 z-50 p-3.5 rounded-3xl border-2 space-y-2.5 animate-in slide-in-from-bottom-2 duration-150 select-none shadow-2xl max-w-xs ${
      isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1626] border-[#1E293B] text-white'
    }`}>
      {/* Header */}
      <div className={`flex items-center justify-between gap-3 pb-2 border-b ${
        isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
      }`}>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setTab('nft')}
            className={`px-2.5 py-1 rounded-xl text-[10px] font-game uppercase tracking-wider transition-all flex items-center gap-1 ${
              tab === 'nft'
                ? isLush ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-gradient-to-r from-[#2563EB] to-[#00E5FF] text-white shadow-sm'
                : isLush ? 'text-[#475569] hover:bg-[#F0FDF4]' : 'text-[#94A3B8] hover:bg-[#1E293B]'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>NFT Stickers</span>
          </button>
          <button
            onClick={() => setTab('classic')}
            className={`px-2.5 py-1 rounded-xl text-[10px] font-game uppercase tracking-wider transition-all flex items-center gap-1 ${
              tab === 'classic'
                ? isLush ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-gradient-to-r from-[#2563EB] to-[#00E5FF] text-white shadow-sm'
                : isLush ? 'text-[#475569] hover:bg-[#F0FDF4]' : 'text-[#94A3B8] hover:bg-[#1E293B]'
            }`}
          >
            <Smile className="w-3 h-3" />
            <span>Emojis</span>
          </button>
        </div>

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

      {/* NFT Stickers Grid */}
      {tab === 'nft' ? (
        <div className="grid grid-cols-4 gap-2">
          {NFT_EMOTES.map((nft) => (
            <button
              key={nft.id}
              onClick={() => handleSend(nft.image)}
              className={`p-1.5 rounded-2xl flex flex-col items-center justify-center hover:scale-110 active:scale-95 transition-all border group ${
                isLush ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border-[#BBF7D0]' : 'bg-[#080C14] hover:bg-[#131C31] border-[#1E293B] hover:border-[#38BDF8]'
              }`}
            >
              <div className="w-10 h-10 rounded-xl overflow-hidden bg-black/20 border border-white/10 mb-1">
                <img src={nft.image} alt={nft.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
              </div>
              <span className="text-[8px] font-game text-[#38BDF8] truncate max-w-[48px]">{nft.tag}</span>
            </button>
          ))}
        </div>
      ) : (
        /* Classic Reaction Emojis */
        <div className="grid grid-cols-4 gap-2">
          {CLASSIC_EMOTES.map((em, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(em)}
              className={`w-11 h-11 rounded-2xl flex items-center justify-center text-xl hover:scale-110 active:scale-95 transition-transform ${
                isLush ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] border border-[#BBF7D0]' : 'bg-[#080C14] hover:bg-[#131C31] border border-[#1E293B]'
              }`}
            >
              {em}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
