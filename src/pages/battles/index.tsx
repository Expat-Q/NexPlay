import Link from "next/link";
import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { Battle } from "../../types/battle";

export default function BattlesPage() {
    const { isConnected } = useAccount();
    const [battles, setBattles] = useState<Battle[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Fetch battles from API
        fetch('/api/battles')
            .then(res => res.json())
            .then(data => {
                setBattles(data);
                setLoading(false);
            })
            .catch(err => {
                console.error("Failed to fetch battles", err);
                setLoading(false);
            });
    }, []);

    const calculateTimeLeft = (endTime?: number) => {
        if (!endTime) return "Pending";
        const diff = endTime - Date.now();
        if (diff <= 0) return "Ended";
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        return `${hours}h ${minutes}m left`;
    };

    return (
        <main className="min-h-screen bg-[#0a0b1e] text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24">
            <div className="max-w-4xl mx-auto">
                <div className="flex items-center justify-between mb-8 animate-slideInLeft">
                    <div className="flex items-center gap-3">
                        <Link href="/">
                            <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all cursor-pointer">
                                <span className="text-xl text-white">←</span>
                            </div>
                        </Link>
                        <div className="flex flex-col">
                            <h1 className="text-3xl font-black text-white tracking-tight">Squad Battles</h1>
                            <span className="text-sm font-bold text-red-500 uppercase tracking-widest">Live Arena</span>
                        </div>
                    </div>
                    <Link href="/battles/create">
                        <button className="px-6 py-3 bg-gradient-to-r from-red-600 to-orange-600 text-white rounded-xl font-bold hover:shadow-[0_0_20px_rgba(220,38,38,0.4)] transition-all flex items-center gap-2 transform hover:-translate-y-1">
                            <span className="text-xl">⚔️</span> Create Battle
                        </button>
                    </Link>
                </div>

                {/* Feature Banner */}
                <div className="relative bg-[#13152A] rounded-3xl p-8 border border-red-500/20 mb-10 overflow-hidden shadow-2xl">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-red-600/10 rounded-full blur-[80px] -mr-20 -mt-20"></div>
                    <div className="relative z-10">
                        <div className="w-12 h-12 bg-red-500/20 rounded-xl flex items-center justify-center mb-4 border border-red-500/30">
                            <span className="text-2xl">🔥</span>
                        </div>
                        <h2 className="text-2xl font-black text-white mb-2">Head-to-Head Arena</h2>
                        <p className="text-gray-400 max-w-lg leading-relaxed">
                            Vote for the best squad! Battles last 24 hours. Winners gain massive Reputation Score. Support your favorite team today.
                        </p>
                    </div>
                </div>

                {loading ? (
                    <div className="text-center py-20">
                        <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                        <p className="text-gray-500 font-bold uppercase tracking-widest text-sm">Loading Arena...</p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {battles.map((battle, index) => (
                            <div
                                key={battle.id}
                                className="bg-[#13152A] rounded-3xl overflow-hidden border border-white/5 shadow-xl hover:shadow-[0_0_30px_rgba(220,38,38,0.1)] transition-all duration-300 animate-fadeIn group"
                                style={{ animationDelay: `${index * 100}ms` }}
                            >
                                {/* Battle Header */}
                                <div className="bg-black/20 p-4 border-b border-white/5 flex justify-between items-center px-6">
                                    <span className="font-bold text-gray-400 text-xs uppercase tracking-widest">Matchup #{battle.id.split('_')[1]}</span>
                                    <span className="font-mono font-bold text-red-500 bg-red-500/10 px-3 py-1 rounded-lg text-xs border border-red-500/20 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
                                        {calculateTimeLeft(battle.endTime)}
                                    </span>
                                </div>

                                <div className="p-8 grid grid-cols-[1fr,auto,1fr] gap-4 items-center relative">

                                    {/* Squad 1 */}
                                    <div className="text-center flex flex-col items-center">
                                        <div className="relative mb-4">
                                            <div className="w-24 h-24 bg-gray-800 rounded-full border-4 border-gray-700 flex items-center justify-center overflow-hidden">
                                                <span className="text-4xl">🛡️</span>
                                            </div>
                                        </div>
                                        <h3 className="font-black text-lg text-white leading-tight mb-1">@{battle.player1.twitterHandle}</h3>
                                        <div className="text-xs text-blue-400 font-bold uppercase tracking-wider mb-4">Score: {battle.player1.score}</div>
                                        <button className="w-full max-w-[140px] px-6 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-blue-500/50 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2 group-hover/btn">
                                            <span>Vote</span>
                                        </button>
                                    </div>

                                    {/* VS Badge */}
                                    <div className="flex flex-col items-center justify-center px-4 relative z-10">
                                        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-red-600 to-orange-600 text-white flex items-center justify-center font-black text-xl italic shadow-[0_0_20px_rgba(220,38,38,0.5)] transform -rotate-3 border-2 border-white/20">
                                            VS
                                        </div>
                                    </div>

                                    {/* Squad 2 */}
                                    {battle.player2 ? (
                                        <div className="text-center flex flex-col items-center">
                                            <div className="relative mb-4">
                                                <div className="w-24 h-24 bg-gray-800 rounded-full border-4 border-gray-700 flex items-center justify-center overflow-hidden">
                                                    <span className="text-4xl">⚔️</span>
                                                </div>
                                            </div>
                                            <h3 className="font-black text-lg text-white leading-tight mb-1">@{battle.player2.twitterHandle}</h3>
                                            <div className="text-xs text-red-400 font-bold uppercase tracking-wider mb-4">Score: {battle.player2.score}</div>
                                            <button className="w-full max-w-[140px] px-6 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-red-500/50 text-white font-bold rounded-xl transition-all flex items-center justify-center gap-2">
                                                <span>Vote</span>
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="text-center flex flex-col items-center opacity-50">
                                            <div className="w-24 h-24 bg-white/5 rounded-full border-4 border-dashed border-white/10 flex items-center justify-center mb-4">
                                                <span className="text-2xl">?</span>
                                            </div>
                                            <h3 className="font-bold text-gray-500">Waiting for Opponent</h3>
                                        </div>
                                    )}

                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </main>
    );
}
