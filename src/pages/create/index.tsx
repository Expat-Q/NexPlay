// src/pages/create/index.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import { useSquadStore } from "@/store/squadStore";

const SPORTS = [
  { key: "football", name: "Football", desc: "11 players", emoji: "⚽" },
  { key: "basketball", name: "Basketball", desc: "5 players", emoji: "🏀" },
  { key: "american-football", name: "American Football", desc: "11 players", emoji: "🏈" },
  { key: "rugby", name: "Rugby", desc: "15 players", emoji: "🏉" },
  { key: "volleyball", name: "Volleyball", desc: "6 players", emoji: "🏐" },
  { key: "futsal", name: "Futsal", desc: "5 players", emoji: " Futbol" },
];

export default function CreateIndex() {
  const router = useRouter();
  const setSport = useSquadStore((s) => s.setSport);

  function choose(key: string) {
    setSport(key as any);
    // Add a small delay for animation
    setTimeout(() => {
      router.push("/create/formation");
    }, 300);
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6 animate-fadeIn">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6 animate-slideInLeft">
          <Link href="/">
            <span className="text-2xl text-gray-700 hover:text-gray-900 transition-colors duration-200">←</span>
          </Link>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight animate-slideInRight">CREATE SQUAD</h1>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-6">
          <div className="flex-1 h-2 bg-gray-200 rounded-full">
            <div className="h-2 bg-coinbase-blue rounded-full w-1/4"></div>
          </div>
          <div className="ml-2 text-sm font-medium text-gray-600">Step 1 of 4</div>
        </div>

        <p className="text-gray-600 mb-6 animate-fadeIn delay-100">Pick a sport to get started</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {SPORTS.map((s, index) => (
            <button
              key={s.key}
              onClick={() => choose(s.key)}
              className="glass rounded-2xl p-6 border border-white/30 shadow-lg backdrop-blur-lg hover:scale-102 transition-all duration-300 transform animate-fadeIn"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="flex justify-between items-center">
                <div>
                  <div className="text-2xl mb-2">{s.emoji}</div>
                  <div className="text-xl font-extrabold text-gray-900">{s.name}</div>
                  <div className="text-sm text-gray-600 mt-1">{s.desc}</div>
                </div>
                <div className="text-xs font-bold text-coinbase-blue">Start</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}