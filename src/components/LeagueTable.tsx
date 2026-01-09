import React from 'react';
import { Trophy, ChevronDown, ChevronUp, Minus } from 'lucide-react';

export type LeagueEntry = {
    rank: number;
    team_name: string;
    owner_wallet: string;
    league_points: number;
    matches_played: number;
    wins: number;
    draws: number;
    losses: number;
    sport: string;
    owner_avatar?: string; // Optional for team logo
    is_user?: boolean; // Highlight current user
};

interface LeagueTableProps {
    data: LeagueEntry[];
    title?: string;
    compact?: boolean;
}

export default function LeagueTable({ data, title = "League Standings", compact = false }: LeagueTableProps) {
    // Helper to format address
    const formatAddr = (addr: string) => addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : 'Unknown';

    return (
        <div className="bg-white dark:bg-[#13152A] rounded-2xl border border-gray-200 dark:border-white/10 shadow-lg overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 border-b border-gray-100 dark:border-white/5 flex justify-between items-center bg-gray-50/50 dark:bg-white/5">
                <h3 className="font-bold text-lg flex items-center gap-2">
                    <Trophy size={18} className="text-yellow-500" />
                    {title}
                </h3>
                <div className="text-xs font-bold text-gray-400 uppercase tracking-widest">
                    Top {data.length}
                </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                    <thead>
                        <tr className="bg-gray-50 dark:bg-[#0f1021] text-xs font-black uppercase text-gray-400 tracking-wider">
                            <th className="p-3 pl-5 w-12 text-center">Pos</th>
                            <th className="p-3 w-full">Team</th>
                            <th className="p-3 w-12 text-center">P</th>
                            <th className="p-3 w-12 text-center text-gray-900 dark:text-gray-300">W</th>
                            <th className="p-3 w-12 text-center text-gray-900 dark:text-gray-300">D</th>
                            <th className="p-3 w-12 text-center text-gray-900 dark:text-gray-300">L</th>
                            <th className="p-3 w-12 text-center text-gray-500">PCT</th>
                            <th className="p-3 pr-5 w-16 text-center text-gray-900 dark:text-white">PTS</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                        {data.map((team, idx) => {
                            // Rank Styling
                            const isTop3 = idx < 3;
                            const isUser = team.is_user;

                            // Calculate PCT (Win %)
                            const pct = team.matches_played > 0
                                ? (team.wins / team.matches_played).toFixed(3)
                                : ".000";

                            return (
                                <tr
                                    key={idx}
                                    className={`
                                        group transition-colors 
                                        ${isUser ? 'bg-blue-50/50 dark:bg-blue-900/10' : 'hover:bg-gray-50 dark:hover:bg-white/5'}
                                    `}
                                >
                                    {/* Rank */}
                                    <td className="p-3 pl-5 text-center">
                                        <div className={`
                                            w-6 h-6 rounded flex items-center justify-center text-xs font-bold
                                            ${idx === 0 ? 'bg-yellow-500 text-white' :
                                                idx === 1 ? 'bg-gray-400 text-white' :
                                                    idx === 2 ? 'bg-orange-500 text-white' : 'text-gray-500'}
                                        `}>
                                            {team.rank}
                                        </div>
                                    </td>

                                    {/* Team */}
                                    <td className="p-3">
                                        <div className="flex items-center gap-3">
                                            {/* Logo/Avatar */}
                                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex-shrink-0 flex items-center justify-center text-white font-black text-xs shadow-sm">
                                                {team.owner_avatar ? (
                                                    <img src={team.owner_avatar} alt={team.team_name} className="w-full h-full object-cover rounded-lg" />
                                                ) : (
                                                    team.team_name[0]
                                                )}
                                            </div>

                                            {/* Name & Meta */}
                                            <div className="min-w-0">
                                                <div className="font-bold text-gray-900 dark:text-white truncate max-w-[150px] sm:max-w-xs group-hover:text-blue-500 transition-colors">
                                                    {team.team_name}
                                                </div>
                                                <div className="text-[10px] text-gray-400 uppercase tracking-tighter flex items-center gap-1">
                                                    {team.sport} • <span className="font-mono">{formatAddr(team.owner_wallet)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </td>

                                    {/* Stats */}
                                    <td className="p-3 text-center font-mono text-gray-500">{team.matches_played}</td>
                                    <td className="p-3 text-center font-mono font-bold text-green-600 dark:text-green-500">{team.wins}</td>
                                    <td className="p-3 text-center font-mono text-gray-400">{team.draws}</td>
                                    <td className="p-3 text-center font-mono text-red-500">{team.losses}</td>

                                    {/* PCT */}
                                    <td className="p-3 text-center font-mono text-xs text-gray-400">{pct}</td>

                                    {/* Points */}
                                    <td className="p-3 pr-5 text-center">
                                        <div className="font-black text-lg text-blue-600 dark:text-blue-400">
                                            {team.league_points}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {/* Footer / Legend */}
            <div className="px-5 py-3 bg-gray-50 dark:bg-white/5 border-t border-gray-200 dark:border-white/10 flex gap-4 text-[10px] text-gray-400 uppercase font-bold tracking-wider">
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500"></span> Winner</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-400"></span> Promotion</span>
                <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500"></span> Relegation</span>
            </div>
        </div>
    );
}
