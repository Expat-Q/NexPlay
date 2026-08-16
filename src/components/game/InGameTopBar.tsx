import React, { useState } from 'react';
import { 
  ArrowLeft, 
  MessageSquare, 
  Mic, 
  MicOff, 
  Smile, 
  SlidersHorizontal, 
  Wifi, 
  RotateCw,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Settings,
  MoreVertical
} from 'lucide-react';
import toast from 'react-hot-toast';
import { audioManager, playSound } from '@/utils/sound';

interface InGameTopBarProps {
  roomCode: string;
  gameTitle: string;
  isVoiceActive: boolean;
  onToggleVoice: () => void;
  onOpenChat: () => void;
  onOpenEmotes: () => void;
  onOpenSettings: () => void;
  onExitGame: () => void;
}

export default function InGameTopBar({
  roomCode,
  gameTitle,
  isVoiceActive,
  onToggleVoice,
  onOpenChat,
  onOpenEmotes,
  onOpenSettings,
  onExitGame,
}: InGameTopBarProps) {
  const [hasCopied, setHasCopied] = useState(false);
  const [pingMs] = useState(24);
  const [isMuted, setIsMuted] = useState(!audioManager.isSoundEnabled());

  const handleCopyRoom = () => {
    if (navigator.clipboard) {
      const inviteUrl = `${window.location.origin}/game/${gameTitle.toLowerCase().split(' ')[0] || 'chess'}/play?matchId=${encodeURIComponent(roomCode)}&side=BLACK`;
      navigator.clipboard.writeText(inviteUrl);
      setHasCopied(true);
      toast.success('1v1 Match Link copied! Send to opponent on another device.', { icon: '🔗', duration: 3500 });
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  return (
    <div className="w-full h-11 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-3 flex items-center justify-between z-30 select-none">
      
      {/* Left: Exit & Room Info */}
      <div className="flex items-center gap-2.5">
        <button
          onClick={onExitGame}
          className="p-1.5 rounded-lg bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
          title="Exit Match"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div 
          onClick={handleCopyRoom}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0E1424] border border-[#1E293B] cursor-pointer hover:border-[#2F69FF] transition-colors"
        >
          <span className="text-[10px] text-[#A0AEC0] uppercase font-mono">Room:</span>
          <span className="text-xs font-bold font-mono text-white">{roomCode}</span>
          {hasCopied ? (
            <Check className="w-3 h-3 text-[#22C55E]" />
          ) : (
            <Copy className="w-3 h-3 text-[#6B7280]" />
          )}
        </div>

        <span className="hidden sm:inline-block text-xs font-bold text-[#40A2FF] bg-[#2F69FF]/15 px-2.5 py-0.5 rounded-md border border-[#2F69FF]/30">
          {gameTitle} (LANDSCAPE)
        </span>
      </div>

      {/* Center/Right: Voice, Ping & Controls */}
      <div className="flex items-center gap-2">
        
        {/* Ping Status */}
        <div className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0E1424] border border-[#1E293B] text-[10px] font-mono text-[#22C55E]">
          <Wifi className="w-3 h-3" />
          <span>{pingMs}ms</span>
        </div>

        {/* Sound FX Toggle Button */}
        <button
          onClick={() => {
            const next = audioManager.toggleSound();
            setIsMuted(!next);
            if (next) {
              playSound('button');
              toast.success('Sound Effects ON', { duration: 1500 });
            } else {
              toast('Sound Effects MUTED', { icon: '🔇', duration: 1500 });
            }
          }}
          className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 transition-all ${
            !isMuted
              ? 'bg-[#0E1424] border-[#1E293B] text-[#40A2FF] hover:text-white'
              : 'bg-[#0E1424] border-[#EF4444]/40 text-[#EF4444]'
          }`}
          title={isMuted ? 'Unmute Sound FX' : 'Mute Sound FX'}
        >
          {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>

        {/* Voice Chat Quick Button */}
        <button
          onClick={onToggleVoice}
          className={`p-1.5 rounded-lg border text-xs flex items-center gap-1 transition-all ${
            isVoiceActive
              ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
              : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0] hover:text-white'
          }`}
          title="Voice Chat"
        >
          {isVoiceActive ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
          <span className="hidden md:inline text-[10px] font-bold">
            {isVoiceActive ? 'Voice ON' : 'Voice'}
          </span>
        </button>

        {/* Chat Button */}
        <button
          onClick={onOpenChat}
          className="p-1.5 rounded-lg bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
          title="In-Game Chat"
        >
          <MessageSquare className="w-3.5 h-3.5" />
        </button>

        {/* Emotes Button */}
        <button
          onClick={onOpenEmotes}
          className="p-1.5 rounded-lg bg-[#0E1424] border border-[#1E293B] text-[#FACC15] hover:text-white transition-colors"
          title="Send Emote"
        >
          <Smile className="w-3.5 h-3.5" />
        </button>

        {/* Customization & Settings */}
        <button
          onClick={onOpenSettings}
          className="p-1.5 rounded-lg bg-[#2F69FF] text-white hover:bg-[#2557D6] transition-colors flex items-center gap-1 shadow-sm"
          title="Game Settings & Themes"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span className="hidden sm:inline text-[10px] font-bold">Custom</span>
        </button>
      </div>

    </div>
  );
}
