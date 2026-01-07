// src/pages/consolidated-leaderboard.tsx
import Link from "next/link";
import { useEffect, useState } from "react";
import { getLeagueStandings } from "@/lib/leagueApi";
import { getSquads } from "@/lib/backendApi";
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

type Squad = {
  id: string;
  team_name: string;
  owner_wallet: string;
  sport: string;
  formation: string;
  team_strength: number;
  votes: number;
  created_at: string;
};

export default function ConsolidatedLeaderboard() {
  const [activeTab, setActiveTab] = useState<'league' | 'traditional'>('league');
  const [leagueStandings, setLeagueStandings] = useState<LeagueSquad[]>([]);
  const [traditionalSquads, setTraditionalSquads] = useState<Squad[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLeaderboards();
  }, []);

  const loadLeaderboards = async () => {
    try {
      setLoading(true);
      
      // Load league standings
      const leagueData = await getLeagueStandings();
      setLeagueStandings(leagueData);
      
      // Load traditional squads
      const squadData = await getSquads();
      const sorted = squadData.sort((a: Squad, b: Squad) => b.votes - a.votes);
      setTraditionalSquads(sorted);
      
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  // Helper to format address
  const formatAddr = (addr: string) => addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : 'Unknown';

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white transition-colors duration-300 pb-24">
      <Head><title>Leaderboards</title></Head>
      <Navbar />

      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-[128px]"></div>
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-[128px]"></div>
      </div>

      <div className="relative max-w-5xl mx-auto px-5 pt-28">

        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-black mb-4">Leaderboards</h1>
          <p className="text-gray-500">Competitive rankings across all game modes</p>
        </div>

        {/* Tab Toggle */}
        <div className="flex justify-center mb-8">
          <div className="flex p-1 bg-gray-200 dark:bg-white/10 rounded-xl">
            <button
              onClick={() => setActiveTab('league')}
              className={`px-6 py-3 rounded-lg font-bold transition-all ${
                activeTab === 'league' 
                  ? 'bg-gradient-to-r from-blue-500 to-purple-500 text-white shadow-lg' 
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white'
              }`}
            >
              League Standings
            </button>
            <button
              onClick={() => setActiveTab('traditional')}
              className={`px-6 py-3 rounded-lg font-bold transition-all ${
                activeTab === 'traditional' 
                  ? 'bg-gradient-to-r from-yellow-500 to-orange-500 text-white shadow-lg' 
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-white'
              }`}
            >
              Squad Rankings
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : activeTab === 'league' ? (
          // League Standings
          leagueStandings.length === 0 ? (
            <div className="text-center py-20 bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10">
              <div className="text-4xl mb-4">📉</div>
              <h2 className="text-xl font-bold">No League Standings Yet</h2>
              <p className="text-gray-500">Be the first to register and play!</p>
              <Link href="/league/register" className="inline-block mt-6 px-8 py-3 bg-blue-600 text-white rounded-xl font-bold">
                Join League
              </Link>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10 overflow-hidden shadow-xl dark:shadow-none">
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
                    {leagueStandings.map((team, idx) => {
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
          // Traditional Squad Rankings
          traditionalSquads.length === 0 ? (
            <div className="text-center py-20 bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10">
              <div className="text-4xl mb-4">🏆</div>
              <h2 className="text-xl font-bold">No Squads Yet</h2>
              <p className="text-gray-500">Be the first to create and share your squad!</p>
              <Link href="/create" className="inline-block mt-6 px-8 py-3 bg-yellow-600 text-white rounded-xl font-bold">
                Create Squad
              </Link>
            </div>
          ) : (
            <div className="bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10 overflow-hidden shadow-xl dark:shadow-none">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-100 dark:bg-white/5 text-xs font-bold uppercase text-gray-500 tracking-wider">
                      <th className="p-6">#</th>
                      <th className="p-6 w-full">Squad</th>
                      <th className="p-6 text-center">Sport</th>
                      <th className="p-6 text-center">Formation</th>
                      <th className="p-6 text-center">Strength</th>
                      <th className="p-6 text-center bg-yellow-500/20 text-yellow-600 dark:text-yellow-400">Votes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                    {traditionalSquads.map((squad, idx) => {
                      const rankColor = idx === 0 ? 'bg-yellow-500 text-white shadow-lg shadow-yellow-500/40' :
                        idx === 1 ? 'bg-gray-400 text-white' :
                          idx === 2 ? 'bg-orange-500 text-white' : 'bg-gray-100 dark:bg-white/10 text-gray-500';

                      return (
                        <tr key={squad.id} className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group">
                          <td className="p-6">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-sm ${rankColor}`}>
                              {idx + 1}
                            </div>
                          </td>
                          <td className="p-6">
                            <div className="flex items-center gap-4">
                              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-yellow-500 to-orange-600 flex items-center justify-center text-xl shadow-lg group-hover:scale-110 transition-transform">
                                {squad.team_name[0]}
                              </div>
                              <div>
                                <div className="font-bold text-lg group-hover:text-yellow-500 transition-colors">{squad.team_name}</div>
                                <div className="text-xs text-gray-500 font-mono">{formatAddr(squad.owner_wallet)}</div>
                              </div>
                            </div>
                          </td>
                          <td className="p-6 text-center font-bold capitalize">{squad.sport}</td>
                          <td className="p-6 text-center font-mono">{squad.formation}</td>
                          <td className="p-6 text-center font-black text-lg text-blue-600 dark:text-blue-400">{squad.team_strength}</td>
                          <td className="p-6 text-center font-black text-2xl text-yellow-600 dark:text-yellow-400 bg-yellow-500/5 group-hover:bg-yellow-500/10 transition-colors">
                            {squad.votes}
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