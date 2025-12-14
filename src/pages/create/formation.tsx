// src/pages/create/formation.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import { useSquadStore } from "@/store/squadStore";
import { FORMATIONS, POSITIONS_BY_SPORT } from "@/lib/formations";

export default function FormationPage() {
  const router = useRouter();
  const sport = useSquadStore((s) => s.sport);
  const setFormation = useSquadStore((s) => s.setFormation);

  if (!sport) {
    return (
      <main className="min-h-screen p-6 bg-gradient-to-br from-blue-50 to-indigo-100 animate-fadeIn">
        <div className="max-w-3xl mx-auto">
          <p className="text-red-500 bg-red-50 p-4 rounded-xl animate-shake">No sport selected. Go back.</p>
          <Link href="/create">
            <button className="mt-4 px-4 py-2 bg-coinbase-blue text-white rounded-xl hover:bg-coinbase-blue-dark transition-colors duration-200">
              Back
            </button>
          </Link>
        </div>
      </main>
    );
  }

  const options = FORMATIONS[sport] ?? [];

  function choose(f: string) {
    const posList = POSITIONS_BY_SPORT[sport](f);
    setFormation(f, posList);
    // Add a small delay for animation
    setTimeout(() => {
      router.push("/create/positions");
    }, 300);
  }

  return (
    <main className="min-h-screen p-6 bg-gradient-to-br from-blue-50 to-indigo-100 animate-fadeIn">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6 animate-slideInLeft">
          <Link href="/create">
            <span className="text-2xl text-gray-700 hover:text-gray-900 transition-colors duration-200">←</span>
          </Link>
          <h1 className="text-2xl font-extrabold text-gray-900 animate-slideInRight">Choose Formation {sport?.toUpperCase()}</h1>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-6">
          <div className="flex-1 h-2 bg-gray-200 rounded-full">
            <div className="h-2 bg-coinbase-blue rounded-full w-2/4"></div>
          </div>
          <div className="ml-2 text-sm font-medium text-gray-600">Step 2 of 4</div>
        </div>

        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
          {options.map((f, index) => (
            <button
              key={f}
              onClick={() => choose(f)}
              className="glass w-full p-5 rounded-2xl border border-white/30 shadow-lg backdrop-blur-lg hover:scale-[1.02] transition-all duration-300 transform animate-fadeIn"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="flex justify-between">
                <div>
                  <div className="text-lg font-bold text-gray-900">{f}</div>
                  <div className="text-sm text-gray-600">{/* optional desc */}</div>
                </div>
                <div className="text-sm font-extrabold text-coinbase-blue">Select</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}