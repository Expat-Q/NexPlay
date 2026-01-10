import Head from 'next/head';
import React, { useState, useEffect } from 'react';
import { getPfpUrl } from '@/utils/pfp';
import { getAvatarSvg } from '@/utils/avatarSvg';
import Link from "next/link";
import { toast } from 'react-hot-toast';
import { useAccount } from "wagmi";
import { Battle } from "@/types/battle";
import TournamentList from "@/components/tournament/TournamentList";
import Navbar from "@/components/Navbar";
import { Swords, Clock, Trophy } from 'lucide-react';

export default function BattleArena() {
    const { address } = useAccount();
    const [activeTab, setActiveTab] = useState<'live' | 'tournaments' | 'leaderboard'>('live');
    const [battleFilter, setBattleFilter] = useState<'active' | 'pending' | 'completed'>('active');

    // Battle State
    const [battles, setBattles] = useState<Battle[]>([]);
    const [leaderboard, setLeaderboard] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Fetch Leaderboard once
        const loadLeaderboard = async () => {
            try {
                const { getBattleLeaderboard } = await import('@/lib/backendApi');
                const data = await getBattleLeaderboard();
                setLeaderboard(data.slice(0, 10)); // Top 10 for the main tab view
            } catch (e) {
                console.error("Leaderboard load failed", e);
            }
        };
        loadLeaderboard();
    }, []);

    useEffect(() => {
        if (activeTab === 'live') {
            fetchBattles();
            const interval = setInterval(fetchBattles, 5000); // Poll every 5s
            return () => clearInterval(interval);
        }
    }, [activeTab]);

    const fetchBattles = async () => {
        try {
            const { getBattles } = await import('@/lib/backendApi');
            const data = await getBattles();
            setBattles(data || []);
            setLoading(false);
        } catch (error) {
            console.error("Error fetching battles:", error);
            setLoading(false);
        }
    };

    const VALID_GAMES = ['word-connect', 'fill-box', 'obstacle'];

    const filteredBattles = battles.filter(b => {
        // 1. Schema Check
        if (!VALID_GAMES.includes(b.sport)) return false;

        // 2. Status Filter
        if (battleFilter === 'active') return b.status === 'ACTIVE';
        if (battleFilter === 'pending') {
            // Only show pending battles created by the current user
            return b.status === 'PENDING' && address && b.player1.address && b.player1.address.toLowerCase() === address.toLowerCase();
        }
        if (battleFilter === 'completed') return b.status === 'COMPLETED' || b.status === 'CANCELLED';
        return true;
    }).sort((a, b) => (b.startTime || 0) - (a.startTime || 0)); // Sort newest first

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white font-sans transition-colors duration-200">
            <Head>
                <title>Battle Arena | Base Sport Fantasy</title>
            </Head>
            <Navbar />

            <main className="container mx-auto px-4 py-8 max-w-5xl">
                {/* Arena Header */}
                <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-4">
                    <div>
                        <h1 className="text-4xl font-black italic tracking-tighter uppercase mb-2 flex items-center gap-3">
                            <Swords className="text-red-600 dark:text-red-500" size={36} />
                            <span className="bg-clip-text text-transparent bg-gradient-to-r from-red-600 to-orange-600 dark:from-red-500 dark:to-orange-500">
                                The Colosseum
                            </span>
                        </h1>
                        <p className="text-gray-500 dark:text-gray-400 font-medium">
                            Enter the pit, fight for glory, and become a legend.
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <Link href="/game">
                            <button className="px-6 py-3 bg-white dark:bg-white/5 text-gray-900 dark:text-white border border-gray-200 dark:border-white/10 rounded-2xl font-bold uppercase tracking-wider hover:bg-gray-50 dark:hover:bg-white/10 transition-all text-sm flex items-center gap-2">
                                <span>🎮</span>
                                <span className="hidden md:inline">Arcade</span>
                            </button>
                        </Link>
                        <Link href="/battle/create">
                            <button className="px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-2xl font-black uppercase tracking-wider shadow-lg hover:shadow-xl hover:scale-105 transition-all text-sm">
                                + Create Battle
                            </button>
                        </Link>
                    </div>
                </div>

                {/* Main Tabs */}
                <div className="grid grid-cols-3 md:flex md:space-x-1 p-1 bg-gray-200 dark:bg-[#13152A] rounded-xl mb-8 w-full md:w-fit mx-auto md:mx-0">
                    <button
                        onClick={() => setActiveTab('live')}
                        className={`py-2 rounded-lg text-xs md:text-sm font-bold transition-all flex items-center justify-center gap-1 ${activeTab === 'live'
                            ? 'bg-white dark:bg-blue-600 text-blue-600 dark:text-white shadow-sm'
                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                            } `}
                    >
                        <span className="md:hidden">Live</span>
                        <span className="hidden md:inline">Live Battles</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('tournaments')}
                        className={`py-2 rounded-lg text-xs md:text-sm font-bold transition-all flex items-center justify-center gap-1 ${activeTab === 'tournaments'
                            ? 'bg-white dark:bg-purple-600 text-purple-600 dark:text-white shadow-sm'
                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                            } `}
                    >
                        <span className="md:hidden">Tourneys</span>
                        <span className="hidden md:inline">Tournaments</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('leaderboard')}
                        className={`py-2 rounded-lg text-xs md:text-sm font-bold transition-all flex items-center justify-center gap-1 ${activeTab === 'leaderboard'
                            ? 'bg-white dark:bg-yellow-500 text-yellow-600 dark:text-black shadow-sm'
                            : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                            } `}
                    >
                        <span className="text-lg md:text-base">👑</span>
                        <span className="hidden md:inline">Leaderboard</span>
                    </button>
                </div>

                <div className="min-h-[400px]">
                    {activeTab === 'live' ? (
                        <>
                            {/* Battle Filters */}
                            <div className="flex space-x-6 border-b border-gray-200 dark:border-white/10 pb-4 mb-8 overflow-x-auto justify-center md:justify-start">
                                {(['active', 'pending', 'completed'] as const).map((filter) => (
                                    <button
                                        key={filter}
                                        onClick={() => setBattleFilter(filter)}
                                        className={`text-sm font-bold uppercase tracking-wider pb-4 -mb-4 border-b-2 transition-colors whitespace-nowrap ${battleFilter === filter
                                            ? "border-blue-500 text-blue-600 dark:text-blue-400"
                                            : "border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                                            } `}
                                    >
                                        {filter} Battles
                                    </button>
                                ))}
                            </div>

                            {loading ? (
                                <div className="text-center py-12 text-gray-400">Loading arena...</div>
                            ) : filteredBattles.length === 0 ? (
                                <div className="text-center py-20 rounded-3xl bg-white dark:bg-[#13152A] border border-gray-200 dark:border-white/5">
                                    <div className="text-6xl mb-4">🏟️</div>
                                    <h3 className="text-xl font-bold mb-2">No {battleFilter} battles found</h3>
                                    <p className="text-gray-500 dark:text-gray-400 mb-6">Be the first to enter the arena!</p>
                                    <Link href="/battle/create">
                                        <button className="text-blue-500 font-bold hover:underline">
                                            Start a Battle
                                        </button>
                                    </Link>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    {filteredBattles.map((battle) => {
                                        const isPending = battle.status === 'PENDING';

                                        const BattleCard = (
                                            <div className={`group relative bg-white dark:bg-[#13152A] rounded-2xl border border-gray-200 dark:border-white/5 p-4 md:px-8 py-6 flex flex-col md:flex-row items-center justify-between gap-6 transition-all ${!isPending ? 'hover:border-blue-500/50 hover:shadow-lg dark:hover:shadow-blue-500/5' : ''}`}>
                                                {/* Players Section */}
                                                <div className="flex items-center gap-8 flex-1 w-full md:w-auto justify-center md:justify-start">

                                                    {/* Player 1 */}
                                                    <div className="flex flex-col items-center w-20">
                                                        <img
                                                            key={`p1-list-${battle.id}-${battle.player1.twitterHandle}`}
                                                            src={getPfpUrl(battle.player1.twitterHandle, battle.player1.avatar)}
                                                            alt={battle.player1.twitterHandle}
                                                            className="w-14 h-14 rounded-full object-cover ring-2 ring-white dark:ring-[#0a0b1e] mb-2 shadow-sm bg-gray-100"
                                                            onError={(e) => {
                                                                const target = e.target as HTMLImageElement;
                                                                if (!target.src.startsWith('data:image/svg+xml')) {
                                                                    target.src = getAvatarSvg(battle.player1.twitterHandle);
                                                                }
                                                            }}
                                                        />
                                                        <span className="text-xs font-bold text-gray-600 dark:text-gray-300 truncate w-full text-center">@{battle.player1.twitterHandle}</span>
                                                        {battle.status === 'COMPLETED' && (
                                                            <span className="text-blue-500 font-black text-lg mt-1">{battle.player1.score}</span>
                                                        )}
                                                    </div>

                                                    <div className="text-2xl font-black text-gray-300 dark:text-white/10 italic">VS</div>

                                                    {/* Player 2 */}
                                                    <div className="flex flex-col items-center w-20">
                                                        {battle.player2 ? (
                                                            <>
                                                                <img
                                                                    key={`p2-list-${battle.id}-${battle.player2.twitterHandle}`}
                                                                    src={getPfpUrl(battle.player2.twitterHandle, battle.player2.avatar)}
                                                                    alt={battle.player2.twitterHandle}
                                                                    className="w-14 h-14 rounded-full object-cover ring-2 ring-white dark:ring-[#0a0b1e] mb-2 shadow-sm bg-gray-100"
                                                                    onError={(e) => {
                                                                        const target = e.target as HTMLImageElement;
                                                                        if (!target.src.startsWith('data:image/svg+xml')) {
                                                                            target.src = getAvatarSvg(battle.player2.twitterHandle);
                                                                        }
                                                                    }}
                                                                />
                                                                <span className="text-xs font-bold text-gray-600 dark:text-gray-300 truncate w-full text-center">@{battle.player2.twitterHandle}</span>
                                                                {battle.status === 'COMPLETED' && (
                                                                    <span className="text-red-500 font-black text-lg mt-1">{battle.player2.score}</span>
                                                                )}
                                                            </>
                                                        ) : (
                                                            <>
                                                                <div className="w-14 h-14 rounded-full bg-gray-100 dark:bg-white/5 border-2 border-dashed border-gray-300 dark:border-white/20 flex items-center justify-center text-gray-400 mb-2">?</div>
                                                                <span className="text-xs font-bold text-gray-400">Waiting</span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Divider for Mobile */}
                                                <div className="w-full h-px bg-gray-100 dark:bg-white/5 md:hidden"></div>

                                                {/* Meta Info */}
                                                <div className="flex flex-row md:flex-col items-center md:items-end gap-2 md:gap-1 text-center md:text-right min-w-[150px] justify-between w-full md:w-auto">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 hidden md:inline">Arena</span>
                                                        <span className="text-sm font-bold text-gray-900 dark:text-white uppercase bg-gray-100 dark:bg-white/5 px-2 py-1 rounded md:bg-transparent md:p-0">{battle.sport.replace('-', ' ')}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 hidden md:inline">Created</span>
                                                        <span className="text-xs font-medium text-gray-500 dark:text-gray-400">{timeAgo(battle.startTime || 0)}</span>
                                                    </div>
                                                </div>

                                                {/* Action Button */}
                                                <div className="w-full md:w-auto flex flex-col gap-2">
                                                    {battle.status === 'PENDING' ? (
                                                        <button disabled className="w-full px-8 py-3 rounded-xl bg-gray-100 dark:bg-white/5 font-bold text-xs uppercase tracking-widest text-gray-400 cursor-not-allowed flex items-center justify-center gap-2 min-w-[140px]">
                                                            Waiting... <Clock className="w-4 h-4" />
                                                        </button>
                                                    ) : (
                                                        <button className="w-full px-8 py-3 rounded-xl bg-gray-100 dark:bg-white/5 font-black text-xs uppercase tracking-widest hover:bg-blue-600 hover:text-white dark:hover:bg-white dark:hover:text-black transition-all flex items-center justify-center gap-2 min-w-[140px] group-hover:bg-blue-50 dark:group-hover:bg-white/10">
                                                            {battle.status === 'COMPLETED' ? 'VIEW RESULT' : 'WATCH'} <ArrowUpRight />
                                                        </button>
                                                    )}

                                                    {/* Creator Actions (Copy & Cancel) */}
                                                    {(() => {
                                                        const isOwner = Boolean(address && battle.player1.address && address.toLowerCase() === battle.player1.address.toLowerCase());

                                                        if (battle.status === 'PENDING' && isOwner) {
                                                            return (
                                                                <>
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.preventDefault();
                                                                            e.stopPropagation();
                                                                            const url = `${window.location.origin}/battle/${battle.id}`;
                                                                            navigator.clipboard.writeText(url);
                                                                            toast.success("Link Copied!");
                                                                        }}
                                                                        className="w-full px-4 py-2 rounded-xl bg-green-500/10 text-green-600 dark:text-green-400 font-bold text-[10px] uppercase tracking-wider hover:bg-green-500/20 transition-all border border-green-500/20"
                                                                    >
                                                                        Copy Link 🔗
                                                                    </button>

                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.preventDefault();
                                                                            e.stopPropagation();

                                                                            const { toastConfirm } = require('@/utils/toastConfirm');

                                                                            toastConfirm('Cancel this battle?', async () => {
                                                                                // Optimistic: Remove immediately
                                                                                setBattles(prev => prev.filter(b => b.id !== battle.id));

                                                                                try {
                                                                                    const { cancelBattle } = await import('@/lib/backendApi');
                                                                                    await cancelBattle({ battleId: battle.id, userAddress: address });

                                                                                    toast.success("Battle Cancelled");
                                                                                    fetchBattles();
                                                                                } catch (err: any) {
                                                                                    console.error(err);
                                                                                    fetchBattles();
                                                                                    toast.error(err.message || "Network error cancelling battle");
                                                                                }
                                                                            });
                                                                        }}
                                                                        className="w-full px-4 py-2 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 font-bold text-[10px] uppercase tracking-wider hover:bg-red-500/20 transition-all border border-red-500/20 mt-1"
                                                                    >
                                                                        Cancel 🚫
                                                                    </button>
                                                                </>
                                                            );
                                                        }
                                                        return null;
                                                    })()}
                                                </div>

                                            </div>
                                        );

                                        if (isPending) {
                                            return <div key={battle.id} className="block cursor-default select-none opacity-90">{BattleCard}</div>;
                                        }

                                        return (
                                            <Link href={`/battle/${battle.id}`} key={battle.id} className="block cursor-pointer">
                                                {BattleCard}
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </>
                    ) : activeTab === 'leaderboard' ? (
                        <div className="max-w-2xl mx-auto space-y-6">
                            <div className="text-center mb-8">
                                <Trophy className="inline-block text-yellow-500 mb-2" size={48} />
                                <h2 className="text-3xl font-black uppercase italic tracking-tighter">Arena Kings</h2>
                                <p className="text-gray-500 dark:text-gray-400">The most victorious gladiators in the arena.</p>
                            </div>

                            <div className="bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/5 overflow-hidden shadow-xl">
                                {leaderboard.length === 0 ? (
                                    <div className="text-center py-12 text-gray-400">
                                        No matches recorded yet. Start fighting!
                                    </div>
                                ) : (
                                    leaderboard.map((user, index) => (
                                        <div key={user.wallet} className={`flex items-center gap-4 p-4 md:p-6 border-b border-gray-100 dark:border-white/5 last:border-0 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors ${index === 0 ? 'bg-yellow-500/10' : ''
                                            }`}>
                                            <div className={`w-10 h-10 md:w-12 md:h-12 flex items-center justify-center rounded-xl font-black text-lg md:text-xl shadow-inner ${index === 0 ? 'bg-yellow-500 text-white shadow-yellow-500/50' :
                                                index === 1 ? 'bg-gray-300 text-gray-700' :
                                                    index === 2 ? 'bg-orange-400 text-white' :
                                                        'bg-gray-200 dark:bg-white/10 text-gray-500 dark:text-gray-400'
                                                }`}>
                                                {index + 1}
                                            </div>

                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-bold text-base md:text-lg truncate text-gray-900 dark:text-white">
                                                        {user.username || 'Unknown Warrior'}
                                                    </h3>
                                                    {index === 0 && <span className="text-xl">👑</span>}
                                                </div>
                                                <div className="text-xs md:text-sm text-gray-500 dark:text-gray-400 font-mono">
                                                    @{user.userDetails?.twitterHandle || user.wallet.slice(0, 8)}
                                                </div>
                                            </div>

                                            <div className="text-right">
                                                <div className="text-xl md:text-2xl font-black text-blue-600 dark:text-blue-400">
                                                    {user.wins}
                                                </div>
                                                <div className="text-[10px] uppercase font-bold tracking-widest text-gray-400">Wins</div>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    ) : (
                        <TournamentList />
                    )}
                </div>
            </main>
        </div>
    );
}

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
