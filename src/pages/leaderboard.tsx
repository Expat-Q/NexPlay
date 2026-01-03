// src/pages/leaderboard.tsx
import { getPfpUrl, getProxyUrl } from '@/utils/pfp';
import Link from "next/link";
import { toast } from "react-hot-toast";
import { useEffect, useState } from "react";
import { ListFilter } from "lucide-react";
import { useAccount, usePublicClient, useWalletClient, useNetwork } from "wagmi";
import { payVotingFee, payVotingFeeUSDC } from "@/contracts/squadNFT";
import { useEthersSigner } from "@/lib/ethers-adapter";
import SquadDetailModal from "@/components/leaderboard/SquadDetailModal";
import {
  SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA,
  SQUAD_NFT_CONTRACT_ADDRESS_MAINNET,
  NETWORK_CHAIN_ID,
  USDC_ADDRESS_SEPOLIA,
  USDC_ADDRESS_MAINNET
} from "@/lib/env";
import { getLeaderboard, getArchivedLeaderboard, voteForSquad, getAppConfig, getUserProfile } from "@/lib/backendApi";
import ConfirmationModal from "@/components/ui/ConfirmationModal";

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
  owner_username?: string;
  owner_avatar?: string;
  score?: number;
  rank?: number;
  arcade_score?: number; // Added arcade score
};

export default function Leaderboard() {
  const { isConnected, address } = useAccount();
  const { chain } = useNetwork();
  const publicClient = usePublicClient();
  const signer = useEthersSigner();

  const [squads, setSquads] = useState<SquadData[]>([]);
  const [activeTab, setActiveTab] = useState<'squads' | '1v1'>('squads');
  const [filteredSquads, setFilteredSquads] = useState<SquadData[]>([]);
  const [viewMode, setViewMode] = useState<'current' | 'archive'>('current');
  const [selectedSport, setSelectedSport] = useState<string>("all");
  const [votingSquad, setVotingSquad] = useState<string | null>(null);
  const [userVotes, setUserVotes] = useState<Record<string, boolean>>({});
  const [isVoting, setIsVoting] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [activePrizePool, setActivePrizePool] = useState<any>(null);

  // Modal State
  const [voteModal, setVoteModal] = useState<{ isOpen: boolean; squadId: string | null; squadName: string; tokenId: number }>({
    isOpen: false,
    squadId: null,
    squadName: "",
    tokenId: 0
  });

  const [selectedSquad, setSelectedSquad] = useState<SquadData | null>(null);

  const [paymentMethod, setPaymentMethod] = useState<'ETH' | 'USDC'>('ETH');

  useEffect(() => {
    // Load squads from backend
    loadLeaderboard();
  }, [viewMode, activeTab]);

  const loadLeaderboard = async () => {
    try {
      setLoading(true);

      // Load Config (Prize Pool) in parallel
      getAppConfig().then(config => {
        if (config && config.prizePool) {
          setActivePrizePool(config.prizePool);
        }
      }).catch(err => console.error("Failed to load prize pool config:", err));

      let leaderboardData;

      if (viewMode === 'archive') {
        leaderboardData = await getArchivedLeaderboard(50);
      } else if (activeTab === '1v1') {
        leaderboardData = await getLeaderboard(50, 'wins');
      } else {
        leaderboardData = await getLeaderboard(50); // Get top 50 squads
      }

      // Transform backend data to match our existing structure
      const transformedSquads: SquadData[] = leaderboardData.map((item: any) => {
        if (activeTab === '1v1') {
          return {
            id: item.owner_wallet,
            team_id: "user_" + item.owner_wallet,
            sport: "1v1",
            formation: "Player",
            positionsList: [],
            assigned: {},
            roster: [{ id: item.owner_wallet, username: item.owner_username || `${item.owner_wallet?.slice(0, 6)}...${item.owner_wallet?.slice(-4)}`, avatar: null }],
            squadName: item.owner_username || `${item.owner_wallet?.slice(0, 6)}...${item.owner_wallet?.slice(-4)}` || "Frontend Fallback",
            timestamp: new Date().toISOString(),
            votes: 0,
            squadStrength: 0,
            score: item.score, // This is games_won
            rank: item.rank,
            arcade_score: 0,
            owner_wallet: item.owner_wallet,
            owner_username: item.owner_username, // Pass this through!
            isMinted: true,
            isUser: true // Flag 
          };
        }

        return {
          id: `squad_${item.team_id}`,
          team_id: item.team_id,
          sport: item.sport || "Unknown",
          formation: item.formation || "Unknown",
          positionsList: [], // Not crucial for leaderboard display
          assigned: {}, // Not crucial for leaderboard display
          roster: item.players || [],
          squadName: item.team_name,
          timestamp: item.created_at || item.last_updated,
          votes: item.votes_count,
          squadStrength: item.team_strength,
          score: item.score,
          rank: item.rank,
          arcade_score: item.arcade_score,
          owner_wallet: item.owner_wallet,
          isMinted: true
        };
      });

      setSquads(transformedSquads);
      setLoading(false);
    } catch (error) {
      console.error("Error loading leaderboard:", error);
      // Fallback to localStorage if backend fails
      // loadFromLocalStorage();
      toast.error("Failed to load leaderboard from backend. Please check your connection.");
      setLoading(false);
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

  // Effect 1: Filter Squads
  useEffect(() => {
    if (selectedSport === "all") {
      setFilteredSquads(squads);
    } else {
      setFilteredSquads(squads.filter(squad => squad.sport === selectedSport));
    }
  }, [squads, selectedSport]);

  // Effect 2: Fetch User Votes (Source of Truth)
  useEffect(() => {
    if (address) {
      console.log("[Leaderboard] Fetching profile for:", address);
      getUserProfile(address).then((profile) => {
        console.log("[Leaderboard] Full Profile Response:", profile);
        if (profile && profile.voted_squad_ids) {
          console.log("[Leaderboard] Voted Squad IDs (Raw):", profile.voted_squad_ids);

          const voteMap: Record<string, boolean> = {};
          profile.voted_squad_ids.forEach((id: string) => {
            // Add raw ID
            voteMap[id] = true;
            // Add prefixed ID
            const prefixedId = `squad_${id.trim()}`;
            voteMap[prefixedId] = true;
            console.log(`[Leaderboard] Mapped Vote: ${id} -> ${prefixedId}`);
          });

          console.log("[Leaderboard] Final Vote Map:", voteMap);
          setUserVotes(voteMap);
        } else {
          console.log("[Leaderboard] No voted_squad_ids found in profile");
        }
      }).catch(err => {
        console.error("Failed to sync votes:", err);
        // Fallback to local storage if API fails
        const votes = JSON.parse(localStorage.getItem(`user_votes_${address}`) || '{}'); // Fixed key (removed space)
        setUserVotes(votes);
      });
    }
  }, [address]);

  const calculateSquadStrength = (roster: any[]): number => {
    if (!roster || roster.length === 0) return 0;
    const totalScore = roster.reduce((sum, player) => sum + (player.score || 0), 0);
    return Math.round(totalScore / roster.length);
  };

  const handleVote = async (squadId: string, tokenId: number) => {
    if (!isConnected) {
      toast.error("Please connect your wallet to vote");
      return;
    }

    if (!signer) {
      toast.error("Wallet signer not available");
      return;
    }

    // Check if we're on the correct network
    const isCorrectNetwork = chain?.id === NETWORK_CHAIN_ID;

    if (!isCorrectNetwork) {
      toast.error(`Please switch to ${NETWORK_CHAIN_ID === 84532 ? "Base Sepolia" : "Base Mainnet"} `);
      return;
    }

    // Prevent double voting
    if (userVotes[squadId]) {
      toast.error("You have already voted for this squad!");
      return;
    }

    // Confirm transaction with user
    setVoteModal({
      isOpen: true,
      squadId,
      squadName: squads.find(s => s.id === squadId)?.squadName || "Unknown Squad",
      tokenId
    });
  };

  const confirmVote = async () => {
    const { squadId, tokenId } = voteModal;
    setVoteModal(prev => ({ ...prev, isOpen: false }));

    if (!squadId) return;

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
      let txHash = "";

      if (paymentMethod === 'ETH') {
        const tx = await payVotingFee(
          signer as any,
          contractAddress
        );
        txHash = tx.hash;
      } else {
        // USDC Payment
        const usdcAddress = NETWORK_CHAIN_ID === 84532 ? USDC_ADDRESS_SEPOLIA : USDC_ADDRESS_MAINNET;
        const tx = await payVotingFeeUSDC(
          signer as any,
          contractAddress,
          usdcAddress,
          tokenId
        );
        txHash = tx.hash;
      }

      console.log("Transaction sent:", txHash);



      // Validate that we received a proper transaction object
      if (!txHash) {
        throw new Error("Failed to process vote payment: No tx hash");
      }

      // Wait for transaction confirmation using wagmi's public client
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string} ` });
      const blockNumber = Number(receipt.blockNumber);

      // Record vote in backend
      try {
        const squad = squads.find(s => s.id === squadId);
        if (squad && squad.team_id && address) {
          await voteForSquad({
            team_id: squad.team_id,
            voter_wallet: address.toLowerCase(),
            amount_wei: "350000000000000", // 0.00035 ETH in wei
            tx_hash: txHash,
            block_number: blockNumber,
            payment_method: paymentMethod // Pass 'ETH' or 'USDC'
          });

          console.log("Vote recorded in backend");
        }
      } catch (backendError) {
        console.error("Error recording vote in backend:", backendError);
        // Continue even if backend recording fails
      }

      // Update squad votes and score
      const updatedSquads = squads.map(squad => {
        if (squad.id === squadId) {
          const newVotes = (squad.votes || 0) + 1;
          const strength = squad.squadStrength || 0;
          const arcade = squad.arcade_score || 0;
          const multiplier = 1.0 + (newVotes * 0.1);
          const newScore = Math.round((strength + arcade) * multiplier);

          const updatedSquad = {
            ...squad,
            votes: newVotes,
            score: newScore // Optimistic update: (Strength + Arcade) * Multiplier
          };

          // Save updated squad to localStorage
          localStorage.setItem(squadId, JSON.stringify(updatedSquad));

          const pointsAdded = newScore - (squad.score || 0);

          toast.success(`Vote successful! Multiplier updated. (+${pointsAdded} Pts)`, {
            duration: 5000,
            icon: '🗳️'
          });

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
      setIsVoting(prev => ({ ...prev, [squadId]: false }));
    } catch (error: any) {
      console.error("Voting error:", error);

      let msg = error.message || "Unknown error";
      if (msg.includes("transfer amount exceeds balance") || msg.includes("insufficient funds")) {
        msg = "Insufficient USDC/ETH Balance. Please top up your wallet.";
      } else if (msg.includes("user rejected") || msg.includes("User rejected")) {
        msg = "Transaction rejected by user.";
      }

      toast.error(`Voting failed: ${msg}`);

      setIsVoting(prev => ({ ...prev, [squadId]: false }));
    }
  };

  const handleShareSquad = (squad: SquadData) => {
    const text = `Use my strategy to dominate in #BaseSportFantasy! Check out my ${squad.sport} squad "${squad.squadName}".Vote for me on the leaderboard! 🏆 @BaseSportFantasy #BuildOnBase`;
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
    { value: "volleyball", label: "Volleyball" }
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

  const prizeDistribution = activePrizePool || getPrizeDistribution();
  const topSquads = getTopSquads(filteredSquads);

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 transition-colors duration-300">

      {/* Background Ambience */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-600/20 rounded-full blur-[128px]"></div>
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-blue-600/20 rounded-full blur-[128px]"></div>
      </div>

      <div className="relative max-w-5xl mx-auto p-6 md:p-8">

        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div className="flex items-center gap-4">
            <Link href="/">
              <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all cursor-pointer">
                <span className="text-2xl">←</span>
              </div>
            </Link>
            <div>
              <h1 className="text-4xl md:text-5xl font-black bg-clip-text text-transparent bg-gradient-to-r from-gray-900 via-purple-600 to-blue-600 dark:from-white dark:via-purple-200 dark:to-blue-200 tracking-tight">
                Leaderboard
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1 font-medium">Top squads battling for glory and rewards</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <Link href="/game">
              <button className="px-6 py-2 bg-gradient-to-r from-pink-500 to-purple-600 rounded-full font-bold text-white shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50 transition-all hover:-translate-y-0.5 flex items-center gap-2">
                <span>🎮</span>
                <span className="hidden md:inline">Play Arcade</span>
              </button>
            </Link>

            {/* Archive Toggle */}
            {activeTab !== '1v1' && (
              <div className="flex bg-gray-100 dark:bg-white/5 rounded-full p-1 border border-gray-200 dark:border-white/10">
                <button
                  onClick={() => setViewMode('current')}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${viewMode === 'current' ? 'bg-white dark:bg-blue-600 text-black dark:text-white shadow-sm' : 'text-gray-500'}`}
                >
                  Current Season
                </button>
                <button
                  onClick={() => setViewMode('archive')}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-2 ${viewMode === 'archive' ? 'bg-white dark:bg-purple-600 text-black dark:text-white shadow-sm' : 'text-gray-500'}`}
                >
                  <ListFilter size={14} />
                  Previous
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Weekly Rewards Banner (Premium Design) */}
        <div className="relative overflow-hidden rounded-3xl p-1 mb-10 bg-gradient-to-r from-yellow-600/20 via-purple-600/20 to-blue-600/20">
          <div className="absolute inset-0 bg-white/40 dark:bg-white/5 backdrop-blur-xl"></div>
          <div className="relative bg-white/60 dark:bg-[#0F1126]/80 rounded-[22px] p-6 md:p-8 border border-gray-200 dark:border-white/10 shadow-xl dark:shadow-none">
            <div className="flex flex-col md:flex-row justify-between items-center gap-8">
              <div className="flex-1 text-center md:text-left">
                <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-yellow-600 to-amber-600 dark:from-yellow-200 dark:to-amber-500 mb-2">
                  Weekly Reward Pool
                </h2>
                <div className="text-5xl font-black text-gray-900 dark:text-white tracking-tight mb-2">
                  {prizeDistribution.total}
                </div>
                <div className="flex flex-wrap justify-center md:justify-start gap-4 text-xs font-bold text-gray-700 dark:text-gray-400 uppercase tracking-widest">
                  <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-yellow-500"></span>1st: {prizeDistribution.first}</span>
                  <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-gray-400"></span>2nd: {prizeDistribution.second}</span>
                  <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-orange-700"></span>3rd: {prizeDistribution.third}</span>
                </div>
              </div>

              <div className="w-px h-24 bg-gradient-to-b from-transparent via-gray-300 dark:via-white/10 to-transparent hidden md:block"></div>

              <div className="flex-1 w-full md:w-auto">
                <div className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 text-center">Reward Split</div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white dark:bg-white/5 rounded-xl p-3 text-center border border-gray-200 dark:border-white/5 shadow-sm dark:shadow-none">
                    <div className="text-lg font-bold text-green-600 dark:text-green-400">60%</div>
                    <div className="text-[10px] text-gray-500 dark:text-gray-400">CREATOR</div>
                  </div>
                  <div className="bg-white dark:bg-white/5 rounded-xl p-3 text-center border border-gray-200 dark:border-white/5 shadow-sm dark:shadow-none">
                    <div className="text-lg font-bold text-blue-600 dark:text-blue-400">30%</div>
                    <div className="text-[10px] text-gray-500 dark:text-gray-400">PLAYERS</div>
                  </div>
                  <div className="bg-white dark:bg-white/5 rounded-xl p-3 text-center border border-gray-200 dark:border-white/5 shadow-sm dark:shadow-none">
                    <div className="text-lg font-bold text-purple-600 dark:text-purple-400">10%</div>
                    <div className="text-[10px] text-gray-500 dark:text-gray-400">TREASURY</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Filters and Controls */}
        <div className="flex flex-col md:flex-row gap-4 mb-8 items-center justify-between">
          {/* Type Tabs */}
          <div className="flex p-1 bg-gray-200 dark:bg-white/5 rounded-xl">
            <button
              onClick={() => setActiveTab('squads')}
              className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'squads' ? 'bg-white dark:bg-blue-600 shadow-md text-black dark:text-white' : 'text-gray-500'}`}
            >
              Squads
            </button>
            <button
              onClick={() => setActiveTab('1v1')}
              className={`px-6 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === '1v1' ? 'bg-white dark:bg-purple-600 shadow-md text-black dark:text-white' : 'text-gray-500'}`}
            >
              1v1 Standings <span className="text-[10px] ml-1 opacity-50">v5</span>
            </button>
          </div>

          {activeTab === 'squads' && (
            <div className="flex flex-wrap gap-2 justify-center md:justify-start">
              {sportOptions.map((sport) => (
                <button
                  key={sport.value}
                  onClick={() => setSelectedSport(sport.value)}
                  className={`px-5 py-2.5 rounded-full text-sm font-bold transition-all duration-300 ${selectedSport === sport.value
                    ? "bg-white text-black shadow-[0_0_20px_rgba(255,255,255,0.3)] scale-105"
                    : "bg-gray-100 dark:bg-white/5 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/10 hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-white/5"
                    }`}
                >
                  {sport.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Network Warning */}
        {isConnected && chain?.id !== NETWORK_CHAIN_ID && (
          <div className="rounded-xl p-4 border border-red-500/30 bg-red-500/10 backdrop-blur-md mb-8 flex items-center gap-3 animate-pulse">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <span className="font-bold text-red-400">
              Please switch to {NETWORK_CHAIN_ID === 84532 ? "Base Sepolia" : "Base Mainnet"}
            </span>
          </div>
        )}

        {/* Squad List */}
        {loading ? (
          <div className="py-20 text-center">
            <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-6"></div>
            <h2 className="text-xl font-bold text-white mb-2">Loading Arena...</h2>
            <p className="text-gray-400">Fetching the top contenders</p>
          </div>
        ) : filteredSquads.length === 0 ? (
          <div className="py-20 text-center bg-white/5 rounded-3xl border border-white/10">
            <div className="text-6xl mb-4">🏟️</div>
            <h2 className="text-2xl font-bold text-white mb-2">
              No squads found
            </h2>
            <p className="text-gray-400 mb-8 max-w-md mx-auto">
              Be the first to claim glory in this category. Create your squad and start climbing.
            </p>
            <Link href="/create/landing">
              <button className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 rounded-xl font-bold text-white hover:shadow-[0_0_30px_rgba(79,70,229,0.4)] transition-all transform hover:-translate-y-1">
                Create Squad
              </button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredSquads.map((squad, index) => {
              const ranking = getRanking(squad);
              const hasVoted = userVotes[squad.id];
              const isTop1 = index === 0;
              const isTop2 = index === 1;
              const isTop3 = index === 2;

              let rankStyle = "bg-white/5 border-white/10 text-gray-400";
              let borderStyle = "border-white/10";
              let listGlow = "";

              if (isTop1) {
                rankStyle = "bg-yellow-500 text-black shadow-[0_0_20px_rgba(234,179,8,0.5)]";
                borderStyle = "border-yellow-500/50";
                listGlow = "shadow-[0_0_30px_-10px_rgba(234,179,8,0.2)]";
              } else if (isTop2) {
                rankStyle = "bg-gray-300 text-black shadow-[0_0_20px_rgba(209,213,219,0.5)]";
                borderStyle = "border-gray-400/50";
              } else if (isTop3) {
                rankStyle = "bg-orange-600 text-white shadow-[0_0_20px_rgba(234,88,12,0.5)]";
                borderStyle = "border-orange-500/50";
              }

              return (
                <div
                  key={squad.id}
                  onClick={() => setSelectedSquad(squad)}
                  className={`group relative rounded-2xl p-5 border transition-all duration-300 hover:transform hover:scale-[1.01] hover:bg-gray-50 dark:hover:bg-white/10 ${borderStyle} ${listGlow} bg-white dark:bg-[#13152A] shadow-lg dark:shadow-none cursor-pointer`}
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">

                    {/* Left Group: Rank & Text Info */}
                    <div className="flex items-center gap-5 flex-1 min-w-0">
                      <div className={`w-12 h-12 flex items-center justify-center rounded-xl font-black text-xl shrink-0 ${rankStyle}`}>
                        #{index + 1}
                      </div>

                      <div className="flex flex-col min-w-0">
                        {/* Name */}
                        <div className="flex items-center gap-3">
                          <h2 className="text-xl font-bold text-gray-900 dark:text-white group-hover:text-blue-500 dark:group-hover:text-blue-300 transition-colors truncate">
                            {squad.squadName}
                          </h2>
                          {isTop1 && <span className="text-xl">👑</span>}
                        </div>

                        {/* Details Row */}
                        {activeTab === '1v1' ? (
                          <span className="text-gray-500 font-bold text-sm mt-1">{squad.owner_username || 'Anonymous Battler'}</span>
                        ) : (
                          <div className="flex items-center gap-2 mt-1 text-sm font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap overflow-hidden text-ellipsis">
                            <span className="flex items-center gap-1 text-gray-700 dark:text-gray-300">
                              <span>{sportEmojis[squad.sport] || '⚽'}</span>
                              <span className="capitalize">{squad.sport || 'Unknown'}</span>
                            </span>
                            <span className="text-gray-400">•</span>
                            <span>{squad.owner_username ? `@${squad.owner_username}` : ''}</span>
                            <span className="text-gray-400">•</span>
                            <span className="text-blue-600 dark:text-blue-400">Strength {Math.round(squad.squadStrength || 0)}</span>
                          </div>
                        )}

                        {/* Arcade Score Row (New Line) */}
                        {activeTab !== '1v1' && squad.arcade_score > 0 && (
                          <div className="text-sm font-bold text-purple-500 mt-0.5">
                            Arcade {squad.arcade_score}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right Group: Avatars + Score + Actions */}
                    <div className="flex flex-wrap items-center justify-between md:justify-end gap-3 mt-4 md:mt-0 w-full md:w-auto md:ml-auto">

                      {/* Avatars */}
                      <div className="flex -space-x-3 order-1 md:order-none">
                        {squad.roster?.slice(0, 4).map((player: any) => (
                          <div key={player.id} className="w-10 h-10 rounded-full border-2 border-white dark:border-[#13152A] overflow-hidden bg-gray-200 dark:bg-gray-800" title={player.username}>
                            <img
                              src={getPfpUrl(player.username, player.avatar)}
                              className="w-full h-full object-cover"
                              alt=""
                              onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                if (!target.src.startsWith('data:image/svg+xml')) {
                                  const { getAvatarSvg } = require('@/utils/avatarSvg');
                                  target.src = getAvatarSvg(player.username);
                                }
                              }}
                            />
                          </div>
                        ))}
                        {(squad.roster?.length || 0) > 4 && (
                          <div className="w-10 h-10 rounded-full border-2 border-white dark:border-[#13152A] bg-gray-200 dark:bg-gray-700 flex items-center justify-center text-xs font-bold text-gray-600 dark:text-white">
                            +{(squad.roster?.length || 0) - 4}
                          </div>
                        )}
                      </div>

                      {/* Score Box */}
                      <div className="text-center px-4 py-2 bg-gray-900 text-white rounded-lg min-w-[80px] order-2 md:order-none">
                        <div className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">{activeTab === '1v1' ? 'WINS' : 'SCORE'}</div>
                        <div className="text-2xl font-black">{typeof ranking === 'number' ? ranking.toFixed(activeTab === '1v1' ? 0 : 2) : ranking}</div>
                        {activeTab !== '1v1' && squad.arcade_score > 0 && (
                          <div className="text-[9px] text-green-400 font-mono leading-none">
                            +{(squad.arcade_score / 10000).toFixed(3)}x Multiplier
                          </div>
                        )}
                      </div>

                      {/* Buttons Group */}
                      {activeTab !== '1v1' && (
                        <div className="flex items-center gap-2 order-3 w-full md:w-auto justify-end md:justify-start mt-2 md:mt-0">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleVote(squad.id, squad.tokenId || 0);
                            }}
                            disabled={hasVoted || isVoting[squad.id]}
                            className={`flex-1 md:flex-none px-5 py-2.5 rounded-xl font-bold text-sm transition-all ${hasVoted
                              ? "bg-green-900/30 text-green-500 border border-green-500/30 cursor-default"
                              : isVoting[squad.id]
                                ? "bg-gray-700 text-gray-400 cursor-wait"
                                : "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20"
                              }`}
                          >
                            {isVoting[squad.id] ? "..." : hasVoted ? "Voted ✓" : "Vote"}
                          </button>

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleShareSquad(squad);
                            }}
                            className="p-2.5 rounded-xl bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700 transition-all"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                            </svg>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>



                  {/* Anti-Abuse Context Note (Only for active voters) */}
                  {
                    !hasVoted && !isVoting[squad.id] && isConnected && (
                      <div className="hidden group-hover:block absolute -bottom-3 left-1/2 transform -translate-x-1/2 px-3 py-1 bg-black/80 backdrop-blur text-[10px] text-gray-400 rounded-full border border-white/10 whitespace-nowrap z-10">
                        Cost: 0.00035 ETH • 1 Vote per Tx
                      </div>
                    )
                  }

                </div>
              );
            })}
          </div>
        )}

        {/* Ranking System Rules */}
        <div className="mt-16 mb-8 p-6 bg-gradient-to-r from-blue-900/40 to-purple-900/40 dark:from-blue-900/40 dark:to-purple-900/40 bg-white border-2 border-dashed border-gray-200 dark:border-white/10 rounded-2xl">
          <h2 className="text-2xl font-black text-gray-900 dark:text-white mb-4">🏆 How Ranking Works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div>
              <div className="text-blue-600 dark:text-blue-400 font-bold mb-1">Step 1: Community Vote</div>
              <p className="text-gray-600 dark:text-gray-200 text-sm">Every vote from the community adds <span className="text-gray-900 dark:text-white font-bold">+100 Points</span> to your score.</p>
            </div>
            <div>
              <div className="text-purple-600 dark:text-purple-400 font-bold mb-1">Step 2: Squad Strength</div>
              <p className="text-gray-600 dark:text-gray-200 text-sm">Your squad's total rating adds <span className="text-gray-900 dark:text-white font-bold">+1 Point</span> per rating unit.</p>
            </div>
            <div>
              <div className="text-yellow-600 dark:text-yellow-400 font-bold mb-1">Step 3: Arcade Bonus</div>
              <p className="text-gray-600 dark:text-gray-200 text-sm">Play the Arcade Game! Your best score is <span className="text-gray-900 dark:text-white font-bold">Doubled (2x)</span> and added to your total.</p>
            </div>
          </div>
        </div>

        {/* Anti-Abuse & Rules Footer */}
        <div className="mt-16 grid md:grid-cols-3 gap-6">
          <div className="glass rounded-2xl p-6 bg-white dark:bg-white/5 border border-gray-200 dark:border-red-500/20 shadow-lg dark:shadow-none">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center text-red-600 dark:text-red-500">🛡️</div>
              <h3 className="font-bold text-gray-900 dark:text-white">Anti-Abuse System</h3>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
              We use on-chain verification to ensure fair play. Every action is recorded and verifiable.
            </p>
          </div>

          <div className="glass rounded-2xl p-6 bg-white dark:bg-white/5 border border-gray-200 dark:border-blue-500/20 shadow-lg dark:shadow-none">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-500/20 flex items-center justify-center text-blue-600 dark:text-blue-500">💰</div>
              <h3 className="font-bold text-gray-900 dark:text-white">Fixed Voting Cost</h3>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
              Votes cost <span className="text-gray-900 dark:text-white font-bold">0.00035 ETH</span> (Fixed). This small fee prevents bot spam and ensures every vote is deliberate.
            </p>
          </div>

          <div className="glass rounded-2xl p-6 bg-white dark:bg-white/5 border border-gray-200 dark:border-purple-500/20 shadow-lg dark:shadow-none">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-500/20 flex items-center justify-center text-purple-600 dark:text-purple-500">⚡</div>
              <h3 className="font-bold text-gray-900 dark:text-white">One Vote Per Tx</h3>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
              To prevent replay attacks and batch manipulation, our contract limits users to one vote per transaction.
            </p>
          </div>
        </div>

      </div>
      {/* Vote Confirmation Modal */}
      <ConfirmationModal
        isOpen={voteModal.isOpen}
        onClose={() => setVoteModal(prev => ({ ...prev, isOpen: false }))}
        onConfirm={confirmVote}
        title={`Vote for ${voteModal.squadName}`}
        message={`Are you sure you want to vote using ${paymentMethod}? This action cannot be undone.`}
        confirmText={`Vote (${paymentMethod === 'ETH' ? '0.00035 ETH' : '1 USDC'})`}
      >
        <div className="mt-4 p-4 bg-gray-100 dark:bg-white/5 rounded-xl border border-gray-200 dark:border-white/10">
          <div className="flex gap-4 mb-4">
            <button
              onClick={() => setPaymentMethod('ETH')}
              className={`flex-1 py-3 px-4 rounded-lg font-bold border transition-all ${paymentMethod === 'ETH'
                ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-500/20'
                : 'bg-white dark:bg-transparent border-gray-200 dark:border-white/20 text-gray-500 hover:border-gray-300 dark:hover:border-white/30'
                }`}
            >
              Pay with ETH
            </button>
            <button
              onClick={() => setPaymentMethod('USDC')}
              className={`flex-1 py-3 px-4 rounded-lg font-bold border transition-all ${paymentMethod === 'USDC'
                ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-500/20'
                : 'bg-white dark:bg-transparent border-gray-200 dark:border-white/20 text-gray-500 hover:border-gray-300 dark:hover:border-white/30'
                }`}
            >
              Pay with USDC
            </button>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {paymentMethod === 'ETH'
              ? 'Standard payment using native ETH (Base Sepolia/Mainnet).'
              : 'Pay using USDC stablecoin. Requires approval.'}
          </p>
        </div>
      </ConfirmationModal>

      {/* Squad Detail Modal (Pitch View) */}
      <SquadDetailModal
        isOpen={!!selectedSquad}
        onClose={() => setSelectedSquad(null)}
        squad={selectedSquad}
      />

    </main >
  );
}