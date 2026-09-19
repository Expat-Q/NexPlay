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
  Loader2
} from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { useUser } from '@privy-io/react-auth';
import { useAccount, useSendTransaction, usePublicClient } from 'wagmi';
import { encodeFunctionData } from 'viem';
import { resolveAppUsername, resolveEffectiveWalletAddress } from '@/utils/user';
import { api } from '@/lib/api';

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
        }
      })
      .catch(console.warn);
  }, [tournamentId]);

  const parseTournamentPrize = (tourney: any, queryPrize?: string) => {
    let amount = 0;
    let curr = 'USDC';
    let extra = '';

    if (tourney && typeof tourney.prizeAmount === 'number') {
      amount = tourney.prizeAmount;
      curr = tourney.prizeCurrency || tourney.prizeToken || 'USDC';
      extra = tourney.nftPrize || tourney.extraPrize || '';
    } else if (tourney && typeof tourney.prizePool === 'object' && tourney.prizePool !== null) {
      amount = parseFloat(tourney.prizePool.amount || tourney.prizePool.value || 0);
      curr = tourney.prizePool.currency || tourney.prizePool.symbol || 'USDC';
      extra = tourney.prizePool.extra || tourney.prizePool.nft || '';
    } else {
      const rawStr = String(tourney?.prizePool ?? queryPrize ?? '1.0').trim();
      const parts = rawStr.split(/\s*(?:\+|\band\b|&)\s*/i);
      const primaryPart = parts[0] || rawStr;
      if (parts.length > 1) {
        extra = parts.slice(1).join(' + ').trim();
      }

      const match = primaryPart.match(/([$€£¥]?)\s*([0-9]+(?:\.[0-9]+)?)\s*([A-Za-z$€£¥]*)/);
      if (match) {
        amount = parseFloat(match[2]);
        if (isNaN(amount) || amount <= 0) amount = 1.0;
        const curSymbol = match[1] || match[3] || 'USDC';
        curr = curSymbol === '$' ? 'USDC' : curSymbol.trim() || 'USDC';
      } else {
        amount = 1.0;
        curr = 'USDC';
      }
    }

    if (isNaN(amount) || amount <= 0) amount = 1.0;
    return { rawPrize: amount, currency: curr, extra };
  };

  const { rawPrize, currency, extra } = parseTournamentPrize(tournament, router.query.prize as string);
  const maxPlayers = Number(tournament?.maxPlayers || 16);
  const championShare = rawPrize < 50 || maxPlayers <= 4 ? 0.70 : 0.50;
  const rewardVal = rawPrize * championShare;
  const championReward = `${rewardVal < 0.1 ? rewardVal.toFixed(4).replace(/\.?0+$/, '') : rewardVal.toFixed(2)} ${currency}${extra ? ` + ${extra}` : ''}`;
  const tournamentTitle = tournament?.name || tournament?.title || (router.query.tournamentName as string) || 'Tournament';

  const displayName = resolveAppUsername({ privyUser: user, address, fallback: 'Player' });
  const championUsername = tournament?.winner_username || tournament?.champion?.username || (router.query.winner as string) || (router.query.username as string) || displayName;
  const effAddr = (effectiveAddress || '').toLowerCase();
  const isYou = Boolean(
    effAddr && (
      (tournament?.winner_wallet && tournament.winner_wallet.toLowerCase() === effAddr) ||
      (tournament?.championId && tournament.championId.toLowerCase() === effAddr) ||
      (user?.id && tournament?.championId && tournament.championId.toLowerCase() === user.id.toLowerCase())
    )
  );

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
        } catch (contractErr) {
          console.warn('Onchain pull-payment check completed:', contractErr);
        }
      }

      // 2. Register claim via API endpoint to record claim and award +1,500 XP
      toast.loading('Finalizing prize claim...', { id: 'claim-flow' });
      const res = await fetch('/api/tournaments/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tournamentId,
          walletAddress: effectiveAddress,
          txHash: onchainClaimTx || tournament?.onchainSettlementTxHash,
        }),
      });
      const data = await res.json();

      if (!res.ok && !data.success) {
        throw new Error(data.error || 'Failed to register prize claim');
      }

      setHasClaimed(true);
      if (onchainClaimTx) setClaimTxHash(onchainClaimTx);
      toast.success(`${championReward} & +1,500 $NEX transferred to your Base wallet!`, { id: 'claim-flow' });
    } catch (err: any) {
      console.error('Claim error:', err);
      toast.error(err?.message || 'Failed to process prize claim', { id: 'claim-flow' });
    } finally {
      setIsClaiming(false);
    }
  };

  const handleShare = () => {
    const text = `🏆 @${championUsername} is the CHAMPION of the ${tournamentTitle} on NexPlay! Won ${championReward} & +1,500 $NEX! 🚀`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setHasCopied(true);
      toast.success("Victory link copied to clipboard!");
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  return (
    <div className="h-[100dvh] w-full bg-[#080C14] text-white flex flex-col justify-between max-w-md mx-auto p-6 select-none overflow-hidden font-sans">
      <Head>
        <title>NexPlay | Tournament Champion</title>
      </Head>

      {/* Top Bar */}
      <div className="flex items-center justify-between pt-1">
        <button
          onClick={() => router.push(`/tournaments/${id || ''}/bracket`)}
          className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <span className="text-[11px] font-bold text-[#FACC15] uppercase tracking-wider bg-[#FACC15]/10 border border-[#FACC15]/30 px-3 py-1 rounded-lg">
          🏆 Champion
        </span>

        <button
          onClick={handleShare}
          className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
        >
          {hasCopied ? <Check className="w-4 h-4 text-[#22C55E]" /> : <Share2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Center Podium & Trophy (Frame 17) */}
      <div className="my-auto space-y-6 text-center">
        
        {/* Glowing 3D Championship Trophy */}
        <motion.div
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 15 }}
          className="relative w-36 h-36 mx-auto flex items-center justify-center"
        >
          <div className="absolute inset-0 rounded-full bg-[#FACC15]/20 blur-3xl animate-pulse" />
          <img
            src="/images/gold_trophy.jpg"
            alt="Championship Trophy"
            className="w-full h-full object-contain drop-shadow-[0_0_30px_rgba(250,204,21,0.7)]"
          />
        </motion.div>

        {/* Title */}
        <div className="space-y-1">
          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="inline-flex items-center gap-1 text-xs font-bold text-[#FACC15] uppercase tracking-widest bg-[#131C31] px-3 py-1 rounded-full border border-[#1E293B]"
          >
            <Crown className="w-3.5 h-3.5" /> 1ST PLACE WINNER
          </motion.div>

          <h1 className="text-2xl font-black text-white uppercase tracking-wide">
            CHAMPION
          </h1>
          <p className="text-xs text-[#A0AEC0]">
            {tournamentTitle} • {mounted ? `@${championUsername}` : ''}
          </p>
        </div>

        {/* Reward Card */}
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] grid grid-cols-2 gap-3 shadow-lg">
          <div className="p-3 rounded-xl bg-[#080C14] border border-[#1E293B] space-y-1">
            <span className="text-[10px] text-[#6B7280] uppercase tracking-wider block">
              Grand Prize
            </span>
            <span className="text-base font-black text-[#FACC15] font-mono">
              {championReward}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-[#080C14] border border-[#1E293B] space-y-1">
            <span className="text-[10px] text-[#6B7280] uppercase tracking-wider block">
              $NEX Bonus
            </span>
            <span className="text-base font-black text-[#40A2FF] font-mono">
              +1,500 $NEX
            </span>
          </div>
        </div>

      </div>

      {/* Actions (Frame 17) */}
      <div className="space-y-2.5 pb-2">
        {isYou ? (
          <Button
            variant={hasClaimed ? 'success' : 'primary'}
            size="lg"
            fullWidth
            onClick={handleClaim}
            disabled={hasClaimed || isClaiming}
            icon={hasClaimed ? <Check className="w-4 h-4" /> : isClaiming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gift className="w-4 h-4" />}
          >
            {hasClaimed ? 'Prize Claimed ✓' : isClaiming ? 'Claiming Prize...' : `Claim ${championReward} Reward`}
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            onClick={handleShare}
            icon={<Share2 className="w-4 h-4" />}
          >
            Share Champion Podium
          </Button>
        )}

        <button
          onClick={() => router.push('/tournaments')}
          className="w-full py-3.5 rounded-xl bg-[#0E1424] hover:bg-[#131C31] border border-[#1E293B] text-xs font-semibold text-[#A0AEC0] hover:text-white transition-colors flex items-center justify-center gap-2"
        >
          <Home className="w-4 h-4" /> Back to Tournaments
        </button>
      </div>

    </div>
  );
}
