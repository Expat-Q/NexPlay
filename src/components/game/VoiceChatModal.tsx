import React, { useState, useEffect } from 'react';
import { Mic, MicOff, Volume2, VolumeX, PhoneOff, X, Radio, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { useWebRTCVoice } from '@/hooks/useWebRTCVoice';

interface VoiceChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomCode: string;
  opponentName: string;
}

export default function VoiceChatModal({
  isOpen,
  onClose,
  roomCode,
  opponentName,
}: VoiceChatModalProps) {
  const [callDuration, setCallDuration] = useState(0);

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
  } = useWebRTCVoice({
    roomId: roomCode,
    enabled: isOpen,
  });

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150 select-none">
      <div className="w-full max-w-sm rounded-3xl bg-[#080C14] border border-[#1E293B] p-5 space-y-4 shadow-2xl text-center">
        
        {/* Top Status */}
        <div className="flex items-center justify-between">
          <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] font-bold ${
            isConnected
              ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
              : connectionState === 'connecting'
              ? 'bg-[#EAB308]/15 border-[#EAB308]/40 text-[#EAB308]'
              : 'bg-[#64748B]/15 border-[#64748B]/40 text-[#94A3B8]'
          }`}>
            <Radio className={`w-3 h-3 ${isConnected ? 'animate-pulse' : ''}`} />
            {isConnected ? 'Voice Connected (P2P)' : connectionState === 'connecting' ? 'Connecting WebRTC...' : 'Audio Ready'}
          </div>
          <span className="text-xs font-mono font-bold text-[#A0AEC0]">{formatDuration(callDuration)}</span>
        </div>

        {/* Avatars Waveform Strip */}
        <div className="grid grid-cols-2 gap-3 py-2">
          
          {/* Opponent Card */}
          <div className={`p-3 rounded-2xl bg-[#0E1424] border transition-all space-y-2 text-center ${
            isSpeakingRemote ? 'border-[#2F69FF] shadow-[0_0_15px_rgba(47,105,255,0.3)]' : 'border-[#1E293B]'
          }`}>
            <div className="relative w-12 h-12 mx-auto rounded-full overflow-hidden bg-[#080C14] border-2 border-[#2F69FF]">
              <img src="/images/chess-3d.png" alt={opponentName} className="w-full h-full object-cover" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white truncate">@{opponentName}</h4>
              <span className={`text-[9px] font-medium ${isSpeakingRemote ? 'text-[#38BDF8]' : 'text-[#64748B]'}`}>
                {isSpeakingRemote ? 'Speaking...' : 'Listening'}
              </span>
            </div>
          </div>

          {/* You Card */}
          <div className={`p-3 rounded-2xl bg-[#0E1424] border transition-all space-y-2 text-center ${
            isSpeakingLocal && !isMuted ? 'border-[#22C55E] shadow-[0_0_15px_rgba(34,197,94,0.3)]' : 'border-[#1E293B]'
          }`}>
            <div className={`relative w-12 h-12 mx-auto rounded-full overflow-hidden bg-[#080C14] border-2 ${
              isMuted ? 'border-[#EF4444]' : 'border-[#22C55E]'
            }`}>
              <img src="/images/chess-3d.png" alt="You" className="w-full h-full object-cover" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white">You</h4>
              <span className={`text-[9px] font-medium ${
                isMuted ? 'text-[#EF4444]' : isSpeakingLocal ? 'text-[#22C55E]' : 'text-[#64748B]'
              }`}>
                {isMuted ? 'Muted' : isSpeakingLocal ? 'Speaking...' : 'Mic Active'}
              </span>
            </div>
          </div>

        </div>

        {/* Audio Controls */}
        <div className="flex items-center justify-center gap-3 pt-2 border-t border-[#1E293B]">
          <button
            onClick={toggleMute}
            className={`p-3 rounded-2xl border transition-colors ${
              isMuted
                ? 'bg-[#EF4444]/20 border-[#EF4444]/50 text-[#EF4444]'
                : 'bg-[#0E1424] border-[#1E293B] text-white hover:bg-[#131C31]'
            }`}
            title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <button
            onClick={toggleDeafen}
            className={`p-3 rounded-2xl border transition-colors ${
              isDeafened
                ? 'bg-[#EF4444]/20 border-[#EF4444]/50 text-[#EF4444]'
                : 'bg-[#0E1424] border-[#1E293B] text-white hover:bg-[#131C31]'
            }`}
            title={isDeafened ? 'Undeafen Audio' : 'Deafen Audio'}
          >
            {isDeafened ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            onClick={handleDisconnect}
            className="p-3 rounded-2xl bg-[#EF4444] text-white hover:bg-[#DC2626] transition-colors shadow-lg"
            title="Disconnect Call"
          >
            <PhoneOff className="w-5 h-5" />
          </button>
        </div>

      </div>
    </div>
  );
}

