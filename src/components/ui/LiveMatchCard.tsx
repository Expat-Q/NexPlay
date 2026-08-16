import React from 'react';
import Link from 'next/link';
import { Flame, Eye, Swords } from 'lucide-react';
import { getAvatarSvg } from '@/utils/avatarSvg';

export interface LiveMatchProps {
  id: string;
  game: string;
  player1: { name: string; avatar?: string; score: number };
  player2: { name: string; avatar?: string; score: number };
  spectatorsCount?: number;
  timeRemaining?: string;
}

export default function LiveMatchCard({
  id,
  game,
  player1,
  player2,
  spectatorsCount = 24,
  timeRemaining = '04:12',
}: LiveMatchProps) {
  return (
    <div className="relative overflow-hidden p-4 rounded-2xl bg-cyber-surface border border-purple-500/30 hover:border-purple-400/60 transition-all duration-300 shadow-cyber-card group">
      
      {/* Header with Live Tag and Spectators */}
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-500/20 border border-red-500/40 text-red-400 font-extrabold text-[10px] uppercase tracking-wider animate-pulse">
            <Flame className="w-3 h-3" /> LIVE
          </span>
          <span className="text-[11px] font-bold text-purple-300 px-2 py-0.5 rounded-lg bg-purple-950/60 border border-purple-500/20 uppercase tracking-wider">
            {game}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-xs text-gray-400 font-medium">
          <Eye className="w-3.5 h-3.5 text-cyan-400" />
          <span>{spectatorsCount} Watching</span>
        </div>
      </div>

      {/* 1v1 Scoreboard Center Area */}
      <div className="flex items-center justify-between py-2 px-3 rounded-xl bg-black/40 border border-white/5 mb-3.5">
        
        {/* Player 1 */}
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="w-9 h-9 rounded-full overflow-hidden border border-cyan-500/50 flex-shrink-0 bg-black">
            <img
              src={player1.avatar || getAvatarSvg(player1.name)}
              alt={player1.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="truncate">
            <h5 className="font-extrabold text-xs text-white truncate">{player1.name}</h5>
            <span className="text-[10px] text-cyan-400 font-bold uppercase">Player 1</span>
          </div>
        </div>

        {/* Live Score Display */}
        <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-purple-950/80 border border-purple-500/40 shadow-neon-purple flex-shrink-0 mx-2">
          <span className="text-base font-black text-white">{player1.score}</span>
          <span className="text-xs font-bold text-purple-400">-</span>
          <span className="text-base font-black text-white">{player2.score}</span>
        </div>

        {/* Player 2 */}
        <div className="flex items-center gap-2.5 flex-1 min-w-0 justify-end text-right">
          <div className="truncate">
            <h5 className="font-extrabold text-xs text-white truncate">{player2.name}</h5>
            <span className="text-[10px] text-pink-400 font-bold uppercase">Player 2</span>
          </div>
          <div className="w-9 h-9 rounded-full overflow-hidden border border-pink-500/50 flex-shrink-0 bg-black">
            <img
              src={player2.avatar || getAvatarSvg(player2.name)}
              alt={player2.name}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-1">
        <span className="text-[11px] font-bold text-gray-400 flex items-center gap-1">
          ⏳ {timeRemaining} remaining
        </span>

        <Link
          href={`/game/${game.toLowerCase()}?battleId=${id}&mode=spectate`}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-extrabold text-xs tracking-wider uppercase hover:from-purple-500 hover:to-indigo-500 shadow-neon-purple transition-all duration-200 active:scale-95"
        >
          <Swords className="w-3.5 h-3.5" /> Watch Arena
        </Link>
      </div>

    </div>
  );
}
