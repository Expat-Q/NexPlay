// src/pages/create/league/players.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, useEffect } from "react";
import { Toaster, toast } from "react-hot-toast";
import UserSearchInput from "@/components/UserSearchInput";
import { getInfluencers } from "@/lib/leagueApi";
import { Users, Zap, Search, Shield } from "lucide-react";

export default function LeaguePlayerSelection() {
  const router = useRouter();
  const [sportInfo, setSportInfo] = useState<any>(null);
  const [roster, setRoster] = useState<any[]>([]);
  const [searchValue, setSearchValue] = useState("");
  const [influencers, setInfluencers] = useState<any[]>([]);
  const [selectedInfluencers, setSelectedInfluencers] = useState<any[]>([]);
  const [totalCost, setTotalCost] = useState(0);
  const [influencersLoading, setInfluencersLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'players' | 'influencers'>('players');

  useEffect(() => {
    // Load saved sport info
    const savedSport = localStorage.getItem('league_selected_sport');
    if (savedSport) {
      setSportInfo(JSON.parse(savedSport));
    } else {
      router.push("/create/league/sport");
    }

    // Load influencers
    loadInfluencers();
  }, [router]);

  useEffect(() => {
    // Calculate total cost
    const cost = selectedInfluencers.reduce((sum, inf) => sum + inf.price, 0);
    setTotalCost(cost);
  }, [selectedInfluencers]);

  const loadInfluencers = async () => {
    try {
      setInfluencersLoading(true);
      const data = await getInfluencers();
      setInfluencers(data);
    } catch (error) {
      console.error("Error loading influencers:", error);
      toast.error("Failed to load influencers");
    } finally {
      setInfluencersLoading(false);
    }
  };

  const addToRoster = (player: any) => {
    if (!sportInfo) return;

    if (roster.length >= sportInfo.size) {
      toast.error(`Roster full! Max ${sportInfo.size} players.`);
      return;
    }

    // Check for duplicates
    const playerId = player.custodyAddress || player.username;
    if (roster.find(p => (p.custodyAddress || p.username) === playerId)) {
      toast.error("Player already in roster");
      return;
    }

    const newPlayer = {
      id: playerId,
      username: player.username,
      custodyAddress: player.custodyAddress,
      avatar: player.pfp?.url || `https://unavatar.io/${player.username}`,
      type: 'player'
    };

    setRoster(prev => [...prev, newPlayer]);
    setSearchValue("");
    toast.success(`Added @${player.username}`);
  };

  const removeFromRoster = (playerId: string) => {
    setRoster(prev => prev.filter(p => (p.custodyAddress || p.username) !== playerId));
  };

  const toggleInfluencer = (inf: any) => {
    if (selectedInfluencers.find(i => i.handle === inf.handle)) {
      // Remove influencer
      setSelectedInfluencers(prev => prev.filter(i => i.handle !== inf.handle));
    } else {
      // Check if max influencers already selected
      if (selectedInfluencers.length >= 2) {
        toast.error("Max 2 influencers allowed");
        return;
      }
      // Check if influencer is available
      if (!inf.available) {
        toast.error(`@${inf.handle} is not available (already purchased by another user)`);
        return;
      }
      setSelectedInfluencers(prev => [...prev, inf]);
    }
  };

  const handleContinue = () => {
    if (!sportInfo) return;

    if (roster.length !== sportInfo.size) {
      toast.error(`Need exactly ${sportInfo.size} players. Currently: ${roster.length}/${sportInfo.size}`);
      return;
    }

    if (selectedInfluencers.length > 2) {
      toast.error("Max 2 influencers allowed");
      return;
    }

    // Save roster and influencers to localStorage
    localStorage.setItem('league_roster', JSON.stringify(roster));
    localStorage.setItem('league_influencers', JSON.stringify(selectedInfluencers));
    router.push("/create/league/formation");
  };

  // Helper for Tier Colors
  const getTierGradient = (tier: string) => {
    switch (tier) {
      case 'Legendary': return "from-yellow-400 to-orange-600";
      case 'Epic': return "from-purple-400 to-pink-600";
      case 'Rare': return "from-blue-400 to-cyan-600";
      default: return "from-gray-400 to-gray-600";
    }
  };

  if (!sportInfo) {
    return (
      <main className="min-h-screen bg-[#0a0b1e] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-500">Loading...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0a0b1e] text-white p-4 md:p-8 animate-fadeIn pb-32">
      <Toaster position="top-center" />

      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Link href="/create/league/sport">
            <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all cursor-pointer">
              ←
            </div>
          </Link>
          <div>
            <h1 className="text-3xl font-black tracking-tight flex items-center gap-3">
              Squad Assembly <span className="text-sm bg-blue-600 px-2 py-1 rounded hidden md:inline-block">Step 2/4</span>
            </h1>
            <p className="text-gray-400 text-sm">
              Build your dream team {sportInfo.name && `for ${sportInfo.name}`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content Area (Tabs) */}
          <div className="lg:col-span-2">
            <div className="bg-[#13152A] rounded-2xl border border-white/10 overflow-hidden shadow-xl min-h-[600px]">
              {/* Tab Header */}
              <div className="flex border-b border-white/10 bg-black/20">
                <button
                  onClick={() => setActiveTab('players')}
                  className={`flex-1 py-4 text-sm font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeTab === 'players'
                      ? 'bg-blue-600 text-white shadow-[inset_0_-2px_0_rgba(255,255,255,0.3)]'
                      : 'text-gray-500 hover:text-white hover:bg-white/5'
                    }`}
                >
                  <Search size={16} /> Player Search
                </button>
                <button
                  onClick={() => setActiveTab('influencers')}
                  className={`flex-1 py-4 text-sm font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeTab === 'influencers'
                      ? 'bg-purple-600 text-white shadow-[inset_0_-2px_0_rgba(255,255,255,0.3)]'
                      : 'text-gray-500 hover:text-white hover:bg-white/5'
                    }`}
                >
                  <Zap size={16} /> Influencer Market
                </button>
              </div>

              <div className="p-6">
                {/* PLAYERS TAB */}
                {activeTab === 'players' && (
                  <div className="animate-fadeIn">
                    <div className="mb-6">
                      <UserSearchInput
                        value={searchValue}
                        onChange={setSearchValue}
                        onSelect={addToRoster}
                        placeholder="Search Farcaster users (@username)..."
                        className="w-full bg-black/20 border border-white/10 rounded-xl p-4 text-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-white placeholder-gray-600"
                      />
                    </div>
                    <div className="bg-blue-900/10 rounded-xl p-4 border border-blue-500/20">
                      <h3 className="font-bold text-blue-400 mb-2 flex items-center gap-2"><Shield size={16} /> Requirements</h3>
                      <ul className="text-sm text-blue-300/80 space-y-1">
                        <li>• Select exactly <span className="font-bold text-white">{sportInfo.size} players</span></li>
                        <li>• Use Search to find players by handle</li>
                      </ul>
                    </div>
                  </div>
                )}

                {/* INFLUENCERS TAB */}
                {activeTab === 'influencers' && (
                  <div className="animate-fadeIn">
                    {influencersLoading ? (
                      <div className="text-center py-20">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto"></div>
                        <p className="mt-4 text-gray-500">Loading Market...</p>
                      </div>
                    ) : influencers.length === 0 ? (
                      <div className="text-center py-20 text-gray-500 border-2 border-dashed border-white/10 rounded-xl">
                        <div className="text-5xl mb-4 opacity-50">🔌</div>
                        <p>Marketplace Offline</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[600px] overflow-y-auto custom-scrollbar p-1">
                        {influencers.map((inf) => {
                          const isSelected = selectedInfluencers.find(i => i.handle === inf.handle);
                          const isDisabled = !inf.available && !isSelected;

                          return (
                            <div
                              key={inf.handle}
                              onClick={() => !isDisabled && toggleInfluencer(inf)}
                              className={`
                                  group relative p-4 rounded-xl border border-white/10 cursor-pointer overflow-hidden transition-all
                                  ${isSelected ? 'bg-purple-900/20 border-purple-500/50' : 'bg-white/5 hover:bg-white/10 hover:border-white/20'}
                                  ${isDisabled ? 'opacity-50 grayscale cursor-not-allowed' : ''}
                                `}
                            >
                              {/* Gradient Line */}
                              <div className={`absolute top-0 left-0 w-1 h-full bg-gradient-to-b ${getTierGradient(inf.tier)}`}></div>

                              <div className="flex justify-between items-start pl-3">
                                <div className="flex items-center gap-3">
                                  <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white bg-gradient-to-br ${getTierGradient(inf.tier)}`}>
                                    {inf.handle[0].toUpperCase()}
                                  </div>
                                  <div>
                                    <div className="font-bold text-white leading-tight">{inf.name}</div>
                                    <div className="text-xs text-gray-400">@{inf.handle}</div>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="font-black text-green-400 text-lg">${inf.price}</div>
                                </div>
                              </div>

                              <div className="mt-4 flex items-center justify-between text-xs pl-3">
                                <div className="flex gap-3">
                                  <div className="bg-black/30 px-2 py-1 rounded text-purple-300 font-bold">
                                    ⚡ {inf.boost}% Boost
                                  </div>
                                  <div className="bg-black/30 px-2 py-1 rounded text-gray-400">
                                    {(inf.followers / 1000000).toFixed(1)}M Subs
                                  </div>
                                </div>
                                {isSelected && <div className="text-purple-400 font-bold flex items-center gap-1"><CheckCircle size={12} /> ADDED</div>}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Roster Sidebar */}
          <div className="space-y-6">
            {/* Squad Summary */}
            <div className="bg-[#13152A] rounded-2xl border border-white/10 p-6 shadow-lg">
              <div className="flex justify-between items-center mb-6 border-b border-white/5 pb-4">
                <h2 className="text-xl font-bold">Roster</h2>
                <div className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${roster.length === sportInfo.size
                    ? "bg-green-500/20 text-green-400"
                    : "bg-blue-500/20 text-blue-400"
                  }`}>
                  {roster.length}/{sportInfo.size} Players
                </div>
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar mb-6">
                {roster.length === 0 && <div className="text-center text-gray-500 text-sm py-4">Squad is empty.</div>}
                {roster.map((player) => (
                  <div key={player.id} className="flex items-center gap-3 p-2 bg-white/5 rounded-lg border border-white/5">
                    <img src={player.avatar} className="w-8 h-8 rounded-full bg-gray-700" />
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm truncate">{player.username}</div>
                    </div>
                    <button onClick={() => removeFromRoster(player.id)} className="text-red-400 hover:text-red-300">✕</button>
                  </div>
                ))}
              </div>

              {/* Influencers List */}
              <div className="border-t border-white/10 pt-4">
                <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-3">Influencers ({selectedInfluencers.length}/2)</h3>
                <div className="space-y-2">
                  {selectedInfluencers.length === 0 && <div className="text-gray-600 text-xs italic">No influencers selected.</div>}
                  {selectedInfluencers.map(inf => (
                    <div key={inf.id} className="flex justify-between items-center p-2 bg-purple-900/10 border border-purple-500/20 rounded-lg">
                      <div className="flex items-center gap-2">
                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold bg-gradient-to-br ${getTierGradient(inf.tier)}`}>
                          {inf.handle[0].toUpperCase()}
                        </div>
                        <div className="text-xs font-bold text-purple-300">@{inf.handle}</div>
                      </div>
                      <button onClick={() => toggleInfluencer(inf)} className="text-red-400 hover:text-red-300 text-xs">✕</button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Total */}
              <div className="mt-6 pt-6 border-t border-white/10">
                <div className="flex justify-between items-end">
                  <div className="text-gray-400 text-sm">Total Fee</div>
                  <div className="text-2xl font-black text-white">${(totalCost + 0.50).toFixed(2)}</div>
                </div>
                <button
                  onClick={handleContinue}
                  disabled={roster.length !== sportInfo.size}
                  className={`mt-4 w-full py-3 rounded-xl font-bold uppercase tracking-wider transition-all ${roster.length === sportInfo.size
                      ? "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/20"
                      : "bg-gray-700 text-gray-400 cursor-not-allowed"
                    }`}
                >
                  Proceed to Formation
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function CheckCircle({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
      <polyline points="22 4 12 14.01 9 11.01"></polyline>
    </svg>
  );
}