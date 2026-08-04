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
// Game route mapping
const GAME_ROUTES = {
    'checkers': '/game/checkers',
    'word-connect': '/game/word-connect',
    'connect4': '/game/connect4',
    'fill-box': '/game/fill-box',
    'obstacle': '/game/obstacle'
};

const GAME_NAMES = {
    'checkers': 'Checkers Royale',
    'word-connect': 'Word Connect',
    'connect4': 'Connect 4',
    'fill-box': 'Fill the Box',
    'obstacle': 'Obstacle Course'
};

const getWeeklyGameType = (week: number) => {
    if (week === 1) return 'checkers';
    if (week === 2) return 'word-connect';
    if (week === 3) return 'connect4';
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
                    <div className="space-y-16 animate-fadeIn pb-20">

                        {/* CTA for No Squad */}
                        {!myTeam && (
                            <div className="relative overflow-hidden bg-gradient-to-br from-blue-600 to-purple-600 rounded-2xl p-8 md:p-12 text-center text-white shadow-2xl shadow-blue-500/20 mb-8">
                                <div className="absolute top-0 left-0 w-full h-full bg-grid-white opacity-10"></div>
                                <div className="relative z-10">
                                    <h3 className="text-3xl font-black mb-4">Ready to Dominate?</h3>
                                    <p className="text-blue-100 text-lg mb-8 max-w-xl mx-auto">Create your ultimate squad and compete in weekly battles for glory and prizes.</p>
                                    <Link href="/create" className="inline-block px-8 py-4 bg-white text-blue-600 rounded-xl font-black text-lg hover:scale-105 transition-transform shadow-xl">
                                        Register Squad Now
                                    </Link>
                                </div>
                            </div>
                        )}

                        {/* Iterate Weeks */}
                        {Array.from(new Set(fixtures.map(f => f.week_num))).sort((a, b) => a - b).map(week => {
                            const weekFixtures = fixtures.filter(f => f.week_num === week);
                            const isCurrentWeek = week === currentWeek;
                            const weekGame = getWeeklyGameType(week);

                            // Matchday Grouping Logic
                            const matchdays: { id: number, matches: any[], teams: Set<string>, date: Date }[] = [];
                            // Sort fixtures to ensure deterministic order (Chronological creation)
                            const sortedFixtures = [...weekFixtures].sort((a, b) => (a._id || a.id || '').toString().localeCompare((b._id || b.id || '').toString()));

                            sortedFixtures.forEach(match => {
                                let placed = false;
                                for (const md of matchdays) {
                                    if (!md.teams.has(match.home_owner) && !md.teams.has(match.away_owner)) {
                                        md.matches.push(match);
                                        md.teams.add(match.home_owner);
                                        md.teams.add(match.away_owner);
                                        placed = true;
                                        break;
                                    }
                                }
                                if (!placed) {
                                    const d = status?.season?.start_date ? new Date(status.season.start_date) : new Date();
                                    // Offset by week (7 days) and matchday (1 day) - purely cosmetic simulation
                                    d.setDate(d.getDate() + ((week - 1) * 7) + matchdays.length);
                                    // Set a default time (e.g., 2 PM)
                                    d.setHours(14, 0, 0, 0);

                                    matchdays.push({
                                        id: matchdays.length + 1,
                                        matches: [match],
                                        teams: new Set([match.home_owner, match.away_owner]),
                                        date: new Date(d) // Use new Date object to prevent reference issues
                                    });
                                }
                            });

                            return (
                                <div key={week} className="relative">
                                    {/* Week Header */}
                                    <div className="flex items-center gap-4 mb-8">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-1.5 h-10 rounded-full ${isCurrentWeek ? 'bg-gradient-to-b from-blue-500 to-purple-500' : 'bg-gray-300 dark:bg-gray-700'}`}></div>
                                            <div>
                                                <h3 className={`text-3xl font-black uppercase tracking-tight ${isCurrentWeek ? 'text-blue-900 dark:text-white' : 'text-gray-400 dark:text-gray-500'}`}>Week {week}</h3>
                                                <div className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-widest">{GAME_NAMES[weekGame as keyof typeof GAME_NAMES] || 'Unknown Game'}</div>
                                            </div>
                                        </div>
                                        {isCurrentWeek && (
                                            <div className="px-3 py-1 rounded-full bg-red-500/10 text-red-500 text-xs font-bold uppercase tracking-widest border border-red-500/20 animate-pulse">
                                                Live
                                            </div>
                                        )}
                                    </div>

                                    {/* Matchdays */}
                                    <div className="space-y-12">
                                        {matchdays.map((md) => (
                                            <div key={md.id} className="relative">
                                                {/* Matchday Sub-Header */}
                                                <div className="flex items-center gap-4 mb-6 ml-2">
                                                    <div className="flex flex-col">
                                                        <div className="flex items-center gap-2 text-blue-500 font-bold uppercase tracking-widest text-xs mb-1">
                                                            <Calendar size={12} />
                                                            Matchday {md.id}
                                                        </div>
                                                        <div className="flex items-center gap-2 text-gray-400 font-medium text-sm">
                                                            <Clock size={12} />
                                                            {md.date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                        </div>
                                                    </div>
                                                    <div className="flex-1 h-[1px] bg-gray-200 dark:bg-white/5"></div>
                                                </div>

                                                {/* Fixtures Grid for Matchday */}
                                                <div className="grid gap-6">
                                                    {md.matches.map((match) => {
                                                        const isHome = match.home_owner === address;
                                                        const isAway = match.away_owner === address;
                                                        const isMyMatch = isHome || isAway;
                                                        const isCompleted = match.status === 'completed';

                                                        // Global Index Calculation
                                                        const globalIndex = fixtures.findIndex(f => f._id === (match._id || match.id) || f.id === (match.id || match._id));

                                                        // Winner Logic
                                                        const homeWin = match.home_score > match.away_score;
                                                        const awayWin = match.away_score > match.home_score;

                                                        return (
                                                            <div key={match._id || match.id} className={`group relative rounded-2xl border transition-all duration-300 overflow-hidden
                                                                ${isMyMatch
                                                                    ? 'bg-gradient-to-br from-blue-50/50 to-white dark:from-[#13152A] dark:to-[#0B0C18] border-blue-500/40 shadow-xl shadow-blue-500/10 scale-[1.01]'
                                                                    : 'bg-white dark:bg-[#13152A] dark:bg-gradient-to-br dark:from-[#13152A] dark:to-[#0B0C18] border-gray-200 dark:border-white/5 hover:border-blue-500/20 hover:shadow-lg'
                                                                }
                                                            `}>
                                                                {/* Match Number Badge */}
                                                                <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-gray-100 dark:bg-white/5 backdrop-blur-md px-3 py-0.5 rounded-b-lg border-x border-b border-gray-200 dark:border-white/5 z-20">
                                                                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.2em]">
                                                                        Match {globalIndex !== -1 ? globalIndex + 1 : '?'} • {md.date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                                    </span>
                                                                </div>

                                                                {/* Background Gradient for My Match */}
                                                                {isMyMatch && <div className="absolute inset-0 bg-gradient-to-r from-blue-600/5 via-transparent to-purple-600/5 pointer-events-none"></div>}

                                                                <div className="relative p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-8 md:gap-12">

                                                                    {/* HOME TEAM */}
                                                                    <div className="flex-1 flex items-center gap-6 w-full md:w-auto overflow-hidden">
                                                                        <div className="relative shrink-0">
                                                                            <div className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl flex items-center justify-center font-black text-2xl shadow-2xl overflow-hidden ring-4 ring-offset-2 ring-offset-white dark:ring-offset-[#13152A]
                                                                                ${homeWin && isCompleted ? 'ring-amber-500' : 'bg-gray-100 dark:bg-[#0a0b1e] ring-transparent'}
                                                                            `}>
                                                                                {match.home_avatar ? (
                                                                                    <img src={match.home_avatar} alt="H" className="w-full h-full object-cover" onError={(e: any) => e.target.style.display = 'none'} />
                                                                                ) : (
                                                                                    <span className="text-gray-300 dark:text-gray-700">{match.home_team_name?.[0]}</span>
                                                                                )}
                                                                            </div>
                                                                            {isHome && <div className="absolute -bottom-2 -right-2 bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full border-2 border-white dark:border-[#13152A]">YOU</div>}
                                                                        </div>
                                                                        <div className="flex-1 min-w-0 text-left">
                                                                            <div className={`text-xl md:text-3xl font-black truncate leading-tight tracking-tight ${homeWin && isCompleted ? 'text-amber-500' : 'text-gray-800 dark:text-gray-100'}`}>
                                                                                {match.home_team_name}
                                                                            </div>
                                                                            <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
                                                                                Home Squad
                                                                            </div>
                                                                        </div>
                                                                    </div>

                                                                    {/* SCOREBOARD CENTER */}
                                                                    <div className="flex flex-col items-center justify-center shrink-0 relative w-full md:w-auto py-2 md:py-0">
                                                                        {isCompleted ? (
                                                                            <div className="flex items-center gap-6 text-4xl md:text-6xl font-black tracking-tighter">
                                                                                <span className={homeWin ? 'text-amber-500 drop-shadow-sm' : 'text-gray-300 dark:text-white/10'}>{match.home_score}</span>
                                                                                <span className="text-gray-200 dark:text-white/5 text-2xl">-</span>
                                                                                <span className={awayWin ? 'text-amber-500 drop-shadow-sm' : 'text-gray-300 dark:text-white/10'}>{match.away_score}</span>
                                                                            </div>
                                                                        ) : (
                                                                            <div className="flex flex-col items-center gap-2">
                                                                                <div className="text-3xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-b from-amber-300 to-amber-600 italic tracking-widest drop-shadow-lg">VS</div>
                                                                                <div className="text-[10px] font-bold text-blue-500 bg-blue-500/10 px-3 py-1 rounded-full uppercase tracking-widest border border-blue-500/20">
                                                                                    {match.status === 'pending' ? 'Upcoming' : 'Live'}
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                        {isCompleted && <div className="text-[10px] font-bold text-gray-400 uppercase tracking-[0.3em] mt-2">Final</div>}
                                                                    </div>

                                                                    {/* AWAY TEAM */}
                                                                    <div className="flex-1 flex flex-row-reverse items-center gap-6 w-full md:w-auto overflow-hidden text-right">
                                                                        <div className="relative shrink-0">
                                                                            <div className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl flex items-center justify-center font-black text-2xl shadow-2xl overflow-hidden ring-4 ring-offset-2 ring-offset-white dark:ring-offset-[#13152A]
                                                                                 ${awayWin && isCompleted ? 'ring-amber-500' : 'bg-gray-100 dark:bg-[#0a0b1e] ring-transparent'}
                                                                            `}>
                                                                                {match.away_avatar ? (
                                                                                    <img src={match.away_avatar} alt="A" className="w-full h-full object-cover" onError={(e: any) => e.target.style.display = 'none'} />
                                                                                ) : (
                                                                                    <span className="text-gray-300 dark:text-gray-700">{match.away_team_name?.[0]}</span>
                                                                                )}
                                                                            </div>
                                                                            {isAway && <div className="absolute -bottom-2 -left-2 bg-blue-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full border-2 border-white dark:border-[#13152A]">YOU</div>}
                                                                        </div>
                                                                        <div className="flex-1 min-w-0">
                                                                            <div className={`text-xl md:text-3xl font-black truncate leading-tight tracking-tight ${awayWin && isCompleted ? 'text-amber-500' : 'text-gray-800 dark:text-gray-100'}`}>
                                                                                {match.away_team_name}
                                                                            </div>
                                                                            <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
                                                                                Away Squad
                                                                            </div>
                                                                        </div>
                                                                    </div>

                                                                </div>

                                                                {/* ACTION FOOTER */}
                                                                {(isMyMatch && !isCompleted && match.status !== 'completed') && (
                                                                    <div className="p-1.5 flex justify-center bg-gray-50 dark:bg-black/20">
                                                                        <button
                                                                            onClick={() => isActive ? router.push(`${GAME_ROUTES[weekGame as keyof typeof GAME_ROUTES]}?battleId=${match.id}`) : toast.error("Season not active!")}
                                                                            className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl font-black flex items-center justify-center gap-3 shadow-lg shadow-blue-600/20 transition-all text-sm uppercase tracking-widest hover:scale-[1.01]"
                                                                        >
                                                                            <Play size={18} fill="currentColor" /> Play Week {week} Battle
                                                                        </button>
                                                                    </div>
                                                                )}

                                                                {(!isMyMatch && !isCompleted) && (
                                                                    <div className="p-1 flex justify-center bg-gray-50/50 dark:bg-black/10">
                                                                        {/* Decorative footer line or slight padding */}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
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
