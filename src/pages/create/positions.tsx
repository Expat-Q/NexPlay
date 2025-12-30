import { usePrivy } from "@privy-io/react-auth";
import FriendsSelectorModal from "@/components/squad/FriendsSelectorModal";
import Link from "next/link";
import { toast } from "react-hot-toast";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { useSquadStore } from "@/store/squadStore";
import { searchFarcasterUsers, FarcasterUser } from "@/lib/farcaster";
import { useDebounce } from "react-use"; // Use react-use if available, or just standard timeout
import PitchView from "@/components/squad/PitchView";

export default function PositionsPage() {
  const router = useRouter();
  const { user } = usePrivy(); // Get Privy User
  const [viewMode, setViewMode] = useState<'list' | 'pitch'>('pitch'); // Default to Pitch for "Premium" feel
  const sport = useSquadStore((s) => s.sport);
  const formation = useSquadStore((s) => s.formation);
  const positionsList = useSquadStore((s) => s.positionsList);
  const assignedBySport = useSquadStore((s) => s.assignedBySport);
  const rosters = useSquadStore((s) => s.rosters);
  const assignByUsername = useSquadStore((s) => s.assignByUsername);
  const assignPlayer = useSquadStore((s) => s.assignPlayerToPosition);
  const addPlayerToRoster = useSquadStore((s) => s.addPlayerToRoster); // Needed for import

  const [activePos, setActivePos] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [showRoster, setShowRoster] = useState(false);
  const [suggestions, setSuggestions] = useState<FarcasterUser[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false); // Modal State

  // ... (Debounce useEffect remains same)
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (input.length >= 2) {
        setLoadingSuggestions(true);
        const results = await searchFarcasterUsers(input);
        setSuggestions(results);
        setLoadingSuggestions(false);
      } else {
        setSuggestions([]);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [input]);

  useEffect(() => {
    if (!activePos) {
      setSuggestions([]);
      setInput("");
    }
  }, [activePos]);

  useEffect(() => {
    if (!sport) router.push("/create");
    if (!formation) router.push("/create/formation");
  }, [sport, formation]);

  const roster = sport ? rosters[sport] || [] : [];
  const assigned = sport ? assignedBySport[sport] || {} : {};

  // Import Handler
  const handleImportFriends = (friends: any[]) => {
    if (!sport) return;
    friends.forEach(friend => {
      // Check if already exists to avoid duplicates (by username)
      if (roster.some(r => r.username.toLowerCase() === friend.username.toLowerCase())) return;

      const p = {
        id: String(Date.now().toString(36) + Math.random().toString(36).substr(2, 5)), // Unique ID
        username: friend.username,
        avatar: friend.pfp?.url || friend.avatar || null, // Handle different pfp key shapes
        score: Math.floor(60 + Math.random() * 30),
        position: null,
      };
      addPlayerToRoster(p, sport);
    });
    // toast.success(`Imported ${friends.length} friends!`); // Toast not imported, maybe skip or add import
  };

  if (!positionsList || positionsList.length === 0) {
    // ... (Empty state remains same)
    return (
      <main className="min-h-screen p-6 bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white flex flex-col items-center justify-center animate-fadeIn transition-colors duration-300">
        <div className="max-w-md w-full text-center">
          <div className="p-6 bg-yellow-500/10 rounded-2xl border border-yellow-500/20 text-yellow-200 animate-shake mb-6">
            <span className="text-2xl mr-2">⚠️</span>
            No positions configured. Please select a formation first.
          </div>
          <Link href="/create/formation">
            <button className="w-full py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-bold rounded-xl shadow-lg hover:shadow-blue-500/25 transition-all transform hover:scale-[1.02]">
              Choose Formation
            </button>
          </Link>
        </div>
      </main>
    );
  }

  const getPlayer = (id: string) => roster.find((r) => String(r.id) === String(id)) ?? null;

  return (
    <main className="min-h-screen p-6 bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 animate-fadeIn pb-32 transition-colors duration-300">
      {/* Import Modal */}
      {sport && (
        <FriendsSelectorModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          onSelectFriends={handleImportFriends}
          currentRosterIds={roster.map(p => `fc_${p.username}`)} // Hack: Pass something to check duplication via ID-ish
        />
      )}

      <div className="max-w-3xl mx-auto">
        {/* Header ... */}
        <div className="flex items-center gap-3 mb-8 animate-slideInLeft">
          <Link href="/create/formation">
            <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-white/10 transition-all cursor-pointer">
              <span className="text-xl text-gray-900 dark:text-white">←</span>
            </div>
          </Link>
          <div className="flex flex-col">
            <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight animate-slideInRight">Squad Builder</h1>
            <span className="text-sm font-bold text-gray-500 uppercase tracking-widest">{sport?.toUpperCase()} • {formation}</span>
          </div>
        </div>

        {/* View Toggle */}
        <div className="flex justify-center mb-6">
          <div className="flex p-1 bg-gray-200 dark:bg-white/5 rounded-xl">
            <button
              onClick={() => setViewMode('list')}
              className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'list' ? 'bg-white dark:bg-[#13152A] text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'}`}
            >
              List
            </button>
            <button
              onClick={() => setViewMode('pitch')}
              className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${viewMode === 'pitch' ? 'bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-sm' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400'}`}
            >
              Pitch ⚽
            </button>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-8">
          <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 w-3/4 animate-width"></div>
          </div>
          <div className="ml-3 text-sm font-bold text-gray-400">Step 3 of 4</div>
        </div>

        {viewMode === 'pitch' ? (
          <PitchView
            sport={sport || 'football'}
            formation={formation || '4-4-2'}
            assigned={assigned}
            roster={roster}
            onPositionClick={(pos) => {
              setActivePos(pos);
              setInput("");
              setShowRoster(false);
            }}
          />
        ) : (
          <div className="grid gap-3">
            {positionsList.map((posKey, index) => {
              const pid = assigned[posKey];
              const player = getPlayer(pid || "");
              return (
                <div
                  key={posKey}
                  onClick={() => { setActivePos(posKey); setInput(""); setShowRoster(false); }}
                  className={`flex items-center justify-between p-4 rounded-2xl border transition-all duration-200 cursor-pointer animate-fadeIn
                  ${player
                      ? 'bg-white dark:bg-[#13152A] border-blue-500/30 shadow-[0_0_15px_rgba(37,99,235,0.15)] hover:border-blue-500/50'
                      : 'bg-white dark:bg-[#13152A] border-gray-200 dark:border-white/5 border-dashed hover:border-gray-300 dark:hover:border-white/20 hover:bg-gray-50 dark:hover:bg-white/5'
                    }`}
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg ${player ? 'bg-gradient-to-br from-blue-600 to-purple-600 text-white shadow-lg' : 'bg-gray-100 dark:bg-white/5 text-gray-600'}`}>
                      {posKey.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="font-bold text-lg text-gray-900 dark:text-white">{posKey}</div>
                      <div className={`text-sm ${player ? 'text-green-500 dark:text-green-400' : 'text-gray-500'}`}>
                        {player ? 'Assigned' : 'Tap to assign'}
                      </div>
                    </div>
                  </div>

                  <div>
                    {player ? (
                      <div className="flex items-center gap-3 bg-gray-100 dark:bg-black/20 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-white/5">
                        <div className="w-8 h-8 rounded-full overflow-hidden border border-gray-200 dark:border-white/10 bg-gray-800">
                          <img src={player.avatar || `https://unavatar.io/${player.username}`} className="w-full h-full object-cover" alt={player.username} />
                        </div>
                        <div className="text-sm font-bold text-gray-900 dark:text-white max-w-[100px] truncate">@{player.username}</div>
                      </div>
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center">
                        <span className="text-gray-500 text-xl">+</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Next Button */}
        <div className="mt-8 animate-fadeIn delay-300">
          <button
            disabled={positionsList.some(p => !assigned[p])}
            onClick={() => {
              if (positionsList.some(p => !assigned[p])) {
                toast.error("Please assign all players before publishing!");
                return;
              }
              window.location.href = "/create/review";
            }}
            className={`w-full py-4 rounded-xl font-black text-lg transition-all duration-200 transform
              ${positionsList.some(p => !assigned[p])
                ? 'bg-gray-300 dark:bg-gray-700 text-gray-500 cursor-not-allowed opacity-70'
                : 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-[0_4px_20px_rgba(37,99,235,0.4)] hover:shadow-[0_6px_25px_rgba(37,99,235,0.5)] hover:scale-[1.01] active:scale-[0.99]'
              }`}
          >
            {positionsList.some(p => !assigned[p])
              ? `Assign All Positions (${Object.values(assigned).filter(Boolean).length}/${positionsList.length})`
              : 'Review Squad & Register'
            }
          </button>
        </div>

        {/* Bottom Sheet */}
        {activePos && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-end z-50 animate-fadeIn" onClick={() => setActivePos(null)}>
            <div
              className="w-full bg-white dark:bg-[#1A1C35] rounded-t-3xl p-6 max-h-[85vh] overflow-y-auto border-t border-gray-200 dark:border-white/10 shadow-[0_-10px_40px_rgba(0,0,0,0.5)] animate-slideInUp"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-6">
                <div>
                  <div className="font-black text-2xl text-gray-900 dark:text-white mb-1">Assign {activePos}</div>
                  <div className="text-sm text-gray-500 text-gray-400">Search username or select from roster</div>
                </div>
                <button
                  onClick={() => setActivePos(null)}
                  className="w-8 h-8 rounded-full bg-gray-100 dark:bg-white/10 flex items-center justify-center text-gray-500 dark:text-white hover:bg-gray-200 dark:hover:bg-white/20 transition-colors"
                >
                  ✕
                </button>
              </div>

              <div className="mb-6 relative">
                <div className="flex gap-3 mb-3">
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Search Farcaster (e.g. jesse)"
                    className="flex-1 bg-gray-100 dark:bg-black/30 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-gray-900 dark:text-white font-bold placeholder-gray-500 dark:placeholder-gray-600 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all"
                  />
                  <button
                    onClick={async () => {
                      if (!input.trim()) return;
                      await assignByUsername(activePos, input.trim(), sport as any);
                      setActivePos(null);
                    }}
                    disabled={!input.trim()}
                    className="px-6 py-3 bg-blue-600 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-xl font-bold hover:bg-blue-500 transition-colors"
                  >
                    Add
                  </button>
                </div>

                {/* Import Button in Bottom Sheet */}
                {/* TODO: Re-enable when Neynar plan is upgraded */}
                {false && (user?.farcaster || user?.linkedAccounts?.some(a => a.type === 'farcaster')) && (
                  <button
                    onClick={() => setIsImportModalOpen(true)}
                    className="w-full py-3 mb-4 bg-purple-600/10 border border-purple-600/30 border-dashed rounded-xl text-purple-600 font-bold hover:bg-purple-600/20 transition-all flex items-center justify-center gap-2 text-sm"
                  >
                    <span>👥</span> Import from Farcaster
                  </button>
                )}

                {/* Check Farcaster Link Status Logic (Optional, but good UX) */}
                {!(user?.farcaster || user?.linkedAccounts?.some(a => a.type === 'farcaster')) && (
                  <div className="text-center text-xs text-gray-500 mb-4">
                    Link Farcaster to import friends directly!
                  </div>
                )}


                {/* Suggestions Dropdown */}
                {input.length >= 2 && (
                  <div className="absolute left-0 right-0 top-[60px] bg-white dark:bg-[#1A1C35] rounded-xl border border-gray-200 dark:border-white/10 shadow-xl z-50 overflow-hidden max-h-60 overflow-y-auto custom-scrollbar">
                    {loadingSuggestions ? (
                      <div className="p-4 text-center text-gray-500 text-xs">Loading...</div>
                    ) : suggestions.length > 0 ? (
                      suggestions.map((p) => (
                        <div
                          key={p.fid}
                          onClick={async () => {
                            setInput(p.username);
                            // Pass PFP if helpful, otherwise rely on unavatar fallback
                            await assignByUsername(activePos, p.username, sport as any, p.pfp?.url);
                            setActivePos(null);
                          }}
                          className="flex items-center gap-3 p-3 hover:bg-gray-50 dark:hover:bg-white/5 cursor-pointer border-b border-gray-100 dark:border-white/5 last:border-none transition-colors"
                        >
                          <div className="w-8 h-8 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700 shrink-0">
                            <img src={p.pfp?.url || `https://unavatar.io/${p.username}`} alt="" className="w-full h-full object-cover" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-gray-900 dark:text-white truncate">{p.displayName}</div>
                            <div className="text-xs text-gray-500 truncate">@{p.username}</div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-4 text-center text-gray-500 text-xs">No users found</div>
                    )}
                  </div>
                )}
              </div>

              <div className="mb-4 flex items-center justify-between">
                <div className="font-bold text-gray-500 dark:text-gray-300 uppercase text-xs tracking-widest">Available Roster</div>
                <button
                  onClick={() => setShowRoster((s) => !s)}
                  className="text-sm font-bold text-blue-400 hover:text-blue-300 transition-colors"
                >
                  {showRoster ? "Hide" : "Show All"}
                </button>
              </div>

              <div className="space-y-2 animate-fadeIn max-h-[40vh] overflow-y-auto pr-2 custom-scrollbar">
                {(!showRoster && roster.length > 5) && (
                  <div className="text-center py-4">
                    <button onClick={() => setShowRoster(true)} className="text-blue-400 font-bold text-sm">Show {roster.length} Players</button>
                  </div>
                )}

                {(showRoster || roster.length <= 5) && roster.length === 0 && (
                  <div className="text-center py-8 text-gray-500 border border-gray-200 dark:border-white/5 border-dashed rounded-xl">
                    No players in roster yet. Add one above!
                  </div>
                )}

                {(showRoster || roster.length <= 5) && roster.map((p, index) => (
                  <div
                    key={p.id}
                    onClick={() => { assignPlayer(activePos, p.id, sport as any); setActivePos(null); }}
                    className="flex items-center gap-3 p-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/5 hover:bg-gray-100 dark:hover:bg-white/10 hover:border-blue-500/30 cursor-pointer transition-all duration-200 group"
                  >
                    <div className="w-10 h-10 rounded-full overflow-hidden border border-gray-200 dark:border-white/10 bg-gray-300 dark:bg-gray-800">
                      <img src={p.avatar || `https://unavatar.io/${p.username}`} className="w-full h-full object-cover" alt={p.username} />
                    </div>
                    <div className="flex-1">
                      <div className="font-bold text-gray-900 dark:text-white group-hover:text-blue-500 dark:group-hover:text-blue-400 transition-colors">@{p.username}</div>
                      <div className="text-xs text-gray-500">Score: {p.score || 0}</div>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-blue-600/20 text-blue-400 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      +
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}