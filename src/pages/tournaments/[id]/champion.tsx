import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import { 
  Trophy, 
  Sparkles, 
  Zap, 
  Share2, 
  Home, 
  ArrowLeft, 
  Check, 
  Crown,
  Gift,
  Loader2,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { useUser } from '@privy-io/react-auth';
import { useAccount, useSendTransaction, usePublicClient } from 'wagmi';
import { encodeFunctionData } from 'viem';
import { resolveAppUsername, resolveEffectiveWalletAddress } from '@/utils/user';
import { api } from '@/lib/api';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { formatPrizeBadge } from '@/lib/tournamentUtils';
import { getAuthToken } from '@/lib/authToken';

const ESCROW_CONTRACT_ADDRESS =
  process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS ||
  '0x4A591bD5f4bf04f68B84475189Efe4753aC67962';

const ESCROW_ABI = [
  {
    inputs: [],
    name: 'withdrawPendingPrizeETH',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: '_tokenAddress', type: 'address' }],
    name: 'withdrawPendingPrizeERC20',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ name: '', type: 'address' }],
    name: 'pendingWithdrawalsETH',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [
      { name: '', type: 'address' },
      { name: '', type: 'address' },
    ],
    name: 'pendingWithdrawalsERC20',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

export default function TournamentChampionPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';
  const { isLush } = useTheme();

  const { user } = useUser();
  const { address } = useAccount();
  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser: user });
  const publicClient = usePublicClient();
  const { sendTransactionAsync } = useSendTransaction();

  const [mounted, setMounted] = useState(false);
  const [tournament, setTournament] = useState<any>(null);
  const [hasClaimed, setHasClaimed] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [claimTxHash, setClaimTxHash] = useState<string | null>(null);
  const [hasCopied, setHasCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (!tournamentId) return;
    fetch(`/api/tournaments/${tournamentId}`)
      .then(r => r.json())
      .then(data => {
        if (data.tournament) {
          setTournament(data.tournament);
          if (data.tournament.claimed || data.tournament.isClaimed || data.tournament.claimedAt) {
            setHasClaimed(true);
          }
          if (data.tournament.onchainSettlementTxHash || data.tournament.claimTxHash) {
            setClaimTxHash(data.tournament.onchainSettlementTxHash || data.tournament.claimTxHash);
          }
        }
      })
      .catch(console.warn);
  }, [tournamentId]);

  const tournamentTitle = tournament?.name || tournament?.title || 'Tournament Championship';
  const championWinner = tournament?.champion || tournament?.winner || tournament?.winner_username || 'Champion';
  const championUsername = typeof championWinner === 'object' ? (championWinner.username || championWinner.name || 'Champion') : String(championWinner);
  const championAddress = (tournament?.winner_wallet || tournament?.championId || (typeof championWinner === 'object' ? championWinner.userId : '') || '').toLowerCase();

  const isYou = Boolean(
    effectiveAddress && (
      (championAddress && championAddress === effectiveAddress.toLowerCase()) ||
      (typeof window !== 'undefined' && (
        resolveAppUsername({ liveUser: null, privyUser: user, address })?.toLowerCase() === championUsername.toLowerCase()
      ))
    )
  );

  const cleanPrize = formatPrizeBadge(tournament?.prizePool || '100 USDC');
  const championReward = cleanPrize;

  const handleClaim = async () => {
    if (!isYou) {
      toast.error('Only the crowned champion can claim this prize.');
      return;
    }
    if (hasClaimed) {
      toast.success('Prize already claimed!');
      return;
    }

    setIsClaiming(true);
    let onchainClaimTx: string | undefined = undefined;

    try {
      // 1. Check and initiate onchain prize pull-payment withdrawal if pending in escrow contract
      if (publicClient && effectiveAddress && sendTransactionAsync) {
        try {
          // Check pending ETH
          const pendingEth = (await publicClient.readContract({
            address: ESCROW_CONTRACT_ADDRESS as `0x${string}`,
            abi: ESCROW_ABI,
            functionName: 'pendingWithdrawalsETH',
            args: [effectiveAddress as `0x${string}`],
          })) as bigint;

          if (pendingEth > BigInt(0)) {
            toast.loading('Claiming pending ETH prize from escrow vault...', { id: 'claim-flow' });
            const data = encodeFunctionData({
              abi: ESCROW_ABI,
              functionName: 'withdrawPendingPrizeETH',
            });
            const tx = await sendTransactionAsync({
              to: ESCROW_CONTRACT_ADDRESS as `0x${string}`,
              data,
            } as any);
            const hash = typeof tx === 'string' ? tx : tx?.hash;
            if (hash) {
              await publicClient.waitForTransactionReceipt({ hash });
              onchainClaimTx = hash;
            }
          }

          // Check pending ERC20 if token address exists
          const tokenAddress = tournament?.tokenAddress || tournament?.contractAddress;
          if (tokenAddress && tokenAddress.startsWith('0x') && tokenAddress !== '0x0000000000000000000000000000000000000000') {
            const pendingErc20 = (await publicClient.readContract({
              address: ESCROW_CONTRACT_ADDRESS as `0x${string}`,
              abi: ESCROW_ABI,
              functionName: 'pendingWithdrawalsERC20',
              args: [tokenAddress as `0x${string}`, effectiveAddress as `0x${string}`],
            })) as bigint;

            if (pendingErc20 > BigInt(0)) {
              toast.loading('Claiming pending token prize from escrow vault...', { id: 'claim-flow' });
              const data = encodeFunctionData({
                abi: ESCROW_ABI,
                functionName: 'withdrawPendingPrizeERC20',
                args: [tokenAddress as `0x${string}`],
              });
              const tx = await sendTransactionAsync({
                to: ESCROW_CONTRACT_ADDRESS as `0x${string}`,
                data,
              } as any);
              const hash = typeof tx === 'string' ? tx : tx?.hash;
              if (hash) {
                await publicClient.waitForTransactionReceipt({ hash });
                onchainClaimTx = hash;
              }
            }
          }
        } catch (onchainErr: any) {
          console.warn('[Onchain Claim Info]: Direct wallet claim fallback:', onchainErr);
        }
      }

      // 2. Record Claim in Backend API
      const token = getAuthToken();
      const res = await fetch(`/api/tournaments/${tournamentId}/claim`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          tournamentId,
          walletAddress: effectiveAddress,
          txHash: onchainClaimTx || tournament?.onchainSettlementTxHash,
          token: token || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok && !data.success) {
        throw new Error(data.error || 'Failed to register prize claim');
      }

      setHasClaimed(true);
      const settledTx = onchainClaimTx || data.txHash || tournament?.onchainSettlementTxHash;
      if (settledTx) setClaimTxHash(settledTx);
      toast.success(`${championReward} & +1,500 $NEX successfully claimed!`, { id: 'claim-flow' });
    } catch (err: any) {
      console.error('Claim error:', err);
      toast.error(err?.message || 'Failed to process prize claim', { id: 'claim-flow' });
    } finally {
      setIsClaiming(false);
    }
  };

  const handleShare = () => {
    const text = `🏆 @${championUsername} is the CHAMPION of ${tournamentTitle} on NexPlay! Won ${championReward} & +1,500 $NEX! 🚀`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setHasCopied(true);
      toast.success("Victory link copied to clipboard!");
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  const activeTxHash = claimTxHash || tournament?.onchainSettlementTxHash || tournament?.escrowTxHash;

  return (
    <div className={`min-h-screen w-full flex flex-col justify-between p-4 md:p-8 select-none overflow-x-hidden font-sans transition-colors duration-300 ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>{tournamentTitle} | Champion Victory Podium</title>
      </Head>

      <div className="w-full max-w-xl mx-auto flex flex-col justify-between flex-1 space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between pt-2">
          <button
            onClick={() => router.push(`/tournaments/${tournamentId || ''}/bracket`)}
            className={`p-2.5 rounded-2xl border shadow-sm transition-all hover:scale-105 active:scale-95 ${
              isLush ? 'bg-white border-[#BBF7D0] text-[#166534]' : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0] hover:text-white'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2">
            <span className="text-xs font-game uppercase tracking-wider bg-[#FEF08A] text-[#B45309] border border-[#FACC15] px-3.5 py-1.5 rounded-xl font-black shadow-sm flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-[#B45309]" />
              <span>Championship Podium</span>
            </span>
            <ThemeToggle />
          </div>

          <button
            onClick={handleShare}
            className={`p-2.5 rounded-2xl border shadow-sm transition-all hover:scale-105 active:scale-95 ${
              isLush ? 'bg-white border-[#BBF7D0] text-[#166534]' : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0] hover:text-white'
            }`}
          >
            {hasCopied ? <Check className="w-4 h-4 text-[#22C55E]" /> : <Share2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Center Podium & Trophy */}
        <div className="my-auto space-y-6 text-center">
          
          {/* Glowing 3D Championship Trophy */}
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 15 }}
            className="relative w-40 h-40 md:w-48 md:h-48 mx-auto flex items-center justify-center"
          >
            <div className={`absolute inset-0 rounded-full blur-3xl animate-pulse ${
              isLush ? 'bg-[#22C55E]/30' : 'bg-[#FACC15]/20'
            }`} />
            <img
              src="/images/gold_trophy.jpg"
              alt="Championship Trophy"
              className="w-full h-full object-contain drop-shadow-[0_0_35px_rgba(250,204,21,0.6)]"
            />
          </motion.div>

          {/* Title & Winner Tag */}
          <div className="space-y-1.5">
            <motion.div
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="inline-flex items-center gap-1.5 text-xs font-game font-bold text-[#B45309] uppercase tracking-widest bg-[#FEF08A] px-3.5 py-1 rounded-full border border-[#FACC15] shadow-sm"
            >
              <Crown className="w-4 h-4 text-[#B45309]" /> 1ST PLACE CHAMPION
            </motion.div>

            <h1 className={`text-2xl md:text-3xl font-game uppercase tracking-wide drop-shadow-sm ${
              isLush ? 'text-[#0F172A]' : 'text-white'
            }`}>
              {championUsername}
            </h1>
            <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
              {tournamentTitle} • {mounted ? `@${championUsername}` : ''}
            </p>
          </div>

          {/* Reward Card */}
          <div className={`p-4 rounded-3xl border grid grid-cols-2 gap-3 shadow-xl ${
            isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
          }`}>
            <div className={`p-3.5 rounded-2xl border space-y-1 text-center ${
              isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
            }`}>
              <span className={`text-[10px] font-game uppercase tracking-wider block ${
                isLush ? 'text-[#166534]' : 'text-[#94A3B8]'
              }`}>
                Grand Prize
              </span>
              <span className="text-base md:text-lg font-black font-mono text-[#F59E0B] truncate block">
                {championReward}
              </span>
            </div>

            <div className={`p-3.5 rounded-2xl border space-y-1 text-center ${
              isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
            }`}>
              <span className={`text-[10px] font-game uppercase tracking-wider block ${
                isLush ? 'text-[#166534]' : 'text-[#94A3B8]'
              }`}>
                $NEX Bonus
              </span>
              <span className={`text-base md:text-lg font-black font-mono truncate block ${
                isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'
              }`}>
                +1,500 $NEX
              </span>
            </div>
          </div>

          {/* On-Chain Verified Transaction Hash Banner */}
          {activeTxHash && (
            <div className={`p-3 rounded-2xl border flex items-center justify-between text-xs font-mono shadow-sm ${
              isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#0B132B] border-[#1E293B] text-[#38BDF8]'
            }`}>
              <div className="flex items-center gap-1.5 truncate">
                <ShieldCheck className="w-4 h-4 text-[#22C55E] flex-shrink-0" />
                <span className="truncate">Tx: {activeTxHash.slice(0, 10)}...{activeTxHash.slice(-8)}</span>
              </div>
              <a
                href={activeTxHash.startsWith('0x') ? `https://basescan.org/tx/${activeTxHash}` : '#'}
                target="_blank"
                rel="noreferrer"
                className={`flex items-center gap-1 font-bold underline ml-2 flex-shrink-0 ${
                  isLush ? 'text-[#15803D] hover:text-[#0F172A]' : 'text-[#38BDF8] hover:text-white'
                }`}
              >
                <span>View Onchain Receipt</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

        </div>

        {/* Actions Strip */}
        <div className="space-y-2.5 pb-2">
          {isYou ? (
            <button
              onClick={handleClaim}
              disabled={hasClaimed || isClaiming}
              className={`w-full py-4 game-pill-btn text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl transition-all ${
                hasClaimed
                  ? 'game-pill-green opacity-90 cursor-default'
                  : isClaiming
                  ? 'game-pill-blue cursor-wait'
                  : 'game-pill-green hover:scale-[1.02] active:scale-98'
              }`}
            >
              {hasClaimed ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Prize Settled & Claimed ✓</span>
                </>
              ) : isClaiming ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Settling Onchain Vault...</span>
                </>
              ) : (
                <>
                  <Gift className="w-4 h-4" />
                  <span>Claim {championReward} Grand Prize</span>
                </>
              )}
            </button>
          ) : (
            <button
              onClick={handleShare}
              className="w-full py-4 game-pill-btn game-pill-blue text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl hover:scale-[1.02] active:scale-98 transition-all"
            >
              <Share2 className="w-4 h-4" />
              <span>Share Champion Victory</span>
            </button>
          )}

          <button
            onClick={() => router.push('/tournaments')}
            className={`w-full py-3.5 rounded-2xl border text-xs font-game uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-sm ${
              isLush 
                ? 'bg-white hover:bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A]' 
                : 'bg-[#0E1424] hover:bg-[#131E33] border-[#1E293B] text-[#A0AEC0] hover:text-white'
            }`}
          >
            <Home className="w-4 h-4" /> Back to Tournaments
          </button>
        </div>
      </div>
    </div>
  );
}
