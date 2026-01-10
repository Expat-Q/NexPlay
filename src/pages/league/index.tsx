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

    const myTeam = status?.registration;
    // const players = safeParse(myTeam.players);
    // const influencers = safeParse(myTeam.influencers);

    // Top 3 Logic
    const top3 = standings.slice(0, 3);

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white pb-24 transition-colors">
            <Head><title>League Dashboard</title></Head>
            <Navbar />
            <Toaster position="top-center" />

            {/* Unregistered Banner */}
            {!myTeam && (status?.active) && (
                <div className="bg-blue-600/10 border-b border-blue-500/20 text-center py-3 pt-24 px-4">
                    <div className="flex flex-col md:flex-row items-center justify-center gap-4">
                        <span className="text-blue-200 font-bold">You are viewing the league as a guest. Register a squad to compete!</span>
                        <Link href="/create" className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-full font-bold text-sm shadow-lg shadow-blue-600/20 transition-all flex items-center gap-2">
                            Register Squad <Shield size={16} />
                        </Link>
                    </div>
                </div>
            )}
            <Head><title>League Dashboard</title></Head>
            <Navbar />
            <Toaster position="top-center" />

            {/* Premium Header Section */}
            <div className="relative bg-[#0a0b1e] text-white pt-28 pb-12 overflow-hidden">
                {/* Background Glows */}
                <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0">
                    <div className="absolute top-[-10%] left-[20%] w-[500px] h-[500px] bg-blue-600/20 rounded-full blur-[120px]"></div>
                    <div className="absolute top-[10%] right-[10%] w-[300px] h-[300px] bg-purple-600/20 rounded-full blur-[100px]"></div>
                </div>

                <div className="relative z-10 max-w-6xl mx-auto px-5 flex flex-col md:flex-row items-end justify-between gap-8">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10 text-xs font-bold uppercase tracking-widest text-blue-300 backdrop-blur-md">
                                Season {status?.season?.id || 1}
                            </span>
                            <span className="text-gray-400 text-sm font-medium tracking-wide">Week {currentWeek}</span>
                        </div>
                        <h1 className="text-5xl md:text-6xl font-black tracking-tight mb-2 bg-clip-text text-transparent bg-gradient-to-r from-white via-white to-gray-400">
                            Championship
                        </h1>
                        <p className="text-gray-400 text-lg max-w-xl">
                            Compete against the best managers for glory and the prize pool.
                        </p>
                    </div>

                    {/* Premium Reward Pool Card */}
                    <div className="w-full md:w-auto">
                        <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl p-4 md:p-6 shadow-2xl relative overflow-hidden group">
                            <div className="absolute inset-0 bg-gradient-to-br from-yellow-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>

                            <div className="relative z-10">
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <div className="text-xs font-bold text-yellow-500 uppercase tracking-widest mb-1">Weekly Prize Pool</div>
                                        <div className="text-4xl font-black text-white flex items-baseline gap-2">
                                            {rewardSettings ? rewardSettings.amount : 50}
                                            <span className="text-lg font-bold text-gray-400">{rewardSettings ? rewardSettings.currency : 'USDC'}</span>
                                        </div>
                                    </div>
                                    <div className="p-2 bg-yellow-500/10 rounded-lg">
                                        <Trophy className="text-yellow-500" size={24} />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-gray-400 font-medium">1st Place</span>
                                        <span className="font-bold text-white">{rewardSettings?.distribution['1st'] || 25} <span className="text-xs text-gray-500">USDC</span></span>
                                    </div>
                                    <div className="w-full h-[1px] bg-white/5"></div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-gray-400 font-medium">2nd Place</span>
                                        <span className="font-bold text-white opacity-80">{rewardSettings?.distribution['2nd'] || 15} <span className="text-xs text-gray-500">USDC</span></span>
                                    </div>
                                    <div className="w-full h-[1px] bg-white/5"></div>
                                    <div className="flex justify-between items-center text-sm">
                                        <span className="text-gray-400 font-medium">3rd Place</span>
                                        <span className="font-bold text-white opacity-60">{rewardSettings?.distribution['3rd'] || 10} <span className="text-xs text-gray-500">USDC</span></span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-6xl mx-auto px-5 mt-12">

                {/* TABS */}
                <div className="flex gap-8 border-b border-gray-200 dark:border-white/10 mb-12">
                    <button
                        onClick={() => setActiveTab('standings')}
                        className={`pb-4 text-sm font-bold uppercase tracking-wider border-b-2 transition-all ${activeTab === 'standings' ? 'border-blue-500 text-blue-500' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        League Table
                    </button>
                    <button
                        onClick={() => setActiveTab('fixtures')}
                        className={`pb-4 text-sm font-bold uppercase tracking-wider border-b-2 transition-all ${activeTab === 'fixtures' ? 'border-blue-500 text-blue-500' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        Active Fixtures
                    </button>
                </div>

                {/* Standings Tab (Default) */}
                {activeTab === 'standings' && (
                    <div className="animate-fadeIn space-y-12">

                        {/* Elegant Top 3 Showcase */}
                        <div className="grid grid-cols-3 gap-2 md:gap-6 items-end max-w-4xl mx-auto">
                            {/* 2nd Place */}
                            <div className="order-1">
                                <div className="bg-white dark:bg-[#13152A] border border-gray-200 dark:border-white/5 rounded-xl md:rounded-2xl p-2 md:p-6 text-center transform hover:-translate-y-1 transition-transform duration-300 shadow-xl">
                                    <div className="text-[10px] md:text-sm font-bold text-gray-400 uppercase tracking-widest mb-2 md:mb-4">Silver</div>
                                    <div className="w-10 h-10 md:w-16 md:h-16 mx-auto bg-gray-200 dark:bg-white/5 rounded-full flex items-center justify-center text-sm md:text-xl font-black text-gray-500 mb-2 md:mb-4">
                                        {top3[1]?.team_name?.[0] || '2'}
                                    </div>
                                    <h3 className="font-bold text-xs md:text-lg truncate mb-1">{top3[1]?.team_name || 'Empty'}</h3>
                                    <div className="text-sm md:text-2xl font-black text-gray-400">{top3[1]?.league_points || 0} pts</div>
                                </div>
                            </div>

                            {/* 1st Place */}
                            <div className="order-2 pb-4 md:pb-8">
                                <div className="bg-white dark:bg-[#13152A] border-t-2 md:border-t-4 border-yellow-500 rounded-xl md:rounded-2xl p-3 md:p-8 text-center transform hover:-translate-y-2 transition-transform duration-300 shadow-2xl shadow-yellow-500/5 relative">
                                    <div className="absolute -top-3 md:-top-5 left-1/2 -translate-x-1/2 bg-yellow-500 text-black text-[8px] md:text-xs font-black uppercase px-2 md:px-4 py-1 rounded-full shadow-lg flex items-center gap-1 whitespace-nowrap">
                                        <Trophy size={8} className="md:w-[10px] md:h-[10px]" fill="currentColor" /> Leader
                                    </div>
                                    <div className="w-14 h-14 md:w-24 md:h-24 mx-auto bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center text-xl md:text-3xl font-black text-white mb-3 md:mb-6 shadow-lg shadow-yellow-500/20 mt-2 md:mt-0">
                                        {top3[0]?.team_name?.[0] || '1'}
                                    </div>
                                    <h3 className="font-black text-sm md:text-2xl truncate mb-1">{top3[0]?.team_name || 'Empty'}</h3>
                                    <div className="text-lg md:text-4xl font-black text-yellow-500">{top3[0]?.league_points || 0} <span className="text-[10px] md:text-lg text-gray-400 font-bold">pts</span></div>
                                    <div className="mt-2 md:mt-4 text-[10px] md:text-xs font-bold text-emerald-500 bg-emerald-500/10 py-0.5 px-2 md:py-1 md:px-3 rounded-lg inline-block">
                                        {top3[0]?.wins || 0} Wins
                                    </div>
                                </div>
                            </div>

                            {/* 3rd Place */}
                            <div className="order-3">
                                <div className="bg-white dark:bg-[#13152A] border border-gray-200 dark:border-white/5 rounded-xl md:rounded-2xl p-2 md:p-6 text-center transform hover:-translate-y-1 transition-transform duration-300 shadow-xl">
                                    <div className="text-[10px] md:text-sm font-bold text-orange-700/60 uppercase tracking-widest mb-2 md:mb-4">Bronze</div>
                                    <div className="w-10 h-10 md:w-16 md:h-16 mx-auto bg-orange-100 dark:bg-white/5 rounded-full flex items-center justify-center text-sm md:text-xl font-black text-orange-800/50 mb-2 md:mb-4">
                                        {top3[2]?.team_name?.[0] || '3'}
                                    </div>
                                    <h3 className="font-bold text-xs md:text-lg truncate mb-1">{top3[2]?.team_name || 'Empty'}</h3>
                                    <div className="text-sm md:text-2xl font-black text-orange-800/60">{top3[2]?.league_points || 0} pts</div>
                                </div>
                            </div>
                        </div>

                        <LeagueTable data={standings} title="Season Standings" />
                    </div>
                )}

                {/* Fixtures Tab */}
                {activeTab === 'fixtures' && (
                    <div className="space-y-8 animate-fadeIn">

                        {!myTeam ? (
                            <div className="text-center py-20 bg-white dark:bg-white/5 rounded-2xl border border-gray-200 dark:border-white/10">
                                <h3 className="text-xl font-bold mb-2">My Fixtures</h3>
                                <p className="text-gray-500 mb-6">You must have a squad to view and play fixtures.</p>
                                <Link href="/create" className="inline-block px-8 py-3 bg-blue-600 text-white rounded-xl font-bold">
                                    Register Squad
                                </Link>
                            </div>
                        ) : (
                            <>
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
                            </>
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
