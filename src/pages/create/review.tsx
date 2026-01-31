
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState, useRef } from "react";
import { useSquadStore, SportKey } from "@/store/squadStore";
// import html2canvas from "html2canvas"; // Lazy loaded
import PitchView from "@/components/squad/PitchView";
import { useAccount, usePublicClient, useNetwork } from "wagmi";
import {
  SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA,
  SQUAD_NFT_CONTRACT_ADDRESS_MAINNET,
  USDC_ADDRESS_SEPOLIA,
  USDC_ADDRESS_MAINNET,
  NETWORK_CHAIN_ID,
} from "@/lib/env";
import { payDirectUSDC, createSquadOnChain } from "@/contracts/squadNFT"; // Assuming this is flexible enough
import { parseEther } from "ethers";
import { useEthersSigner } from "@/lib/ethers-adapter";
import { registerForLeague } from "@/lib/leagueApi";
import ConfirmationModal from "@/components/ui/ConfirmationModal";
import { toast } from "react-hot-toast";
import { RadioGroup } from "@headlessui/react";
import { CheckCircleIcon } from "@heroicons/react/20/solid";

export default function ReviewPage() {
  const router = useRouter();
  const { isConnected, address } = useAccount();
  const signer = useEthersSigner();

  // Store
  const sport = useSquadStore((s) => s.sport);
  const formation = useSquadStore((s) => s.formation);
  const positionsList = useSquadStore((s) => s.positionsList);
  const assignedBySport = useSquadStore((s) => s.assignedBySport);
  const rosters = useSquadStore((s) => s.rosters);
  const influencers = useSquadStore((s) => s.influencers);
  const squadName = useSquadStore((s) => s.squadName);
  const setSquadName = useSquadStore((s) => s.setSquadName);


  const currentSport = sport;

  // Derived State
  const roster = (currentSport && rosters[currentSport]) || [];
  const assigned = (currentSport && assignedBySport[currentSport]) || {};
  const currentInfluencers = (currentSport && influencers[currentSport]) || [];

  const [localName, setLocalName] = useState(squadName ?? "");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isRegistered, setIsRegistered] = useState(false); // Success state
  const [txHash, setTxHash] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'ETH' | 'USDC'>('ETH');
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const captureRef = useRef<HTMLDivElement>(null);

  // Fee Calculation
  // Base Fee: $1.00
  // Influencers: Sum of prices
  const baseFee = 1.00;
  const influencerFee = currentInfluencers.reduce((acc, i) => acc + i.price, 0);
  const totalFeeUSD = baseFee + influencerFee;
  // ETH Approximation (1 ETH = $2500 for demo logic, realistically use proper oracle or fixed native fee)
  // For demo/simplicity, let's say $1 = 0.0004 ETH
  const totalFeeETH = (totalFeeUSD * 0.0004).toFixed(5);

  const [seasonStatus, setSeasonStatus] = useState<any>(null); // NEW

  useEffect(() => {
    import('@/lib/leagueApi').then(({ getLeagueStatus }) => {
      if (address) {
        getLeagueStatus(address).then(setSeasonStatus);
      }
    });
  }, [address]);

  const calculateSquadStrength = () => {
    if (!roster || !assigned) return 0;
    const assignedPlayers = roster.filter(p => Object.values(assigned).includes(String(p.id)));
    if (assignedPlayers.length === 0) return 0;

    // 1. Base Strength (Average Player Rating)
    const totalPlayerScore = assignedPlayers.reduce((sum, p) => sum + (p.score || 0), 0);
    const baseStrength = Math.round(totalPlayerScore / assignedPlayers.length);

    // 2. Influencer Boost (Sum of %)
    const totalBoostPercent = currentInfluencers.reduce((acc, i) => acc + (i.boost || 0), 0);

    // 3. Final Strength
    // e.g. Base 80 + 10% Boost = 88.
    const boostedStrength = Math.round(baseStrength * (1 + (totalBoostPercent / 100)));

    return { baseStrength, totalBoostPercent, boostedStrength };
  };

  const { baseStrength, totalBoostPercent, boostedStrength } = calculateSquadStrength() || { baseStrength: 0, totalBoostPercent: 0, boostedStrength: 0 };

  const handlePaymentAndRegister = async () => {
    if (!isConnected || !address || !signer) {
      toast.error("Please connect wallet");
      return;
    }

    if (!localName.trim()) {
      toast.error("Please name your squad");
      return;
    }

    setIsProcessing(true);
    let hash = "";

    try {
      const recipient = NETWORK_CHAIN_ID === 84532 ? SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA : SQUAD_NFT_CONTRACT_ADDRESS_MAINNET;

      // 1. Payment
      if (paymentMethod === 'ETH') {
        const influencerCostETH = (influencerFee * 0.0004).toFixed(5); // Calculate just the influencer part
        // Call Smart Contract
        const { hash: txHash } = await createSquadOnChain(
          signer,
          1, // Season ID (Hardcoded to 1 for now, or fetch from seasonStatus)
          influencerCostETH
        );
        hash = txHash;

        // Wait for transaction to be mined (provider.waitForTransaction is better but tx.wait() in helper does it? No, helper returns hash. We need to wait here if helper doesn't.)
        // valid way to wait with wagmi/ethers v6:
        const provider = signer.provider;
        if (provider) {
          await provider.waitForTransaction(hash);
        }

      } else {
        const usdcAddress = NETWORK_CHAIN_ID === 84532 ? USDC_ADDRESS_SEPOLIA : USDC_ADDRESS_MAINNET;
        const tx = await payDirectUSDC(
          signer as any,
          recipient,
          usdcAddress,
          totalFeeUSD.toString()
        );
        hash = tx.hash;
        // payDirectUSDC usually returns tx response, we need to wait
        await (tx as any).wait();
      }

      toast.success("Payment Received! Registering...");
      setTxHash(hash);

      // 2. Register with Backend
      // "lineup" expected format: { GK: id, ... }
      // "players" expected format: Array of player objects. 
      // Note: registerForLeague validates roster size.

      await registerForLeague({
        wallet: address,
        sport: currentSport as string,
        team_name: localName,
        players: roster,
        influencers: currentInfluencers,
        tx_hash: hash,
        formation: formation || "",
        lineup: assigned,
        totalRating: boostedStrength,
        influencerBoost: totalBoostPercent
      });

      setIsRegistered(true);
      toast.success("Squad Registered for League!");

      // Save locally for fallback/cache
      setSquadName(localName);

    } catch (e: any) {
      console.error("Registration failed", e);
      toast.error(`Failed: ${e.message || "Unknown error"}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Share handler
  const handleShareToX = () => {
    const tweetText = encodeURIComponent(`Just registered my ${currentSport} squad "${localName}" for the League! 🏆\n\nSquad Strength: ${boostedStrength}\n\nJoin the league on @BaseSportFantasy #BaseSportFantasy #BuildOnBase`);
    window.open(`https://twitter.com/intent/tweet?text=${tweetText}`, '_blank');
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 animate-fadeIn pb-24 transition-colors duration-300">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Link href="/create/positions">
            <div className="w-10 h-10 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center hover:bg-gray-200 dark:hover:bg-white/10 transition-all cursor-pointer">
              <span className="text-xl text-gray-900 dark:text-white">←</span>
            </div>
          </Link>
          <div className="h-10 w-px bg-gray-300 dark:bg-white/10 mx-2"></div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">Review & Register</h2>
        </div>

        {/* Squad Info Card */}
        <div className="bg-white dark:bg-[#13152A] rounded-3xl p-6 md:p-8 border border-gray-200 dark:border-white/10 shadow-xl mb-8">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-8">
            <div className="flex-1 w-full">
              <label className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 block">Team Name</label>
              <input
                value={localName}
                onChange={(e) => setLocalName(e.target.value)}
                placeholder="Name your team..."
                className="w-full bg-gray-100 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-2xl font-black text-gray-900 dark:text-white focus:outline-none focus:border-blue-500 transition-all"
              />
            </div>
            <div className="flex flex-col items-end">
              <div className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-1">Squad Strength</div>
              <div className="flex items-center gap-2">
                {totalBoostPercent > 0 && <span className="text-xs font-bold text-green-500 bg-green-500/10 px-2 py-1 rounded">+{totalBoostPercent}% Boost</span>}
                <div className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">
                  {boostedStrength}
                </div>
              </div>
              <div className="text-[10px] text-gray-400">Base: {baseStrength}</div>
            </div>
          </div>

          {/* Pitch Preview */}
          <div className="rounded-2xl overflow-hidden shadow-inner border border-gray-200 dark:border-white/5 bg-black/5">
            <PitchView
              sport={currentSport || 'football'}
              formation={formation || '4-4-2'}
              assigned={assigned}
              roster={roster}
              onPositionClick={() => { }}
            />
          </div>
        </div>

        {/* Action / Payment Section */}
        <div className="bg-white dark:bg-[#13152A] rounded-3xl p-6 md:p-8 border border-gray-200 dark:border-white/10 shadow-xl">
          <h3 className="font-bold text-xl mb-6">Registration Fees</h3>

          <div className="space-y-3 mb-8">
            <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
              <span>Base League Fee</span>
              <span className="font-mono">${baseFee.toFixed(2)}</span>
            </div>
            {influencerFee > 0 && (
              <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                <span>Influencer Boosts ({currentInfluencers.length})</span>
                <span className="font-mono">${influencerFee.toFixed(2)}</span>
              </div>
            )}
            <div className="h-px bg-gray-200 dark:bg-white/10 my-2"></div>
            <div className="flex justify-between items-center text-xl font-black text-gray-900 dark:text-white">
              <span>Total</span>
              <span>${totalFeeUSD.toFixed(2)} <span className="text-sm font-normal text-gray-500">({totalFeeETH} ETH)</span></span>
            </div>
          </div>

          {!isRegistered ? (
            <>
              {seasonStatus && seasonStatus.registrationOpen === false ? (
                <button
                  disabled
                  className="w-full py-4 rounded-xl font-black text-lg bg-red-500/10 text-red-500 border border-red-500/20 cursor-not-allowed"
                >
                  ⛔ Registration Closed ({seasonStatus.phase})
                </button>
              ) : (
                <button
                  onClick={() => setIsPaymentModalOpen(true)}
                  disabled={isProcessing}
                  className={`w-full py-4 rounded-xl font-black text-lg shadow-lg transition-all transform hover:scale-[1.01]
                            ${isProcessing
                      ? 'bg-gray-600 cursor-not-allowed opacity-70'
                      : 'bg-gradient-to-r from-blue-600 to-purple-600 text-white shadow-blue-500/30'
                    }
                        `}
                >
                  {isProcessing ? "Processing..." : "Pay & Register Squad"}
                </button>
              )}
            </>
          ) : (
            <div className="flex flex-col sm:flex-row gap-4">
              <button disabled className="flex-1 py-4 bg-green-500/20 text-green-500 rounded-xl font-bold flex items-center justify-center gap-2">
                <CheckCircleIcon className="w-6 h-6" /> Registered
              </button>
              <button
                onClick={() => router.push('/leaderboard')}
                className="flex-1 py-4 bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white rounded-xl font-bold hover:bg-gray-200 dark:hover:bg-white/20 transition-all"
              >
                View Leaderboard
              </button>
              <button
                onClick={handleShareToX}
                className="px-6 py-4 bg-black text-white rounded-xl font-bold hover:bg-gray-900 transition-all"
              >
                Share on X
              </button>
            </div>
          )}
        </div>
      </div>

      <ConfirmationModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        onConfirm={() => {
          setIsPaymentModalOpen(false);
          handlePaymentAndRegister();
        }}
        title="Confirm Payment"
        message={`Total: $${totalFeeUSD.toFixed(2)}`}
        confirmText="Confirm Pay"
      >
        <div className="mt-4">
          <RadioGroup value={paymentMethod} onChange={setPaymentMethod}>
            <RadioGroup.Label className="sr-only">Payment Method</RadioGroup.Label>
            <div className="grid grid-cols-2 gap-4">
              {['ETH', 'USDC'].map((method) => (
                <RadioGroup.Option
                  key={method}
                  value={method}
                  className={({ active, checked }) =>
                    `${active ? 'ring-2 ring-white ring-opacity-60 ring-offset-2 ring-offset-sky-300' : ''}
                  ${checked ? 'bg-blue-600 bg-opacity-75 text-white' : 'bg-white bg-opacity-10 text-gray-800 dark:text-gray-200 border border-gray-200 dark:border-white/10'}
                  relative flex cursor-pointer rounded-lg px-5 py-4 shadow-md focus:outline-none`
                  }
                >
                  {({ active, checked }) => (
                    <>
                      <div className="flex w-full items-center justify-between">
                        <div className="flex items-center">
                          <div className="text-sm">
                            <RadioGroup.Label as="p" className={`font-medium`}>
                              {method}
                            </RadioGroup.Label>
                            <RadioGroup.Description as="span" className={`inline ${checked ? 'text-sky-100' : 'text-gray-500'}`}>
                              <span>{method === 'ETH' ? `${totalFeeETH} ETH` : `$${totalFeeUSD.toFixed(2)}`}</span>
                            </RadioGroup.Description>
                          </div>
                        </div>
                        {checked && <div className="shrink-0 text-white"><CheckCircleIcon className="h-6 w-6" /></div>}
                      </div>
                    </>
                  )}
                </RadioGroup.Option>
              ))}
            </div>
          </RadioGroup>
        </div>
      </ConfirmationModal>
    </main>
  );
}