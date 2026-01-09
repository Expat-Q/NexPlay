import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { Toaster, toast } from 'react-hot-toast';
import { Shield, Trophy, Calendar, Users, Zap, Clock, ChevronRight, Play } from 'lucide-react';
import Navbar from '../../components/Navbar';
import Link from 'next/link';
import { getLeagueStatus, getFixtures } from '../../lib/leagueApi';

// Game route mapping
const GAME_ROUTES = {
    'word-connect': '/game/word-connect',
    'fill-box': '/game/fill-box',
    'obstacle': '/game/obstacle'
};

const GAME_NAMES = {
    'word-connect': 'Word Connect',
    'fill-box': 'Fill the Box',
    'obstacle': 'Obstacle Course'
};

// Helper to safely parse JSON or return if already object
const safeParse = (data: any) => {
    if (Array.isArray(data)) return data;
    if (typeof data === 'string') {
        try {
            return JSON.parse(data);
        } catch (e) {
            console.error("Failed to parse:", data);
            return [];
        }
    }
    return [];
};

export default function LeagueDashboard() {
    const router = useRouter();
    const { address } = useAccount();

    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState<any>(null);
    const [fixtures, setFixtures] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState<'fixtures' | 'squad'>('fixtures');

    useEffect(() => {
        if (address) {
            loadData();
        } else {
            setLoading(false);
        }
    }, [address]);

    const loadData = async () => {
        try {
            const s = await getLeagueStatus(address!);
            setStatus(s);

            if (s.active && s.registration) {
                const f = await getFixtures(address!);
                setFixtures(f);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const currentWeek = status?.season?.current_week || 1;

    // Filter fixtures
    const activeFixtures = fixtures.filter(f => f.week_num === currentWeek);
    const upcomingFixtures = fixtures.filter(f => f.week_num > currentWeek);
    const pastFixtures = fixtures.filter(f => f.week_num < currentWeek);

    if (loading) return <div className="min-h-screen bg-[#0a0b1e] text-white flex items-center justify-center">Loading League...</div>;

    // Unregistered State
    if (!status?.registration) {
        return (
            <div className="min-h-screen bg-[#0a0b1e] text-white pb-24">
                <Navbar />
                <div className="max-w-4xl mx-auto px-5 pt-32 text-center animate-fadeIn">
                    <h1 className="text-5xl font-black mb-6">Season Active!</h1>
                    <p className="text-gray-400 text-xl mb-12 max-w-2xl mx-auto">
                        The league is underway. Register your squad now to compete in the seasonal championship.
                    </p>
                    <Link href="/create" className="inline-flex items-center gap-3 bg-blue-600 hover:bg-blue-500 text-white px-8 py-4 rounded-2xl font-black text-xl transition-all hover:scale-105 shadow-[0_0_30px_rgba(37,99,235,0.4)]">
                        Register Squad <Shield />
                    </Link>
                </div>
            </div>
        );
    }

    const myTeam = status.registration;
    const players = safeParse(myTeam.players);
    const influencers = safeParse(myTeam.influencers);

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white pb-24 transition-colors">
            <Head><title>League Dashboard</title></Head>
            <Navbar />
            <Toaster position="top-center" />

            {/* Header Stats */}
            <div className="bg-white dark:bg-[#13152A] border-b border-gray-200 dark:border-white/5 pt-24 pb-8 px-5">
                <div className="max-w-5xl mx-auto flex flex-col md:flex-row justify-between items-end gap-6">
                    <div>
                        <div className="text-sm font-bold text-blue-500 uppercase tracking-widest mb-2">{myTeam.sport} League</div>
                        <h1 className="text-4xl font-black mb-2">{myTeam.team_name}</h1>
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                            <span className="flex items-center gap-1"><Users size={14} /> {players.length} Players</span>
                            <span className="flex items-center gap-1"><Zap size={14} /> {influencers.length} Influencers</span>
                        </div>
                    </div>

                    <div className="flex gap-4">
                        <div className="bg-gray-100 dark:bg-white/5 p-4 rounded-2xl min-w-[100px] text-center">
                            <div className="text-xs font-bold text-gray-500 uppercase">Rank</div>
                            <div className="text-2xl font-black"># --</div>
                        </div>
                        <div className="bg-gray-100 dark:bg-white/5 p-4 rounded-2xl min-w-[100px] text-center border border-blue-500/30 bg-blue-500/5">
                            <div className="text-xs font-bold text-blue-500 uppercase">Points</div>
                            <div className="text-2xl font-black text-blue-500">{myTeam.league_points}</div>
                        </div>
                        <div className="bg-gray-100 dark:bg-white/5 p-4 rounded-2xl min-w-[120px] text-center">
                            <div className="text-xs font-bold text-gray-500 uppercase">Record</div>
                            <div className="text-2xl font-black">{myTeam.wins}-{myTeam.draws}-{myTeam.losses}</div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-5xl mx-auto px-5 mt-8">

                {/* TABS */}
                <div className="flex gap-8 border-b border-gray-200 dark:border-white/10 mb-8">
                    <button
                        onClick={() => setActiveTab('fixtures')}
                        className={`pb-4 text-sm font-bold uppercase tracking-wider border-b-2 transition-colors ${activeTab === 'fixtures' ? 'border-blue-500 text-blue-500' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        Active Fixtures
                    </button>
                    <button
                        onClick={() => setActiveTab('squad')}
                        className={`pb-4 text-sm font-bold uppercase tracking-wider border-b-2 transition-colors ${activeTab === 'squad' ? 'border-blue-500 text-blue-500' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        My Squad
                    </button>
                    <Link href="/leaderboard" className="pb-4 text-sm font-bold uppercase tracking-wider border-b-2 border-transparent text-gray-500 hover:text-gray-300">
                        Leaderboard
                    </Link>
                </div>

                {/* Fixtures Tab */}
                {activeTab === 'fixtures' && (
                    <div className="space-y-8 animate-fadeIn">

                        {/* Current Week Section */}
                        <div>
                            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                                <span className="w-2 h-8 bg-blue-500 rounded-full"></span>
                                Week {currentWeek} Fixtures - {GAME_NAMES[activeFixtures[0]?.game_type as keyof typeof GAME_NAMES] || 'Unknown Game'}
                            </h3>

                            <div className="grid gap-4">
                                {activeFixtures.length === 0 ? (
                                    <div className="p-8 bg-white dark:bg-[#13152A] rounded-2xl border border-dashed border-gray-300 dark:border-white/10 text-center text-gray-500">
                                        No fixtures for this week yet.
                                    </div>
                                ) : (
                                    activeFixtures.map(match => {
                                        const isHome = match.home_owner === address;
                                        const opponentName = isHome ? match.away_team_name : match.home_team_name;
                                        const myScore = isHome ? match.home_score : match.away_score;
                                        const status = isHome ? match.home_status : match.away_status;
                                        const isCompleted = match.status === 'completed';

                                        return (
                                            <div key={match.id} className="bg-white dark:bg-[#13152A] p-6 rounded-2xl border border-gray-200 dark:border-white/10 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm hover:shadow-md transition-shadow">

                                                {/* Matchup Info */}
                                                <div className="flex-1 flex items-center justify-between w-full md:w-auto">
                                                    <div className="text-center w-1/3">
                                                        <div className="text-sm font-bold text-gray-500 mb-1">YOU</div>
                                                        <div className="font-black text-xl">{myTeam.team_name}</div>
                                                        {status === 'played' && <div className="text-blue-500 font-mono font-bold mt-1">{myScore} pts</div>}
                                                    </div>
                                                    <div className="text-center px-4">
                                                        <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">VS</div>
                                                        <div className="text-3xl font-black text-gray-200 dark:text-white/10">⚡</div>
                                                    </div>
                                                    <div className="text-center w-1/3">
                                                        <div className="text-sm font-bold text-gray-500 mb-1">OPPONENT</div>
                                                        <div className="font-bold text-lg">{opponentName}</div>
                                                        {isCompleted && (
                                                            <div className="text-gray-500 font-mono font-bold mt-1">
                                                                {isHome ? match.away_score : match.home_score} pts
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Action */}
                                                <div className="w-full md:w-auto flex justify-center">
                                                    {status === 'pending' && !isCompleted ? (
                                                        <button
                                                            onClick={() => router.push(`${GAME_ROUTES[match.game_type as keyof typeof GAME_ROUTES]}?battleId=${match.id}`)}
                                                            className="bg-blue-600 hover:bg-blue-500 text-white px-8 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-blue-600/20"
                                                        >
                                                            <Play size={18} fill="currentColor" /> Play Match
                                                        </button>
                                                    ) : (
                                                        <div className="bg-gray-100 dark:bg-white/5 px-6 py-2 rounded-xl text-sm font-bold text-gray-500 flex items-center gap-2">
                                                            <CheckCircle status={status} matchStatus={match.status} />
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        {/* Upcoming */}
                        {upcomingFixtures.length > 0 && (
                            <div className="opacity-60">
                                <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-gray-500">
                                    <Calendar size={18} /> Upcoming Weeks
                                </h3>
                                <div className="grid gap-4">
                                    {upcomingFixtures.map(match => (
                                        <div key={match.id} className="bg-white dark:bg-[#13152A] p-4 rounded-xl border border-gray-200 dark:border-white/5 flex justify-between items-center text-gray-500">
                                            <span className="font-bold">Week {match.week_num}</span>
                                            <span>{GAME_NAMES[match.game_type as keyof typeof GAME_NAMES]}</span>
                                            <span className="text-sm">Opens later</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                    </div>
                )}

                {/* Squad Tab */}
                {activeTab === 'squad' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 animate-fadeIn">
                        {/* Influencers */}
                        <div className="bg-white dark:bg-[#13152A] p-6 rounded-2xl border border-gray-200 dark:border-white/10">
                            <h3 className="font-bold mb-4 text-purple-500 flex items-center gap-2"><Zap size={18} /> Active Influencers</h3>
                            <div className="space-y-3">
                                {influencers.map((inf: any, i: number) => (
                                    <div key={i} className="flex items-center gap-3 p-3 bg-purple-500/5 rounded-xl border border-purple-500/10">
                                        <div className="w-10 h-10 rounded-full bg-purple-500 text-white flex items-center justify-center font-bold">
                                            {typeof inf === 'string' ? inf[0] : inf.handle[0]}
                                        </div>
                                        <div>
                                            <div className="font-bold">@{typeof inf === 'string' ? inf : inf.handle}</div>
                                            <div className="text-xs text-purple-400">Boost Active</div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Roster */}
                        <div className="bg-white dark:bg-[#13152A] p-6 rounded-2xl border border-gray-200 dark:border-white/10">
                            <h3 className="font-bold mb-4 flex items-center gap-2"><Users size={18} /> Roster</h3>
                            <div className="grid grid-cols-2 gap-3">
                                {players.map((p: any, i: number) => (
                                    <div key={i} className="p-2 bg-gray-50 dark:bg-white/5 rounded-lg text-sm truncate flex items-center gap-2">
                                        <div className="w-6 h-6 bg-gray-200 dark:bg-white/10 rounded-full flex items-center justify-center text-[10px]">
                                            {p.username?.[0] || 'P'}
                                        </div>
                                        {p.username || p.address?.slice(0, 8)}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function CheckCircle({ status, matchStatus }: { status: string, matchStatus: string }) {
    if (status === 'played' && matchStatus !== 'completed') return <span>Score Submitted (Waiting for Opponent)</span>;
    if (matchStatus === 'completed') return <span>Match Completed</span>;
    return <span>Pending</span>;
}
