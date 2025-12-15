import Link from "next/link";
import WalletConnector from "../components/WalletConnector";
import Navbar from "../components/Navbar";
import BottomNav from "../components/BottomNav";
import BackendTest from "../components/BackendTest";
import { useState, useEffect } from "react";

function StatsPreview() {
  const [stats, setStats] = useState({ squads: 0, sports: 6, players: 0 });

  useEffect(() => {
    fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3000'}/api/squads/stats`)
      .then(res => res.json())
      .then(data => {
        if (data && !data.error) {
          // Map backend response matching variable names if needed, 
          // assuming backend returns { totalSquads, totalUsers } 
          // We might need to adjust based on what backend actually returns.
          // For now let's assume we will implement backend to return { squads, sports, players } or map it.
          setStats({
            squads: data.totalSquads || 0,
            sports: 6, // Hardcoded for now as it's static in codebase
            players: data.totalPlayers || 0
          });
        }
      })
      .catch(err => console.error("Failed to fetch stats", err));
  }, []);

  return (
    <div className="flex justify-center gap-6 mb-8">
      <div className="text-center">
        <div className="text-2xl font-bold text-coinbase-blue">{stats.squads.toLocaleString()}</div>
        <div className="text-sm text-gray-500">Squads Created</div>
      </div>
      <div className="text-center">
        <div className="text-2xl font-bold text-coinbase-blue">{stats.sports}</div>
        <div className="text-sm text-gray-500">Sports Supported</div>
      </div>
      <div className="text-center">
        <div className="text-2xl font-bold text-coinbase-blue">{stats.players.toLocaleString()}</div>
        <div className="text-sm text-gray-500">Players Added</div>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 text-black pb-24">
      {/* TOP NAV */}
      {/* TOP NAV - Handled globally in _app.tsx */}

      {/* MAIN CONTENT */}
      <div className="px-5 mt-6">

        {/* Hero Section */}
        <div className="text-center mb-8 animate-fadeIn">
          <h1 className="text-4xl font-bold text-gray-900 mb-3 animate-slideInDown">Social Squad Builder</h1>
          <p className="text-gray-600 mb-6 animate-slideInUp">Build and share your dream social sports teams</p>

          {/* Stats Preview */}
          <StatsPreview />
        </div>

        {/* Main Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* Create Squad Card */}
          <div className="glass rounded-3xl p-6 backdrop-blur-xl border border-white/30 shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1">
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 rounded-xl bg-coinbase-blue flex items-center justify-center mr-4">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900">Create Squad</h2>
            </div>
            <p className="text-gray-700 mb-4">
              Design professional social sports squads with our intuitive builder.
              Choose your sport, select a formation, and place your players.
            </p>

            <Link href="/create">
              <button className="w-full py-3 bg-coinbase-blue text-white font-bold rounded-xl shadow-lg hover:bg-coinbase-blue-dark transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98]">
                Create Squad
              </button>
            </Link>
          </div>

          {/* View Squads Card */}
          <div className="glass rounded-3xl p-6 backdrop-blur-xl border border-white/30 shadow-xl hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-1">
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 rounded-xl bg-purple-600 flex items-center justify-center mr-4">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900">View Leaderboard</h2>
            </div>
            <p className="text-gray-700 mb-4">
              Browse through squads created by other users.
              See different formations and player combinations.
            </p>

            <Link href="/leaderboard">
              <button className="w-full py-3 bg-purple-600 text-white font-bold rounded-xl shadow-lg hover:bg-purple-700 transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98]">
                View Leaderboard
              </button>
            </Link>
          </div>
        </div>

        {/* Wallet Integration Card
        <div className="glass rounded-3xl p-6 backdrop-blur-xl border border-white/30 shadow-xl mb-8">
          <div className="flex items-center mb-4">
            <div className="w-12 h-12 rounded-xl bg-yellow-500 flex items-center justify-center mr-4">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900">Wallet Integration</h2>
          </div>
          
          <p className="text-gray-700 mb-4">
            Connect your wallet to unlock additional features like voting, NFT minting, and community participation.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-3 items-center">
            <div className="flex-1 min-w-0">
              <WalletConnector />
            </div>
            
            <Link href="/vote">
              <button className="px-4 py-2 bg-white text-gray-900 font-bold rounded-lg shadow border border-gray-300 hover:bg-gray-50 transition-all whitespace-nowrap">
                Learn More
              </button>
            </Link>
          </div>
        </div>
 */}

        {/* Featured Sports */}
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Popular Sports</h2>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {[
              { name: "Football", emoji: "⚽" },
              { name: "Basketball", emoji: "🏀" },
              { name: "Volleyball", emoji: "🏐" },
              { name: "American Football", emoji: "🏈" },
              { name: "Rugby", emoji: "🏉" },
              { name: "Futsal", emoji: " Futbol" }
            ].map((sport, index) => (
              <div
                key={sport.name}
                className="glass rounded-xl p-3 text-center backdrop-blur border border-white/30 hover:shadow-md transition-all duration-200 animate-fadeIn"
                style={{ animationDelay: `${index * 100}ms` }}
              >
                <div className="text-2xl mb-1">{sport.emoji}</div>
                <div className="text-xs font-medium text-gray-700">{sport.name}</div>
              </div>
            ))}
          </div>
        </div>

        {/* How It Works */}
        <div className="glass rounded-3xl p-6 backdrop-blur-xl border border-white/30 shadow-xl">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">How It Works</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[
              { step: "1", title: "Choose Sport", desc: "Select from 6+ sports" },
              { step: "2", title: "Pick Formation", desc: "Select your strategy" },
              { step: "3", title: "Add Players", desc: "Place your dream team" },
              { step: "4", title: "Share & Vote", desc: "Engage with community" }
            ].map((item, index) => (
              <div
                key={item.step}
                className="text-center p-3 rounded-xl bg-white/50 animate-fadeIn"
                style={{ animationDelay: `${index * 150}ms` }}
              >
                <div className="w-8 h-8 rounded-full bg-coinbase-blue text-white flex items-center justify-center mx-auto mb-2 text-sm font-bold">
                  {item.step}
                </div>
                <h3 className="font-bold text-gray-900 mb-1">{item.title}</h3>
                <p className="text-xs text-gray-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Navigation */}
      <BottomNav />
    </main>
  );
}