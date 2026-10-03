import React from 'react';
import { formatPrizeBadge } from '@/lib/tournamentUtils';

type Tournament = {
    _id: string;
    name: string;
    bannerImage: string;
    status: 'UPCOMING' | 'LOCKED' | 'LIVE' | 'COMPLETED';
    startTime: string;
    maxPlayers: number;
    currentPlayers: number;
    prizePool: string;
    entryFee: number;
    gameType: string;
};

interface TournamentCardProps {
    tournament: Tournament;
    onClick: () => void;
}

export default function TournamentCard({ tournament, onClick }: TournamentCardProps) {
    const getStatusColor = () => {
        switch (tournament.status) {
            case 'LIVE': return 'bg-red-500 text-white animate-pulse';
            case 'UPCOMING': return 'bg-blue-500 text-white';
            case 'LOCKED': return 'bg-orange-500 text-white';
            default: return 'bg-gray-500 text-white';
        }
    };

    const startDate = new Date(tournament.startTime).toLocaleString();

    return (
        <div
            onClick={onClick}
            className="group relative h-64 rounded-3xl overflow-hidden cursor-pointer shadow-xl transition-all hover:scale-[1.02] hover:shadow-2xl border border-gray-200 dark:border-white/10"
        >
            {/* Background Image */}
            <div className="absolute inset-0">
                <img
                    src={tournament.bannerImage}
                    alt={tournament.name}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent"></div>
            </div>

            {/* Content */}
            <div className="absolute inset-0 p-6 flex flex-col justify-between">
                <div className="flex justify-between items-start">
                    <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${getStatusColor()}`}>
                        {tournament.status}
                    </span>
                    <div className="flex items-center gap-2 bg-black/40 backdrop-blur-md px-3 py-1 rounded-full border border-white/10">
                        <span className="text-sm">👥</span>
                        <span className="text-xs font-bold text-white">
                            {tournament.currentPlayers}/{tournament.maxPlayers}
                        </span>
                    </div>
                </div>

                <div>
                    <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-bold text-cyan-400 uppercase tracking-widest">{tournament.gameType}</span>
                        <span className="text-xs text-gray-400">•</span>
                        <span className="text-xs font-bold text-yellow-400 max-w-[150px] truncate" title={tournament.prizePool}>
                            {formatPrizeBadge(tournament.prizePool)} Prize
                        </span>
                    </div>
                    <h3 className="text-2xl font-black text-white mb-2 leading-none">{tournament.name}</h3>
                    <p className="text-sm text-gray-400 font-medium">Starts: {startDate}</p>
                </div>
            </div>

            {/* Entry Fee Badge if not free */}
            {tournament.entryFee > 0 ? (
                <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-yellow-500 text-black font-black text-xs px-3 py-1 rounded-full shadow-lg border border-yellow-300 transform -rotate-3 group-hover:rotate-0 transition-all">
                    Entry: {tournament.entryFee} ETH
                </div>
            ) : (
                <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-green-500 text-white font-black text-xs px-3 py-1 rounded-full shadow-lg border border-green-400 transform -rotate-3 group-hover:rotate-0 transition-all">
                    FREE ENTRY
                </div>
            )}
        </div>
    );
}
