import React, { useState, useEffect } from 'react';
import { Mic, MicOff, Volume2, VolumeX, PhoneOff, Radio } from 'lucide-react';
import toast from 'react-hot-toast';
import { useWebRTCVoice } from '@/hooks/useWebRTCVoice';
import { useTheme } from '@/providers/ThemeProvider';

interface VoiceChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomCode: string;
  opponentName: string;
  voiceControls?: ReturnType<typeof useWebRTCVoice>;
}

export default function VoiceChatModal({
  isOpen,
  onClose,
  roomCode,
  opponentName,
  voiceControls,
}: VoiceChatModalProps) {
  const { isLush } = useTheme();
  const [callDuration, setCallDuration] = useState(0);

  const fallbackHook = useWebRTCVoice({
    roomId: roomCode,
    enabled: isOpen && !voiceControls,
  });

  const {
    isConnected,
    isMuted,
    isDeafened,
    isSpeakingLocal,
    isSpeakingRemote,
    connectionState,
    toggleMute,
    toggleDeafen,
    disconnect,
  } = voiceControls || fallbackHook;

  useEffect(() => {
    if (!isOpen) {
      setCallDuration(0);
      return;
    }
    const interval = setInterval(() => {
      setCallDuration((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isOpen]);

  if (!isOpen) return null;

  const formatDuration = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins < 10 ? `0${mins}` : mins}:${rem < 10 ? `0${rem}` : rem}`;
  };

  const handleDisconnect = () => {
    disconnect();
    toast.success('Voice chat disconnected');
    onClose();
  };

  return (
    <div className="fixed top-14 left-1/2 -translate-x-1/2 z-40 select-none animate-in slide-in-from-top-2 duration-200">
      <div className={`rounded-2xl backdrop-blur-md p-2 sm:px-3 flex items-center gap-2 sm:gap-3 ${
        isLush 
          ? 'bg-white/95 border-2 border-[#BBF7D0] shadow-[0_8px_30px_rgba(20,83,45,0.2)] text-[#0F172A]' 
          : 'bg-[#080C14]/95 border border-[#2F69FF]/50 shadow-[0_4px_25px_rgba(0,0,0,0.7),0_0_15px_rgba(47,105,255,0.25)] text-white'
      }`}>
        
        {/* Status Indicator */}
        <div className="flex items-center gap-1.5">
          <span className={`w-2.5 h-2.5 rounded-full ${
            isConnected
              ? 'bg-[#22C55E] animate-pulse shadow-[0_0_8px_#22C55E]'
              : connectionState === 'connecting'
              ? 'bg-[#EAB308] animate-ping'
              : 'bg-[#64748B]'
          }`} />
          <div className="hidden xs:flex flex-col text-left">
            <span className={`text-[10px] font-game uppercase tracking-wider leading-none ${
              isLush ? 'text-[#166534]' : 'text-[#40A2FF]'
            }`}>
              {isConnected ? 'Live Voice' : 'Connecting...'}
            </span>
            <span className={`text-[9px] font-mono leading-none mt-0.5 ${
              isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
            }`}>
              {formatDuration(callDuration)}
            </span>
          </div>
        </div>

        {/* Speaking Status Pill */}
        <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[10px] ${
          isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
        }`}>
          {isSpeakingRemote ? (
            <span className={`font-bold flex items-center gap-1 animate-pulse ${
              isLush ? 'text-[#0284C7]' : 'text-[#38BDF8]'
            }`}>
              <Radio className="w-3 h-3" />
              @{opponentName} speaking
            </span>
          ) : isSpeakingLocal && !isMuted ? (
            <span className="text-[#22C55E] font-bold flex items-center gap-1">
              <Radio className="w-3 h-3 text-[#22C55E]" />
              You speaking
            </span>
          ) : (
            <span className={`font-medium ${isLush ? 'text-[#64748B]' : 'text-[#64748B]'}`}>
              {isMuted ? 'Muted' : 'Listening...'}
            </span>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1">
          {/* Mute Toggle */}
          <button
            onClick={toggleMute}
            className={`p-1.5 rounded-xl border transition-all ${
              isMuted
                ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]'
                : isLush
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D] hover:bg-[#DCFCE7]'
                : 'bg-[#0E1424] border-[#1E293B] text-white hover:bg-[#131C31]'
            }`}
            title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
          >
            {isMuted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          </button>

          {/* Deafen Toggle */}
          <button
            onClick={toggleDeafen}
            className={`p-1.5 rounded-xl border transition-all ${
              isDeafened
                ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]'
                : isLush
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D] hover:bg-[#DCFCE7]'
                : 'bg-[#0E1424] border-[#1E293B] text-white hover:bg-[#131C31]'
            }`}
            title={isDeafened ? 'Undeafen Audio' : 'Deafen Audio'}
          >
            {isDeafened ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>

          {/* Disconnect */}
          <button
            onClick={handleDisconnect}
            className="p-1.5 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white transition-all shadow-md ml-0.5"
            title="End Voice Call"
          >
            <PhoneOff className="w-3.5 h-3.5" />
          </button>
        </div>

      </div>
    </div>
  );
}
