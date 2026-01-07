// src/pages/create/league/influencers.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, useEffect } from "react";
import { Toaster, toast } from "react-hot-toast";
import { getInfluencers } from "@/lib/leagueApi";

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
      router.push("/create/league/sport");
      return;
    }
    
    if (savedRoster) {
      setRoster(JSON.parse(savedRoster));
    } else {
      router.push("/create/league/players");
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
    if (selectedInfluencers.length > 2) {
      toast.error("Max 2 influencers allowed");
      return;
    }
    
    // Save influencers to localStorage
    localStorage.setItem('league_influencers', JSON.stringify(selectedInfluencers));
    router.push("/create/league/formation");
  };

  if (isLoading || !sportInfo) {
    return (
      <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-500">Loading influencers...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24 transition-colors duration-300">
      <Toaster position="top-center" />
      
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-3 mb-8 animate-slideInLeft">
          <Link href="/create/league/players">
            <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-white/10 transition-all cursor-pointer">
              <span className="text-xl text-gray-900 dark:text-white">←</span>
            </div>
          </Link>
          <div>
            <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight animate-slideInRight">
              Select Influencers
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm">
              Boost your squad performance with influencers
            </p>
          </div>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-8">
          <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 w-3/5 animate-width"></div>
          </div>
          <div className="ml-3 text-sm font-bold text-gray-400">Step 3 of 5</div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Influencer Market */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-[#13152A] rounded-2xl border border-gray-200 dark:border-white/10 p-6 shadow-lg dark:shadow-none">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <span className="text-2xl">✨</span>
                Influencer Marketplace
              </h2>
              
              {influencers.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  <div className="text-5xl mb-4">⚠️</div>
                  <p>No influencers available</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {influencers.map((inf) => {
                    const isSelected = selectedInfluencers.find(i => i.handle === inf.handle);
                    const isDisabled = !inf.available && !isSelected;
                    
                    return (
                      <div
                        key={inf.handle}
                        onClick={() => !isDisabled && toggleInfluencer(inf)}
                        className={`p-4 rounded-xl border-2 cursor-pointer transition-all relative ${
                          isSelected
                            ? "border-purple-500 bg-purple-500/10"
                            : isDisabled
                            ? "border-gray-300 dark:border-white/20 opacity-50 cursor-not-allowed"
                            : "border-gray-200 dark:border-white/10 hover:border-purple-500 hover:bg-purple-500/5"
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <div className="font-bold text-lg">@{inf.handle}</div>
                            <div className="text-sm text-gray-500 dark:text-gray-400">
                              {inf.followers?.toLocaleString()} followers
                            </div>
                            <div className="text-sm text-purple-600 dark:text-purple-400 font-bold">
                              {inf.boostTier}% boost
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-black text-green-500">${inf.price}</div>
                            {isDisabled && (
                              <div className="text-xs text-red-500 mt-1">TAKEN</div>
                            )}
                          </div>
                        </div>
                        
                        {isDisabled && (
                          <div className="absolute inset-0 bg-gray-500/50 rounded-xl flex items-center justify-center">
                            <span className="text-white font-bold text-sm">TAKEN</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Selection Summary */}
          <div className="bg-white dark:bg-[#13152A] rounded-2xl border border-gray-200 dark:border-white/10 p-6 shadow-lg dark:shadow-none">
            <h2 className="text-xl font-bold mb-6">Your Selection</h2>
            
            {/* Selected Influencers */}
            <div className="mb-6">
              <h3 className="font-bold text-gray-500 dark:text-gray-400 mb-3">Selected ({selectedInfluencers.length}/2)</h3>
              
              {selectedInfluencers.length === 0 ? (
                <div className="text-center py-6 text-gray-500 text-sm">
                  No influencers selected
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedInfluencers.map((inf) => (
                    <div key={inf.handle} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-white/5 rounded-xl">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-purple-500 text-white flex items-center justify-center font-bold">
                          {inf.handle[0].toUpperCase()}
                        </div>
                        <div>
                          <div className="font-bold">@{inf.handle}</div>
                          <div className="text-xs text-purple-600 dark:text-purple-400">{inf.boostTier}% boost</div>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleInfluencer(inf);
                        }}
                        className="text-red-500 hover:text-red-700"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Cost Summary */}
            <div className="bg-gray-100 dark:bg-white/5 rounded-xl p-4 mb-6">
              <div className="flex justify-between mb-2">
                <span className="text-gray-500">Influencer Cost:</span>
                <span className="font-bold">${totalCost.toFixed(2)}</span>
              </div>
              <div className="flex justify-between mb-2">
                <span className="text-gray-500">Squad Registration:</span>
                <span className="font-bold">$0.50</span>
              </div>
              <div className="flex justify-between text-lg font-black text-blue-500 border-t border-gray-200 dark:border-white/10 pt-2 mt-2">
                <span>Total:</span>
                <span>${(totalCost + 0.5).toFixed(2)}</span>
              </div>
            </div>

            {/* Requirements */}
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 border border-blue-200 dark:border-blue-800 mb-6">
              <h3 className="font-bold text-blue-800 dark:text-blue-200 mb-2">📋 Requirements</h3>
              <ul className="text-sm text-blue-700 dark:text-blue-300 space-y-1">
                <li>• Max <span className="font-bold">2 influencers</span> per squad</li>
                <li>• Only available influencers can be selected</li>
                <li>• Influencers provide performance boosts</li>
              </ul>
            </div>

            <button
              onClick={handleContinue}
              disabled={selectedInfluencers.length > 2}
              className={`w-full py-4 rounded-2xl font-bold text-lg transition-all ${
                selectedInfluencers.length <= 2
                  ? "bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-lg hover:shadow-xl hover:scale-105"
                  : "bg-gray-200 dark:bg-white/10 text-gray-400 cursor-not-allowed"
              }`}
            >
              <span className="flex items-center justify-center gap-2">
                Continue to Formation →
              </span>
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}