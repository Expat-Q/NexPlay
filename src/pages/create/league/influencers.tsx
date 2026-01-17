// src/pages/create/league/influencers.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, useEffect } from "react";
import { Toaster, toast } from "react-hot-toast";
import { getInfluencers } from "@/lib/leagueApi";
import { Users, Zap, Trophy, Shield, CheckCircle } from "lucide-react";

export default function LeagueInfluencerSelection() {
  const router = useRouter();
  const [sportInfo, setSportInfo] = useState<any>(null);
  const [roster, setRoster] = useState<any[]>([]);
  const [influencers, setInfluencers] = useState<any[]>([]);
  const [selectedInfluencers, setSelectedInfluencers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [totalCost, setTotalCost] = useState(0);

  useEffect(() => {
    // Load saved sport info and roster
    const savedSport = localStorage.getItem('league_selected_sport');
    const savedRoster = localStorage.getItem('league_roster');

    if (savedSport) {
      setSportInfo(JSON.parse(savedSport));
    } else {
      router.push("/create");
      return;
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
      setIsLoading(true);
      const data = await getInfluencers();
      setInfluencers(data);
    } catch (error) {
      console.error("Error loading influencers:", error);
      toast.error("Failed to load influencers");
    } finally {
      setIsLoading(false);
    }
  };

  const toggleInfluencer = (inf: any) => {
    const isSelected = selectedInfluencers.find(i => i.handle === inf.handle);

    if (isSelected) {
      // Remove
      setSelectedInfluencers(prev => prev.filter(i => i.handle !== inf.handle));
    } else {
      // Add
      if (selectedInfluencers.length >= 2) {
        toast.error("Max 2 influencers allowed");
        return;
      }
      setSelectedInfluencers(prev => [...prev, inf]);
    }
  };

  const handleContinue = () => {
    // Save to localStorage
    // Note: Assuming formation step comes after or we skip to review?
    // User flow said Formation was next in original code.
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

  if (isLoading) return <div className="min-h-screen bg-[#0a0b1e] flex items-center justify-center text-white">Loading Market...</div>;

  return (
    <main className="min-h-screen bg-[#0a0b1e] text-white p-4 md:p-8 animate-fadeIn pb-32 font-sans">
      <Toaster position="top-center" />

      {/* Header */}
      <div className="max-w-7xl mx-auto mb-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <Link href="/create/roster">
            <div className="w-12 h-12 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-all border border-white/10">
              ←
            </div>
          </Link>
          <div>
            <h1 className="text-3xl md:text-4xl font-black italic uppercase tracking-tighter">Influencer Market</h1>
            <p className="text-blue-400 font-bold tracking-wide text-sm">SEASON 2026 • TRANSFER WINDOW OPEN</p>
          </div>
        </div>

        {/* Budget / Selection Tracker */}
        <div className="bg-gradient-to-r from-blue-900/50 to-purple-900/50 backdrop-blur-md border border-white/10 p-4 rounded-2xl flex items-center gap-6 shadow-xl">
          <div>
            <div className="text-xs text-blue-300 font-bold uppercase">Selected</div>
            <div className="text-2xl font-black">{selectedInfluencers.length} <span className="text-sm text-gray-500">/ 2</span></div>
          </div>
          <div className="w-[1px] h-10 bg-white/20"></div>
          <div>
            <div className="text-xs text-green-300 font-bold uppercase">Extra Fee</div>
            <div className="text-2xl font-black text-green-400">${totalCost}</div>
          </div>
        </div>
      </div>

      {/* Grid */}
      <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-6">
        {influencers.map((inf) => {
          const isSelected = selectedInfluencers.find(i => i.handle === inf.handle);
          const isLegendary = inf.tier === 'Legendary';

          return (
            <div
              key={inf.id}
              onClick={() => toggleInfluencer(inf)}
              className={`
                          relative group cursor-pointer perspective-1000
                          ${isSelected ? 'scale-105 z-10' : 'hover:scale-105 hover:z-10'}
                          transition-all duration-300 ease-out
                      `}
            >
              {/* Card Container */}
              <div className={`
                          relative rounded-[2rem] overflow-hidden p-[2px] bg-gradient-to-br ${getTierGradient(inf.tier)}
                          shadow-2xl ${isSelected ? 'shadow-purple-500/50' : 'shadow-black/50'}
                      `}>
                <div className="relative bg-[#0f1126] rounded-[1.9rem] overflow-hidden h-full">
                  {/* Background Effect */}
                  <div className="absolute inset-0 opacity-30 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-repeat"></div>
                  <div className={`absolute inset-0 bg-gradient-to-b ${inf.tier === 'Legendary' ? 'from-yellow-900/20 to-black' :
                      inf.tier === 'Epic' ? 'from-purple-900/20 to-black' :
                        'from-blue-900/20 to-black'
                    }`}></div>

                  {/* Top Badge */}
                  <div className="absolute top-4 left-4 z-10">
                    <div className="text-xs font-black text-white/80">{inf.tier.toUpperCase()}</div>
                    <div className="text-xl font-black text-white leading-none">{inf.boost}%</div>
                    <div className="text-[10px] font-bold text-white/50 uppercase">Boost</div>
                  </div>

                  {/* Right Badge (Platform) */}
                  <div className="absolute top-4 right-4 z-10">
                    <div className="w-8 h-8 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
                      {inf.platform === 'youtube' && <span className="text-red-500 text-xs font-black">▶</span>}
                      {inf.platform === 'twitter' && <span className="text-blue-400 text-xs font-black">𝕏</span>}
                      {inf.platform === 'instagram' && <span className="text-pink-500 text-xs font-black">📸</span>}
                      {inf.platform === 'tiktok' && <span className="text-black text-xs font-black">🎵</span>}
                    </div>
                  </div>

                  {/* Image Area */}
                  <div className="relative h-48 mt-8 flex justify-center items-end">
                    <div className="w-32 h-32 rounded-full bg-gray-800 border-4 border-white/10 overflow-hidden shadow-2xl relative z-10">
                      {/* Placeholder Image Logic using Initials if no real image */}
                      <div className="w-full h-full bg-gradient-to-br from-gray-700 to-gray-900 flex items-center justify-center text-4xl font-black text-white/20">
                        {inf.handle[0].toUpperCase()}
                      </div>
                    </div>
                    {/* Glow behind head */}
                    <div className={`absolute bottom-0 w-full h-24 bg-gradient-to-t ${getTierGradient(inf.tier)} opacity-20 blur-xl`}></div>
                  </div>

                  {/* Content */}
                  <div className="relative z-10 p-5 mt-2">
                    <div className="text-center mb-4">
                      <h3 className="text-lg font-bold text-white leading-tight truncate px-2">{inf.name}</h3>
                      <p className="text-xs font-medium text-blue-400">@{inf.handle}</p>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-2 gap-2 mb-4">
                      <div className="bg-white/5 rounded-lg p-2 text-center border border-white/5">
                        <div className="text-[10px] uppercase text-gray-500 font-bold">Followers</div>
                        <div className="text-xs font-black text-white">{(inf.followers / 1000000).toFixed(1)}M</div>
                      </div>
                      <div className="bg-white/5 rounded-lg p-2 text-center border border-white/5">
                        <div className="text-[10px] uppercase text-gray-500 font-bold">Price</div>
                        <div className="text-xs font-black text-green-400">${inf.price}</div>
                      </div>
                    </div>

                    {/* Action Button */}
                    <button
                      className={`w-full py-3 rounded-xl font-bold text-sm tracking-wide transition-all shadow-lg
                                            ${isSelected
                          ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-500/30'
                          : 'bg-white text-black hover:bg-gray-200 shadow-white/10'}
                                        `}
                    >
                      {isSelected ? 'REMOVE' : 'ADD TO TEAM'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-[#0f1126]/90 backdrop-blur-xl border-t border-white/10 p-4 z-50 animate-slideUp">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="hidden md:block">
            <div className="text-xs text-gray-500 font-bold uppercase">Total Fee w/ Influencers</div>
            <div className="text-2xl font-black text-white">${(totalCost + 0.50).toFixed(2)}</div>
          </div>

          <button
            onClick={handleContinue}
            className="w-full md:w-auto px-12 py-4 bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl font-black uppercase text-white shadow-xl hover:scale-105 transition-transform"
          >
            Confirm & Continue
          </button>
        </div>
      </div>
    </main>
  );
}