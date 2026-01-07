import Link from "next/link";
import { useRouter } from "next/router";
import { useSquadStore } from "@/store/squadStore";
import Head from "next/head";

const SPORTS = [
  { key: "football", name: "Football", desc: "18 players", emoji: "⚽" },
  { key: "basketball", name: "Basketball", desc: "10 players", emoji: "🏀" },
  { key: "volleyball", name: "Volleyball", desc: "8 players", emoji: "🏐" },
];

export default function SportSelection() {
  const router = useRouter();

  const setSport = useSquadStore((s) => s.setSport);
  const resetForSport = useSquadStore((s) => s.resetForSport);

  function choose(key: any) {
    // Reset state for new sport selection
    resetForSport(key);
    setSport(key);

    // Navigate to Roster Draft (League Flow)
    router.push("/create/roster");
  }

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24 transition-colors duration-300">
      <Head>
        <title>Select Sport | Base Sport Fantasy</title>
      </Head>
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-8 animate-slideInLeft">
          <Link href="/">
            <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-white/10 transition-all cursor-pointer">
              <span className="text-xl text-gray-900 dark:text-white">←</span>
            </div>
          </Link>
          <div className="flex flex-col">
            <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight animate-slideInRight">Select Sport</h1>
            <span className="text-sm font-bold text-gray-500 uppercase tracking-widest">League Registration</span>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-8">
          <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 w-1/4 animate-width"></div>
          </div>
          <div className="ml-3 text-sm font-bold text-gray-400">Step 1 of 4</div>
        </div>

        <p className="text-gray-600 dark:text-gray-400 mb-8 font-medium animate-fadeIn delay-100">Select the sport you want to join the league for.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {SPORTS.map((s, index) => (
            <button
              key={s.key}
              onClick={() => choose(s.key)}
              className="group relative bg-white dark:bg-[#13152A] rounded-3xl p-6 border border-gray-200 dark:border-white/10 shadow-lg dark:shadow-none hover:shadow-[0_0_30px_rgba(59,130,246,0.15)] hover:border-blue-500/50 hover:-translate-y-1 transition-all duration-300 overflow-hidden text-left"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-blue-500/10 to-purple-500/10 rounded-full blur-2xl -mr-10 -mt-10 group-hover:from-blue-500/20 group-hover:to-purple-500/20 transition-all"></div>

              <div className="relative z-10 flex justify-between items-start">
                <div>
                  <div className="text-4xl mb-4 transform group-hover:scale-110 transition-transform duration-200">{s.emoji}</div>
                  <div className="text-xl font-black text-gray-900 dark:text-white mb-1 group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors">{s.name}</div>
                  <div className="text-sm font-bold text-gray-500 uppercase tracking-wider">{s.desc}</div>
                </div>

                <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center group-hover:bg-blue-500 group-hover:text-white transition-all">
                  <svg className="w-4 h-4 text-gray-400 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7"></path>
                  </svg>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}