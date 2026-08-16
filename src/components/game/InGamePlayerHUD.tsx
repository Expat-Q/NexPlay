import React from 'react';
import { Crown, Clock, Flame, Shield, Volume2 } from 'lucide-react';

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
  
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${mins < 10 ? `0${mins}` : mins}:${remSecs < 10 ? `0${remSecs}` : remSecs}`;
  };

  // 1v1 Mode HUD (Chess & Checkers)
  if (mode === '1v1') {
    return (
      <div className="w-32 sm:w-40 md:w-48 h-full flex flex-col justify-between p-1.5 sm:p-2.5 bg-[#0E1424]/90 backdrop-blur-md border-r border-[#1E293B] select-none flex-shrink-0">
        
        {/* Top: Opponent Card */}
        <div className={`p-2 sm:p-3 rounded-xl sm:rounded-2xl border transition-all ${
          opponent.isTurn 
            ? 'bg-[#131C31] border-[#2F69FF] ring-1 ring-[#2F69FF] shadow-[0_0_15px_rgba(47,105,255,0.25)]' 
            : 'bg-[#080C14] border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <div className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl overflow-hidden bg-[#080C14] border border-[#1E293B] flex-shrink-0">
              <img src={opponent.avatar} alt={opponent.username} className="w-full h-full object-cover" />
              {opponent.isTurn && (
                <div className="absolute top-0 right-0 w-2 h-2 rounded-full bg-[#2F69FF] animate-ping" />
              )}
            </div>
            
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <h4 className="text-[10px] sm:text-xs font-bold text-white truncate">{opponent.username}</h4>
                {opponent.isSpeaking && (
                  <Volume2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#22C55E] animate-pulse" />
                )}
              </div>
              <span className="text-[9px] sm:text-[10px] text-[#A0AEC0] font-mono block truncate">
                {opponent.rating} Elo
              </span>
            </div>
          </div>

          {/* Opponent Live Clock */}
          <div className={`mt-1.5 sm:mt-2.5 py-1 px-1.5 sm:px-2 rounded-lg sm:rounded-xl text-center font-mono text-xs sm:text-sm font-black border flex items-center justify-center gap-1 sm:gap-1.5 ${
            opponent.isTurn
              ? 'bg-[#2F69FF]/20 border-[#2F69FF]/50 text-white shadow-sm'
              : 'bg-[#0E1424] border-[#1E293B] text-[#6B7280]'
          }`}>
            <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>{formatTime(opponent.timeSecs)}</span>
          </div>
        </div>

        {/* Center: Glowing VS Separator */}
        <div className="my-auto py-0.5 text-center">
          <span className="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#080C14] border border-[#1E293B] text-[9px] sm:text-[10px] font-black text-[#A0AEC0] shadow-sm">
            VS
          </span>
        </div>

        {/* Bottom: Player Card (You) */}
        <div className={`p-2 sm:p-3 rounded-xl sm:rounded-2xl border transition-all ${
          player.isTurn 
            ? 'bg-[#131C31] border-[#22C55E] ring-1 ring-[#22C55E] shadow-[0_0_15px_rgba(34,197,94,0.25)]' 
            : 'bg-[#080C14] border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <div className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl overflow-hidden bg-[#080C14] border border-[#22C55E] flex-shrink-0">
              <img src={player.avatar} alt={player.username} className="w-full h-full object-cover" />
              {player.isTurn && (
                <div className="absolute top-0 right-0 w-2 h-2 rounded-full bg-[#22C55E] animate-ping" />
              )}
            </div>
            
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <h4 className="text-[10px] sm:text-xs font-bold text-white truncate">{player.username}</h4>
                <span className="text-[8px] sm:text-[9px] font-bold text-[#22C55E] bg-[#22C55E]/15 px-1 rounded">
                  YOU
                </span>
              </div>
              <span className="text-[9px] sm:text-[10px] text-[#A0AEC0] font-mono block truncate">
                {player.rating} Elo
              </span>
            </div>
          </div>

          {/* Player Live Clock */}
          <div className={`mt-1.5 sm:mt-2.5 py-1 px-1.5 sm:px-2 rounded-lg sm:rounded-xl text-center font-mono text-xs sm:text-sm font-black border flex items-center justify-center gap-1 sm:gap-1.5 ${
            player.isTurn
              ? 'bg-[#22C55E]/20 border-[#22C55E]/50 text-white shadow-sm'
              : 'bg-[#0E1424] border-[#1E293B] text-[#6B7280]'
          }`}>
            <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>{formatTime(player.timeSecs)}</span>
          </div>
        </div>

      </div>
    );
  }

  // 4-Player Mode HUD (Ludo)
  const allPlayers = [opponent, ...extraPlayers, player];

  return (
    <div className="w-32 sm:w-40 md:w-48 h-full flex flex-col justify-between p-1.5 sm:p-2 bg-[#0E1424]/90 backdrop-blur-md border-r border-[#1E293B] select-none space-y-1 flex-shrink-0">
      {allPlayers.map((p, idx) => {
        const isMe = p.username.toLowerCase().includes('you');
        const colorBorder = idx === 0 ? 'border-[#EF4444]' : idx === 1 ? 'border-[#22C55E]' : idx === 2 ? 'border-[#FACC15]' : 'border-[#2F69FF]';
        const colorBg = idx === 0 ? 'bg-[#EF4444]/15' : idx === 1 ? 'bg-[#22C55E]/15' : idx === 2 ? 'bg-[#FACC15]/15' : 'bg-[#2F69FF]/15';

        return (
          <div
            key={idx}
            className={`p-1.5 sm:p-2 rounded-lg sm:rounded-xl border flex items-center justify-between gap-1 transition-all ${
              p.isTurn 
                ? 'bg-[#131C31] border-white shadow-md ring-1 ring-white/50' 
                : 'bg-[#080C14] border-[#1E293B]'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <div className={`relative w-6 h-6 sm:w-8 sm:h-8 rounded-lg overflow-hidden border-2 ${colorBorder} flex-shrink-0`}>
                <img src={p.avatar} alt={p.username} className="w-full h-full object-cover" />
              </div>

              <div className="min-w-0">
                <h4 className="text-[10px] sm:text-[11px] font-bold text-white truncate">
                  {p.username} {isMe && '(You)'}
                </h4>
                <span className="text-[8px] sm:text-[9px] text-[#A0AEC0] font-mono block">
                  {p.rating}
                </span>
              </div>
            </div>

            <div className={`w-2.5 h-2.5 rounded-full ${colorBg} border ${colorBorder} flex-shrink-0 ${p.isTurn ? 'animate-ping' : ''}`} />
          </div>
        );
      })}
    </div>
  );
}
