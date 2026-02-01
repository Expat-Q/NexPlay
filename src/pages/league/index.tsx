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
    'checkers': '/game/checkers',
    'word-connect': '/game/word-connect',
    'ludo': '/game/ludo',
    'fill-box': '/game/fill-box',
    'obstacle': '/game/obstacle'
};

const GAME_NAMES = {
    'checkers': 'Checkers Royale',
    'word-connect': 'Word Connect',
    'ludo': 'Ludo Royale',
    'fill-box': 'Fill the Box',
    'obstacle': 'Obstacle Course'
};

const getWeeklyGameType = (week: number) => {
    if (week === 1) return 'checkers';
    if (week === 2) return 'word-connect';
    if (week === 3) return 'ludo';
    return 'checkers';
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

// Helper Component for Countdown
const Countdown = ({ targetDate }: { targetDate: string }) => {
    const [timeLeft, setTimeLeft] = useState("");

    useEffect(() => {
        const update = () => {
            const now = new Date().getTime();
            const target = new Date(targetDate).getTime();
            const diff = target - now;

            if (diff <= 0) {
                setTimeLeft("00d 00h 00m 00s");
                return;
            }

            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((diff % (1000 * 60)) / 1000);

            setTimeLeft(`${days}d ${hours}h ${minutes}m ${seconds}s`);
        };
        const timer = setInterval(update, 1000);
        update();
        return () => clearInterval(timer);
    }, [targetDate]);

    return <span className="font-mono text-yellow-400">{timeLeft}</span>;
}

export default function LeagueDashboard() {
    const router = useRouter();
    const { address } = useAccount();

    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState<any>(null); // { phase, registrationOpen, leagueActive, dates }
    const [fixtures, setFixtures] = useState<any[]>([]);
    const [standings, setStandings] = useState<any[]>([]);
    const [rewardSettings, setRewardSettings] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<'standings' | 'fixtures' | '1v1'>('standings');
    const [leaderboard1v1, setLeaderboard1v1] = useState<any[]>([]);
    const [loading1v1, setLoading1v1] = useState(false);

    useEffect(() => {
        if (activeTab === '1v1' && leaderboard1v1.length === 0) {
            load1v1();
        }
    }, [activeTab]);

    const load1v1 = async () => {
        try {
            setLoading1v1(true);
            const response = await fetch("/api/leaderboard?sortBy=wins&limit=50");
            const data = await response.json();
            setLeaderboard1v1(data.leaderboard || []);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading1v1(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [address]);

    const loadData = async () => {
        try {
            // Updated to fetch settings as well
            const [s, st, settings] = await Promise.all([
                address ? getLeagueStatus(address) : Promise.resolve({ active: false }),
                getLeagueStandings(),
                getLeagueSettings()
            ]);

            setStatus(s);
            setStandings(st);
            setRewardSettings(settings?.reward_pool);

            // Fetch GLOBAL fixtures (custom filter in UI)
            const f = await getFixtures('');
            setFixtures(f);
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const currentWeek = status?.season?.current_week || 1;
    const currentWeekGame = getWeeklyGameType(currentWeek);

    // Filter fixtures
    const activeFixtures = fixtures.filter(f => f.week_num === currentWeek);
    const upcomingFixtures = fixtures.filter(f => f.week_num > currentWeek);

    if (loading) return <div className="min-h-screen bg-[#0a0b1e] text-white flex items-center justify-center">Loading League...</div>;

    const myTeam = status?.registration;
    // const players = safeParse(myTeam.players);
    // const influencers = safeParse(myTeam.influencers);

    // Top 3 Logic
    const top3 = standings.slice(0, 3);
    const isPreSeason = status?.phase === 'PRE_SEASON';
    const isActive = status?.phase === 'ACTIVE';

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white pb-24 transition-colors">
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
                            <span className={`px-3 py-1 rounded-full border text-xs font-bold uppercase tracking-widest backdrop-blur-md
                                ${isPreSeason ? 'bg-orange-500/10 border-orange-500/20 text-orange-400' : 'bg-white/10 border-white/10 text-blue-300'}
                            `}>
                                {isPreSeason ? 'Pre-Season' : `Season ${status?.seasonId || 1}`}
                            </span>
                            <span className="text-gray-400 text-sm font-medium tracking-wide">
                                {isPreSeason ? 'Preparing for Launch' : `Week ${currentWeek}`}
                            </span>
                        </div>
                        <h1 className="text-5xl md:text-6xl font-black tracking-tight mb-2 bg-clip-text text-transparent bg-gradient-to-r from-white via-white to-gray-400">
                            {isPreSeason ? 'Season Starting In:' : 'Championship'}
                        </h1>
                        {isPreSeason && (
                            <div className="text-4xl font-mono text-yellow-400 mb-2">
                                <Countdown targetDate={status?.dates?.registrationDeadline} />
                            </div>
                        )}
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
                    <button
                        onClick={() => setActiveTab('1v1')}
                        className={`pb-4 text-sm font-bold uppercase tracking-wider border-b-2 transition-all flex items-center gap-2 ${activeTab === '1v1' ? 'border-red-500 text-red-500' : 'border-transparent text-gray-500 hover:text-gray-300'}`}
                    >
                        1v1 Standings <span className="bg-red-500 text-white text-[10px] px-1.5 rounded-full">LIVE</span>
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

                        {/* CTA for No Squad */}
                        {!myTeam && (
                            <div className="text-center py-12 bg-white dark:bg-white/5 rounded-2xl border border-gray-200 dark:border-white/10 mb-8">
                                <h3 className="text-xl font-bold mb-2">Join the League</h3>
                                <p className="text-gray-500 mb-6 max-w-md mx-auto">Create your squad to compete in weekly arcade games and win prizes.</p>
                                <Link href="/create" className="inline-block px-8 py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-500 transition-colors shadow-lg shadow-blue-600/20">
                                    Register Squad
                                </Link>
                            </div>
                        )}

                        {/* Current Week Header */}
                        <div>
                            <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                                <span className="w-2 h-8 bg-blue-500 rounded-full"></span>
                                Week {currentWeek} Fixtures - {GAME_NAMES[currentWeekGame as keyof typeof GAME_NAMES] || 'Unknown Game'}
                            </h3>

                            <div className="grid gap-4">
                                {activeFixtures.length === 0 ? (
                                    <div className="p-8 bg-white dark:bg-[#13152A] rounded-2xl border border-dashed border-gray-300 dark:border-white/10 text-center text-gray-500">
                                        No fixtures for this week yet.
                                    </div>
                                ) : (
                                    <>
                                        {/* My Matches (Only if has team) */}
                                        {myTeam && activeFixtures.filter(m => m.home_owner === address || m.away_owner === address).length > 0 && (
                                            <div className="mb-8">
                                                <h4 className="text-sm font-bold uppercase text-gray-500 tracking-widest mb-4">Your Matches</h4>
                                                {activeFixtures.filter(m => m.home_owner === address || m.away_owner === address).map(match => {
                                                    const isHome = match.home_owner === address;
                                                    const opponentName = isHome ? match.away_team_name : match.home_team_name;
                                                    const myScore = isHome ? match.home_score : match.away_score;
                                                    const status = isHome ? match.home_status : match.away_status;
                                                    const isCompleted = match.status === 'completed';

                                                    return (
                                                        <div key={match.id} className="bg-gradient-to-r from-blue-900/20 to-purple-900/20 p-6 rounded-2xl border border-blue-500/30 flex flex-col md:flex-row items-center justify-between gap-6 shadow-lg relative overflow-hidden mb-4">
                                                            <div className="absolute top-0 left-0 w-1 h-full bg-blue-500"></div>
                                                            <div className="flex-1 flex items-center justify-between w-full md:w-auto z-10">
                                                                <div className="text-center w-1/3">
                                                                    <div className="text-sm font-bold text-gray-400 mb-1">YOU</div>
                                                                    <div className="font-black text-xl text-white">{myTeam.team_name}</div>
                                                                    {status === 'played' && <div className="text-blue-400 font-mono font-bold mt-1">{myScore} pts</div>}
                                                                </div>
                                                                <div className="text-center px-4">
                                                                    <div className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">VS</div>
                                                                    <div className="text-3xl font-black text-white/20">⚡</div>
                                                                </div>
                                                                <div className="text-center w-1/3">
                                                                    <div className="text-sm font-bold text-gray-400 mb-1">OPPONENT</div>
                                                                    <div className="font-bold text-lg text-white">{opponentName}</div>
                                                                    {isCompleted && (
                                                                        <div className="text-gray-500 font-mono font-bold mt-1">
                                                                            {isHome ? match.away_score : match.home_score} pts
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <div className="w-full md:w-auto flex justify-center z-10">
                                                                {status === 'pending' && !isCompleted ? (
                                                                    <button
                                                                        onClick={() => isActive ? router.push(`${GAME_ROUTES[currentWeekGame as keyof typeof GAME_ROUTES]}?battleId=${match.id}`) : toast.error("Season has not started!")}
                                                                        disabled={!isActive}
                                                                        className={`px-8 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg transition-all 
                                                                            ${isActive
                                                                                ? 'bg-blue-600 hover:bg-blue-500 text-white cursor-pointer hover:scale-105 shadow-blue-600/20'
                                                                                : 'bg-gray-700 text-gray-400 cursor-not-allowed opacity-50'
                                                                            }`}
                                                                    >
                                                                        {isActive ? <><Play size={18} fill="currentColor" /> Play Match</> : '⏳ Pre-Season Locked'}
                                                                    </button>
                                                                ) : (
                                                                    <div className="bg-black/20 px-6 py-2 rounded-xl text-sm font-bold text-gray-400 flex items-center gap-2 border border-white/5">
                                                                        <CheckCircle status={status} matchStatus={match.status} />
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}

                                        {/* Simulated Matches Divider */}
                                        <div className="mt-8 mb-4 flex items-center gap-4">
                                            <div className="h-[1px] flex-1 bg-white/5"></div>
                                            <span className="text-xs font-bold uppercase text-gray-500 tracking-widest">Global Activity</span>
                                            <div className="h-[1px] flex-1 bg-white/5"></div>
                                        </div>

                                        {/* Simulated Matches List */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 opacity-90">
                                            {activeFixtures.filter(m => m.home_owner !== address && m.away_owner !== address).map(match => (
                                                <div key={match.id} className="bg-[#13152A] p-4 rounded-xl border border-white/5 flex items-center justify-between text-sm hover:border-white/10 transition-colors">
                                                    <div className="w-[40%] text-right font-medium text-gray-300 truncate pr-2">{match.home_team_name}</div>
                                                    <div className="text-xs font-bold text-gray-600 bg-black/20 px-2 py-1 rounded">VS</div>
                                                    <div className="w-[40%] text-left font-medium text-gray-300 truncate pl-2">{match.away_team_name}</div>

                                                    {match.status === 'completed' && (
                                                        <div className="absolute right-2 text-[10px] bg-green-900/40 text-green-400 px-1.5 py-0.5 rounded border border-green-500/20">
                                                            {match.home_score} - {match.away_score}
                                                        </div>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Upcoming */}
                        {upcomingFixtures.length > 0 && (
                            <div className="opacity-60 pt-8 border-t border-white/5">
                                <h3 className="text-lg font-bold mb-4 flex items-center gap-2 text-gray-500">
                                    <Calendar size={18} /> Upcoming Weeks
                                </h3>
                                <div className="grid gap-4">
                                    {upcomingFixtures.map(match => (
                                        <div key={match.id} className="bg-white dark:bg-[#13152A] p-4 rounded-xl border border-gray-200 dark:border-white/5 flex justify-between items-center text-gray-500">
                                            <span className="font-bold">Week {match.week_num}</span>
                                            <span>{GAME_NAMES[getWeeklyGameType(match.week_num) as keyof typeof GAME_NAMES]}</span>
                                            <span className="text-sm">Opens later</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                    </div>
                )}
                {/* 1v1 Tab */}
                {activeTab === '1v1' && (
                    <div className="animate-fadeIn">
                        {loading1v1 ? (
                            <div className="flex justify-center py-20">
                                <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
                            </div>
                        ) : leaderboard1v1.length === 0 ? (
                            <div className="text-center py-20 bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10">
                                <div className="text-6xl mb-4">⚔️</div>
                                <h2 className="text-2xl font-bold mb-4">No Battle Champions Yet</h2>
                                <Link href="/battle" className="inline-block px-8 py-3 bg-red-600 text-white rounded-xl font-bold">
                                    Enter Arena
                                </Link>
                            </div>
                        ) : (
                            <div className="bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10 overflow-hidden shadow-xl dark:shadow-none">
                                {/* Header */}
                                <div className="px-6 py-4 border-b border-gray-100 dark:border-white/5 flex justify-between items-center bg-gray-50/50 dark:bg-white/5">
                                    <h3 className="font-bold text-lg flex items-center gap-2">
                                        <Trophy size={18} className="text-red-500" />
                                        1v1 Battle Rankings
                                    </h3>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="bg-gray-50 dark:bg-[#0f1021] text-xs font-bold uppercase text-gray-500 tracking-wider">
                                                <th className="p-4 pl-6">#</th>
                                                <th className="p-4 w-full">Player</th>
                                                <th className="p-4 text-center">Wins</th>
                                                <th className="p-4 text-center">XP</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                                            {leaderboard1v1.map((player: any, idx: number) => {
                                                const rankColor = idx === 0 ? 'bg-yellow-500 text-white shadow-lg shadow-yellow-500/40' :
                                                    idx === 1 ? 'bg-gray-400 text-white' :
                                                        idx === 2 ? 'bg-orange-500 text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-500';

                                                return (
                                                    <tr key={player.owner_wallet} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group">
                                                        <td className="p-4 pl-6">
                                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm ${rankColor}`}>
                                                                {player.rank}
                                                            </div>
                                                        </td>
                                                        <td className="p-4">
                                                            <div className="flex items-center gap-4">
                                                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-orange-600 flex items-center justify-center text-lg shadow-lg group-hover:scale-110 transition-transform text-white font-bold">
                                                                    {player.owner_avatar ? (
                                                                        <img
                                                                            src={player.owner_avatar}
                                                                            alt={player.owner_username}
                                                                            className="w-full h-full rounded-xl object-cover"
                                                                            onError={(e: any) => {
                                                                                e.target.src = `https://unavatar.io/${player.owner_username}`;
                                                                            }}
                                                                        />
                                                                    ) : (
                                                                        player.owner_username?.[0]?.toUpperCase() || '?'
                                                                    )}
                                                                </div>
                                                                <div>
                                                                    <div className="font-bold text-sm md:text-base group-hover:text-red-500 transition-colors">
                                                                        {player.owner_username || 'Unknown'}
                                                                    </div>
                                                                    <div className="text-xs text-gray-500 font-mono">
                                                                        {/* Simple format */}
                                                                        {player.owner_wallet ? `${player.owner_wallet.slice(0, 4)}...${player.owner_wallet.slice(-4)}` : ''}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="p-4 text-center font-black text-xl text-red-500">
                                                            {player.score}
                                                        </td>
                                                        <td className="p-4 text-center font-bold text-orange-500 text-sm">
                                                            {player.xp?.toLocaleString() || 0}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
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
