import React from 'react';
import { Share2, Settings, ExternalLink } from 'lucide-react';
import { getPfpUrl } from '@/utils/pfp';

interface IdentityCardProps {
    address: string;
    username: string;
    avatar?: string;
    x_handle?: string;
    stats: {
        rank: number;
        earnings: number;
        xp: number;
    };
    onEdit: () => void;
}

export default function IdentityCard({ address, username, avatar, x_handle, stats, onEdit }: IdentityCardProps) {
    return (
        <div className="bg-white dark:bg-[#13152A] rounded-3xl p-6 md:p-8 border border-gray-200 dark:border-white/10 shadow-xl relative overflow-hidden group">
            {/* Background Decor */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full blur-[80px] pointer-events-none group-hover:bg-blue-500/10 transition-colors"></div>

            <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-8">
                {/* Avatar */}
                <div className="relative">
                    <div className="w-24 h-24 md:w-32 md:h-32 rounded-full border-4 border-white dark:border-[#13152A] shadow-lg overflow-hidden bg-gray-100 dark:bg-black/40">
                        <img
                            src={getPfpUrl(x_handle, avatar)}
                            alt={username}
                            className="w-full h-full object-cover"
                        />
                    </div>
                    <div className="absolute bottom-1 right-1 w-6 h-6 md:w-8 md:h-8 bg-blue-500 rounded-full border-2 border-white dark:border-[#13152A] flex items-center justify-center text-white text-[10px] md:text-xs font-bold shadow-sm" title="Pro Player">
                        ✓
                    </div>
                </div>

                {/* Info */}
                <div className="flex-1 text-center md:text-left">
                    <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-4">
                        <div>
                            <h1 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-white tracking-tight mb-1">
                                {username || 'Anon Player'}
                            </h1>
                            <div className="flex items-center gap-2 justify-center md:justify-start text-sm text-gray-500 font-mono bg-gray-100 dark:bg-white/5 px-3 py-1 rounded-full w-fit mx-auto md:mx-0">
                                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                                {address ? `${address.substring(0, 6)}...${address.substring(address.length - 4)}` : 'No Wallet'}
                            </div>
                        </div>

                        {/* Actions */}
                        <div className="flex gap-2">
                            <button onClick={onEdit} className="p-2 rounded-xl bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-gray-600 dark:text-gray-400 transition-colors">
                                <Settings size={20} />
                            </button>
                            {/* <button className="p-2 rounded-xl bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 text-blue-600 dark:text-blue-400 transition-colors">
                                <Share2 size={20} />
                            </button> */}
                        </div>
                    </div>

                    {/* Quick Stats Row */}
                    <div className="grid grid-cols-3 gap-4 mt-6 md:mt-8">
                        <div className="text-center md:text-left">
                            <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">Global Rank</div>
                            <div className="text-xl md:text-2xl font-black text-gray-900 dark:text-white">#{stats.rank > 0 ? stats.rank : '-'}</div>
                        </div>
                        <div className="text-center md:text-left border-l border-gray-200 dark:border-white/10 pl-4">
                            <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">Earnings</div>
                            <div className="text-xl md:text-2xl font-black text-green-500">${stats.earnings.toLocaleString()}</div>
                        </div>
                        <div className="text-center md:text-left border-l border-gray-200 dark:border-white/10 pl-4">
                            <div className="text-xs text-gray-500 uppercase font-bold tracking-wider">$NEX Level</div>
                            <div className="text-xl md:text-2xl font-black text-purple-500">{Math.floor(stats.xp / 1000) + 1}</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
