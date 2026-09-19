import React from 'react';
import { Crown, Sparkles, Trophy } from 'lucide-react';
import { getAvatarSvg } from '@/utils/avatarSvg';

export interface LeaderboardPlayer {
  rank: number;
  address: string;
  username: string;
  avatar?: string;
  xp: number;
  winRate?: string;
  isCurrentUser?: boolean;
}

interface LeaderboardPodiumProps {
  topThree: LeaderboardPlayer[];
  rankings: LeaderboardPlayer[];
  currentUser?: LeaderboardPlayer;
}

export default function LeaderboardPodium({
  topThree,
  rankings,
  currentUser
}: LeaderboardPodiumProps) {
  const first = topThree[0];
  const second = topThree[1];
  const third = topThree[2];

  return (
    <div className="space-y-8">
      {/* Podium Top 3 Section */}
      <div className="relative pt-6 pb-2 px-2 flex items-end justify-center gap-2 sm:gap-6">
        
        {/* 2nd Place (Left) */}
        {second && (
          <div className="flex-1 flex flex-col items-center animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="relative mb-2">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full p-1 bg-gradient-to-tr from-slate-400 via-gray-200 to-slate-500 shadow-[0_0_20px_rgba(203,213,225,0.4)]">
                <img
                  src={second.avatar || getAvatarSvg(second.address)}
                  alt={second.username}
                  className="w-full h-full rounded-full object-cover bg-black"
                />
              </div>
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-slate-700 border border-slate-400 text-[10px] font-black text-slate-200">
                #2
              </div>
            </div>
            <h4 className="text-xs sm:text-sm font-black text-white truncate max-w-[90px] sm:max-w-[110px] text-center mt-2">
              {second.username}
            </h4>
            <span className="text-[11px] font-extrabold text-cyan-400">
              {second.xp.toLocaleString()} $NEX
            </span>
            <div className="w-full h-16 bg-gradient-to-t from-slate-900/90 to-slate-800/40 rounded-t-2xl mt-3 border-t border-x border-slate-500/30 flex items-center justify-center">
              <Trophy className="w-5 h-5 text-slate-400" />
            </div>
          </div>
        )}

        {/* 1st Place (Center - Prominent) */}
        {first && (
          <div className="flex-1 flex flex-col items-center relative -top-3 z-10 animate-in fade-in slide-in-from-bottom-6 duration-700">
            <div className="relative mb-2">
              {/* Crown */}
              <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-yellow-400 animate-bounce">
                <Crown className="w-7 h-7 fill-yellow-400 drop-shadow-[0_0_12px_rgba(234,179,8,0.8)]" />
              </div>
              
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full p-1 bg-gradient-to-tr from-amber-500 via-yellow-300 to-amber-600 shadow-[0_0_30px_rgba(245,158,11,0.6)]">
                <img
                  src={first.avatar || getAvatarSvg(first.address)}
                  alt={first.username}
                  className="w-full h-full rounded-full object-cover bg-black"
                />
              </div>
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-yellow-500 border border-yellow-200 text-xs font-black text-black shadow-md">
                #1
              </div>
            </div>
            
            <h4 className="text-sm sm:text-base font-black text-yellow-300 truncate max-w-[100px] sm:max-w-[130px] text-center mt-2 flex items-center gap-1">
              {first.username}
            </h4>
            <span className="text-xs font-black text-yellow-400 drop-shadow-[0_0_10px_rgba(234,179,8,0.5)]">
              {first.xp.toLocaleString()} $NEX
            </span>
            <div className="w-full h-24 bg-gradient-to-t from-amber-950/80 via-purple-950/60 to-amber-900/40 rounded-t-2xl mt-3 border-t-2 border-x border-yellow-400/50 flex flex-col items-center justify-center shadow-neon-gold">
              <Sparkles className="w-6 h-6 text-yellow-300 animate-pulse" />
              <span className="text-[10px] font-black text-yellow-300 uppercase tracking-widest mt-1">CHAMPION</span>
            </div>
          </div>
        )}

        {/* 3rd Place (Right) */}
        {third && (
          <div className="flex-1 flex flex-col items-center animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="relative mb-2">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full p-1 bg-gradient-to-tr from-amber-700 via-amber-600 to-orange-800 shadow-[0_0_20px_rgba(180,83,9,0.4)]">
                <img
                  src={third.avatar || getAvatarSvg(third.address)}
                  alt={third.username}
                  className="w-full h-full rounded-full object-cover bg-black"
                />
              </div>
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-amber-900 border border-amber-600 text-[10px] font-black text-amber-200">
                #3
              </div>
            </div>
            <h4 className="text-xs sm:text-sm font-black text-white truncate max-w-[90px] sm:max-w-[110px] text-center mt-2">
              {third.username}
            </h4>
            <span className="text-[11px] font-extrabold text-cyan-400">
              {third.xp.toLocaleString()} $NEX
            </span>
            <div className="w-full h-12 bg-gradient-to-t from-amber-950/90 to-amber-900/30 rounded-t-2xl mt-3 border-t border-x border-amber-700/30 flex items-center justify-center">
              <Trophy className="w-4 h-4 text-amber-600" />
            </div>
          </div>
        )}

      </div>

      {/* Top Performers List (Rank #4 and below) */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-3 text-xs font-black uppercase tracking-wider text-purple-300/60">
          <span>Rank & Player</span>
          <span>$NEX</span>
        </div>

        {rankings.slice(3).map((player, idx) => (
          <div
            key={player.address || idx}
            className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all duration-200 ${
              player.isCurrentUser
                ? 'bg-gradient-to-r from-purple-950/90 to-indigo-950/90 border-purple-500/80 shadow-neon-purple'
                : 'bg-cyber-surface/90 border-white/5 hover:border-purple-500/30 hover:bg-cyber-surface-elevated'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="w-6 text-center font-black text-sm text-gray-400">
                {player.rank || idx + 4}
              </span>
              
              <div className="w-10 h-10 rounded-full overflow-hidden border border-purple-500/30 bg-black flex-shrink-0">
                <img
                  src={player.avatar || getAvatarSvg(player.address)}
                  alt={player.username}
                  className="w-full h-full object-cover"
                />
              </div>

              <div>
                <h5 className="font-extrabold text-sm text-white flex items-center gap-1.5">
                  {player.username}
                  {player.isCurrentUser && (
                    <span className="px-1.5 py-0.2 text-[9px] font-black rounded bg-purple-500 text-white uppercase">You</span>
                  )}
                </h5>
                {player.winRate && (
                  <span className="text-[11px] text-gray-400 font-medium">Win Rate: {player.winRate}</span>
                )}
              </div>
            </div>

            <div className="px-3 py-1 rounded-xl bg-purple-950/50 border border-purple-500/30 text-purple-300 font-black text-xs sm:text-sm">
              {player.xp.toLocaleString()} $NEX
            </div>
          </div>
        ))}
      </div>

      {/* Sticky Bottom "You (Player_X)" bar */}
      {currentUser && (
        <div className="sticky bottom-20 z-20 p-4 rounded-2xl bg-gradient-to-r from-purple-900 via-indigo-900 to-purple-900 border-2 border-purple-400/80 shadow-neon-purple-lg flex items-center justify-between backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-full bg-purple-500 text-white font-black text-xs flex items-center justify-center">
              #{currentUser.rank}
            </div>
            
            <div className="w-9 h-9 rounded-full overflow-hidden border border-white/40 bg-black">
              <img
                src={currentUser.avatar || getAvatarSvg(currentUser.address)}
                alt="You"
                className="w-full h-full object-cover"
              />
            </div>

            <div>
              <span className="text-[10px] font-bold text-purple-200 uppercase tracking-widest">Your Standing</span>
              <h5 className="font-black text-sm text-white">You ({currentUser.username})</h5>
            </div>
          </div>

          <div className="text-right">
            <span className="text-sm font-black text-yellow-300 flex items-center gap-1">
              <Trophy className="w-4 h-4 text-yellow-400" />
              {currentUser.xp.toLocaleString()} $NEX
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
