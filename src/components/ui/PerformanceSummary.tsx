import React from 'react';
import { TrendingUp, Zap, Target, Swords } from 'lucide-react';

interface PerformanceSummaryProps {
  winRate?: string;
  combatXp?: number | string;
  totalMatches?: number;
  currentStreak?: number;
  rankTitle?: string;
}

export default function PerformanceSummary({
  winRate = '68.4%',
  combatXp = '24.8k',
  totalMatches = 142,
  currentStreak = 5,
  rankTitle = 'PRO LEAGUE TIER'
}: PerformanceSummaryProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-black uppercase tracking-widest text-purple-300/80">
          Performance Summary
        </h4>
        <span className="text-[10px] font-black text-cyan-400 px-2 py-0.5 rounded-full bg-cyan-950/60 border border-cyan-500/30 uppercase tracking-wider">
          {rankTitle}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        
        {/* Win Rate Card */}
        <div className="p-4 rounded-2xl bg-cyber-surface border border-purple-500/20 hover:border-purple-500/50 transition-all shadow-cyber-card group">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Global Win Rate</span>
            <span className="flex items-center text-[10px] font-extrabold text-emerald-400 px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/30">
              <TrendingUp className="w-3 h-3 mr-0.5" /> +0.7%
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-white group-hover:text-purple-300 transition-colors flex items-center gap-2">
            <Target className="w-5 h-5 text-purple-400" />
            {winRate}
          </div>
          <div className="w-full h-1.5 bg-purple-950 rounded-full mt-3 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-purple-500 to-cyan-400 rounded-full w-[68%]" />
          </div>
        </div>

        {/* Combat XP Card */}
        <div className="p-4 rounded-2xl bg-cyber-surface border border-purple-500/20 hover:border-purple-500/50 transition-all shadow-cyber-card group">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Combat XP</span>
            <span className="flex items-center text-[10px] font-extrabold text-purple-300 px-1.5 py-0.5 rounded bg-purple-950/60 border border-purple-500/30">
              Lvl 24
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-400 to-cyan-300 group-hover:scale-105 transition-transform flex items-center gap-1.5">
            <Zap className="w-5 h-5 text-yellow-400 fill-yellow-400" />
            {typeof combatXp === 'number' ? combatXp.toLocaleString() : combatXp}
          </div>
          <div className="w-full h-1.5 bg-purple-950 rounded-full mt-3 overflow-hidden">
            <div className="h-full bg-gradient-to-r from-pink-500 to-purple-500 rounded-full w-[82%]" />
          </div>
        </div>

      </div>

      {/* Mini Secondary Stats Strip */}
      <div className="grid grid-cols-2 gap-3 pt-1">
        <div className="px-3.5 py-2.5 rounded-xl bg-cyber-surface/60 border border-white/5 flex items-center justify-between">
          <span className="text-xs text-gray-400 font-medium flex items-center gap-1.5">
            <Swords className="w-3.5 h-3.5 text-cyan-400" /> Total Battles
          </span>
          <span className="text-xs font-black text-white">{totalMatches}</span>
        </div>

        <div className="px-3.5 py-2.5 rounded-xl bg-cyber-surface/60 border border-white/5 flex items-center justify-between">
          <span className="text-xs text-gray-400 font-medium flex items-center gap-1.5">
            🔥 Current Streak
          </span>
          <span className="text-xs font-black text-amber-400">{currentStreak} Wins</span>
        </div>
      </div>
    </div>
  );
}
