// src/pages/create/league/formation.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, useEffect } from "react";
import { Toaster, toast } from "react-hot-toast";
import PitchView from "@/components/squad/PitchView";

// Formation configurations by sport
const FORMATIONS_BY_SPORT = {
  football: [
    { name: "4-4-2", positions: ["GK", "LB", "CB", "CB", "RB", "LM", "CM", "CM", "RM", "ST", "ST"] },
    { name: "4-3-3", positions: ["GK", "LB", "CB", "CB", "RB", "LM", "CM", "RM", "LW", "ST", "RW"] },
    { name: "3-5-2", positions: ["GK", "CB", "CB", "CB", "LM", "CM", "CM", "CM", "RM", "ST", "ST"] }
  ],
  basketball: [
    { name: "Standard", positions: ["PG", "SG", "SF", "PF", "C"] }
  ],
  volleyball: [
    { name: "Standard", positions: ["S", "OP", "MB", "MB", "OH", "OH"] }
  ]
};

export default function LeagueFormationSelection() {
  const router = useRouter();
  const [sportInfo, setSportInfo] = useState<any>(null);
  const [roster, setRoster] = useState<any[]>([]);
  const [influencers, setInfluencers] = useState<any[]>([]);
  const [selectedFormation, setSelectedFormation] = useState<any>(null);
  const [squadName, setSquadName] = useState("");
  const [lineup, setLineup] = useState<Record<string, any>>({});

  useEffect(() => {
    // Load saved data
    const savedSport = localStorage.getItem('league_selected_sport');
    const savedRoster = localStorage.getItem('league_roster');
    const savedInfluencers = localStorage.getItem('league_influencers');
    
    if (savedSport) {
      setSportInfo(JSON.parse(savedSport));
    } else {
      router.push("/create/league/sport");
      return;
    }
    
    if (savedRoster) {
      setRoster(JSON.parse(savedRoster));
    } else {
      router.push("/create/league/players");
      return;
    }
    
    if (savedInfluencers) {
      setInfluencers(JSON.parse(savedInfluencers));
    } else {
      router.push("/create/league/influencers");
      return;
    }
  }, [router]);

  const handleFormationSelect = (formation: any) => {
    setSelectedFormation(formation);
    
    // Initialize lineup with empty positions - using actual position names as keys
    const newLineup: Record<string, any> = {};
    formation.positions.forEach((pos: string, index: number) => {
      newLineup[pos] = null; // Use position name as key instead of pos_index
    });
    setLineup(newLineup);
    
    console.log("Selected formation:", formation);
    console.log("Initialized lineup:", newLineup);
  };

  const assignPlayerToPosition = (player: any, position: string) => {
    setLineup(prev => ({
      ...prev,
      [position]: player
    }));
  };

  const removePlayerFromPosition = (position: string) => {
    setLineup(prev => ({
      ...prev,
      [position]: null
    }));
  };

  const handleContinue = () => {
    if (!selectedFormation) {
      toast.error("Please select a formation");
      return;
    }

    // Check if all starting positions are filled
    const startingPositions = Object.keys(lineup);
    const filledPositions = startingPositions.filter(pos => lineup[pos] !== null);
    
    // For each sport, different number of starting positions
    let requiredStartingPositions = 0;
    switch(sportInfo.key) {
      case 'football':
        requiredStartingPositions = 11;
        break;
      case 'basketball':
        requiredStartingPositions = 5;
        break;
      case 'volleyball':
        requiredStartingPositions = 6;
        break;
      default:
        requiredStartingPositions = 5;
    }

    if (filledPositions.length < requiredStartingPositions) {
      toast.error(`Fill all ${requiredStartingPositions} starting positions!`);
      return;
    }

    if (!squadName.trim()) {
      toast.error("Please enter a squad name");
      return;
    }

    // Save to localStorage
    localStorage.setItem('league_formation', JSON.stringify(selectedFormation));
    localStorage.setItem('league_lineup', JSON.stringify(lineup));
    localStorage.setItem('league_squad_name', squadName);

    router.push("/create/league/review");
  };

  if (!sportInfo) {
    return (
      <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-500">Loading...</p>
        </div>
      </main>
    );
  }

  // Get formations based on sport key, with fallback
  const sportKey = sportInfo.key?.toLowerCase() || '';
  const formations = FORMATIONS_BY_SPORT[sportKey as keyof typeof FORMATIONS_BY_SPORT] || 
                     FORMATIONS_BY_SPORT['football'] || // fallback to football formations
                     [{ name: "Default", positions: ["GK", "DEF", "MID", "ATT"] }];
  
  // Debug log for formations
  console.log("Sport Info:", sportInfo);
  console.log("Sport Key:", sportKey);
  console.log("Available Formations:", formations);

  const calculateBaseSquadStrength = () => {
    // Calculate base strength from assigned players
    const assignedPlayers = Object.values(lineup).filter(player => player !== null);
    if (assignedPlayers.length === 0) return 0;
    
    const totalScore = assignedPlayers.reduce((sum, player) => sum + (player.score || 0), 0);
    return Math.round(totalScore / assignedPlayers.length);
  };

  const calculateInfluencerBoost = () => {
    // Calculate total influencer boost percentage
    if (influencers.length === 0) return 0;
    
    // Sum up all influencer boost tiers
    return influencers.reduce((sum, influencer) => sum + (influencer.boostTier || 0), 0);
  };

  const calculateTotalSquadStrength = () => {
    const baseStrength = calculateBaseSquadStrength();
    const boostPercent = calculateInfluencerBoost();
    
    if (baseStrength === 0) return 0;
    
    // Calculate total strength with boost
    const totalStrength = Math.round(baseStrength * (1 + boostPercent / 100));
    return totalStrength;
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24 transition-colors duration-300">
      <Toaster position="top-center" />
      
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-3 mb-8 animate-slideInLeft">
          <Link href="/create/league/influencers">
            <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-white/10 transition-all cursor-pointer">
              <span className="text-xl text-gray-900 dark:text-white">←</span>
            </div>
          </Link>
          <div>
            <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight animate-slideInRight">
              Build Your Squad
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm">
              Select formation and assign players to positions
            </p>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-8">
          <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 w-4/5 animate-width"></div>
          </div>
          <div className="ml-3 text-sm font-bold text-gray-400">Step 4 of 5</div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Formation Selection */}
          <div className="lg:col-span-1">
            <div className="bg-white dark:bg-[#13152A] rounded-2xl border border-gray-200 dark:border-white/10 p-6 shadow-lg dark:shadow-none">
              <h2 className="text-xl font-bold mb-4">Select Formation</h2>
              
              <div className="space-y-3">
                {formations.map((formation, index) => (
                  <button
                    key={index}
                    onClick={() => handleFormationSelect(formation)}
                    className={`w-full p-4 rounded-xl text-left transition-all ${
                      selectedFormation?.name === formation.name
                        ? "bg-blue-500 text-white border-blue-500"
                        : "bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 hover:bg-gray-200 dark:hover:bg-white/10"
                    }`}
                  >
                    <div className="font-bold">{formation.name}</div>
                    <div className="text-sm opacity-75">
                      {formation.positions.length} positions
                    </div>
                  </button>
                ))}
              </div>

              {/* Squad Name */}
              <div className="mt-6">
                <label className="block font-bold mb-2">Squad Name</label>
                <input
                  type="text"
                  value={squadName}
                  onChange={(e) => setSquadName(e.target.value)}
                  placeholder="Enter squad name..."
                  className="w-full p-3 bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* Squad Info */}
              <div className="mt-6 bg-gray-100 dark:bg-white/5 rounded-xl p-4">
                <h3 className="font-bold mb-2">Squad Info</h3>
                <div className="text-sm space-y-1">
                  <div className="flex justify-between">
                    <span>Sport:</span>
                    <span className="font-bold">{sportInfo.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Players:</span>
                    <span className="font-bold">{roster.length}/{sportInfo.size}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Influencers:</span>
                    <span className="font-bold">{influencers.length}/2</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-gray-200 dark:border-white/10">
                    <span>Base Strength:</span>
                    <span className="font-bold">{calculateBaseSquadStrength()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Influencer Boost:</span>
                    <span className="font-bold text-green-500">+{calculateInfluencerBoost()}%</span>
                  </div>
                  <div className="flex justify-between font-black text-lg text-blue-500 border-t border-gray-200 dark:border-white/10 pt-2 mt-1">
                    <span>Total Strength:</span>
                    <span>{calculateTotalSquadStrength()}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Squad Building Area */}
          <div className="lg:col-span-3">
            <div className="bg-white dark:bg-[#13152A] rounded-2xl border border-gray-200 dark:border-white/10 p-6 shadow-lg dark:shadow-none">
              {selectedFormation ? (
                <>
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-bold">
                      Formation: <span className="text-blue-500">{selectedFormation.name}</span>
                    </h2>
                    <div className="text-sm text-gray-500">
                      {Object.keys(lineup).filter(pos => lineup[pos] !== null).length}/{selectedFormation.positions.length} positions filled
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Visual Field */}
                    <div className="lg:col-span-2">
                      <div className="bg-white dark:bg-[#13152A] rounded-2xl p-6 border border-gray-200 dark:border-white/10 shadow-lg dark:shadow-none">
                        <div className="flex justify-between items-center mb-4">
                          <h3 className="text-lg font-bold">Pitch View</h3>
                          <div className="text-sm text-gray-500">
                            {Object.keys(lineup).filter(pos => lineup[pos] !== null).length}/{selectedFormation.positions.length} positions filled
                          </div>
                        </div>
                        <div className="bg-gray-50 dark:bg-white/5 rounded-xl p-4">
                          <PitchView
                            sport={sportInfo.key}
                            formation={selectedFormation.name}
                            assigned={lineup}
                            roster={roster}
                            onPositionClick={(posKey) => {
                              // Find player that was assigned to this position
                              const player = Object.entries(lineup).find(([key, value]) => key === posKey && value !== null);
                              if (player) {
                                removePlayerFromPosition(posKey);
                              } else {
                                // If position is empty, we could implement selection logic
                                // For now, we'll just show a message
                          // Removed toast.info call as it's not available in current toast library
                              }
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Player Bench */}
                    <div className="bg-gray-50 dark:bg-white/5 rounded-2xl p-4 h-full">
                      <h3 className="font-bold mb-4 flex items-center justify-between">
                        <span>Squad Roster</span>
                        <span className="text-sm bg-gray-200 dark:bg-white/10 px-2 py-1 rounded">
                          {roster.length} Players
                        </span>
                      </h3>
                      
                      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
                        {roster.map((player, i) => {
                          // Check if player is already assigned to a position
                          const isAssigned = Object.values(lineup).some(p => p && (p.id === player.id));
                          
                          return (
                            <div 
                              key={player.id} 
                              className={`p-3 rounded-xl text-sm font-bold flex justify-between items-center transition-all ${
                                isAssigned 
                                  ? 'bg-green-500/10 border border-green-500/30 opacity-60' 
                                  : 'bg-white dark:bg-white/10 cursor-pointer hover:bg-blue-50 dark:hover:bg-white/10'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-gray-200 dark:bg-white/20 flex items-center justify-center text-[10px]">
                                  {player.username[0]}
                                </div>
                                {player.username}
                              </div>
                              
                              {isAssigned ? (
                                <span className="text-xs text-green-500">IN LINEUP</span>
                              ) : (
                                <button
                                  onClick={() => {
                                    // Find first available position
                                    for (let i = 0; i < selectedFormation.positions.length; i++) {
                                      const pos = `pos_${i}`;
                                      if (!lineup[pos]) {
                                        assignPlayerToPosition(player, pos);
                                        break;
                                      }
                                    }
                                  }}
                                  className="text-xs bg-blue-500 text-white px-2 py-1 rounded hover:bg-blue-600 transition-colors"
                                >
                                  Add
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                      
                      {/* Auto-Fill Button */}
                      <button
                        onClick={() => {
                          // Auto-fill starting positions with first available players
                          const availablePlayers = roster.filter(player => 
                            !Object.values(lineup).some(p => p && p.id === player.id)
                          );
                                        
                          for (let i = 0; i < selectedFormation.positions.length && i < availablePlayers.length; i++) {
                            const posName = selectedFormation.positions[i]; // Use actual position name
                            if (!lineup[posName]) {
                              assignPlayerToPosition(availablePlayers[i], posName);
                            }
                          }
                                        
                          toast.success("Lineup auto-filled!");
                        }}
                        className="w-full mt-4 py-2 bg-gray-200 dark:bg-white/10 hover:bg-gray-300 dark:hover:bg-white/20 text-gray-700 dark:text-white rounded-xl font-bold transition-all"
                      >
                        Auto-Fill Starting Lineup
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-12">
                  <div className="text-5xl mb-4"> formations</div>
                  <p className="text-gray-500">Select a formation to begin building your squad</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Continue Button */}
        {selectedFormation && (
          <div className="mt-8 text-center">
            <button
              onClick={handleContinue}
              className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-black rounded-2xl shadow-lg hover:shadow-xl hover:scale-105 transition-all"
            >
              Review Squad →
            </button>
          </div>
        )}
      </div>
    </main>
  );
}