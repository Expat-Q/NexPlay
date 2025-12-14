// src/pages/create/positions.tsx
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { useSquadStore } from "@/store/squadStore";

export default function PositionsPage() {
  const router = useRouter();
  const sport = useSquadStore((s) => s.sport);
  const formation = useSquadStore((s) => s.formation);
  const positionsList = useSquadStore((s) => s.positionsList);
  const assignedBySport = useSquadStore((s) => s.assignedBySport);
  const rosters = useSquadStore((s) => s.rosters);
  const assignByUsername = useSquadStore((s) => s.assignByUsername);
  const assignPlayer = useSquadStore((s) => s.assignPlayerToPosition);

  const [activePos, setActivePos] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [showRoster, setShowRoster] = useState(false);

  useEffect(() => {
    if (!sport) router.push("/create");
    if (!formation) router.push("/create/formation");
  }, [sport, formation]);

  const roster = sport ? rosters[sport] || [] : [];
  const assigned = sport ? assignedBySport[sport] || {} : {};

  if (!positionsList || positionsList.length === 0) {
    return (
      <main className="min-h-screen p-6 bg-gradient-to-br from-blue-50 to-indigo-100 animate-fadeIn">
        <div className="max-w-3xl mx-auto">
          <div className="p-4 bg-yellow-50 rounded-2xl border border-yellow-200 text-yellow-800 animate-shake">No positions configured. Pick formation first.</div>
          <div className="mt-4">
            <Link href="/create/formation">
              <button className="py-2 px-4 bg-coinbase-blue text-white rounded-xl hover:bg-coinbase-blue-dark transition-colors duration-200">
                Choose Formation
              </button>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const getPlayer = (id: string) => roster.find((r) => String(r.id) === String(id)) ?? null;

  return (
    <main className="min-h-screen p-6 bg-gradient-to-br from-blue-50 to-indigo-100 animate-fadeIn">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6 animate-slideInLeft">
          <Link href="/create/formation">
            <span className="text-2xl text-gray-700 hover:text-gray-900 transition-colors duration-200">←</span>
          </Link>
          <h1 className="text-2xl font-extrabold text-gray-900 animate-slideInRight">Squad Builder {sport?.toUpperCase()}</h1>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-6">
          <div className="flex-1 h-2 bg-gray-200 rounded-full">
            <div className="h-2 bg-coinbase-blue rounded-full w-3/4"></div>
          </div>
          <div className="ml-2 text-sm font-medium text-gray-600">Step 3 of 4</div>
        </div>

        <p className="text-gray-600 mb-4 animate-fadeIn delay-100">Tap a position to assign by username or pick from the roster.</p>

        <div className="space-y-3">
          {positionsList.map((posKey, index) => {
            const pid = assigned[posKey];
            const player = getPlayer(pid || "");
            return (
              <div 
                key={posKey} 
                onClick={() => { setActivePos(posKey); setInput(""); setShowRoster(false); }} 
                className="flex items-center justify-between p-4 glass rounded-2xl border border-white/30 shadow-sm backdrop-blur-lg cursor-pointer hover:scale-[1.01] transition-all duration-150 animate-fadeIn hover:shadow-md"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div>
                  <div className="font-extrabold text-lg text-gray-900">{posKey}</div>
                  <div className="text-sm text-gray-600">Tap to assign</div>
                </div>

                <div>
                  {player ? (
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-gray-300">
                        <img src={player.avatar} className="w-full h-full object-cover" alt={player.username} />
                      </div>
                      <div className="text-sm font-bold text-gray-900">@{player.username}</div>
                    </div>
                  ) : (
                    <div className="text-sm text-gray-500">Unassigned</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 animate-fadeIn delay-300">
          <Link href="/create/review">
            <button className="w-full py-3 rounded-2xl bg-coinbase-blue text-white font-extrabold shadow-lg hover:bg-coinbase-blue-dark transition-all duration-200 transform hover:scale-[1.02]">
              Review Squad
            </button>
          </Link>
        </div>

        {/* bottom sheet */}
        {activePos && (
          <div className="fixed inset-0 bg-black/50 flex items-end z-50 animate-fadeIn">
            <div className="w-full bg-white rounded-t-3xl p-5 max-h-[70vh] overflow-y-auto border-t-4 border-coinbase-blue animate-slideInUp">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <div className="font-extrabold text-gray-900">Assign: {activePos}</div>
                  <div className="text-sm text-gray-600">Type username or pick from roster</div>
                </div>
                <button 
                  onClick={() => setActivePos(null)} 
                  className="text-gray-500 hover:text-gray-700 transition-colors duration-200"
                >
                  Close
                </button>
              </div>

              <div className="mb-3">
                <div className="flex gap-2 flex-col sm:flex-row">
                  <input 
                    value={input} 
                    onChange={(e) => setInput(e.target.value)} 
                    placeholder="@username" 
                    className="flex-1 p-3 rounded-xl border-2 border-gray-200 focus:border-coinbase-blue focus:outline-none transition-colors duration-200" 
                  />
                  <button 
                    onClick={async () => {
                      if (!input.trim()) return;
                      await assignByUsername(activePos, input.trim(), sport as any);
                      setActivePos(null);
                    }} 
                    className="px-4 py-2 bg-coinbase-blue text-white rounded-xl font-bold hover:bg-coinbase-blue-dark transition-colors duration-200"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="mb-2 flex items-center justify-between">
                <div className="font-extrabold text-gray-900">Pick from roster</div>
                <button 
                  onClick={() => setShowRoster((s) => !s)} 
                  className="text-sm text-coinbase-blue hover:text-coinbase-blue-dark transition-colors duration-200"
                >
                  {showRoster ? "Hide" : "Show"}
                </button>
              </div>

              {showRoster && (
                <div className="space-y-2 animate-fadeIn">
                  {roster.length === 0 && <div className="text-sm text-gray-600">Roster empty.</div>}
                  {roster.map((p, index) => (
                    <div 
                      key={p.id} 
                      onClick={() => { assignPlayer(activePos, p.id, sport as any); setActivePos(null); }} 
                      className="flex items-center gap-3 p-3 rounded-xl border-2 border-gray-200 cursor-pointer bg-white hover:bg-gray-50 transition-colors duration-200 animate-fadeIn hover:shadow-md"
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-gray-300">
                        <img src={p.avatar} className="w-full h-full object-cover" alt={p.username} />
                      </div>
                      <div className="flex-1">
                        <div className="font-bold text-gray-900">@{p.username}</div>
                        <div className="text-xs text-gray-600">Score: {p.score}</div>
                      </div>
                      <div className="text-sm font-extrabold text-coinbase-blue">Assign</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-4">
                <button 
                  onClick={() => setActivePos(null)} 
                  className="w-full py-3 rounded-xl bg-gray-200 text-gray-800 font-bold hover:bg-gray-300 transition-colors duration-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </main>
  );
}