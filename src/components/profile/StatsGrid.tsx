import React from 'react';
import { Trophy, TrendingUp, Target, Flame } from 'lucide-react';

interface StatsGridProps {
    stats: {
        matchesPlayed: number;
        winRate: number;
        goals: number;
        streak: number;
    };
}

export default function StatsGrid({ stats }: StatsGridProps) {
    return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <div className="bg-white dark:bg-[#13152A] rounded-2xl p-4 border border-gray-200 dark:border-white/5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg text-blue-500">
                        <Trophy size={18} />
                    </div>
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Matches</span>
                </div>
                <div className="text-2xl font-black text-gray-900 dark:text-white">
                    {stats.matchesPlayed}
                </div>
            </div>

            <div className="bg-white dark:bg-[#13152A] rounded-2xl p-4 border border-gray-200 dark:border-white/5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded-lg text-green-500">
                        <TrendingUp size={18} />
                    </div>
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Win Rate</span>
                </div>
                <div className="text-2xl font-black text-gray-900 dark:text-white">
                    {stats.winRate}%
                </div>
            </div>

            <div className="bg-white dark:bg-[#13152A] rounded-2xl p-4 border border-gray-200 dark:border-white/5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-purple-50 dark:bg-purple-900/20 rounded-lg text-purple-500">
                        <Target size={18} />
                    </div>
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Tournaments</span>
                </div>
                <div className="text-2xl font-black text-gray-900 dark:text-white">
                    {stats.goals}
                </div>
            </div>

            <div className="bg-white dark:bg-[#13152A] rounded-2xl p-4 border border-gray-200 dark:border-white/5 shadow-sm">
                <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-orange-50 dark:bg-orange-900/20 rounded-lg text-orange-500">
                        <Flame size={18} />
                    </div>
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Streak</span>
                </div>
                <div className="text-2xl font-black text-gray-900 dark:text-white">
                    {stats.streak} <span className="text-xs text-gray-400 font-normal">days</span>
                </div>
            </div>
        </div>
    );
}
