import Link from "next/link";
import WalletConnector from "../components/WalletConnector";
import Navbar from "../components/Navbar";
import BackendTest from "../components/BackendTest";
import { useState, useEffect } from "react";
import WelcomeGuide from "../components/onboarding/WelcomeGuide";

function StatsPreview() {
  const [stats, setStats] = useState({ squads: 0, sports: 6, players: 0 });

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_BACKEND_API_URL || ''}/api/squads/stats`)
      .then(res => res.json())
      .then(data => {
        if (data && !data.error) {
          setStats({
            squads: data.totalSquads || 0,
            sports: 6,
            players: data.totalPlayers || 0
          });
        }
      })
      .catch(err => console.error("Failed to fetch stats", err));
  }, []);

  return (
    <div className="flex justify-center gap-8 mb-10">
      <div className="text-center">
        <div className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-300">{stats.squads.toLocaleString()}</div>
        <div className="text-sm font-bold text-gray-500 uppercase tracking-widest mt-1">Squads</div>
      </div>
      <div className="text-center border-l border-white/10 pl-8">
        <div className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-300">{stats.sports}</div>
        <div className="text-sm font-bold text-gray-500 uppercase tracking-widest mt-1">Sports</div>
      </div>
      <div className="text-center border-l border-white/10 pl-8">
        <div className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-300">{stats.players.toLocaleString()}</div>
        <div className="text-sm font-bold text-gray-500 uppercase tracking-widest mt-1">Players</div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 pb-24 relative overflow-hidden transition-colors duration-300">

      {/* Background Ambience */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[500px] bg-blue-600/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-0 right-0 w-[800px] h-[600px] bg-purple-600/10 rounded-full blur-[120px] pointer-events-none"></div>

      {/* TOP NAV - Handled globally in _app.tsx */}

      {/* MAIN CONTENT */}
      <div className="relative max-w-5xl mx-auto px-5 mt-12 z-10">

        {/* Hero Section */}
        <div className="text-center mb-12 animate-fadeIn">
          <div className="inline-block px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-blue-300 mb-6 uppercase tracking-wider">
            Web3 Social Sports
          </div>
          <h1 className="text-5xl md:text-7xl font-black text-gray-900 dark:text-white mb-6 tracking-tight leading-tight">
            Build Your <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 dark:from-blue-400 dark:via-purple-400 dark:to-pink-400">Dream Squad</span>
          </h1>
          <p className="text-gray-600 dark:text-gray-400 text-lg md:text-xl max-w-2xl mx-auto mb-10 leading-relaxed">
            Create ultimate social teams, compete in tournaments, and climb the leaderboard on Base.
          </p>

          {/* Stats Preview */}
          <StatsPreview />
        </div>

        {/* Main Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
          {/* League Card */}
          <Link href="/league" className="group">
            <div className="h-full bg-white dark:bg-[#13152A] rounded-3xl p-10 border border-gray-200 dark:border-white/10 hover:border-purple-500/50 hover:shadow-[0_0_50px_rgba(168,85,247,0.2)] transition-all duration-300 shadow-xl dark:shadow-none relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-[40px]"></div>
              <div className="w-16 h-16 rounded-2xl bg-purple-100 dark:bg-purple-600/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform relative z-10">
                <span className="text-4xl">🏆</span>
              </div>
              <h2 className="text-3xl font-black text-gray-900 dark:text-white mb-4 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">Seasonal League</h2>
              <p className="text-gray-600 dark:text-gray-400 mb-8 leading-relaxed text-lg">
                Draft your squad, manage influencers, and compete in the weekly championship for big rewards.
              </p>
              <div className="flex items-center text-purple-500 font-bold text-lg group-hover:translate-x-2 transition-transform">
                Enter League <span className="ml-2">→</span>
              </div>
            </div>
          </Link>

          {/* Battle Arena Card */}
          <Link href="/battle" className="group">
            <div className="h-full bg-white dark:bg-[#13152A] rounded-3xl p-10 border border-gray-200 dark:border-white/10 hover:border-red-500/50 hover:shadow-[0_0_50px_rgba(239,68,68,0.2)] transition-all duration-300 shadow-xl dark:shadow-none relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/10 rounded-full blur-[40px]"></div>
              <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-600/20 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform relative z-10">
                <span className="text-4xl">⚔️</span>
              </div>
              <h2 className="text-3xl font-black text-gray-900 dark:text-white mb-4 group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">Battle Arena</h2>
              <p className="text-gray-600 dark:text-gray-400 mb-8 leading-relaxed text-lg">
                Play 1v1 arcade games for instant XP and glory. Challenge friends or find a match instantly.
              </p>
              <div className="flex items-center text-red-500 font-bold text-lg group-hover:translate-x-2 transition-transform">
                Enter Arena <span className="ml-2">→</span>
              </div>
            </div>
          </Link>
        </div>

        {/* Featured Sports */}
        <div className="mb-16">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Featured Sports</h2>
            <div className="h-px bg-gray-200 dark:bg-white/10 flex-1 ml-6"></div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {[
              { name: "Football", emoji: "⚽", color: "from-green-500/20 to-emerald-500/20" },
              { name: "Basketball", emoji: "🏀", color: "from-orange-500/20 to-red-500/20" },
              { name: "Volleyball", emoji: "🏐", color: "from-yellow-500/20 to-amber-500/20" },
            ].map((sport, index) => (
              <div
                key={sport.name}
                className={`bg-white/5 rounded-2xl p-4 text-center border border-white/5 hover:bg-gradient-to-br ${sport.color} hover:border-white/20 transition-all cursor-default group`}
              >
                <div className="text-3xl mb-3 transform group-hover:scale-125 transition-transform duration-300">{sport.emoji}</div>
                <div className="text-xs font-bold text-gray-400 group-hover:text-white uppercase tracking-wider">{sport.name}</div>
              </div>
            ))}

            {/* Disclaimer for other sports */}
            <div className="col-span-full mt-4 text-center">
              <span className="text-sm text-gray-500 italic">More sports coming soon...</span>
            </div>
          </div>
        </div>

        {/* How It Works */}
        <div className="bg-white dark:bg-[#13152A] rounded-3xl p-8 md:p-12 border border-gray-200 dark:border-white/10 relative overflow-hidden shadow-2xl dark:shadow-none transition-colors duration-300">
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-[80px]"></div>

          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-10 text-center">How It Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 relative z-10">
            {[
              { step: "01", title: "Choose Sport", desc: "Select from 6+ supported sports categories" },
              { step: "02", title: "Strategies", desc: "Pick your formation and tactical setup" },
              { step: "03", title: "Build Squad", desc: "Place your favorite players on the field" },
              { step: "04", title: "Battle", desc: "Publish, share, and compete for rewards" }
            ].map((item, index) => (
              <div
                key={item.step}
                className="text-center group"
              >
                <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-6 font-black text-lg group-hover:bg-blue-600 group-hover:text-white transition-all duration-300">
                  {item.step}
                </div>
                <h3 className="font-bold text-gray-900 dark:text-white text-lg mb-2">{item.title}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <WelcomeGuide />
    </main>
  );
}