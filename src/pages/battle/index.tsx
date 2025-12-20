import Head from 'next/head';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { Swords, Clock, Trophy, PlayCircle, Eye, User, Calendar } from 'lucide-react';
import { getBattles } from '@/lib/backendApi'; // We just added this
import { Battle } from '../../types/battle';
import Link from 'next/link';
// Link already imported on line 7

export default function BattleList() {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState<'ACTIVE' | 'PENDING' | 'COMPLETED'>('ACTIVE');
    const [battles, setBattles] = useState<Battle[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchBattles();
    }, [activeTab]);

    const fetchBattles = async () => {
        setLoading(true);
        try {
            const data = await getBattles(activeTab.toLowerCase());
            setBattles(data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const getPfp = (username: string) => `https://unavatar.io/twitter/${username || 'placeholder'}`;

    return (
        <div className="min-h-screen bg-[#0a0b1e] text-white pb-24">
            <Head>
                <title>Battle Arena | Leaderboard</title>
            </Head>

            {/* Header */}
            <div className="p-6 bg-gradient-to-b from-blue-900/20 to-[#0a0b1e] border-b border-white/5">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h1 className="text-3xl font-black text-white flex items-center gap-2">
                            <Swords className="text-red-500" /> BATTLE ARENA
                        </h1>
                        <p className="text-gray-400 text-sm">Challenge others, win glory.</p>
                    </div>
                    <button
                        onClick={() => router.push('/battle/create')}
                        className="bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-xl font-bold text-sm shadow-lg shadow-red-600/20 transition-all flex items-center gap-2"
                    >
                        NEW BATTLE <Swords size={16} />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex bg-white/5 p-1 rounded-xl border border-white/10 max-w-md">
                    {(['ACTIVE', 'PENDING', 'COMPLETED'] as const).map(tab => (
                        <button
                            key={tab}
                            onClick={() => setActiveTab(tab)}
                            className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === tab ? 'bg-white/10 text-white shadow-sm' : 'text-gray-500 hover:text-gray-300'}`}
                        >
                            {tab === 'ACTIVE' && '🔴 LIVE'}
                            {tab === 'PENDING' && '⏳ PENDING'}
                            {tab === 'COMPLETED' && '🏆 FINISHED'}
                        </button>
                    ))}
                </div>
            </div>

            {/* List */}
            <div className="max-w-4xl mx-auto p-6 space-y-4">
                {loading ? (
                    <div className="flex justify-center py-20">
                        <div className="animate-spin w-8 h-8 border-4 border-t-transparent border-red-500 rounded-full"></div>
                    </div>
                ) : battles.length === 0 ? (
                    <div className="text-center py-20 bg-white/5 rounded-3xl border border-white/5">
                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
                            {activeTab === 'ACTIVE' ? '⚔️' : activeTab === 'PENDING' ? '⏳' : '🏁'}
                        </div>
                        <h3 className="text-xl font-bold text-gray-300 mb-2">No {activeTab.toLowerCase()} battles</h3>
                        <p className="text-gray-500 text-sm">Create a new battle to get started!</p>
                    </div>
                ) : (
                    battles.map(battle => (
                        <div key={battle.id} className="bg-[#13152A] border border-white/5 rounded-2xl p-4 hover:border-white/10 transition-colors group">
                            <div className="flex flex-col md:flex-row items-center justify-between gap-4">

                                {/* Players */}
                                <div className="flex items-center gap-8 flex-1 w-full justify-center md:justify-start">
                                    {/* P1 */}
                                    <div className="flex flex-col items-center">
                                        <div className="w-12 h-12 rounded-full border-2 border-blue-500/50 bg-black overflow-hidden mb-1">
                                            <img src={getPfp(battle.player1.twitterHandle)} alt={battle.player1.twitterHandle} className="w-full h-full object-cover" />
                                        </div>
                                        <span className="text-xs font-bold text-gray-300">@{battle.player1.twitterHandle}</span>
                                        <span className="text-xs font-mono text-blue-400">{battle.player1.score}</span>
                                    </div>

                                    <div className="text-2xl font-black text-red-600 italic">VS</div>

                                    {/* P2 */}
                                    <div className="flex flex-col items-center">
                                        <div className="w-12 h-12 rounded-full border-2 border-red-500/50 bg-black overflow-hidden mb-1">
                                            <img src={getPfp(battle.player2?.twitterHandle)} alt={battle.player2?.twitterHandle || "?"} className="w-full h-full object-cover" />
                                        </div>
                                        <span className="text-xs font-bold text-gray-300">@{battle.player2?.twitterHandle || "Waiting"}</span>
                                        <span className="text-xs font-mono text-red-400">{battle.player2?.score || 0}</span>
                                    </div>
                                </div>

                                {/* Info */}
                                <div className="flex items-center gap-4 text-sm text-gray-400 border-l border-white/5 pl-4 hidden md:flex">
                                    <div className="flex flex-col">
                                        <span className="uppercase text-[10px] tracking-wider font-bold text-gray-600">Arena</span>
                                        <span className="text-white font-bold">{battle.sport.replace('-', ' ')}</span>
                                    </div>
                                    <div className="flex flex-col">
                                        <span className="uppercase text-[10px] tracking-wider font-bold text-gray-600">Created</span>
                                        <span>{timeAgo(battle.createdAt)}</span>
                                    </div>
                                </div>

                                {/* Action */}
                                <Link href={`/battle/${battle.id}`} className="w-full md:w-auto">
                                    <button className="w-full px-6 py-3 bg-white/5 hover:bg-white/10 rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2 border border-white/5">
                                        {activeTab === 'PENDING' ? 'JOIN / VIEW' : 'WATCH'} <ArrowUpRight />
                                    </button>
                                </Link>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}

// function ArrowUpRight() { ... }
function ArrowUpRight() {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17l9.2-9.2M17 17V7H7" /></svg>
    )
}

function timeAgo(timestamp: number) {
    if (!timestamp) return 'just now';
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
}
