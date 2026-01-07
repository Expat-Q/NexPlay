// src/pages/create/league/sport.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { Toaster, toast } from "react-hot-toast";

const LEAGUE_SPORTS = [
  { key: "football", name: "Football", desc: "18 players", emoji: "⚽", size: 18 },
  { key: "basketball", name: "Basketball", desc: "10 players", emoji: "🏀", size: 10 },
  { key: "volleyball", name: "Volleyball", desc: "8 players", emoji: "🏐", size: 8 },
];

export default function LeagueSportSelection() {
  const router = useRouter();
  const [selectedSport, setSelectedSport] = useState<string | null>(null);

  function choose(sport: typeof LEAGUE_SPORTS[0]) {
    setSelectedSport(sport.key);
    // Store in localStorage for the next steps
    localStorage.setItem('league_selected_sport', JSON.stringify({
      key: sport.key,
      name: sport.name,
      size: sport.size
    }));
    
    // Add a small delay for animation
    setTimeout(() => {
      router.push("/create/league/players");
    }, 300);
  }

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24 transition-colors duration-300">
      <Toaster position="top-center" />
      
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-8 animate-slideInLeft">
          <Link href="/league">
            <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-white/10 transition-all cursor-pointer">
              <span className="text-xl text-gray-900 dark:text-white">←</span>
            </div>
          </Link>
          <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight animate-slideInRight">Select League Sport</h1>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-8">
          <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 w-1/5 animate-width"></div>
          </div>
          <div className="ml-3 text-sm font-bold text-gray-400">Step 1 of 5</div>
        </div>

        <p className="text-gray-600 dark:text-gray-400 mb-8 font-medium animate-fadeIn delay-100">
          Select the sport for your league squad. Each sport has different squad sizes and formations.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {LEAGUE_SPORTS.map((s, index) => (
            <button
              key={s.key}
              onClick={() => choose(s)}
              className={`group relative rounded-3xl p-8 border-2 transition-all duration-300 overflow-hidden text-left ${
                selectedSport === s.key
                  ? "bg-gradient-to-br from-blue-600 to-purple-600 border-blue-500 shadow-[0_0_50px_rgba(59,130,246,0.3)] scale-105"
                  : "bg-white dark:bg-[#13152A] border-gray-200 dark:border-white/10 hover:border-blue-500/50 hover:shadow-[0_0_30px_rgba(59,130,246,0.15)] hover:-translate-y-1"
              }`}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-500/10 to-purple-500/10 rounded-full blur-2xl -mr-10 -mt-10 group-hover:from-blue-500/20 group-hover:to-purple-500/20 transition-all"></div>
              
              <div className="relative z-10 flex flex-col items-center text-center">
                <div className="text-6xl mb-6 transform group-hover:scale-110 transition-transform duration-200">
                  {s.emoji}
                </div>
                
                <div className={`text-2xl font-black mb-2 transition-colors ${
                  selectedSport === s.key 
                    ? "text-white" 
                    : "text-gray-900 dark:text-white group-hover:text-blue-500 dark:group-hover:text-blue-400"
                }`}>
                  {s.name}
                </div>
                
                <div className={`text-lg font-bold uppercase tracking-wider mb-4 ${
                  selectedSport === s.key 
                    ? "text-blue-200" 
                    : "text-gray-500"
                }`}>
                  {s.desc}
                </div>
                
                <div className={`px-4 py-2 rounded-full text-sm font-bold ${
                  selectedSport === s.key
                    ? "bg-white/20 text-white"
                    : "bg-gray-100 dark:bg-white/5 text-gray-500"
                }`}>
                  {s.size} Player Squad
                </div>
                
                {selectedSport === s.key && (
                  <div className="absolute top-4 right-4 w-8 h-8 bg-white rounded-full flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path>
                    </svg>
                  </div>
                )}
              </div>
            </button>
          ))}
        </div>

        {selectedSport && (
          <div className="mt-12 text-center animate-fadeIn">
            <p className="text-gray-500 dark:text-gray-400 mb-6">
              Selected: <span className="font-bold text-blue-500">{LEAGUE_SPORTS.find(s => s.key === selectedSport)?.name}</span>
            </p>
            <button
              onClick={() => router.push("/create/league/players")}
              className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-black rounded-2xl shadow-lg hover:shadow-xl hover:scale-105 transition-all animate-pulse"
            >
              Continue to Player Selection →
            </button>
          </div>
        )}
      </div>
    </main>
  );
}