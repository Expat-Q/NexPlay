
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { useSquadStore, SportKey } from "@/store/squadStore";
import PitchView from "@/components/squad/PitchView";

export default function PositionsPage() {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<'list' | 'pitch'>('pitch');
  const sport = useSquadStore((s) => s.sport);
  const formation = useSquadStore((s) => s.formation);
  const positionsList = useSquadStore((s) => s.positionsList);
  const assignedBySport = useSquadStore((s) => s.assignedBySport);
  const rosters = useSquadStore((s) => s.rosters);
  const assignPlayer = useSquadStore((s) => s.assignPlayerToPosition);

  // State for selected player to assign
  const [selectedRosterId, setSelectedRosterId] = useState<string | null>(null);

  const handlePositionClick = (posKey: string) => {
    if (selectedRosterId) {
      assignPlayer(posKey, selectedRosterId, currentSport as SportKey);
      setSelectedRosterId(null);
      return;
    }
    // If no player selected, maybe just highlight or show info?
    // Or we could reverse flow: Click Position -> Open Modal (Existing flow)
    // The user asked for: "show the list of players that has been choosen in image one instead so the pitch layout will only be for assigning them."
    // Let's support both: Drag & Drop (simulated by Select -> Click) OR Click Position -> Select from Roster.
    setActivePos(posKey);
  };

  return (
    <main className="min-h-screen p-4 md:p-6 bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white transition-colors duration-300 pb-24">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Link href="/create/formation">
            <div className="w-10 h-10 rounded-full bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-100 dark:hover:bg-white/10 transition-colors">
              <span className="text-xl">←</span>
            </div>
          </Link>
          <div>
            <h1 className="text-2xl font-black uppercase tracking-wide">Assign Positions</h1>
            <div className="text-xs font-bold text-gray-500 uppercase">{currentSport} • {formation}</div>
          </div>

          <div className="ml-auto">
            <button
              disabled={positionsList.some(p => !assigned[p])}
              onClick={() => {
                if (positionsList.some(p => !assigned[p])) {
                  alert("Please assign all positions!");
                  return;
                }
                router.push("/create/review");
              }}
              className={`px-6 py-3 rounded-xl font-bold text-sm transition-all transform
                ${positionsList.some(p => !assigned[p])
                  ? 'bg-gray-200 dark:bg-white/10 text-gray-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg hover:scale-105'
                }`}
            >
              Review Squad →
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">

          {/* LEFT: Roster List */}
          <div className="lg:col-span-1 bg-white dark:bg-[#13152A] rounded-3xl p-4 border border-gray-200 dark:border-white/5 h-fit lg:max-h-[80vh] overflow-y-auto custom-scrollbar shadow-xl">
            <h3 className="font-bold mb-4 text-gray-500 text-xs uppercase tracking-wider flex justify-between">
              <span>Your Roster</span>
              <span>{roster.length} Players</span>
            </h3>

            <div className="space-y-2">
              {roster.map((p) => {
                const assignedTo = Object.keys(assigned).find(k => assigned[k] === String(p.id));
                const isSelected = selectedRosterId === String(p.id);

                return (
                  <div
                    key={p.id}
                    onClick={() => setSelectedRosterId(isSelected ? null : String(p.id))}
                    className={`flex items-center gap-3 p-2 rounded-xl border cursor-pointer transition-all duration-200
                      ${isSelected
                        ? 'bg-blue-500/10 border-blue-500 ring-1 ring-blue-500'
                        : assignedTo
                          ? 'bg-gray-50 dark:bg-white/5 border-transparent opacity-60 grayscale'
                          : 'bg-white dark:bg-black/20 border-gray-100 dark:border-white/5 hover:border-blue-500/30'
                      }
                    `}
                  >
                    <div className="w-8 h-8 rounded-full overflow-hidden bg-gray-200 relative">
                      {/* Avatar or Initials */}
                      {p.avatar ? (
                        <img src={p.avatar} alt={p.username} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] font-black text-gray-400">
                          {p.username[0].toUpperCase()}
                        </div>
                      )}
                      {assignedTo && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center text-white text-[10px] font-bold">
                          ✓
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold truncate">{p.username}</div>
                      <div className="text-[10px] text-gray-500">{assignedTo ? `In ${assignedTo}` : 'Available'}</div>
                    </div>

                    {isSelected && !assignedTo && (
                      <div className="text-blue-500 text-xs font-bold animate-pulse">Select Pos</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Pitch View */}
          <div className="lg:col-span-3">
            <div className="bg-white dark:bg-[#13152A] rounded-3xl p-1 border border-gray-200 dark:border-white/5 shadow-2xl relative overflow-hidden min-h-[600px] flex flex-col justify-center">
              {selectedRosterId && (
                <div className="absolute top-4 left-0 right-0 z-10 text-center animate-fadeIn">
                  <span className="bg-blue-600 text-white px-4 py-2 rounded-full text-xs font-bold shadow-lg">
                    Tap a position to assign player
                  </span>
                </div>
              )}

              <PitchView
                sport={currentSport || 'football'}
                formation={formation || '4-4-2'}
                assigned={assigned}
                roster={roster}
                onPositionClick={handlePositionClick}
              />
            </div>
          </div>

        </div>

        {/* Modal for when clicking position directly (without selecting roster first) */}
        {activePos && !selectedRosterId && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 animate-fadeIn" onClick={() => setActivePos(null)}>
            {/* Re-using similar modal logic but perhaps simplified since side-list is main way now? 
                 Actually keeping the modal is good for mobile users who might find side-by-side hard. 
             */}
            <div
              className="w-full sm:max-w-md bg-white dark:bg-[#1A1C35] rounded-t-3xl sm:rounded-3xl p-6 max-h-[85vh] overflow-y-auto border-t border-gray-200 dark:border-white/10 shadow-2xl animate-slideInUp"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-bold text-lg">Assign {activePos}</h3>
                <button onClick={() => setActivePos(null)} className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full">✕</button>
              </div>

              <div className="grid gap-2">
                {roster.filter(p => !Object.values(assigned).includes(String(p.id))).length === 0 && (
                  <p className="text-center text-gray-500 py-4 text-sm">No available players left.</p>
                )}

                {roster.map((p) => {
                  // Show all, disable assigned
                  const assignedTo = Object.keys(assigned).find(k => assigned[k] === String(p.id));
                  if (assignedTo && assignedTo !== activePos) return null; // Hide already assigned elsewhere

                  const isCurrent = assigned[activePos] === String(p.id);

                  return (
                    <button
                      key={p.id}
                      onClick={() => {
                        assignPlayer(activePos, p.id, currentSport as SportKey);
                        setActivePos(null);
                      }}
                      className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-all
                        ${isCurrent
                          ? 'bg-blue-500/10 border-blue-500'
                          : 'bg-gray-50 dark:bg-white/5 border-transparent hover:bg-gray-100 dark:hover:bg-white/10'
                        }
                      `}
                    >
                      <div className="w-8 h-8 rounded-full bg-gray-300 dark:bg-gray-700 overflow-hidden">
                        {p.avatar && <img src={p.avatar} className="w-full h-full object-cover" />}
                      </div>
                      <div className="flex-1">
                        <div className="font-bold text-sm">{p.username}</div>
                      </div>
                      {isCurrent && <span className="text-blue-500 text-xs font-bold">Current</span>}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

      </div>
    </main>
  );
}