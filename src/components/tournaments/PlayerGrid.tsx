import React from 'react';

type Participant = {
    wallet: string;
    username: string;
    avatar: string;
    joinedAt: string;
};

interface PlayerGridProps {
    participants: Participant[];
    maxPlayers: number;
}

export default function PlayerGrid({ participants, maxPlayers }: PlayerGridProps) {
    const totalSlots = Array.from({ length: maxPlayers });

    return (
        <div className="grid grid-cols-2 gap-4">
            {totalSlots.map((_, index) => {
                const player = participants[index];

                if (player) {
                    return (
                        <div key={index} className="bg-blue-600/20 border border-blue-500/50 rounded-2xl p-4 flex items-center gap-3 animate-fadeIn">
                            <div className="w-10 h-10 rounded-full bg-gray-300 overflow-hidden border-2 border-white/20">
                                <img src={player.avatar || `https://unavatar.io/${player.username}`} alt={player.username} className="w-full h-full object-cover" />
                            </div>
                            <div className="overflow-hidden">
                                <div className="text-sm font-bold text-white truncate">{player.username}</div>
                                <div className="text-xs text-green-400 font-bold flex items-center gap-1">
                                    <span>✓</span> Ready
                                </div>
                            </div>
                        </div>
                    );
                }

                return (
                    <div key={index} className="border-2 border-dashed border-white/10 rounded-2xl p-4 flex items-center gap-3 text-gray-500">
                        <div className="w-10 h-10 rounded-full border-2 border-dashed border-white/10 flex items-center justify-center">
                            <span>+</span>
                        </div>
                        <div className="text-xs font-medium uppercase tracking-wider">Spot Available!</div>
                    </div>
                );
            })}
        </div>
    );
}
