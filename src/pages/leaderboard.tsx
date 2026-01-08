import Link from "next/link";
import { useEffect, useState } from "react";
import { getLeagueStandings } from "@/lib/leagueApi";
import Navbar from "@/components/Navbar";
import Head from "next/head";

type LeagueSquad = {
  rank: number;
  team_name: string;
  owner_wallet: string;
  league_points: number;
  matches_played: number;
  wins: number;
  draws: number;
  losses: number;
  sport: string;
};


export default function LeaderboardPage() {
  const [standings, setStandings] = useState<LeagueSquad[]>([]);
  const [loading, setLoading] = useState(false);

  /* 1v1 State */
  const [activeTab, setActiveTab] = useState<'league' | '1v1'>('league');
  const [leaderboard1v1, setLeaderboard1v1] = useState<any[]>([]);
  const [loading1v1, setLoading1v1] = useState(false);

  useEffect(() => {
    loadStandings();
  }, []);

  useEffect(() => {
    if (activeTab === '1v1' && leaderboard1v1.length === 0) {
      load1v1();
    }
  }, [activeTab]);

  const loadStandings = async () => {
    try {
      setLoading(true);
      const data = await getLeagueStandings();
      setStandings(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const load1v1 = async () => {
    try {
      setLoading1v1(true);
      const response = await fetch("/api/leaderboard?sortBy=wins&limit=100");
      const data = await response.json();
      setLeaderboard1v1(data.leaderboard || []);
    } catch (e) { console.error(e); }
    finally { setLoading1v1(false); }
  }

  // Helper to format address
  const formatAddr = (addr: string) => addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : 'Unknown';

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white transition-colors duration-300 pb-24">
      <Head><title>Leaderboards</title></Head>
      <Navbar />

      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className={`absolute top-0 left-1/4 w-96 h-96 ${activeTab === 'league' ? 'bg-blue-600/10' : 'bg-red-600/10'} rounded-full blur-[128px] transition-colors duration-500`}></div>
        <div className={`absolute bottom-0 right-1/4 w-96 h-96 ${activeTab === 'league' ? 'bg-purple-600/10' : 'bg-orange-600/10'} rounded-full blur-[128px] transition-colors duration-500`}></div>
      </div>

      <div className="relative max-w-5xl mx-auto px-5 pt-28">

        {/* Header */}
        {/* New Header Design */}
        <div className="mb-8">
          {/* Top Row: Title & Actions */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <div className="flex items-center gap-4">
              <Link href="/" className="p-2 -ml-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full transition-colors">
                <span className="text-xl">←</span>
              </Link>
              <div>
                <h1 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-purple-600 dark:from-blue-400 dark:to-purple-400">
                  Leaderboard
                </h1>
                <p className="text-gray-500 font-medium">Top squads battling for glory and rewards</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link href="/arcade" className="px-6 py-2.5 bg-gradient-to-r from-pink-500 to-purple-600 text-white rounded-full font-bold shadow-lg shadow-purple-500/30 hover:scale-105 transition-transform flex items-center gap-2">
                <span>🎮</span> Play Arcade
              </Link>
              <div className="bg-gray-200 dark:bg-white/5 p-1 rounded-full flex text-xs font-bold">
                <button className="px-4 py-1.5 bg-white dark:bg-[#1A1C35] rounded-full shadow-sm text-gray-900 dark:text-white">Current Season</button>
                <button className="px-4 py-1.5 text-gray-500 hover:text-gray-900 dark:hover:text-white transition-colors flex items-center gap-1">
                  <span>Previous</span>
                </button>
              </div>
            </div>
          </div>

          {/* Reward Pool Card */}
          <div className="bg-gradient-to-br from-white to-gray-50 dark:from-[#13152A] dark:to-[#0f1021] rounded-[2rem] p-8 border border-gray-200 dark:border-white/10 shadow-xl relative overflow-hidden mb-8">
            {/* Decorative Glow */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>

            <div className="flex flex-col md:flex-row gap-8 items-center">
              {/* Left: Pool Amount */}
              <div className="flex-1 text-center md:text-left">
                <h3 className="text-orange-500 font-bold uppercase tracking-wider text-sm mb-1">Weekly Reward Pool</h3>
                <div className="text-5xl md:text-6xl font-black text-gray-900 dark:text-white mb-2">
                  50 USDC
                </div>
                <div className="flex flex-wrap gap-3 text-xs font-bold text-gray-500 justify-center md:justify-start">
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-500"></span> 1ST: 25 USDC</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-gray-400"></span> 2ND: 15 USDC</span>
                  <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500"></span> 3RD: 10 USDC</span>
                </div>
              </div>

              {/* Vertical Divider (Hidden on Mobile) */}
              <div className="hidden md:block w-px h-24 bg-gradient-to-b from-transparent via-gray-200 dark:via-white/10 to-transparent"></div>

              {/* Right: Split Breakdown */}
              <div className="flex flex-col items-center md:items-start">
                <div className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Reward Split</div>
                <div className="flex gap-4">
                  <div className="bg-white dark:bg-white/5 rounded-2xl p-4 text-center min-w-[100px] border border-gray-100 dark:border-white/5 shadow-sm">
                    <div className="text-green-500 font-black text-xl">60%</div>
                    <div className="text-[10px] uppercase font-bold text-gray-400">Creator</div>
                  </div>
                  <div className="bg-white dark:bg-white/5 rounded-2xl p-4 text-center min-w-[100px] border border-gray-100 dark:border-white/5 shadow-sm">
                    <div className="text-blue-500 font-black text-xl">30%</div>
                    <div className="text-[10px] uppercase font-bold text-gray-400">Players</div>
                  </div>
                  <div className="bg-white dark:bg-white/5 rounded-2xl p-4 text-center min-w-[100px] border border-gray-100 dark:border-white/5 shadow-sm">
                    <div className="text-purple-500 font-black text-xl">10%</div>
                    <div className="text-[10px] uppercase font-bold text-gray-400">Treasury</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Switcher & Filters */}
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            {/* Tab Switcher */}
            <div className="bg-gray-100 dark:bg-white/5 p-1 rounded-xl flex shadow-inner">
              <button
                onClick={() => setActiveTab('league')}
                className={`px-6 py-2 rounded-lg font-bold text-sm transition-all ${activeTab === 'league' ? 'bg-white dark:bg-[#1A1C35] text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}
              >
                Squads
              </button>
              <button
                onClick={() => setActiveTab('1v1')}
                className={`px-6 py-2 rounded-lg font-bold text-sm transition-all flex items-center gap-2 ${activeTab === '1v1' ? 'bg-white dark:bg-[#1A1C35] text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}
              >
                1v1 Standings <span className="text-[10px] px-1.5 py-0.5 bg-gray-200 dark:bg-white/10 rounded text-gray-500">v5</span>
              </button>
            </div>

            {/* Sport Filters (Visual Only for now, could hook up logic if needed) */}
            {activeTab === 'league' && (
              <div className="flex gap-2 bg-gray-100 dark:bg-white/5 p-1 rounded-xl overflow-x-auto max-w-full">
                {['All Sports', 'Football', 'Basketball', 'Volleyball'].map((s) => (
                  <button key={s} className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${s === 'All Sports' ? 'bg-white dark:bg-[#1A1C35] shadow-sm text-gray-900 dark:text-white' : 'text-gray-500 hover:text-gray-900 dark:hover:text-white'}`}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {activeTab === 'league' ? (
          /* LEAGUE CONTENT */
          loading ? (
            <div className="flex justify-center py-20">
              <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : standings.length === 0 ? (
            <div className="text-center py-20 bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10">
              <div className="text-4xl mb-4">📉</div>
              <h2 className="text-xl font-bold">No Standings Yet</h2>
              <p className="text-gray-500">Be the first to register and play!</p>
              <Link href="/create" className="inline-block mt-6 px-8 py-3 bg-blue-600 text-white rounded-xl font-bold">
                Join League
              </Link>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10 overflow-hidden shadow-xl dark:shadow-none animate-fadeIn">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-100 dark:bg-white/5 text-xs font-bold uppercase text-gray-500 tracking-wider">
                      <th className="p-6">#</th>
                      <th className="p-6 w-full">Team</th>
                      <th className="p-6 text-center">P</th>
                      <th className="p-6 text-center text-green-500">W</th>
                      <th className="p-6 text-center text-gray-400">D</th>
                      <th className="p-6 text-center text-red-500">L</th>
                      <th className="p-6 text-center bg-blue-500/10 text-blue-600 dark:text-blue-400">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {standings.map((team, idx) => {
                      const rankColor = idx === 0 ? 'bg-yellow-500 text-white shadow-lg shadow-yellow-500/40' :
                        idx === 1 ? 'bg-gray-400 text-white' :
                          idx === 2 ? 'bg-orange-500 text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-500';

                      return (
                        <tr key={idx} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group">
                          <td className="p-6">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm ${rankColor}`}>
                              {team.rank}
                            </div>
                          </td>
                          <td className="p-6">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-xl shadow-lg group-hover:scale-110 transition-transform">
                                {team.team_name[0]}
                              </div>
                              <div>
                                <div className="font-bold text-lg group-hover:text-blue-500 transition-colors">{team.team_name}</div>
                                <div className="text-xs text-gray-500 font-mono">{formatAddr(team.owner_wallet)} • {team.sport}</div>
                              </div>
                            </div>
                          </td>
                          <td className="p-6 text-center font-mono font-bold text-lg">{team.matches_played}</td>
                          <td className="p-6 text-center font-mono font-bold text-lg text-green-500">{team.wins}</td>
                          <td className="p-6 text-center font-mono font-bold text-lg text-gray-400">{team.draws}</td>
                          <td className="p-6 text-center font-mono font-bold text-lg text-red-500">{team.losses}</td>
                          <td className="p-6 text-center font-black text-2xl text-blue-600 dark:text-blue-400 bg-blue-500/5 group-hover:bg-blue-500/10 transition-colors">
                            {team.league_points}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
        ) : (
          /* 1v1 CONTENT */
          loading1v1 ? (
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
            <div className="bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10 overflow-hidden shadow-xl dark:shadow-none animate-fadeIn">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-100 dark:bg-white/5 text-xs font-bold uppercase text-gray-500 tracking-wider">
                      <th className="p-6">#</th>
                      <th className="p-6 w-full">Player</th>
                      <th className="p-6 text-center">Wins</th>
                      <th className="p-6 text-center">XP</th>
                      <th className="p-6 text-center bg-red-500/10 text-red-600 dark:text-red-400">Rank</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {leaderboard1v1.map((player: any, idx: number) => {
                      const rankColor = idx === 0 ? 'bg-yellow-500 text-white shadow-lg shadow-yellow-500/40' :
                        idx === 1 ? 'bg-gray-400 text-white' :
                          idx === 2 ? 'bg-orange-500 text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-500';

                      return (
                        <tr key={player.owner_wallet} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group">
                          <td className="p-6">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm ${rankColor}`}>
                              {player.rank}
                            </div>
                          </td>
                          <td className="p-6">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-500 to-orange-600 flex items-center justify-center text-xl shadow-lg group-hover:scale-110 transition-transform">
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
                                  player.owner_username[0].toUpperCase()
                                )}
                              </div>
                              <div>
                                <div className="font-bold text-lg group-hover:text-red-500 transition-colors">
                                  {player.owner_username}
                                </div>
                                <div className="text-xs text-gray-500 font-mono">
                                  {formatAddr(player.owner_wallet)}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="p-6 text-center font-black text-2xl text-red-500">
                            {player.score}
                          </td>
                          <td className="p-6 text-center font-bold text-orange-500">
                            {player.xp.toLocaleString()}
                          </td>
                          <td className="p-6 text-center">
                            <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${idx === 0 ? 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400' :
                              idx === 1 ? 'bg-gray-500/20 text-gray-600 dark:text-gray-400' :
                                idx === 2 ? 'bg-orange-500/20 text-orange-600 dark:text-orange-400' :
                                  'bg-gray-500/10 text-gray-500'
                              }`}>
                              #{player.rank}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
        )}
      </div>
    </main>
  );
}