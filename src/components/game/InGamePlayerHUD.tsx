import React from 'react';
import { Crown, Clock, Flame, Shield, Volume2 } from 'lucide-react';
import { useTheme } from '@/providers/ThemeProvider';

interface PlayerInfo {
  username: string;
  handle?: string;
  rating: number | string;
  avatar: string;
  timeSecs: number;
  isTurn: boolean;
  colorRing?: string;
  badge?: string;
  isSpeaking?: boolean;
}

interface InGamePlayerHUDProps {
  mode: '1v1' | '4p';
  opponent: PlayerInfo;
  player: PlayerInfo;
  extraPlayers?: PlayerInfo[];
}

export default function InGamePlayerHUD({
  mode,
  opponent,
  player,
  extraPlayers = [],
}: InGamePlayerHUDProps) {
  const { isLush } = useTheme();
  
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${mins < 10 ? `0${mins}` : mins}:${remSecs < 10 ? `0${remSecs}` : remSecs}`;
  };

  // 1v1 Mode HUD (Chess & Checkers)
  if (mode === '1v1') {
    return (
      <div className={`w-36 sm:w-44 md:w-50 h-full flex flex-col justify-between p-2 sm:p-3 backdrop-blur-xl border-r select-none flex-shrink-0 ${
        isLush 
          ? 'bg-white/95 border-r-2 border-[#BBF7D0] shadow-sm text-[#0F172A]' 
          : 'bg-[#080E1C]/95 border-[#1E293B] text-white'
      }`}>
        
        {/* Top: Opponent Card */}
        <div className={`p-2.5 sm:p-3 rounded-2xl border-2 transition-all ${
          opponent.isTurn 
            ? isLush
              ? 'bg-[#DCFCE7] border-[#22C55E] shadow-[0_0_16px_rgba(34,197,94,0.3)] scale-[1.02]'
              : 'bg-gradient-to-b from-[#2563EB]/25 to-[#0E1626] border-[#38BDF8] shadow-[0_0_16px_rgba(56,189,248,0.4)] scale-[1.02]' 
            : isLush
              ? 'bg-white border-[#BBF7D0] shadow-sm'
              : 'bg-[#0E1626] border-[#1E293B] opacity-85'
        }`}>
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="relative w-9 h-9 sm:w-11 sm:h-11 rounded-xl overflow-hidden bg-black/10 border-2 border-black/10 flex-shrink-0 shadow-inner">
              <img src={opponent.avatar} alt={opponent.username} className="w-full h-full object-cover" />
              {opponent.isTurn && (
                <div className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] animate-ping" />
              )}
            </div>
            
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <h4 className={`text-xs font-game truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{opponent.username}</h4>
                {opponent.isSpeaking && (
                  <Volume2 className="w-3 h-3 text-[#22C55E] animate-pulse flex-shrink-0" />
                )}
              </div>
              <span className={`text-[10px] font-mono font-bold block truncate ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                {opponent.rating.toString().includes('ELO') || opponent.rating.toString().includes('Elo') ? opponent.rating : `${opponent.rating} ELO`}
              </span>
            </div>
          </div>

          {/* Opponent Live Clock */}
          <div className={`mt-2 py-1 px-2 rounded-xl text-center font-mono text-xs sm:text-sm font-black border flex items-center justify-center gap-1.5 ${
            opponent.isTurn
              ? isLush ? 'bg-[#22C55E] border-[#15803D] text-white shadow-sm' : 'bg-[#2563EB]/25 border-[#38BDF8]/60 text-white shadow-[0_0_10px_rgba(56,189,248,0.3)]'
              : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#080E1C] border-[#1E293B] text-[#64748B]'
          }`}>
            <Clock className="w-3.5 h-3.5" />
            <span>{formatTime(opponent.timeSecs)}</span>
          </div>
        </div>

        {/* Center: 3D VS Separator */}
        <div className="my-auto py-1 text-center flex items-center justify-center">
          <div className="w-9 h-9 sm:w-11 sm:h-11 flex items-center justify-center">
            <img
              src="/assets/splash/vs.png"
              alt="VS"
              className="w-full h-full object-contain filter drop-shadow-[0_0_12px_rgba(250,204,21,0.5)] scale-110"
            />
          </div>
        </div>

        {/* Bottom: Player Card (You) */}
        <div className={`p-2.5 sm:p-3 rounded-2xl border-2 transition-all ${
          player.isTurn 
            ? isLush
              ? 'bg-[#DCFCE7] border-[#22C55E] shadow-[0_0_16px_rgba(34,197,94,0.3)] scale-[1.02]'
              : 'bg-gradient-to-b from-[#15803D]/25 to-[#0E1626] border-[#22C55E] shadow-[0_0_16px_rgba(34,197,94,0.4)] scale-[1.02]' 
            : isLush
              ? 'bg-white border-[#BBF7D0] shadow-sm'
              : 'bg-[#0E1626] border-[#1E293B] opacity-85'
        }`}>
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div className="relative w-9 h-9 sm:w-11 sm:h-11 rounded-xl overflow-hidden bg-black/10 border-2 border-[#22C55E] flex-shrink-0 shadow-inner">
              <img src={player.avatar} alt={player.username} className="w-full h-full object-cover" />
              {player.isTurn && (
                <div className="absolute top-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] animate-ping" />
              )}
            </div>
            
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <h4 className={`text-xs font-game truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{player.username}</h4>
                <span className="text-[8px] font-game text-[#22C55E] bg-[#22C55E]/15 border border-[#22C55E]/30 px-1 rounded">
                  YOU
                </span>
              </div>
              <span className={`text-[10px] font-mono font-bold block truncate ${isLush ? 'text-[#166534]' : 'text-[#22C55E]'}`}>
                {player.rating.toString().includes('ELO') || player.rating.toString().includes('Elo') ? player.rating : `${player.rating} ELO`}
              </span>
            </div>
          </div>

          {/* Player Live Clock */}
          <div className={`mt-2 py-1 px-2 rounded-xl text-center font-mono text-xs sm:text-sm font-black border flex items-center justify-center gap-1.5 ${
            player.isTurn
              ? isLush ? 'bg-[#22C55E] border-[#15803D] text-white shadow-sm' : 'bg-[#22C55E]/20 border-[#22C55E]/60 text-white shadow-[0_0_10px_rgba(34,197,94,0.3)]'
              : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#080E1C] border-[#1E293B] text-[#64748B]'
          }`}>
            <Clock className="w-3.5 h-3.5" />
            <span>{formatTime(player.timeSecs)}</span>
          </div>
        </div>

      </div>
    );
  }

  // 4-Player Mode HUD (Ludo)
  const allPlayers = [opponent, ...extraPlayers, player];

  return (
    <div className={`w-36 sm:w-44 md:w-50 h-full flex flex-col justify-between p-2 sm:p-2.5 backdrop-blur-xl border-r select-none space-y-1.5 flex-shrink-0 ${
      isLush ? 'bg-white/95 border-r-2 border-[#BBF7D0] text-[#0F172A]' : 'bg-[#080E1C]/95 border-[#1E293B] text-white'
    }`}>
      {allPlayers.map((p, idx) => {
        const isMe = p.username.toLowerCase().includes('you');
        const colorBorder = idx === 0 ? 'border-[#EF4444]' : idx === 1 ? 'border-[#22C55E]' : idx === 2 ? 'border-[#FACC15]' : 'border-[#2F69FF]';
        const colorBg = idx === 0 ? 'bg-[#EF4444]/15' : idx === 1 ? 'bg-[#22C55E]/15' : idx === 2 ? 'bg-[#FACC15]/15' : 'bg-[#2F69FF]/15';

        return (
          <div
            key={idx}
            className={`p-2 rounded-2xl border-2 flex items-center justify-between gap-1.5 transition-all ${
              p.isTurn 
                ? isLush
                  ? 'bg-[#DCFCE7] border-[#22C55E] shadow-[0_0_14px_rgba(34,197,94,0.3)] scale-[1.02]'
                  : 'bg-gradient-to-b from-[#2563EB]/25 to-[#0E1626] border-white shadow-[0_0_14px_rgba(255,255,255,0.4)] scale-[1.02]' 
                : isLush
                  ? 'bg-white border-[#BBF7D0]'
                  : 'bg-[#0E1626] border-[#1E293B]'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className={`relative w-7 h-7 sm:w-9 sm:h-9 rounded-xl overflow-hidden border-2 ${colorBorder} flex-shrink-0 shadow-inner`}>
                <img src={p.avatar} alt={p.username} className="w-full h-full object-cover" />
              </div>

              <div className="min-w-0">
                <h4 className={`text-[11px] font-game truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  {p.username} {isMe && '(You)'}
                </h4>
                <span className={`text-[9px] font-mono block ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                  {p.rating}
                </span>
              </div>
            </div>

            <div className={`w-3 h-3 rounded-full ${colorBg} border-2 ${colorBorder} flex-shrink-0 ${p.isTurn ? 'animate-ping' : ''}`} />
          </div>
        );
      })}
    </div>
  );
}
