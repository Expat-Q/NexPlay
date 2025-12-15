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

export default function ReviewPage() {
  const router = useRouter();
  const { isConnected, address } = useAccount();
  const { chain } = useNetwork();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();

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
  const [paymentStatus, setPaymentStatus] = useState<'idle' | 'processing' | 'success' | 'failed'>('idle');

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
      alert("Please connect your wallet first!");
      return;
    }

    if (isMinting) return;

    console.log("Starting payment process...");
    setIsMinting(true);
    setPaymentStatus('processing');
    console.log("Payment status set to processing");

    try {
      // Get contract address from environment
      const contractAddress = process.env.NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA ||
        process.env.NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_BASE ||
        "0x23F16811d44c1fc9867D6B3752930BEff308c19F"; // Fallback to provided wallet address

      console.log("Using contract/payment address:", contractAddress);

      // Validate contract address
      if (!contractAddress || !contractAddress.startsWith('0x')) {
        throw new Error("Invalid contract address");
      }

      // Validate wallet client
      console.log("Wallet client:", walletClient);
      if (!walletClient) {
        throw new Error("Wallet not connected or wallet client not available");
      }

      // Pay the squad creation fee using our new implementation
      console.log("Calling paySquadCreationFee...");
      const tx = await paySquadCreationFee(
        walletClient as any, // Type assertion to bypass typing issues
        contractAddress
      );

      console.log("Transaction object received:", tx);
      console.log("Transaction object type:", typeof tx);
      console.log("Transaction object keys:", Object.keys(tx));

      // Validate that we received a proper transaction object
      if (!tx) {
        throw new Error("Failed to process payment: No transaction object returned");
      }

      // Check if tx has a hash property
      if (!('hash' in tx) || !tx.hash) {
        console.log("Transaction object structure:", Object.keys(tx));
        throw new Error("Failed to process payment: Transaction object doesn't have a valid hash property");
      }

      const txHash = tx.hash;
      console.log("Transaction hash:", txHash);

      // Additional validation
      if (typeof txHash !== 'string' || txHash.length === 0) {
        console.error("Invalid transaction hash:", txHash);
        throw new Error("Failed to process payment: Invalid transaction hash returned");
      }

      // Wait for transaction to be mined and get the block number
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash as `0x${string}` });
      const blockNum = Number(receipt.blockNumber);
      setBlockNumber(blockNum);

      // Set payment as complete and reset minting state
      console.log("Setting payment as complete...");
      setIsMinted(true);
      setMintTxHash(txHash.toString());
      setPaymentStatus('success');
      setIsMinting(false); // Reset minting state
      console.log("Payment status set to success");

      console.log("Payment processed:", { txHash });
      alert(`Payment Successful!\nTransaction Hash: ${txHash}`);

      // Call handlePublish after a short delay to ensure state updates are processed
      console.log("Scheduling handlePublish...");
      setTimeout(() => {
        console.log("Calling handlePublish with hash:", txHash);
        handlePublish(txHash, blockNum);
      }, 1000);

    } catch (error: any) {
      console.error("Error processing payment:", error);
      setPaymentStatus('failed');
      setIsMinting(false); // Make sure to reset the minting state on error
      alert(`Failed to process payment: ${error.message || "Unknown error"}`);

      // Implement retry mechanism
      const retry = window.confirm("Payment failed. Would you like to retry?");
      if (retry) {
        setPaymentStatus('idle');
        setTimeout(() => handleMintNFT(), 1000); // Retry after 1 second
      }
    }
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
      alert(`Squad "${name}" published and saved to backend!`);
    } catch (error) {
      console.error("Error publishing squad:", error);
      alert(`Failed to publish squad: ${error.message || "Unknown error"}`);
    }
  };

  const handleShareToX = async () => {
    if (!pitchRef.current) return;

    try {
      // Capture the pitch as an image
      const canvas = await html2canvas(pitchRef.current);
      canvas.toBlob(async (blob) => {
        if (!blob) return;

        // Convert blob to file
        const file = new File([blob], "squad.png", { type: "image/png" });

        // Try to share via Web Share API (if available)
        if (navigator.share) {
          try {
            await navigator.share({
              title: `Check out my ${sport} squad!`,
              text: `I created this ${formation} formation squad on Base Squad. What do you think?`,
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
      alert("Failed to share squad. Please try again.");
    }
  };

  const handleTwitterShare = (file: File) => {
    // Create a temporary URL for the image
    const url = URL.createObjectURL(file);

    // Open Twitter with pre-filled content
    const tweetText = encodeURIComponent(`Check out my ${sport} squad! Created with @BaseSquadApp`);
    const twitterUrl = `https://twitter.com/intent/tweet?text=${tweetText}&url=${encodeURIComponent(window.location.href)}`;

    // Open in new tab
    window.open(twitterUrl, '_blank');

    // Note: We can't directly attach the image to the tweet without a server
    // In a production app, you would upload the image to a server and get a URL
    alert("Opening Twitter to share your squad! Note: Image attachment requires server-side implementation.");
  };

  return (
    <main className="min-h-screen p-6 bg-gradient-to-br from-blue-50 to-indigo-100 animate-fadeIn">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center gap-3 mb-6 animate-slideInLeft">
          <Link href="/create/positions">
            <span className="text-2xl text-gray-700 hover:text-gray-900 transition-colors duration-200">←</span>
          </Link>
          <h1 className="text-2xl font-extrabold text-gray-900 animate-slideInRight">Review & Publish</h1>
        </div>

        {/* Progress Indicator */}
        <div className="flex items-center mb-6">
          <div className="flex-1 h-2 bg-gray-200 rounded-full">
            <div className="h-2 bg-coinbase-blue rounded-full w-full"></div>
          </div>
          <div className="ml-2 text-sm font-medium text-gray-600">Step 4 of 4</div>
        </div>

        {/* Squad Info Card */}
        <div className="glass rounded-2xl p-6 border border-white/30 shadow-lg backdrop-blur-lg mb-6 animate-fadeInUp">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h2 className="text-xl font-bold text-gray-900">{localName || "Untitled Squad"}</h2>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-lg">⚽</span>
                <span className="text-sm text-gray-600 capitalize">{sport}</span>
                <span className="text-sm text-gray-600">•</span>
                <span className="text-sm text-gray-600">{formation}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-gray-500">
                {new Date().toLocaleDateString()}
              </div>
              <div className="text-sm font-bold text-coinbase-blue">
                Strength: {calculateSquadStrength()}
              </div>
            </div>
          </div>

          {/* Pitch Visualization */}
          <div
            ref={pitchRef}
            className={`relative w-full h-64 rounded-xl overflow-hidden ${bgBySport[sport ?? "football"]} border-2 border-white/20`}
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
                  className="absolute w-8 h-8 rounded-full border-2 border-white flex items-center justify-center text-xs font-bold text-white bg-black/30 backdrop-blur-sm transform -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${coord.left}`,
                    top: `${coord.top}`,
                  }}
                >
                  {player.displayName?.charAt(0) || player.username.charAt(0)}
                </div>
              );
            })}
          </div>

          {/* Player List */}
          <div className="mt-4">
            <h3 className="font-bold text-gray-900 mb-2">Players ({roster.length})</h3>
            <div className="flex flex-wrap gap-2">
              {roster.map((player) => (
                <div key={player.id} className="flex items-center gap-2 px-3 py-1 bg-white/50 rounded-full text-sm">
                  <div className="w-10 h-10 rounded-full overflow-hidden">
                    <img src={player.avatar} className="w-full h-full object-cover" alt={player.username} />
                  </div>
                  <span className="font-medium">{player.displayName || player.username}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="glass rounded-2xl p-6 border border-white/30 shadow-lg backdrop-blur-lg animate-fadeInUp delay-100">
          <div className="flex flex-col sm:flex-row gap-4">
            {!isMinted ? (
              <button
                onClick={handleMintNFT}
                disabled={isMinting}
                className={`flex-1 py-3 px-6 rounded-xl font-bold transition-all ${isMinting
                  ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                  : "bg-coinbase-blue text-white hover:bg-coinbase-blue-dark shadow-lg hover:shadow-xl"
                  }`}
              >
                {paymentStatus === 'processing' ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Processing Payment...
                  </span>
                ) : paymentStatus === 'failed' ? (
                  "Retry Payment"
                ) : (
                  "Pay 0.00015 ETH to Create Squad"
                )}
              </button>
            ) : (
              <div className="flex flex-col sm:flex-row gap-4 w-full">
                <button
                  disabled={true}
                  className="flex-1 py-3 px-6 bg-green-500 text-white rounded-xl font-bold shadow-lg transition-all"
                >
                  <span className="flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    Payment Successful!
                  </span>
                </button>
                <button
                  onClick={() => router.push('/leaderboard')}
                  className="flex-1 py-3 px-6 bg-purple-500 text-white rounded-xl font-bold hover:bg-purple-600 shadow-lg hover:shadow-xl transition-all"
                >
                  View on Leaderboard
                </button>
              </div>
            )}

            <button
              onClick={handleShareToX}
              className="py-3 px-6 bg-black text-white rounded-xl font-bold hover:bg-gray-800 shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
              Share
            </button>
          </div>

          {isMinted && mintTxHash && (
            <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-green-500 mr-2" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
                <span className="text-sm text-green-700">
                  Squad creation payment successful! Transaction hash: {mintTxHash}
                </span>
              </div>
            </div>
          )}

          {/* Info Box */}
          <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-500 mr-2 flex-shrink-0" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
              </svg>
              <div className="text-sm text-blue-700">
                <p className="font-medium">Squad Creation Process</p>
                <p className="mt-1">
                  Pay 0.00015 ETH to create your squad. Once the payment is confirmed, you can publish your squad to the leaderboard.
                  Your squad will be stored locally in your browser and can be shared with others.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}