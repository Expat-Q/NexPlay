// src/pages/1v1-leaderboard.tsx
import Link from "next/link";
import { useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import Head from "next/head";

type LeaderboardEntry = {
  rank: number;
  owner_wallet: string;
  owner_username: string;
  owner_avatar: string;
  score: number; // wins
  xp: number;
  isUser: boolean;
};

export default function OneVOneLeaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [season, setSeason] = useState<number>(1);

  useEffect(() => {
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/leaderboard?sortBy=wins&limit=100");
      const data = await response.json();
      setLeaderboard(data.leaderboard || []);
      setSeason(data.season || 1);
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
      <Head><title>1v1 Leaderboard</title></Head>
      <Navbar />

      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-red-600/10 rounded-full blur-[128px]"></div>
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-orange-600/10 rounded-full blur-[128px]"></div>
      </div>

      <div className="relative max-w-5xl mx-auto px-5 pt-28">

        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-black mb-4 bg-clip-text text-transparent bg-gradient-to-r from-red-600 to-orange-600">
            1v1 Leaderboard
          </h1>
          <p className="text-gray-500">Battle champions ranked by wins</p>
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-red-500/10 border border-red-500/20 rounded-full">
            <span className="text-sm font-bold text-red-600 dark:text-red-400">Season {season}</span>
          </div>
        </div>

        {/* Battle Arena Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white dark:bg-[#13152A] rounded-2xl p-6 border border-gray-200 dark:border-white/10 text-center">
            <div className="text-3xl font-black text-red-500 mb-2">{leaderboard.length}</div>
            <div className="text-sm text-gray-500 uppercase tracking-wider">Active Players</div>
          </div>
          <div className="bg-white dark:bg-[#13152A] rounded-2xl p-6 border border-gray-200 dark:border-white/10 text-center">
            <div className="text-3xl font-black text-orange-500 mb-2">
              {leaderboard.reduce((sum, entry) => sum + entry.score, 0)}
            </div>
            <div className="text-sm text-gray-500 uppercase tracking-wider">Total Wins</div>
          </div>
          <div className="bg-white dark:bg-[#13152A] rounded-2xl p-6 border border-gray-200 dark:border-white/10 text-center">
            <div className="text-3xl font-black text-yellow-500 mb-2">
              {leaderboard.length > 0 ? leaderboard[0].score : 0}
            </div>
            <div className="text-sm text-gray-500 uppercase tracking-wider">Highest Wins</div>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="text-center py-20 bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10">
            <div className="text-6xl mb-6">⚔️</div>
            <h2 className="text-2xl font-bold mb-4">No Battle Champions Yet</h2>
            <p className="text-gray-500 mb-8">Be the first to dominate the 1v1 arena!</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link href="/battle/create" className="px-8 py-3 bg-gradient-to-r from-red-600 to-orange-600 text-white rounded-xl font-bold hover:scale-105 transition-transform">
                Create Battle
              </Link>
              <Link href="/battle" className="px-8 py-3 bg-white dark:bg-white/10 text-gray-900 dark:text-white border border-gray-200 dark:border-white/10 rounded-xl font-bold hover:bg-gray-50 dark:hover:bg-white/20 transition-colors">
                View Arena
              </Link>
            </div>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#13152A] rounded-3xl border border-gray-200 dark:border-white/10 overflow-hidden shadow-xl dark:shadow-none">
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
                  {leaderboard.map((player, idx) => {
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
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement;
                                    target.src = `https://unavatar.io/${player.owner_username}`;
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
                          <div className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold ${
                            idx === 0 ? 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400' :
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
        )}

        {/* Call to Action */}
        {!loading && leaderboard.length > 0 && (
          <div className="mt-12 text-center">
            <div className="bg-gradient-to-r from-red-600/10 to-orange-600/10 border border-red-500/20 rounded-3xl p-8">
              <h3 className="text-2xl font-bold mb-4">Ready to Climb the Ranks?</h3>
              <p className="text-gray-500 mb-6">Challenge other players to 1v1 battles and prove your dominance!</p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/battle/create" className="px-8 py-3 bg-gradient-to-r from-red-600 to-orange-600 text-white rounded-xl font-bold hover:scale-105 transition-transform">
                  Create Battle
                </Link>
                <Link href="/battle" className="px-8 py-3 bg-white dark:bg-white/10 text-gray-900 dark:text-white border border-gray-200 dark:border-white/10 rounded-xl font-bold hover:bg-gray-50 dark:hover:bg-white/20 transition-colors">
                  View Arena
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}