// src/pages/leaderboard.tsx
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAccount, usePublicClient, useWalletClient, useNetwork } from "wagmi";
import { payVotingFee } from "@/contracts/squadNFT";
import { 
  SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA,
  SQUAD_NFT_CONTRACT_ADDRESS_MAINNET,
  NETWORK_CHAIN_ID
} from "@/lib/env";
import { getLeaderboard, voteForSquad } from "@/lib/backendApi";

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
  isMinted?: boolean;
  mintTxHash?: string;
  tokenId?: number;
  team_id?: string; // Backend team ID
  owner_wallet?: string;
  score?: number;
  rank?: number;
};

export default function Leaderboard() {
  const { isConnected, address } = useAccount();
  const { chain } = useNetwork();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  
  const [squads, setSquads] = useState<SquadData[]>([]);
  const [filteredSquads, setFilteredSquads] = useState<SquadData[]>([]);
  const [selectedSport, setSelectedSport] = useState<string>("all");
  const [votingSquad, setVotingSquad] = useState<string | null>(null);
  const [userVotes, setUserVotes] = useState<Record<string, boolean>>({});
  const [isVoting, setIsVoting] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    // Load squads from backend
    loadLeaderboard();
  }, []);

  const loadLeaderboard = async () => {
    try {
      setLoading(true);
      const leaderboardData = await getLeaderboard(50); // Get top 50 squads
      
      // Transform backend data to match our existing structure
      const transformedSquads: SquadData[] = leaderboardData.map((squad: any) => ({
        id: `squad_${squad.team_id}`,
        team_id: squad.team_id,
        sport: squad.sport,
        formation: "Unknown", // Formation not in leaderboard data
        positionsList: [], // Not in leaderboard data
        assigned: {}, // Not in leaderboard data
        roster: [], // Not in leaderboard data
        squadName: squad.team_name,
        timestamp: squad.last_updated,
        votes: squad.votes_count,
        squadStrength: squad.team_strength,
        score: squad.score,
        rank: squad.rank,
        owner_wallet: squad.owner_wallet,
        isMinted: true // Assume all backend squads are minted
      }));
      
      setSquads(transformedSquads);
      setLoading(false);
    } catch (error) {
      console.error("Error loading leaderboard:", error);
      // Fallback to localStorage if backend fails
      loadFromLocalStorage();
    }
  };

  const loadFromLocalStorage = () => {
    // Load squads from localStorage as fallback
    const squadList = JSON.parse(localStorage.getItem('squad_list') || '[]');
    const loadedSquads: SquadData[] = [];
    
    squadList.forEach((id: string) => {
      const squadData = localStorage.getItem(id);
      if (squadData) {
        try {
          const parsedSquad = JSON.parse(squadData);
          // Only show squads that have been minted
          if (parsedSquad.isMinted) {
            // Add votes and strength data if not present
            const squadWithVotes = {
              ...parsedSquad,
              votes: parsedSquad.votes || 0,
              squadStrength: parsedSquad.squadStrength || calculateSquadStrength(parsedSquad.roster)
            };
            loadedSquads.push(squadWithVotes);
          }
        } catch (e) {
          console.error("Error parsing squad data", e);
        }
      }
    });
    
    setSquads(loadedSquads);
    setLoading(false);
  };

  useEffect(() => {
    // Filter squads by selected sport
    if (selectedSport === "all") {
      setFilteredSquads(squads);
    } else {
      setFilteredSquads(squads.filter(squad => squad.sport === selectedSport));
    }
    
    // Load user votes from localStorage
    const votes = JSON.parse(localStorage.getItem(`user_votes_${address}`) || '{}');
    setUserVotes(votes);
  }, [squads, selectedSport, address]);

  const calculateSquadStrength = (roster: any[]): number => {
    if (!roster || roster.length === 0) return 0;
    const totalScore = roster.reduce((sum, player) => sum + (player.score || 0), 0);
    return Math.round(totalScore / roster.length);
  };

  const handleVote = async (squadId: string, tokenId: number) => {
    if (!isConnected) {
      alert("Please connect your wallet to vote");
      return;
    }
    
    if (!walletClient) {
      alert("Wallet client not available");
      return;
    }
    
    // Check if we're on the correct network
    const isCorrectNetwork = chain?.id === NETWORK_CHAIN_ID;
    
    if (!isCorrectNetwork) {
      alert(`Please switch to ${NETWORK_CHAIN_ID === 84532 ? "Base Sepolia" : "Base Mainnet"}`);
      return;
    }
    
    // Prevent double voting
    if (userVotes[squadId]) {
      alert("You have already voted for this squad!");
      return;
    }
    
    // Confirm transaction with user
    const confirmVote = window.confirm(
      `Confirm payment of 0.05 ETH to vote for this squad?\n\n` +
      `This will deduct 0.05 ETH from your wallet balance.`
    );
    
    if (!confirmVote) {
      return;
    }
    
    // Set voting state
    setIsVoting(prev => ({ ...prev, [squadId]: true }));
    
    try {
      // Get contract address based on network
      const contractAddress = NETWORK_CHAIN_ID === 84532 
        ? SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA 
        : SQUAD_NFT_CONTRACT_ADDRESS_MAINNET;
      
      // Log the address we're sending to
      console.log("Sending vote payment to address:", contractAddress);
      
      if (!contractAddress) {
        throw new Error("Contract address not configured");
      }
      
      // Validate contract address
      if (!contractAddress || !contractAddress.startsWith('0x')) {
        throw new Error("Invalid contract address");
      }
      
      // Pay the voting fee using our new implementation
      const tx = await payVotingFee(
        walletClient as any, // Type assertion to bypass typing issues
        contractAddress
      );
      
      console.log("Transaction object:", tx);
      
      // Validate that we received a proper transaction object
      if (!tx) {
        throw new Error("Failed to process vote payment: No transaction object returned");
      }
      
      // Check if tx has a hash property
      if (!('hash' in tx) || !tx.hash) {
        console.log("Transaction object structure:", Object.keys(tx));
        throw new Error("Failed to process vote payment: Transaction object doesn't have a valid hash property");
      }
      
      const txHash = tx.hash;
      console.log("Transaction hash:", txHash);
      
      // Wait for transaction confirmation using wagmi's public client
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}` });
      const blockNumber = Number(receipt.blockNumber);
      
      // Record vote in backend
      try {
        const squad = squads.find(s => s.id === squadId);
        if (squad && squad.team_id && address) {
          await voteForSquad({
            team_id: squad.team_id,
            voter_wallet: address.toLowerCase(),
            amount_wei: "50000000000000000", // 0.05 ETH in wei
            tx_hash: txHash,
            block_number: blockNumber
          });
          
          console.log("Vote recorded in backend");
        }
      } catch (backendError) {
        console.error("Error recording vote in backend:", backendError);
        // Continue even if backend recording fails
      }
      
      // Update squad votes
      const updatedSquads = squads.map(squad => {
        if (squad.id === squadId) {
          const updatedSquad = {
            ...squad,
            votes: (squad.votes || 0) + 1
          };
          
          // Save updated squad to localStorage
          localStorage.setItem(squadId, JSON.stringify(updatedSquad));
          return updatedSquad;
        }
        return squad;
      });
      
      // Update user votes
      const updatedUserVotes = { ...userVotes, [squadId]: true };
      setUserVotes(updatedUserVotes);
      localStorage.setItem(`user_votes_${address}`, JSON.stringify(updatedUserVotes));
      
      // Update state
      setSquads(updatedSquads);
      
      alert("Vote successful! Thank you for supporting this squad.\nTransaction Hash: " + txHash);
    } catch (error: any) {
      console.error("Voting error:", error);
      alert(`Voting failed: ${error.message || "Unknown error"}`);
      
      // Implement retry mechanism
      const retry = window.confirm("Voting failed. Would you like to retry?");
      if (retry) {
        setIsVoting(prev => ({ ...prev, [squadId]: false }));
        setTimeout(() => handleVote(squadId, tokenId), 1000); // Retry after 1 second
      }
    } finally {
      setIsVoting(prev => ({ ...prev, [squadId]: false }));
    }
  };

  const handleShareSquad = (squad: SquadData) => {
    const text = `Check out this awesome ${squad.sport} squad: "${squad.squadName}" on Base Squad!`;
    const url = `${window.location.origin}/leaderboard`;
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
    window.open(twitterUrl, '_blank');
  };

  const sportEmojis: Record<string, string> = {
    football: "⚽",
    basketball: "🏀",
    "american-football": "🏈",
    rugby: "🏉",
    volleyball: "🏐",
    futsal: " Futbol"
  };

  const sportOptions = [
    { value: "all", label: "All Sports" },
    { value: "football", label: "Football" },
    { value: "basketball", label: "Basketball" },
    { value: "volleyball", label: "Volleyball" },
    { value: "futsal", label: "Futsal" },
    { value: "american-football", label: "American Football" },
    { value: "rugby", label: "Rugby" }
  ];

  const getRanking = (squad: SquadData): number => {
    // Use backend score if available, otherwise calculate
    if (squad.score !== undefined) {
      return squad.score;
    }
    return (squad.votes || 0) * (squad.squadStrength || 0);
  };

  // Get prize distribution info
  const getPrizeDistribution = () => {
    return {
      total: "0.25 ETH",
      first: "0.1 ETH",
      second: "0.075 ETH",
      third: "0.05 ETH",
      others: "0.025 ETH"
    };
  };

  // Get top squads based on ranking
  const getTopSquads = (squads: SquadData[]) => {
    return [...squads]
      .sort((a, b) => getRanking(b) - getRanking(a))
      .slice(0, 5);
  };

  const prizeDistribution = getPrizeDistribution();
  const topSquads = getTopSquads(filteredSquads);

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/">
            <span className="text-2xl text-gray-700 hover:text-gray-900 transition-colors duration-200">←</span>
          </Link>
          <h1 className="text-3xl font-extrabold text-gray-900">Leaderboard</h1>
        </div>

        {/* Sport Category Selector */}
        <div className="glass rounded-2xl p-4 border border-white/30 shadow-lg backdrop-blur-lg mb-6">
          <h2 className="text-lg font-bold text-gray-900 mb-3">Filter by Sport</h2>
          <div className="flex flex-wrap gap-2">
            {sportOptions.map((sport) => (
              <button
                key={sport.value}
                onClick={() => setSelectedSport(sport.value)}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${
                  selectedSport === sport.value
                    ? "bg-coinbase-blue text-white"
                    : "bg-white text-gray-700 border border-gray-300 hover:bg-gray-50"
                }`}
              >
                {sport.label}
              </button>
            ))}
          </div>
        </div>

        {/* Network Warning */}
        {isConnected && chain?.id !== NETWORK_CHAIN_ID && (
          <div className="glass rounded-2xl p-4 border border-red-300/50 bg-red-50/50 backdrop-blur-lg mb-6">
            <div className="flex items-start gap-3">
              <div className="mt-1">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <h3 className="font-bold text-red-800">Wrong Network</h3>
                <p className="text-sm text-red-700">
                  Please switch to {NETWORK_CHAIN_ID === 84532 ? "Base Sepolia" : "Base Mainnet"} to vote for squads.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Weekly Rewards Banner */}
        <div className="glass rounded-2xl p-4 border border-white/30 shadow-lg backdrop-blur-lg mb-6 bg-gradient-to-r from-coinbase-blue to-purple-600 text-white">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-black text-lg">Weekly Rewards</h2>
              <p className="text-sm text-black opacity-90">Top 5 squads share rewards every week</p>
            </div>
            <div className="text-right">
              <div className="text-sm text-black opacity-90">Current Prize Pool</div>
              <div className="font-bold text-black text-xl">{prizeDistribution.total}</div>
            </div>
          </div>
          
          {/* Prize Distribution */}
          <div className="mt-3 text-black pt-3 border-t border-white/20">
            <div className="grid grid-cols-4 gap-2 text-xs">
              <div>
                <div className="font-bold">1st</div>
                <div>{prizeDistribution.first}</div>
              </div>
              <div>
                <div className="font-bold">2nd</div>
                <div>{prizeDistribution.second}</div>
              </div>
              <div>
                <div className="font-bold">3rd</div>
                <div>{prizeDistribution.third}</div>
              </div>
              <div>
                <div className="font-bold">4th-5th</div>
                <div>{prizeDistribution.others}</div>
              </div>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="glass rounded-2xl p-8 text-center">
            <div className="flex justify-center mb-4">
              <svg className="animate-spin h-8 w-8 text-coinbase-blue" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Loading leaderboard...</h2>
            <p className="text-gray-600">Fetching squads from the backend</p>
          </div>
        ) : filteredSquads.length === 0 ? (
          <div className="glass rounded-2xl p-8 text-center">
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              {selectedSport === "all" ? "No squads published yet" : `No ${selectedSport} squads published yet`}
            </h2>
            <p className="text-gray-600 mb-6">
              {selectedSport === "all" 
                ? "Create your first squad to see it here!" 
                : `Create your first ${selectedSport} squad to see it here!`}
            </p>
            <Link href="/create/landing">
              <button className="px-6 py-3 bg-coinbase-blue text-white rounded-xl font-bold hover:bg-coinbase-blue-dark transition-colors duration-200">
                Create Squad
              </button>
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredSquads.map((squad, index) => {
              const ranking = getRanking(squad);
              const hasVoted = userVotes[squad.id];
              const isInTop5 = topSquads.some(topSquad => topSquad.id === squad.id);
              
              return (
                <div 
                  key={squad.id} 
                  className={`glass rounded-2xl p-5 border backdrop-blur-lg hover:shadow-xl transition-shadow duration-200 ${
                    isInTop5 
                      ? "border-yellow-400/50 shadow-lg bg-gradient-to-r from-yellow-50/50 to-amber-50/50" 
                      : "border-white/30 shadow-lg"
                  }`}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-lg font-bold ${isInTop5 ? "text-yellow-600" : "text-coinbase-blue"}`}>
                          #{squad.rank || index + 1}
                        </span>
                        <h2 className="text-xl font-bold text-gray-900">{squad.squadName || "Untitled Squad"}</h2>
                        {isInTop5 && (
                          <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs font-bold rounded-full">
                            TOP 5
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-lg">{sportEmojis[squad.sport] || " Sport"}</span>
                        <span className="text-sm text-gray-600 capitalize">{squad.sport}</span>
                        <span className="text-sm text-gray-600">•</span>
                        <span className="text-sm text-gray-600">{squad.formation}</span>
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

                  <div className="mb-4">
                    <div className="flex justify-between text-sm text-gray-600 mb-1">
                      <span>Players: {squad.roster?.length || 0}</span>
                      <span>Strength: {squad.squadStrength || 0}</span>
                      <span>Votes: {squad.votes || 0}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-coinbase-blue h-2 rounded-full" 
                        style={{ width: `${(squad.roster?.length || 0) / (squad.positionsList?.length || 11) * 100}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Top Players Preview */}
                  <div className="flex flex-wrap gap-2 mb-4">
                    {squad.roster?.slice(0, 3).map((player: any) => (
                      <div key={player.id} className="flex items-center gap-1">
                        <div className="w-8 h-8 rounded-full overflow-hidden border border-gray-300">
                          <img src={player.avatar} className="w-full h-full object-cover" alt={player.username} />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-gray-900">@{player.username}</div>
                          {player.displayName && player.displayName !== player.username && (
                            <div className="text-[10px] text-gray-600 truncate max-w-[60px]">{player.displayName}</div>
                          )}
                        </div>
                      </div>
                    ))}
                    {squad.roster?.length > 3 && (
                      <div className="text-xs text-gray-500">+{squad.roster.length - 3} more</div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => squad.tokenId && handleVote(squad.id, squad.tokenId)}
                      disabled={hasVoted || !isConnected || chain?.id !== NETWORK_CHAIN_ID || isVoting[squad.id]}
                      className={`flex-1 py-2 rounded-lg font-bold text-sm transition-colors ${
                        hasVoted 
                          ? "bg-green-100 text-green-800 cursor-not-allowed" 
                          : isVoting[squad.id]
                            ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                            : isConnected && chain?.id === NETWORK_CHAIN_ID
                              ? "bg-coinbase-blue text-white hover:bg-coinbase-blue-dark"
                              : "bg-gray-200 text-gray-500 cursor-not-allowed"
                      }`}
                    >
                      {isVoting[squad.id] 
                        ? "Processing Payment..." 
                        : hasVoted 
                          ? "Voted ✓" 
                          : isConnected && chain?.id === NETWORK_CHAIN_ID 
                            ? "Vote (0.05 ETH)" 
                            : "Connect Wallet to Vote"}
                    </button>
                    
                    <button 
                      onClick={() => handleShareSquad(squad)}
                      className="px-4 py-2 rounded-lg bg-black text-white font-bold text-sm hover:bg-gray-800 transition-colors flex items-center gap-1"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                      </svg>
                      Share
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        
        <div className="glass rounded-2xl p-5 border border-white/30 shadow-lg backdrop-blur-lg mt-6">
          <h2 className="text-xl font-bold text-gray-900 mb-3">How Voting Works</h2>
          <ul className="text-sm text-gray-600 space-y-2">
            <li>• Vote for squads by paying 0.05 ETH</li>
            <li>• Ranking = Number of Votes × Squad Strength Score</li>
            <li>• Top 5 squads each week share rewards</li>
            <li>• Connect your wallet to participate</li>
          </ul>
        </div>
      </div>
    </main>
  );
}