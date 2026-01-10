import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { Toaster, toast } from 'react-hot-toast';
import { Shield, Trophy, Calendar, Users, Zap, Clock, ChevronRight, Play } from 'lucide-react';
import Navbar from '../../components/Navbar';
import Link from 'next/link';
import { getLeagueStatus, getFixtures, getLeagueStandings, getLeagueSettings } from '../../lib/leagueApi';
import LeagueTable from '../../components/LeagueTable';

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
    const [standings, setStandings] = useState<any[]>([]);
    const [rewardSettings, setRewardSettings] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<'standings' | 'fixtures'>('standings');

    useEffect(() => {
        if (address) {
            loadData();
        } else {
            setLoading(false);
        }
    }, [address]);

    const loadData = async () => {
        try {
            // Updated to fetch settings as well
            const [s, st, settings] = await Promise.all([
                getLeagueStatus(address!),
                getLeagueStandings(),
                getLeagueSettings()
            ]);

            setStatus(s);
            setStandings(st);
            setRewardSettings(settings?.reward_pool);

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

    // Top 3 Logic
    const top3 = standings.slice(0, 3);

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

                    {/* REWARD POOL CARD */}
                    <div className="flex-1 w-full md:max-w-lg">
                        <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-2xl p-5 relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-3 opacity-20">
                                <Trophy size={48} className="text-indigo-400" />
                            </div>
                            <div className="text-center mb-4">
                                <div className="text-sm font-bold text-orange-500 uppercase tracking-widest mb-1">Weekly Reward Pool</div>
                                <div className="text-4xl font-black text-indigo-400">
                                    {rewardSettings ? rewardSettings.amount : 50} <span className="text-2xl text-indigo-400/70">{rewardSettings ? rewardSettings.currency : 'USDC'}</span>
                                </div>
                                <div className="flex justify-center gap-4 mt-2 text-xs font-bold text-gray-500">
                                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500"></span> 1st: {rewardSettings?.distribution['1st'] || 25}</span>
                                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-400"></span> 2nd: {rewardSettings?.distribution['2nd'] || 15}</span>
                                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-700"></span> 3rd: {rewardSettings?.distribution['3rd'] || 10}</span>
                                </div>
                            </div>

                            <div className="border-t border-indigo-500/10 pt-3 flex justify-between text-center">
                                <div>
                                    <div className="text-lg font-bold text-emerald-400">{rewardSettings?.allocation?.creator || 60}%</div>
                                    <div className="text-[10px] font-bold text-gray-500 uppercase">Creator</div>
                                </div>
                                <div>
                                    <div className="text-lg font-bold text-blue-400">{rewardSettings?.allocation?.players || 30}%</div>
                                    <div className="text-[10px] font-bold text-gray-500 uppercase">Players</div>
                                </div>
                                <div>
                                    <div className="text-lg font-bold text-purple-400">{rewardSettings?.allocation?.treasury || 10}%</div>
                                    <div className="text-[10px] font-bold text-gray-500 uppercase">Treasury</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-5xl mx-auto px-5 mt-8">

                {/* TABS */}
                <div className="flex gap-8 border-b border-gray-200 dark:border-white/10 mb-8">
                    <button
                        onClick={() => setActiveTab('standings')}
                        className={`pb-4 text-sm font-bold uppercase tracking-wider border-b-2 transition-colors ${activeTab === 'standings' ? 'border-blue-500 text-blue-500' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        League Table
                    </button>
                    <button
                        onClick={() => setActiveTab('fixtures')}
                        className={`pb-4 text-sm font-bold uppercase tracking-wider border-b-2 transition-colors ${activeTab === 'fixtures' ? 'border-blue-500 text-blue-500' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        Active Fixtures
                    </button>
                </div>

                {/* Standings Tab (Default) */}
                {activeTab === 'standings' && (
                    <div className="animate-fadeIn space-y-8">

                        {/* Top 3 Showcase */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {/* 2nd Place */}
                            <div className="order-2 md:order-1 bg-gradient-to-br from-gray-300 to-gray-400 dark:from-gray-800 dark:to-gray-700/50 p-[1px] rounded-2xl md:mt-8">
                                <div className="bg-white dark:bg-[#13152A] rounded-2xl p-6 h-full text-center relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-2 text-6xl font-black text-gray-200 dark:text-white/5 select-none -mr-4 -mt-4">2</div>
                                    <div className="w-16 h-16 mx-auto bg-gray-300 rounded-full flex items-center justify-center text-2xl font-black text-gray-700 mb-3 shadow-lg ring-4 ring-gray-200 dark:ring-white/10">
                                        {top3[1]?.team_name?.[0] || '-'}
                                    </div>
                                    <div className="font-bold text-lg truncate">{top3[1]?.team_name || 'Empty'}</div>
                                    <div className="text-sm text-gray-500 mb-2">{top3[1] ? `${top3[1].wins}-${top3[1].draws}-${top3[1].losses}` : '-'}</div>
                                    <div className="text-2xl font-black text-gray-400">{top3[1]?.league_points || 0} pts</div>
                                </div>
                            </div>

                            {/* 1st Place */}
                            <div className="order-1 md:order-2 bg-gradient-to-br from-yellow-300 to-yellow-500 p-[2px] rounded-2xl shadow-xl shadow-yellow-500/20 z-10">
                                <div className="bg-white dark:bg-[#13152A] rounded-2xl p-8 h-full text-center relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-2 text-6xl font-black text-yellow-500/10 select-none -mr-4 -mt-4">1</div>
                                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-yellow-500 text-yellow-900 text-xs font-bold px-3 py-1 rounded-full shadow-lg flex items-center gap-1">
                                        <Trophy size={12} /> LEADER
                                    </div>
                                    <div className="w-20 h-20 mx-auto bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center text-3xl font-black text-white mb-4 shadow-lg ring-4 ring-yellow-200 dark:ring-yellow-500/20">
                                        {top3[0]?.team_name?.[0] || '-'}
                                    </div>
                                    <div className="font-black text-xl truncate mb-1">{top3[0]?.team_name || 'Empty'}</div>
                                    <div className="text-sm text-gray-500 mb-4 font-mono">{top3[0] ? `${top3[0].wins}-${top3[0].draws}-${top3[0].losses}` : '-'}</div>
                                    <div className="text-4xl font-black text-yellow-500">{top3[0]?.league_points || 0} <span className="text-lg text-gray-400">pts</span></div>
                                </div>
                            </div>

                            {/* 3rd Place */}
                            <div className="order-3 bg-gradient-to-br from-orange-300 to-orange-500 dark:from-orange-800 dark:to-orange-700/50 p-[1px] rounded-2xl md:mt-8">
                                <div className="bg-white dark:bg-[#13152A] rounded-2xl p-6 h-full text-center relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-2 text-6xl font-black text-orange-500/10 select-none -mr-4 -mt-4">3</div>
                                    <div className="w-16 h-16 mx-auto bg-orange-400 rounded-full flex items-center justify-center text-2xl font-black text-white mb-3 shadow-lg ring-4 ring-orange-200 dark:ring-white/10">
                                        {top3[2]?.team_name?.[0] || '-'}
                                    </div>
                                    <div className="font-bold text-lg truncate">{top3[2]?.team_name || 'Empty'}</div>
                                    <div className="text-sm text-gray-500 mb-2">{top3[2] ? `${top3[2].wins}-${top3[2].draws}-${top3[2].losses}` : '-'}</div>
                                    <div className="text-2xl font-black text-orange-500">{top3[2]?.league_points || 0} pts</div>
                                </div>
                            </div>
                        </div>

                        <LeagueTable data={standings} title="Season Standings" />
                    </div>
                )}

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
            </div>
        </div>
    );
}

function CheckCircle({ status, matchStatus }: { status: string, matchStatus: string }) {
    if (status === 'played' && matchStatus !== 'completed') return <span>Score Submitted (Waiting for Opponent)</span>;
    if (matchStatus === 'completed') return <span>Match Completed</span>;
    return <span>Pending</span>;
}
