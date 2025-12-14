// src/pages/profile.tsx
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount } from "wagmi";
import { getUserProfile } from "@/lib/backendApi";

type SquadData = {
  id: string;
  sport: string;
  formation: string;
  positionsList: string[];
  assigned: Record<string, string>;
  roster: any[];
  squadName: string;
  timestamp: string;
  votes?: number;
  squadStrength?: number;
  team_id?: string;
  owner_wallet?: string;
  score?: number;
  rank?: number;
};

export default function Profile() {
  const { isConnected, address } = useAccount();
  const [userSquads, setUserSquads] = useState<SquadData[]>([]);
  const [userVotes, setUserVotes] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [stats, setStats] = useState<{totalVotes: number, votesReceived: number}>({totalVotes: 0, votesReceived: 0});

  useEffect(() => {
    if (!address) return;
    
    // Load user profile from backend
    loadUserProfile();
  }, [address]);

  const loadUserProfile = async () => {
    if (!address) return;
    
    try {
      setLoading(true);
      const profileData = await getUserProfile(address);
      
      // Transform backend data to match our existing structure
      const transformedSquads: SquadData[] = profileData.squads.map((squad: any) => ({
        id: `squad_${squad.team_id}`,
        team_id: squad.team_id,
        sport: squad.sport,
        formation: "Unknown", // Formation not in profile data
        positionsList: [], // Not in profile data
        assigned: {}, // Not in profile data
        roster: [], // Not in profile data
        squadName: squad.team_name,
        timestamp: squad.created_at,
        votes: squad.vote_count || 0,
        squadStrength: 0, // Not in profile data
        owner_wallet: squad.owner_wallet,
        isMinted: true // Assume all backend squads are minted
      }));
      
      setUserSquads(transformedSquads);
      setStats(profileData.stats);
      setLoading(false);
    } catch (error) {
      console.error("Error loading user profile:", error);
      // Fallback to localStorage if backend fails
      loadFromLocalStorage();
    }
  };

  const loadFromLocalStorage = () => {
    // Load user's squads from localStorage as fallback
    const squadList = JSON.parse(localStorage.getItem('squad_list') || '[]');
    const loadedSquads: SquadData[] = [];
    
    squadList.forEach((id: string) => {
      const squadData = localStorage.getItem(id);
      if (squadData) {
        try {
          const parsedSquad = JSON.parse(squadData);
          // Check if this squad belongs to the current user (based on address in the ID or other criteria)
          // For now, we'll show all squads as an example
          loadedSquads.push({
            ...parsedSquad,
            votes: parsedSquad.votes || 0,
            squadStrength: parsedSquad.squadStrength || 0
          });
        } catch (e) {
          console.error("Error parsing squad data", e);
        }
      }
    });
    
    setUserSquads(loadedSquads);
    
    // Load user votes from localStorage
    const votes = JSON.parse(localStorage.getItem(`user_votes_${address}`) || '{}');
    setUserVotes(votes);
    setLoading(false);
  };

  const sportEmojis: Record<string, string> = {
    football: "⚽",
    basketball: "🏀",
    "american-football": "🏈",
    rugby: "🏉",
    volleyball: "🏐",
    futsal: " Futbol"
  };

  if (!isConnected) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <Link href="/">
              <span className="text-2xl text-gray-700 hover:text-gray-900 transition-colors duration-200">←</span>
            </Link>
            <h1 className="text-3xl font-extrabold text-gray-900">Profile</h1>
          </div>
          
          <div className="glass rounded-2xl p-8 text-center">
            <h2 className="text-xl font-bold text-gray-900 mb-2">Connect Your Wallet</h2>
            <p className="text-gray-600 mb-6">Please connect your wallet to view your profile and squads.</p>
            <Link href="/vote">
              <button className="px-6 py-3 bg-coinbase-blue text-white rounded-xl font-bold hover:bg-coinbase-blue-dark transition-colors duration-200">
                Connect Wallet
              </button>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/">
            <span className="text-2xl text-gray-700 hover:text-gray-900 transition-colors duration-200">←</span>
          </Link>
          <h1 className="text-3xl font-extrabold text-gray-900">Profile</h1>
        </div>

        {/* User Info Card */}
        <div className="glass rounded-2xl p-6 border border-white/30 shadow-lg backdrop-blur-lg mb-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-gray-200 border-2 border-gray-300 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                {address ? `${address.substring(0, 6)}...${address.substring(address.length - 4)}` : "Wallet not connected"}
              </h2>
              <p className="text-gray-600">Member since {new Date().toLocaleDateString()}</p>
            </div>
          </div>
          
          <div className="grid grid-cols-3 gap-4 mt-6 pt-4 border-t border-gray-200">
            <div className="text-center">
              <div className="text-2xl font-bold text-coinbase-blue">{userSquads.length}</div>
              <div className="text-sm text-gray-600">Squads Created</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-coinbase-blue">
                {stats.totalVotes}
              </div>
              <div className="text-sm text-gray-600">Votes Cast</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-coinbase-blue">{stats.votesReceived}</div>
              <div className="text-sm text-gray-600">Votes Received</div>
            </div>
          </div>
        </div>

        {/* User Squads */}
        <div className="glass rounded-2xl p-6 border border-white/30 shadow-lg backdrop-blur-lg">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">My Squads</h2>
          
          {loading ? (
            <div className="text-center py-8">
              <div className="flex justify-center mb-4">
                <svg className="animate-spin h-8 w-8 text-coinbase-blue" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Loading your squads...</h2>
              <p className="text-gray-600">Fetching squads from the backend</p>
            </div>
          ) : userSquads.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-600 mb-4">You haven't created any squads yet.</p>
              <Link href="/create/landing">
                <button className="px-4 py-2 bg-coinbase-blue text-white rounded-lg font-bold hover:bg-coinbase-blue-dark transition-colors">
                  Create Your First Squad
                </button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {userSquads.map((squad) => {
                const ranking = (squad.votes || 0) * (squad.squadStrength || 0);
                
                return (
                  <div 
                    key={squad.id} 
                    className="glass rounded-xl p-4 border border-white/30 hover:shadow-md transition-shadow duration-200"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="font-bold text-gray-900">{squad.squadName || "Untitled Squad"}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-lg">{sportEmojis[squad.sport] || " Sport"}</span>
                          <span className="text-sm text-gray-600 capitalize">{squad.sport}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-gray-500">
                          {new Date(squad.timestamp).toLocaleDateString()}
                        </div>
                        <div className="text-sm font-bold text-coinbase-blue">
                          Score: {ranking}
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex justify-between text-sm text-gray-600 mb-2">
                      <span>Players: {squad.roster?.length || 0}</span>
                      <span>Votes: {squad.votes || 0}</span>
                    </div>
                    
                    <div className="flex flex-wrap gap-1">
                      {squad.roster?.slice(0, 3).map((player: any) => (
                        <div key={player.id} className="flex items-center gap-1">
                          <div className="w-6 h-6 rounded-full overflow-hidden border border-gray-300">
                            <img src={player.avatar} className="w-full h-full object-cover" alt={player.username} />
                          </div>
                          <span className="text-xs text-gray-700">@{player.username}</span>
                        </div>
                      ))}
                      {squad.roster?.length > 3 && (
                        <div className="text-xs text-gray-500">+{squad.roster.length - 3} more</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}