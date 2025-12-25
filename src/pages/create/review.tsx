// src/pages/create/review.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState, useRef } from "react";
import { useSquadStore } from "@/store/squadStore";
import { COORDS_BY_SPORT } from "@/lib/formations";
import html2canvas from "html2canvas";
import { useAccount, usePublicClient, useWalletClient, useNetwork } from "wagmi";
import {
  SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA,
  SQUAD_NFT_CONTRACT_ADDRESS_MAINNET,
  NETWORK_CHAIN_ID,
  NETWORK_NAME
} from "@/lib/env";

// Use our new payment system instead of NFT minting
import { paySquadCreationFee } from "@/contracts/squadNFT";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { toast } from "react-hot-toast";

import { useEthersSigner } from "@/lib/ethers-adapter";

export default function ReviewPage() {
  const router = useRouter();
  const { isConnected, address } = useAccount();
  const { chain } = useNetwork();
  const publicClient = usePublicClient();
  const signer = useEthersSigner();

  const sport = useSquadStore((s) => s.sport);
  const formation = useSquadStore((s) => s.formation);
  const positionsList = useSquadStore((s) => s.positionsList);
  const assignedBySport = useSquadStore((s) => s.assignedBySport);
  const rosters = useSquadStore((s) => s.rosters);
  const squadName = useSquadStore((s) => s.squadName);
  const setSquadName = useSquadStore((s) => s.setSquadName);
  const teamId = useSquadStore((s) => s.teamId);
  const setTeamId = useSquadStore((s) => s.setTeamId);
  const saveToBackend = useSquadStore((s) => s.saveToBackend);
  const publishToBackend = useSquadStore((s) => s.publishToBackend);

  const [localName, setLocalName] = useState(squadName ?? "");
  const [isMinting, setIsMinting] = useState(false);
  const [isMinted, setIsMinted] = useState(false);
  const [mintTxHash, setMintTxHash] = useState<string | null>(null);
  const [tokenId, setTokenId] = useState<number | null>(null);
  const [blockNumber, setBlockNumber] = useState<number | null>(null);
  const pitchRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<HTMLDivElement>(null);
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'processing' | 'success' | 'failed'>('idle');

  // Modal State
  const [retryModalOpen, setRetryModalOpen] = useState(false);

  // Add useEffect to monitor state changes
  useEffect(() => {
    console.log("isMinting state changed:", isMinting);
  }, [isMinting]);

  useEffect(() => {
    console.log("isMinted state changed:", isMinted);
  }, [isMinted]);

  useEffect(() => {
    console.log("paymentStatus state changed:", paymentStatus);
  }, [paymentStatus]);

  useEffect(() => {
    console.log("mintTxHash state changed:", mintTxHash);
  }, [mintTxHash]);

  // Add cleanup function to ensure state updates are handled properly
  useEffect(() => {
    console.log("Component mounted");
    return () => {
      console.log("Component unmounted");
    };
  }, []);

  useEffect(() => setLocalName(squadName ?? ""), [squadName]);

  const roster = sport ? rosters[sport] || [] : [];
  const assigned = sport ? assignedBySport[sport] || {} : {};
  const coords = COORDS_BY_SPORT[sport ?? "football"] || {};

  const getPlayer = (id: string | null) => roster.find((r) => String(r.id) === String(id)) ?? null;

  const bgBySport: Record<string, string> = {
    football: "bg-gradient-to-b from-green-500 to-green-700",
    basketball: "bg-gradient-to-b from-orange-300 to-orange-500",
    volleyball: "bg-gradient-to-b from-sky-300 to-sky-500",
    futsal: "bg-gradient-to-b from-indigo-600 to-indigo-800",
    "american-football": "bg-gradient-to-b from-green-600 to-green-800",
    rugby: "bg-gradient-to-b from-green-500 to-green-700"
  };

  const fieldLinesBySport: Record<string, JSX.Element> = {
    football: (
      <>
        {/* Center circle */}
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border-2 border-white/30"></div>
        {/* Center line */}
        <div className="absolute top-0 left-1/2 h-full border-l-2 border-dashed border-white/30"></div>
        {/* Penalty boxes */}
        <div className="absolute top-1/2 left-4 transform -translate-y-1/2 w-16 h-24 border-2 border-white/30"></div>
        <div className="absolute top-1/2 right-4 transform -translate-y-1/2 w-16 h-24 border-2 border-white/30"></div>
      </>
    ),
    basketball: (
      <>
        {/* Court lines */}
        <div className="absolute top-0 left-0 w-full h-full border-2 border-white/30"></div>
        {/* Center circle */}
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border-2 border-white/30"></div>
        {/* Key areas */}
        <div className="absolute top-0 left-0 w-12 h-full border-r-2 border-white/30"></div>
        <div className="absolute top-0 right-0 w-12 h-full border-l-2 border-white/30"></div>
      </>
    ),
    volleyball: (
      <>
        {/* Center line */}
        <div className="absolute top-1/2 left-0 w-full border-t-2 border-dashed border-white/30"></div>
        {/* Service zones */}
        <div className="absolute top-0 left-0 w-full h-8 border-b-2 border-white/30"></div>
        <div className="absolute bottom-0 left-0 w-full h-8 border-t-2 border-white/30"></div>
      </>
    ),
    futsal: (
      <>
        {/* Center circle */}
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border-2 border-white/30"></div>
        {/* Center line */}
        <div className="absolute top-0 left-1/2 h-full border-l-2 border-dashed border-white/30"></div>
        {/* Goal areas */}
        <div className="absolute top-1/2 left-2 transform -translate-y-1/2 w-8 h-16 border-2 border-white/30"></div>
        <div className="absolute top-1/2 right-2 transform -translate-y-1/2 w-8 h-16 border-2 border-white/30"></div>
      </>
    ),
    "american-football": (
      <>
        {/* Yard lines */}
        {[...Array(11)].map((_, i) => (
          <div
            key={i}
            className="absolute top-0 h-full border-l border-white/20"
            style={{ left: `${i * 10}%` }}
          >
            <div className="absolute top-2 left-1/2 transform -translate-x-1/2 text-white/40 text-xs font-bold">
              {i * 10}
            </div>
          </div>
        ))}
        {/* Center line */}
        <div className="absolute top-0 left-1/2 h-full border-l-2 border-dashed border-white/30"></div>
        {/* End zones */}
        <div className="absolute top-0 left-0 w-4 h-full bg-blue-500/20"></div>
        <div className="absolute top-0 right-0 w-4 h-full bg-red-500/20"></div>
      </>
    ),
    rugby: (
      <>
        {/* Touch lines */}
        <div className="absolute top-0 left-0 w-full h-full border-2 border-white/30"></div>
        {/* Center line */}
        <div className="absolute top-0 left-1/2 h-full border-l-2 border-dashed border-white/30"></div>
        {/* 22m lines */}
        <div className="absolute top-0 left-[22%] h-full border-l border-white/20"></div>
        <div className="absolute top-0 left-[78%] h-full border-l border-white/20"></div>
        {/* 10m line */}
        <div className="absolute top-0 left-[10%] h-full border-l border-white/10"></div>
        <div className="absolute top-0 left-[90%] h-full border-l border-white/10"></div>
      </>
    )
  };

  const calculateSquadStrength = (): number => {
    if (!roster || roster.length === 0) return 0;
    const totalScore = roster.reduce((sum, player) => sum + (player.score || 0), 0);
    return Math.round(totalScore / roster.length);
  };

  const getPlayerNames = (): string => {
    return roster.map(player => player.displayName || player.username).join(", ");
  };

  const handleMintNFT = async () => {
    if (!isConnected) {
      toast.error("Please connect your wallet first!");
      return;
    }

    if (isMinting) return;

    console.log("Starting payment process...");
    setIsMinting(true);
    setPaymentStatus('processing');
    console.log("Payment status set to processing");

    try {
      // Get contract address from environment
      // Get contract address from environment based on chain ID
      const contractAddress = NETWORK_CHAIN_ID === 84532
        ? SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA
        : SQUAD_NFT_CONTRACT_ADDRESS_MAINNET;

      console.log("Using contract/payment address:", contractAddress);

      // Validate contract address
      if (!contractAddress || !contractAddress.startsWith('0x')) {
        throw new Error("Invalid contract address");
      }

      // Validate wallet client
      // Validate signer
      if (!signer) {
        throw new Error("Wallet not connected or signer not available");
      }

      // Pay the squad creation fee using our new implementation
      console.log("Calling paySquadCreationFee...");
      const tx = await paySquadCreationFee(
        signer as any,
        contractAddress
      );

      console.log("Transaction object received:", tx);
      console.log("Transaction object type:", typeof tx);
      console.log("Transaction object keys:", Object.keys(tx));

      // Validate that we received a proper transaction object
      if (!tx || !tx.hash) {
        throw new Error("Transaction failed or invalid response");
      }

      const txHash = tx.hash;
      console.log("Transaction hash:", txHash);

      // Wait for transaction to be mined and get the block number
      let blockNum;
      try {
        const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}` });
        if (receipt.status === 'reverted') {
          throw new Error("Transaction reverted on chain");
        }
        blockNum = Number(receipt.blockNumber);
        setBlockNumber(blockNum);
      } catch (receiptError) {
        console.error("Error waiting for receipt:", receiptError);
        throw new Error("Transaction failed to confirm: " + (receiptError.message || "Unknown error"));
      }

      // Set payment as complete and reset minting state
      console.log("Setting payment as complete...");
      setIsMinted(true);
      setMintTxHash(txHash.toString());
      setPaymentStatus('success');
      setIsMinting(false); // Reset minting state
      console.log("Payment status set to success");

      console.log("Payment processed:", { txHash });
      toast.success("Payment Successful!");

      // Call handlePublish ONLY if we have a confirmed transaction
      if (blockNum) {
        console.log("Scheduling handlePublish...");
        setTimeout(() => {
          console.log("Calling handlePublish with hash:", txHash);
          handlePublish(txHash, blockNum);
        }, 1000);
      }

    } catch (error: any) {
      console.error("Error processing payment:", error);
      setPaymentStatus('failed');
      setIsMinting(false); // Make sure to reset the minting state on error
      toast.error(`Payment failed: ${error.message || "Unknown error"}`);

      // Implement retry mechanism via modal
      setRetryModalOpen(true);
    }
  };

  const handleRetryPayment = () => {
    setRetryModalOpen(false);
    setPaymentStatus('idle');
    setTimeout(() => handleMintNFT(), 1000); // Retry after 1 second
  };

  const handlePublish = async (txHashArg?: string, blockNumberArg?: number) => {
    console.log("handlePublish called with args:", { txHashArg, blockNumberArg });
    const name = localName || `Squad ${new Date().toLocaleDateString()}`;
    setSquadName(name);

    // Generate a team ID if we don't have one
    if (!teamId) {
      const newTeamId = `team_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      setTeamId(newTeamId);
    }

    try {
      // Save to backend
      if (address) {
        await saveToBackend(address);
        console.log("Squad saved to backend");
      }

      // Use args if provided, otherwise fallback to state (for other potential calls)
      const finalTxHash = txHashArg || mintTxHash;
      const finalBlockNumber = blockNumberArg || blockNumber;

      console.log("Publishing with:", { finalTxHash, finalBlockNumber });

      // Publish to backend if we have transaction data
      if (finalTxHash && finalBlockNumber) {
        await publishToBackend(finalTxHash, finalBlockNumber);
        console.log("Squad published to backend (published: true)");
      } else {
        console.warn("Skipping publishToBackend: Missing txHash", { finalTxHash });
      }

      // Calculate squad strength
      const squadStrength = calculateSquadStrength();

      // Save to localStorage for backward compatibility
      const squadData = {
        id: teamId || `squad_${Date.now()}`,
        sport,
        formation,
        positionsList,
        assigned,
        roster,
        squadName: name,
        squadStrength,
        timestamp: new Date().toISOString(),
        votes: 0,
        isMinted: true,
        mintTxHash: mintTxHash,
        tokenId: tokenId
      };

      console.log("Saving squad data:", squadData);

      // Save to localStorage immediately
      localStorage.setItem(squadData.id, JSON.stringify(squadData));

      // Update list of squads
      const existingSquads = JSON.parse(localStorage.getItem('squad_list') || '[]');
      existingSquads.push(squadData.id);
      localStorage.setItem('squad_list', JSON.stringify(existingSquads));

      console.log("Squad published successfully");
      toast.success(`Squad "${name}" published!`);
    } catch (error) {
      console.error("Error publishing squad:", error);
      toast.error(`Failed to publish: ${error.message || "Unknown error"}`);
    }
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
      link.download = `${(squadName || 'squad').replace(/\s+/g, '_')}_squad.png`;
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

  const handleShareToX = async () => {
    if (!pitchRef.current) return;

    try {
      // Capture the pitch as an image
      const canvas = await html2canvas(pitchRef.current, { useCORS: true });
      canvas.toBlob(async (blob) => {
        if (!blob) return;

        // Convert blob to file
        const file = new File([blob], "squad.png", { type: "image/png" });

        // Try to share via Web Share API (if available)
        if (navigator.share) {
          try {
            await navigator.share({
              title: `Check out my ${sport} squad!`,
              text: `I created this ${formation} formation squad on Base Sport Fantasy. What do you think?`,
              files: [file]
            });
          } catch (shareError) {
            // Fallback to Twitter web intent
            handleTwitterShare(file);
          }
        } else {
          // Fallback to Twitter web intent
          handleTwitterShare(file);
        }
      });
    } catch (error) {
      console.error("Error sharing:", error);
      toast.error("Failed to share squad. Please try again.");
    }
  };

  const handleTwitterShare = (file: File) => {
    // Create a temporary URL for the image
    const url = URL.createObjectURL(file);

    // Open Twitter with pre-filled content
    const tweetText = encodeURIComponent(`Check out my ${sport} squad "${localName}"! Created with @BaseSportFantasy #BaseSportFantasy #BuildOnBase`);
    const twitterUrl = `https://twitter.com/intent/tweet?text=${tweetText}&url=${encodeURIComponent(window.location.href)}`;

    // Open in new tab
    window.open(twitterUrl, '_blank');

    // Note: We can't directly attach the image to the tweet without a server
    // In a production app, you would upload the image to a server and get a URL
    toast.success("Opening Twitter/X to share!");
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24 transition-colors duration-300">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-8 animate-slideInLeft">
          <Link href="/create/positions">
            <div className="w-16 h-16 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-2xl mx-auto mb-4 flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.3)]">
              <span className="text-white text-2xl font-black">BSF</span>
            </div>
          </Link>
          <h1 className="text-2xl font-black text-gray-900 dark:text-white mb-1 tracking-tight">Base Sport Fantasy</h1>
          <h2 className="text-xl font-bold text-gray-500 dark:text-gray-400 tracking-tight animate-slideInRight">Review & Publish</h2>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-8">
          <div className="flex-1 h-2 bg-gray-800 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500 w-full animate-width"></div>
          </div>
          <div className="ml-3 text-sm font-bold text-gray-400">Step 4 of 4</div>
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
                value={localName}
                onChange={(e) => {
                  setLocalName(e.target.value);
                  setSquadName(e.target.value);
                }}
                className="w-full bg-gray-100 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-xl font-bold text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all placeholder-gray-500 dark:placeholder-gray-600"
                placeholder="Enter your team name"
              />
            </div>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-xl">⚽</span>
              <span className="text-sm font-bold text-gray-500 dark:text-gray-400 capitalize bg-gray-100 dark:bg-white/5 px-3 py-1 rounded-lg border border-gray-200 dark:border-white/5">{sport}</span>
              <span className="text-sm font-bold text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-white/5 px-3 py-1 rounded-lg border border-gray-200 dark:border-white/5">{formation}</span>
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
        <div
          ref={pitchRef}
          className={`relative w-full h-80 md:h-96 rounded-2xl overflow-hidden ${bgBySport[sport ?? "football"]} border border-white/20 shadow-inner`}
        >
          {fieldLinesBySport[sport ?? "football"]}

          {/* Players on the field */}
          {positionsList.map((position) => {
            const playerId = assigned[position];
            const player = getPlayer(playerId);
            if (!player) return null;

            const coord = coords[position];
            if (!coord) return null;

            return (
              <div
                key={`${position}-${playerId}`}
                className="absolute flex flex-col items-center transform -translate-x-1/2 -translate-y-1/2 hover:scale-110 transition-transform cursor-pointer"
                style={{
                  left: `${coord.left}`,
                  top: `${coord.top}`,
                }}
                title={player.displayName}
              >
                <div className="w-10 h-10 rounded-full border-2 border-white flex items-center justify-center text-xs font-bold text-white bg-black/40 backdrop-blur-sm shadow-lg mb-1">
                  {/* Try to show avatar if available, else initial */}
                  {player.avatar ? (
                    <img src={player.avatar} alt="" className="w-full h-full rounded-full object-cover" />
                  ) : (
                    player.displayName?.charAt(0) || player.username.charAt(0)
                  )}
                </div>
                {/* Player Name Label */}
                <div className="bg-black/50 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold whitespace-nowrap backdrop-blur-md">
                  {player.displayName || player.username}
                </div>
              </div>
            );
          })}
        </div>

        {/* Player List */}
        <div className="mt-8">
          <h3 className="font-bold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-blue-500"></span>
            Selected Players <span className="text-gray-500 text-sm font-normal">({roster.length})</span>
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
            <h4 className="font-bold text-blue-200 text-sm mb-1">Squad Creation Fee</h4>
            <p className="text-xs text-blue-300/80 leading-relaxed">
              A small fee of <span className="text-white font-bold">0.00015 ETH</span> is required to verify and publish your squad on-chain. This ensures integrity on the leaderboard.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          {!isMinted ? (
            <button
              onClick={handleMintNFT}
              disabled={isMinting}
              className={`flex-1 py-4 px-6 rounded-xl font-bold transition-all transform hover:-translate-y-1 ${isMinting
                ? "bg-gray-800 text-gray-500 cursor-not-allowed"
                : "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-[0_0_20px_rgba(37,99,235,0.4)] hover:shadow-[0_0_30px_rgba(37,99,235,0.6)]"
                }`}
            >
              {paymentStatus === 'processing' ? (
                <span className="flex items-center justify-center gap-3">
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  Processing Transaction...
                </span>
              ) : paymentStatus === 'failed' ? (
                "Retry Payment"
              ) : (
                "Pay 0.00015 ETH & Publish"
              )}
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-4 w-full animate-fadeIn">
              <button
                disabled={true}
                className="flex-1 py-4 px-6 bg-green-500/20 border border-green-500/50 text-green-400 rounded-xl font-bold flex items-center justify-center gap-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                Published Successfully
              </button>
              <button
                onClick={() => router.push('/leaderboard')}
                className="flex-1 py-4 px-6 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-xl font-bold hover:shadow-[0_0_20px_rgba(168,85,247,0.4)] transition-all transform hover:-translate-y-1 text-center"
              >
                View on Leaderboard
              </button>
            </div>
          )}

          <div className="flex gap-2">
            <button
              onClick={handleShareToX}
              className="px-6 py-4 bg-black text-white rounded-xl font-bold hover:bg-gray-900 border border-white/10 transition-all flex items-center justify-center gap-2"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
              </svg>
            </button>

            <button
              onClick={() => {
                const link = `${window.location.origin}/leaderboard`;
                navigator.clipboard.writeText(link);
                toast.success("Link copied!");
              }}
              className="px-6 py-4 bg-white/5 text-white rounded-xl font-bold hover:bg-white/10 border border-white/10 transition-all"
              title="Copy Link"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </button>

            <button
              onClick={handleDownloadImage}
              className="px-6 py-4 bg-gray-100 dark:bg-white/5 text-gray-900 dark:text-white rounded-xl font-bold hover:bg-gray-200 dark:hover:bg-white/10 border border-gray-200 dark:border-white/10 transition-all flex items-center justify-center"
              title="Download Image"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </button>
          </div>
        </div>

        {isMinted && mintTxHash && (
          <div className="mt-6 p-4 bg-green-500/10 border border-green-500/20 rounded-xl animate-fadeIn">
            <div className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-green-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3 text-green-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="text-sm break-all">
                <span className="font-bold text-green-400 block mb-1">Transaction Confirmed</span>
                <span className="text-green-500/80 text-xs font-mono">{mintTxHash}</span>
              </div>
            </div>
          </div>
        )}

      </div>

      <ConfirmationModal
        isOpen={retryModalOpen}
        onClose={() => setRetryModalOpen(false)}
        onConfirm={handleRetryPayment}
        title="Payment Failed"
        message="The transaction could not be completed. Would you like to try again?"
        confirmText="Retry Payment"
        cancelText="Cancel"
        icon="⚠️"
      />

      {/* Hidden Capture Container for Dope Images */}
      {/* Increased size for better resolution and added premium styling */}
      <div className="fixed top-0 left-0 -z-50 opacity-0 pointer-events-none">
        <div
          ref={captureRef}
          className="w-[1080px] h-[1350px] relative bg-[#0a0b1e] text-white overflow-hidden"
          style={{
            background: 'radial-gradient(circle at 50% 0%, #2a2d4a 0%, #0a0b1e 60%)'
          }}
        >
          {/* Background Elements */}
          <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 brightness-100 contrast-150 mix-blend-overlay"></div>
          <div className="absolute top-0 right-0 w-[800px] h-[800px] bg-blue-600/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2"></div>
          <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-purple-600/20 rounded-full blur-[100px] translate-y-1/2 -translate-x-1/4"></div>

          {/* Card Border/Frame */}
          <div className="absolute inset-8 rounded-[40px] border border-white/10 shadow-2xl backdrop-blur-sm overflow-hidden flex flex-col">

            {/* Header Area */}
            <div className="relative z-10 p-12 flex items-start justify-between">
              <div className="flex items-center gap-6">
                {/* Logo */}
                <div className="w-24 h-24 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-3xl flex items-center justify-center shadow-lg shadow-blue-500/30 border border-white/10">
                  <span className="text-4xl font-black tracking-tighter">BSF</span>
                </div>

                {/* Team Info */}
                <div>
                  <h1 className="text-6xl font-black tracking-tight text-white mb-2 drop-shadow-lg">
                    {localName || "My Squad"}
                  </h1>
                  <div className="flex items-center gap-4">
                    <span className="px-4 py-1.5 rounded-full bg-white/10 border border-white/10 text-lg font-bold uppercase tracking-widest text-blue-200">
                      {sport}
                    </span>
                    <span className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_10px_#3b82f6]"></span>
                    <span className="px-4 py-1.5 rounded-full bg-white/10 border border-white/10 text-lg font-bold uppercase tracking-widest text-purple-200">
                      {formation}
                    </span>
                  </div>
                </div>
              </div>

              {/* Rating Card */}
              <div className="bg-white/5 border border-white/10 backdrop-blur-md rounded-2xl p-6 text-center min-w-[140px] shadow-xl">
                <div className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-1">Rating</div>
                <div className="text-6xl font-black text-transparent bg-clip-text bg-gradient-to-br from-blue-400 to-purple-400 drop-shadow-sm">
                  {calculateSquadStrength()}
                </div>
              </div>
            </div>

            {/* Pitch Container */}
            <div className="relative flex-1 mx-12 mb-12 rounded-[40px] border-4 border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.5)] overflow-hidden">
              {/* Pitch Background - Dynamic per sport but nicer */}
              <div className={`absolute inset-0 ${bgBySport[sport ?? "football"]} opacity-80 mix-blend-multiply`}></div>
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/20 to-black/60"></div>

              {/* Field Lines (Scale up lines slightly for the larger capture) */}
              <div className="absolute inset-0 opacity-70 [&>div]:border-white/40">
                {fieldLinesBySport[sport ?? "football"]}
              </div>

              {/* Players Layer */}
              <div className="absolute inset-0">
                {positionsList.map((position) => {
                  const playerId = assigned[position];
                  const player = getPlayer(playerId);

                  if (!player && !assigned) return null; // Handle unassigned if needed, but usually we assign first

                  const coord = coords[position];
                  if (!coord) return null;

                  return (
                    <div
                      key={`capture-${position}-${playerId || 'empty'}`}
                      className="absolute flex flex-col items-center transform -translate-x-1/2 -translate-y-1/2"
                      // Adjust coordinates to fit the new larger aspect ratio if needed, or rely on %
                      style={{
                        left: `${coord.left}`,
                        top: `${coord.top}`,
                      }}
                    >
                      {/* Player Avatar Card */}
                      {player ? (
                        <div className="relative group">
                          {/* Glowing Ring */}
                          <div className="absolute -inset-1 bg-gradient-to-b from-blue-400 to-purple-500 rounded-full opacity-70 blur-md group-hover:opacity-100 transition-opacity"></div>

                          {/* Avatar Circle */}
                          <div className="relative w-24 h-24 rounded-full border-4 border-white/20 bg-[#13152A] overflow-hidden shadow-2xl">
                            {player.avatar ? (
                              <img src={player.avatar} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-800 to-gray-900 text-3xl font-bold">
                                {player.displayName?.charAt(0) || player.username.charAt(0)}
                              </div>
                            )}
                          </div>

                          {/* Name Plate */}
                          <div className="absolute -bottom-4 left-1/2 transform -translate-x-1/2">
                            <div className="bg-black/80 backdrop-blur-xl border border-white/10 px-6 py-2 rounded-xl shadow-xl flex flex-col items-center min-w-[120px]">
                              <span className="text-white text-lg font-bold whitespace-nowrap leading-none mb-0.5">
                                {player.displayName || player.username}
                              </span>
                              <span className="text-[10px] text-blue-300 font-bold uppercase tracking-wider leading-none">
                                {position}
                              </span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        // Empty Slot Visual (if any)
                        <div className="w-8 h-8 rounded-full bg-white/10 border border-white/10"></div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className="px-12 pb-10 flex items-center justify-between relative z-10">
              <div className="flex items-center gap-4">
                <div className="px-5 py-2 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md">
                  <span className="text-sm font-bold text-gray-300 uppercase tracking-widest">Base Sport Fantasy</span>
                </div>
                <div className="px-5 py-2 rounded-xl bg-blue-500/20 border border-blue-500/30 backdrop-blur-md">
                  <span className="text-sm font-bold text-blue-300 uppercase tracking-widest">#BuildOnBase</span>
                </div>
              </div>

              <div className="text-right">
                <div className="text-gray-400 font-mono text-sm tracking-wider">basesportfantasy.xyz</div>
              </div>
            </div>

          </div>
        </div>
      </div>

    </main >
  );
}