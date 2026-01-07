// src/pages/create/formation.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import { useSquadStore } from "@/store/squadStore";
import { FORMATIONS, POSITIONS_BY_SPORT } from "@/lib/formations";

export default function FormationPage() {
  const router = useRouter();
  const sport = useSquadStore((s) => s.sport);
  const setFormation = useSquadStore((s) => s.setFormation);

  const currentSport = sport;

  if (!currentSport) {
    return (
      <main className="min-h-screen p-6 bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white flex flex-col items-center justify-center animate-fadeIn transition-colors duration-300">
        <div className="max-w-md w-full text-center">
          <div className="p-6 bg-red-500/10 rounded-2xl border border-red-500/20 text-red-200 animate-shake mb-6">
            <span className="text-2xl mr-2">⚠️</span>
            No sport selected. Please go back.
          </div>
          <Link href="/create">
            <button className="w-full py-4 bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 text-gray-900 dark:text-white font-bold rounded-xl hover:bg-gray-200 dark:hover:bg-white/10 transition-all">
              Back to Sports
            </button>
          </Link>
        </div>
      </main>
    );
  }

  const options = FORMATIONS[currentSport] ?? [];

  function choose(f: string) {
    const posList = POSITIONS_BY_SPORT[currentSport](f);
    setFormation(f, posList);
    // Add a small delay for animation
    setTimeout(() => {
      router.push("/create/positions");
    }, 300);
  }

  return (
    <main className="min-h-screen p-6 bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 animate-fadeIn pb-24 transition-colors duration-300">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-8 animate-slideInLeft">
          <Link href="/create">
            <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-white/10 transition-all cursor-pointer">
              <span className="text-xl text-gray-900 dark:text-white">←</span>
            </div>
          </Link>
          <div className="flex flex-col">
            <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight animate-slideInRight">Formation</h1>
            <span className="text-sm font-bold text-gray-500 uppercase tracking-widest">{sport?.toUpperCase()}</span>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-8">
          <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 w-2/4 animate-width"></div>
          </div>
          <div className="ml-3 text-sm font-bold text-gray-400">Step 2 of 4</div>
        </div>

        <p className="text-gray-600 dark:text-gray-400 mb-8 font-medium animate-fadeIn delay-100">Select a tactical formation for your squad.</p>

        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
          {options.map((f, index) => (
            <button
              key={f}
              onClick={() => choose(f)}
              className="group relative bg-white dark:bg-[#13152A] w-full p-6 Re-rounded-3xl border border-gray-200 dark:border-white/10 shadow-lg dark:shadow-none hover:shadow-[0_0_30px_rgba(59,130,246,0.15)] hover:border-blue-500/50 hover:-translate-y-1 transition-all duration-300 transform animate-fadeIn text-left overflow-hidden rounded-3xl"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="absolute top-0 right-0 w-20 h-20 bg-blue-500/5 rounded-full blur-xl -mr-5 -mt-5 group-hover:bg-blue-500/10 transition-all"></div>

              <div className="relative z-10 flex justify-between items-center">
                <div>
                  <div className="text-xl font-black text-gray-900 dark:text-white mb-1 group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors">{f}</div>
                  <div className="text-sm font-bold text-gray-500 uppercase tracking-widest">Tactical Setup</div>
                </div>
                <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center group-hover:bg-blue-500 group-hover:text-white transition-all shadow-inner">
                  <svg className="w-5 h-5 text-gray-400 group-hover:text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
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