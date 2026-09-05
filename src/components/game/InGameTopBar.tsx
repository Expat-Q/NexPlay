import React, { useState } from 'react';
import { Wifi, Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import { audioManager, playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';

interface InGameTopBarProps {
  roomCode: string;
  gameTitle: string;
  isPractice?: boolean;
  isVoiceActive: boolean;
  onToggleVoice: () => void;
  onOpenChat: () => void;
  onOpenEmotes: () => void;
  onOpenSettings: () => void;
  onExitGame: () => void;
  unreadChatCount?: number;
}

export default function InGameTopBar({
  roomCode,
  gameTitle,
  isPractice = false,
  isVoiceActive,
  onToggleVoice,
  onOpenChat,
  onOpenEmotes,
  onOpenSettings,
  onExitGame,
  unreadChatCount = 0,
}: InGameTopBarProps) {
  const { isLush } = useTheme();
  const [hasCopied, setHasCopied] = useState(false);
  const [pingMs] = useState(24);
  const [isMuted, setIsMuted] = useState(!audioManager.isSoundEnabled());

  const handleCopyCode = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (navigator.clipboard) {
      navigator.clipboard.writeText(roomCode);
      setHasCopied(true);
      playSound('button');
      toast.success(`Room Code "${roomCode}" copied! Share with your friend.`, { icon: '📋', duration: 3000 });
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (navigator.clipboard) {
      const inviteUrl = `${window.location.origin}/game/${gameTitle.toLowerCase().split(' ')[0] || 'chess'}/play?matchId=${encodeURIComponent(roomCode)}&side=BLACK`;
      navigator.clipboard.writeText(inviteUrl);
      playSound('button');
      toast.success('Direct Match Link copied!', { icon: '🔗', duration: 3000 });
    }
  };

  const spriteColor = isLush ? 'green' : 'blue';

  return (
    <header className={`w-full h-14 backdrop-blur-xl px-3 py-2 flex items-center justify-between z-30 select-none ${
      isLush 
        ? 'bg-white/95 border-b-2 border-[#BBF7D0] shadow-sm text-[#0F172A]' 
        : 'bg-[#080E1C]/95 border-b border-[#1E293B] text-white'
    }`}>
      
      {/* Left: Exit & Optional Room Code */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (onExitGame) {
              onExitGame();
            } else if (typeof window !== 'undefined') {
              window.location.href = '/';
            }
          }}
          className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all hover:scale-105 active:scale-90 flex-shrink-0 touch-target cursor-pointer relative z-50 touch-manipulation"
          title="Exit Match"
          aria-label="Exit Match"
        >
          <img 
            src={`/assets/cartoon_ui/${spriteColor}/backward.png`} 
            alt="Exit" 
            className="w-full h-full object-contain filter drop-shadow pointer-events-none select-none" 
          />
        </button>

        {!isPractice && roomCode && (
          <div 
            onClick={handleCopyCode}
            title="Click to copy 6-char Room Code"
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border cursor-pointer transition-all active:scale-95 min-w-0 shadow-inner group ${
              isLush 
                ? 'bg-[#F0FDF4] border-[#BBF7D0] hover:border-[#22C55E]' 
                : 'bg-[#0E1626] border-[#1E293B] hover:border-[#38BDF8]'
            }`}
          >
            <span className={`text-[9px] uppercase font-game ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>ROOM:</span>
            <span className={`text-xs font-mono font-bold tracking-wider truncate max-w-[90px] sm:max-w-[120px] ${
              isLush ? 'text-[#0F172A]' : 'text-white'
            }`}>{roomCode}</span>
            {hasCopied ? (
              <img src={`/assets/cartoon_ui/${spriteColor}/check.png`} alt="Copied" className="w-3.5 h-3.5 object-contain flex-shrink-0" />
            ) : (
              <Copy className={`w-3.5 h-3.5 flex-shrink-0 group-hover:scale-110 transition-transform ${isLush ? 'text-[#166534]' : 'text-[#64748B]'}`} />
            )}
          </div>
        )}
      </div>

      {/* Right Controls: 3D Game Sprite Button Tiles */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
        
        {/* Ping Status */}
        <div className={`hidden xs:flex items-center gap-1 px-2.5 py-1 rounded-xl border text-[10px] font-mono font-bold ${
          isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]' : 'bg-[#0E1626] border-[#1E293B] text-[#22C55E]'
        }`}>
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
              toast.success('Sound FX ON', { duration: 800 });
            } else {
              toast('Sound FX MUTED', { icon: '🔇', duration: 800 });
            }
          }}
          className="w-9 h-9 rounded-2xl flex items-center justify-center transition-all hover:scale-105 active:scale-90 flex-shrink-0 touch-target"
          title={isMuted ? 'Unmute Sound' : 'Mute Sound'}
        >
          <img 
            src={`/assets/cartoon_ui/${spriteColor}/volume.png`} 
            alt="Sound" 
            className={`w-full h-full object-contain filter drop-shadow ${isMuted ? 'opacity-40 grayscale' : ''}`}
          />
        </button>

        {/* Voice Chat Button */}
        <button
          onClick={onToggleVoice}
          className="w-9 h-9 rounded-2xl flex items-center justify-center transition-all hover:scale-105 active:scale-90 flex-shrink-0 relative touch-target"
          title={isVoiceActive ? 'Voice Active - Click to manage' : 'Start Voice Chat'}
        >
          <img 
            src={`/assets/cartoon_ui/${spriteColor}/speaker.png`} 
            alt="Voice" 
            className={`w-full h-full object-contain filter drop-shadow ${isVoiceActive ? 'brightness-125' : ''}`}
          />
          {isVoiceActive && (
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-[#22C55E] border-2 border-white rounded-full animate-pulse shadow-sm" />
          )}
        </button>

        {/* Chat Button with Unread Red Notification Badge */}
        <button
          onClick={onOpenChat}
          className="w-9 h-9 rounded-2xl flex items-center justify-center transition-all hover:scale-105 active:scale-90 flex-shrink-0 relative touch-target"
          title="In-Game Chat"
        >
          <img src={`/assets/cartoon_ui/${spriteColor}/mail.png`} alt="Chat" className="w-full h-full object-contain filter drop-shadow" />
          {unreadChatCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-1 bg-[#EF4444] border-2 border-white rounded-full flex items-center justify-center text-[9px] font-black text-white animate-bounce shadow-md">
              {unreadChatCount > 9 ? '9+' : unreadChatCount}
            </span>
          )}
        </button>

        {/* Emotes Button */}
        <button
          onClick={onOpenEmotes}
          className="w-9 h-9 rounded-2xl flex items-center justify-center transition-all hover:scale-105 active:scale-90 flex-shrink-0 touch-target"
          title="Send Emote"
        >
          <img src={`/assets/cartoon_ui/${spriteColor}/star.png`} alt="Emotes" className="w-full h-full object-contain filter drop-shadow" />
        </button>

        {/* Customization & Themes Settings */}
        <button
          onClick={onOpenSettings}
          className="w-9 h-9 rounded-2xl flex items-center justify-center transition-all hover:scale-105 active:scale-90 flex-shrink-0 touch-target"
          title="Game Settings & Themes"
        >
          <img src={`/assets/cartoon_ui/${spriteColor}/settings.png`} alt="Settings" className="w-full h-full object-contain filter drop-shadow" />
        </button>
      </div>

    </header>
  );
}
