// src/pages/create/league/review.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, useEffect, useRef } from "react";
import { Toaster, toast } from "react-hot-toast";
import { useAccount } from "wagmi";
import { registerForLeague } from "@/lib/leagueApi";
import PitchView from "@/components/squad/PitchView";
import html2canvas from "html2canvas";

export default function LeagueReviewPage() {
  const router = useRouter();
  const { address } = useAccount();
  const [sportInfo, setSportInfo] = useState<any>(null);
  const [roster, setRoster] = useState<any[]>([]);
  const [influencers, setInfluencers] = useState<any[]>([]);
  const [formation, setFormation] = useState<any>(null);
  const [lineup, setLineup] = useState<Record<string, any>>({});
  const [localSquadName, setLocalSquadName] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [totalCost, setTotalCost] = useState(0);
  const pitchRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<HTMLDivElement>(null);
  
  const calculateSquadStrength = () => {
    // Calculate base strength from assigned players
    const assignedPlayers = Object.values(lineup).filter(player => player !== null);
    if (assignedPlayers.length === 0) return 0;
    
    const totalScore = assignedPlayers.reduce((sum, player) => sum + (player.score || 0), 0);
    const baseStrength = Math.round(totalScore / assignedPlayers.length);
    
    // Calculate total influencer boost percentage
    const boostPercent = calculateInfluencerBoost();
    
    // Calculate total strength with boost
    const totalStrength = Math.round(baseStrength * (1 + boostPercent / 100));
    return totalStrength;
  };
  
  const handleDownloadImage = async () => {
    if (!captureRef.current) return;

    try {
      const canvas = await html2canvas(captureRef.current, {
        useCORS: true, // Important for external avatars
        scale: 2, // Better quality
        backgroundColor: null // Transparent background if possible
      });

      const link = document.createElement('a');
      link.download = `${(localSquadName || 'squad').replace(/\s+/g, '_')}_squad.png`;
      link.href = canvas.toDataURL("image/png");
      document.body.appendChild(link); // Required for Firefox
      link.click();
      document.body.removeChild(link);

      toast.success("Squad image downloaded!");
    } catch (error) {
      console.error("Error downloading image:", error);
      toast.error("Failed to download image.");
    }
  };
  
  const calculateInfluencerBoost = () => {
    // Calculate total influencer boost percentage
    if (influencers.length === 0) return 0;
    
    // Sum up all influencer boost tiers
    return influencers.reduce((sum, influencer) => sum + (influencer.boostTier || 0), 0);
  };

  useEffect(() => {
    // Load all saved data
    const savedSport = localStorage.getItem('league_selected_sport');
    const savedRoster = localStorage.getItem('league_roster');
    const savedInfluencers = localStorage.getItem('league_influencers');
    const savedFormation = localStorage.getItem('league_formation');
    const savedLineup = localStorage.getItem('league_lineup');
    const savedSquadName = localStorage.getItem('league_squad_name');
    
    if (savedSport) setSportInfo(JSON.parse(savedSport));
    if (savedRoster) setRoster(JSON.parse(savedRoster));
    if (savedInfluencers) setInfluencers(JSON.parse(savedInfluencers));
    if (savedFormation) setFormation(JSON.parse(savedFormation));
    if (savedLineup) setLineup(JSON.parse(savedLineup));
    if (savedSquadName) {
      setLocalSquadName(savedSquadName);
    }
    
    // Calculate total cost
    const influencerCost = influencers.reduce((sum, inf) => sum + inf.price, 0);
    setTotalCost(influencerCost + 1.0); // +1.0 for season entry fee
  }, []);

  const handleRegister = async () => {
    if (!address) {
      toast.error("Please connect your wallet");
      return;
    }
    
    if (!localSquadName.trim()) {
      toast.error("Please enter a squad name");
      return;
    }
    
    if (!sportInfo || roster.length === 0) {
      toast.error("Missing squad information");
      return;
    }
    
    const confirm = window.confirm(
      `Register for league for $1.00 + Influencer costs ($${(totalCost - 1).toFixed(2)}) = Total $${totalCost.toFixed(2)}?`
    );
    
    if (!confirm) return;
    
    setIsLoading(true);
    
    try {
      // Simulate transaction while we integrate with blockchain
      toast.loading("Processing registration...", { id: 'registration' });
      
      // Wait a bit to simulate transaction
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const payload = {
        wallet: address,
        sport: sportInfo.name,
        team_name: localSquadName,
        players: roster,
        influencers: influencers.map(i => i.handle),
        formation: formation?.name,
        lineup: lineup,
        tx_hash: `0x_mock_${Date.now()}` // This would be a real transaction hash in production
      };

      await registerForLeague(payload);
      
      toast.dismiss('registration');
      toast.success("Squad registered for league!");
      
      // Clear local storage
      localStorage.removeItem('league_selected_sport');
      localStorage.removeItem('league_roster');
      localStorage.removeItem('league_influencers');
      localStorage.removeItem('league_formation');
      localStorage.removeItem('league_lineup');
      localStorage.removeItem('league_squad_name');
      
      // Redirect to league dashboard
      router.push("/league");
    } catch (error: any) {
      toast.dismiss('registration');
      console.error("Registration error:", error);
      toast.error(error.message || "Registration failed");
      setIsLoading(false);
    }
  };

  if (!sportInfo) {
    return (
      <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-500">Loading squad info...</p>
        </div>
      </main>
    );
  }

  // Calculate starting lineup count
  let startingPositions = 0;
  switch(sportInfo.key) {
    case 'football':
      startingPositions = 11;
      break;
    case 'basketball':
      startingPositions = 5;
      break;
    case 'volleyball':
      startingPositions = 6;
      break;
    default:
      startingPositions = 5;
  }

  const filledStartingPositions = Object.keys(lineup).filter(pos => lineup[pos] !== null).length;

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24 transition-colors duration-300">
      <Toaster position="top-center" />
      
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-4 mb-8 animate-slideInLeft">
          <Link href="/create/league/formation">
            <div className="w-16 h-16 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-2xl flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.3)] hover:scale-105 transition-transform">
              <span className="text-white text-2xl font-black">BSF</span>
            </div>
          </Link>
          <div className="h-10 w-px bg-gray-300 dark:bg-white/10 mx-2"></div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight animate-slideInRight">Review & Register</h2>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-8">
          <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 w-full animate-width"></div>
          </div>
          <div className="ml-3 text-sm font-bold text-gray-400">Step 5 of 5</div>
        </div>
      </div>

      {/* Squad Info Card */}
      <div className="bg-white dark:bg-[#13152A] rounded-3xl p-6 md:p-8 border border-gray-200 dark:border-white/10 shadow-2xl dark:shadow-inner backdrop-blur-lg mb-8 animate-fadeInUp transition-colors duration-300">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div className="w-full md:w-auto">
            {/* Editable Team Name */}
            <div className="mb-2">
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">
                Team Name
              </label>
              <input
                type="text"
                value={localSquadName}
                onChange={(e) => setLocalSquadName(e.target.value)}
                className="w-full bg-gray-100 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-xl font-bold text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder-gray-500 dark:placeholder-gray-600"
                placeholder="Enter your team name"
              />
            </div>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-xl">⚽</span>
              <span className="text-sm font-bold text-gray-500 dark:text-gray-400 capitalize bg-gray-100 dark:bg-white/5 px-3 py-1 rounded-lg border border-gray-200 dark:border-white/5">{sportInfo.name}</span>
              <span className="text-sm font-bold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-white/5 px-3 py-1 rounded-lg border border-gray-200 dark:border-white/5">{formation?.name}</span>
            </div>
          </div>
          <div className="flex items-center gap-4 bg-gray-100 dark:bg-white/5 px-4 py-3 rounded-xl border border-gray-200 dark:border-white/5">
            <div className="text-right">
              <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">Squad Strength</div>
              <div className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">
                {calculateSquadStrength()}
              </div>
            </div>
          </div>
        </div>

        {/* Pitch Visualization */}
        <div ref={pitchRef} className="rounded-2xl overflow-hidden shadow-2xl">
          <PitchView
            sport={sportInfo.key}
            formation={formation?.name || '4-4-2'}
            assigned={lineup}
            roster={roster}
            onPositionClick={() => { }} // No-op for review/view mode
          />
        </div>

        {/* Player List */}
        <div className="mt-8">
          <h3 className="font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
            Selected Players <span className="text-gray-500 text-sm font-normal">({Object.keys(lineup).filter(pos => lineup[pos] !== null).length})</span>
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {roster.map((player) => (
              <div key={player.id} className="flex items-center gap-3 p-2 bg-gray-100 dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/5 hover:bg-gray-200 dark:hover:bg-white/10 transition-colors">
                <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-300 dark:bg-gray-800 border border-gray-300 dark:border-white/10 shrink-0">
                  <img
                    src={player.avatar || `https://unavatar.io/${player.username}`}
                    className="w-full h-full object-cover"
                    alt={player.username}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `https://unavatar.io/${player.username}`;
                    }}
                  />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="font-bold text-sm text-gray-900 dark:text-white truncate">{player.displayName}</span>
                  <span className="text-[10px] text-blue-600 dark:text-blue-400 truncate">@{player.username}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="bg-white dark:bg-[#13152A] rounded-3xl p-6 md:p-8 border border-gray-200 dark:border-white/10 shadow-2xl dark:shadow-inner backdrop-blur-lg animate-fadeInUp delay-100 transition-colors duration-300">

        {/* Info Box */}
        <div className="mb-8 p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl flex gap-4">
          <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center shrink-0">
            <span className="text-xl">ℹ️</span>
          </div>
          <div>
            <h4 className="font-bold text-blue-200 text-sm mb-1">League Registration Fee</h4>
            <p className="text-xs text-blue-300/80 leading-relaxed">
              A registration fee of <span className="text-white font-bold">${totalCost.toFixed(2)}</span> is required to register your squad for the league season. This includes the base entry fee and influencer costs.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch gap-4 mt-6">
          <button
            onClick={handleRegister}
            disabled={isLoading || !address || !localSquadName.trim()}
            className={`
          flex-1 py-4 rounded-xl font-bold text-lg 
          shadow-[0_0_20px_rgba(59,130,246,0.5)]
          transition-all duration-300 transform hover:scale-[1.02]
          border border-blue-400/30
          ${isLoading
                ? 'bg-gray-600 cursor-not-allowed opacity-70'
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500'
              }
        `}
          >
            {isLoading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Processing Payment...</span>
              </div>
            ) : (
              `Pay & Register Squad`
            )}
          </button>

          <div className="flex gap-2 shrink-0">
            <button
              onClick={handleDownloadImage}
              className="px-6 py-4 bg-white/5 text-white rounded-xl font-bold hover:bg-white/10 border border-white/10 transition-all flex items-center justify-center"
              title="Download Image"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>

            <button
              onClick={() => {
                const link = `${window.location.origin}/leaderboard`;
                navigator.clipboard.writeText(link);
                toast.success("Link copied!");
              }}
              className="px-6 py-4 bg-gray-100 dark:bg-white/5 text-gray-900 dark:text-white rounded-xl font-bold hover:bg-gray-200 dark:hover:bg-white/10 border border-gray-200 dark:border-white/10 transition-all"
              title="Copy Link"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </button>
          </div>
        </div>

        {isLoading && (
          <div className="mt-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl animate-fadeIn">
            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-blue-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-blue-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="text-sm">
                <span className="font-bold text-blue-400 block mb-1">Processing Registration</span>
                <span className="text-blue-500/80 text-xs">Please confirm the transaction in your wallet.</span>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* Hidden Capture Container for Dope Images */}
      {/* Positioned off-screen but rendered for html2canvas (Opacity 0 can sometimes cause blank captures) */}
      <div className="fixed top-0 left-[-9999px] z-[-50]">
        <div
          ref={captureRef}
          className="w-[1080px] h-[1440px] relative bg-[#0a0b1e] text-white overflow-hidden flex flex-col items-center pt-24 pb-24"
        >
          {/* Background Gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-[#1a1c38] to-[#050510]"></div>
          <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-10 brightness-100 contrast-150 mix-blend-overlay"></div>

          {/* Header: Squad Name */}
          <div className="relative z-10 text-center mb-12">
            <h1 className="text-8xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400 drop-shadow-2xl">
              {localSquadName || "My Squad"}
            </h1>
            <div className="flex items-center justify-center gap-6 mt-6">
              <span className="px-6 py-2 rounded-full bg-white/10 border border-white/20 text-3xl font-bold uppercase tracking-widest text-blue-200">
                {sportInfo.name}
              </span>
              <span className="px-6 py-2 rounded-full bg-white/10 border border-white/20 text-3xl font-bold uppercase tracking-widest text-purple-200">
                {formation?.name}
              </span>
            </div>
          </div>

          {/* The Pitch */}
          <div className="relative z-10 w-[950px] h-[1000px] flex items-center justify-center my-8">
            {/* No transform. Just specific size. */}
            <div className="w-full h-full">
              <PitchView
                sport={sportInfo.key}
                formation={formation?.name || '4-4-2'}
                assigned={lineup}
                roster={roster}
                onPositionClick={() => { }}
              />
            </div>
          </div>

          {/* Footer: Squad Strength */}
          <div className="relative z-10 flex flex-col items-center pb-12">
            <div className="text-4xl font-bold text-gray-400 uppercase tracking-widest mb-4">Squad Strength</div>
            <div className="text-9xl font-black text-white drop-shadow-[0_0_50px_rgba(59,130,246,0.6)]">
              {calculateSquadStrength()}
            </div>
            <div className="mt-8 text-2xl font-mono text-gray-500">
              Base Sport Fantasy
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}