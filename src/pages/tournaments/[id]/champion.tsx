import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import { 
  Trophy, 
  Share2, 
  Home, 
  Check, 
  Crown,
  Gift,
  Loader2,
  ExternalLink,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useUser } from '@privy-io/react-auth';
import { useAccount, useSendTransaction, usePublicClient, useSwitchNetwork, useNetwork } from 'wagmi';
import { encodeFunctionData } from 'viem';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import GameBackButton from '@/components/ui/GameBackButton';
import { formatPrizeBadge } from '@/lib/tournamentUtils';
import { getAuthToken } from '@/lib/authToken';
import TransactionConfirmModal, { TxConfirmDetails } from '@/components/tournament/TransactionConfirmModal';
import { logUserOnchainActivity } from '@/lib/userActivity';
import TapeOutCircuitSeal from '@/components/tournament/TapeOutCircuitSeal';

const ESCROW_CONTRACT_ADDRESS =
  process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS ||
  '0x4A591bD5f4bf04f68B84475189Efe4753aC67962';

const TARGET_CHAIN_ID = 84532; // Base Sepolia Testnet Escrow Vault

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

export default function ChampionVictoryPage() {
  const router = useRouter();
  const { id: tournamentId } = router.query;
  const { isLush } = useTheme();

  const { address } = useAccount();
  const { chain } = useNetwork();
  const chainId = chain?.id;
  const { user: privyUser } = useUser();
  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });
  const publicClient = usePublicClient();
  const { sendTransactionAsync } = useSendTransaction();
  const { switchNetworkAsync } = useSwitchNetwork();

  const [mounted, setMounted] = useState(false);
  const [tournament, setTournament] = useState<any>(null);
  const [loadingTournament, setLoadingTournament] = useState(true);
  const [hasClaimed, setHasClaimed] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);
  const [claimTxHash, setClaimTxHash] = useState<string | null>(null);
  const [claimExplorerUrl, setClaimExplorerUrl] = useState<string | null>(null);
  const [hasCopied, setHasCopied] = useState(false);

  // Pre-confirmation modal for pull claim
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [confirmDetails, setConfirmDetails] = useState<TxConfirmDetails | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('Confirming in Wallet...');

  useEffect(() => {
    setMounted(true);
    if (!tournamentId) return;
    setLoadingTournament(true);
    fetch(`/api/tournaments/${tournamentId}`)
      .then(r => r.json())
      .then(data => {
        if (data.tournament) {
          setTournament(data.tournament);
          if (data.tournament.onchainSettlementTxHash || data.tournament.claimTxHash) {
            setClaimTxHash(data.tournament.onchainSettlementTxHash || data.tournament.claimTxHash);
            setHasClaimed(true);
          } else if (data.tournament.claimed || data.tournament.isClaimed) {
            setHasClaimed(true);
          } else {
            setHasClaimed(false);
          }
          if (data.tournament.explorerUrl) {
            setClaimExplorerUrl(data.tournament.explorerUrl);
          }
        }
      })
      .catch(console.warn)
      .finally(() => {
        setLoadingTournament(false);
      });
  }, [tournamentId]);

  const tournamentTitle = tournament?.name || tournament?.title || 'Tournament Championship';
  const matchesData = tournament?.matches || [];
  const participantsData = tournament?.participants || [];
  const maxPlayers = Number(tournament?.maxPlayers) || 4;

  // Final Match Resolution
  const finalMatch = matchesData.find((m: any) => m.id === 'R2-M1' || m.round === Math.max(1, Math.ceil(Math.log2(maxPlayers)))) || matchesData[matchesData.length - 1];

  // 1st Place Champion
  const championWinner = tournament?.champion || tournament?.winner || tournament?.winner_username || finalMatch?.winner || 'Champion';
  const championUsername = typeof championWinner === 'object' ? (championWinner.username || championWinner.name || 'Champion') : String(championWinner);
  const championAddress = (tournament?.winner_wallet || tournament?.championId || (typeof championWinner === 'object' ? championWinner.userId : '') || finalMatch?.winner_wallet || '').toLowerCase();

  // Winner Avatar Resolution
  const championObj = (typeof championWinner === 'object' ? championWinner : null) ||
    participantsData.find((p: any) => 
      (championAddress && (p?.wallet?.toLowerCase() === championAddress || p?.userId?.toLowerCase() === championAddress)) ||
      (championUsername && p?.username?.toLowerCase() === championUsername.toLowerCase())
    ) ||
    (finalMatch?.player1?.wallet?.toLowerCase() === championAddress || finalMatch?.player1?.username?.toLowerCase() === championUsername.toLowerCase() ? finalMatch?.player1 : null) ||
    (finalMatch?.player2?.wallet?.toLowerCase() === championAddress || finalMatch?.player2?.username?.toLowerCase() === championUsername.toLowerCase() ? finalMatch?.player2 : null) ||
    (typeof tournament?.champion === 'object' ? tournament.champion : null);

  const championAvatar = 
    championObj?.avatar ||
    tournament?.winner_avatar ||
    tournament?.champion_avatar ||
    (championAddress ? `https://api.dicebear.com/7.x/bottts/svg?seed=${championAddress}` : `https://api.dicebear.com/7.x/bottts/svg?seed=${championUsername}`);

  // 2nd Place Runner-Up
  const runnerUpObj = finalMatch ? (
    (finalMatch.player1?.wallet?.toLowerCase() === championAddress || finalMatch.player1?.username?.toLowerCase() === championUsername.toLowerCase())
      ? finalMatch.player2
      : finalMatch.player1
  ) : (participantsData[1] || null);
  const runnerUpUsername = runnerUpObj?.username || runnerUpObj?.name || 'Runner-Up';
  const runnerUpAddress = (runnerUpObj?.wallet || runnerUpObj?.userId || '').toLowerCase();

  // 3rd & 4th Places Semifinalists
  const round1Matches = matchesData.filter((m: any) => m.round === 1);
  const semifinalists = round1Matches.map((m: any) => {
    const isP1Won = m.winner_wallet?.toLowerCase() === m.player1?.wallet?.toLowerCase() || m.winner === m.player1?.username;
    return isP1Won ? m.player2 : m.player1;
  }).filter((p: any) => p && p.username && p.username !== 'TBD' && p.username !== 'BYE');

  const effAddr = (effectiveAddress || '').toLowerCase();
  const isChampion = Boolean(effAddr && championAddress && championAddress === effAddr);
  const isRunnerUp = Boolean(effAddr && runnerUpAddress && runnerUpAddress === effAddr);
  const isSemifinalist = Boolean(effAddr && semifinalists.some((s: any) => (s?.wallet || s?.userId || '').toLowerCase() === effAddr));
  const isYou = isChampion || isRunnerUp;

  // High precision crypto & token amount formatter
  const formatCryptoAmount = (val: number, curr: string) => {
    if (val === 0) return `0 ${curr}`;
    if (val < 0.0001) return `${val.toFixed(6).replace(/\.?0+$/, '')} ${curr}`;
    if (val < 1) return `${val.toFixed(4).replace(/\.?0+$/, '')} ${curr}`;
    return `${val.toFixed(2).replace(/\.?0+$/, '')} ${curr}`;
  };

  const formatRawAmountOnly = (val: number) => {
    if (val === 0) return '0';
    if (val < 0.0001) return val.toFixed(6).replace(/\.?0+$/, '');
    if (val < 1) return val.toFixed(4).replace(/\.?0+$/, '');
    return val.toFixed(2).replace(/\.?0+$/, '');
  };

  // Safe Prize Calculation
  const parsePrize = (tourney: any) => {
    const raw = String(tourney?.prizePool || tourney?.prize_pool || tourney?.reward || '100 USDC');
    const match = raw.match(/([0-9.]+)\s*([A-Za-z]+|\$)/);
    let amount = 100.0;
    let curr = 'USDC';
    if (match) {
      amount = parseFloat(match[1]);
      if (isNaN(amount)) amount = 100.0;
      curr = match[2] === '$' ? 'USDC' : match[2] || 'USDC';
    }
    return { amount, curr };
  };

  const { amount: rawPrize, curr: currency } = parsePrize(tournament);
  const prize1st = maxPlayers <= 4 
    ? formatCryptoAmount(rawPrize * 0.70, currency)
    : formatCryptoAmount(rawPrize * 0.50, currency);
  const prize2nd = maxPlayers <= 4 
    ? formatCryptoAmount(rawPrize * 0.30, currency)
    : formatCryptoAmount(rawPrize * 0.25, currency);
  const championReward = prize1st;
  const userReward = isChampion ? prize1st : isRunnerUp ? prize2nd : formatPrizeBadge(tournament?.prizePool);

  const isAutoDistributed = Boolean(tournament?.onchainSettlementTxHash);
  const activeTxHash = claimTxHash || tournament?.onchainSettlementTxHash || tournament?.escrowTxHash;

  const getExplorerTxUrl = (txHash?: string | null) => {
    if (claimExplorerUrl) return claimExplorerUrl;
    if (!txHash || !txHash.startsWith('0x')) return '#';
    const chainId = Number(tournament?.chainId);
    const pool = String(tournament?.prizePool || '').toLowerCase();
    const net = String(tournament?.chain || tournament?.network || '').toLowerCase();

    const isXLayer = chainId === 195 || chainId === 1952 || chainId === 196 || pool.includes('xlayer') || pool.includes('okb') || net.includes('xlayer');
    if (isXLayer) {
      if (chainId === 196 || (net.includes('mainnet') && !net.includes('test'))) {
        return `https://www.okx.com/web3/explorer/xlayer/tx/${txHash}`;
      }
      return `https://www.okx.com/web3/explorer/xlayer-test/tx/${txHash}`;
    }

    if (pool.includes('op') || pool.includes('optimism')) {
      return `https://sepolia-optimism.etherscan.io/tx/${txHash}`;
    }
    if (pool.includes('sepolia') && !pool.includes('base') && !pool.includes('op')) {
      return `https://sepolia.etherscan.io/tx/${txHash}`;
    }
    if (chainId === 8453 || (!pool.includes('sepolia') && !net.includes('sepolia') && net === 'base')) {
      return `https://basescan.org/tx/${txHash}`;
    }
    return `https://sepolia.basescan.org/tx/${txHash}`;
  };

  const openPreClaimModal = () => {
    if (!isYou) {
      toast.error('Only placed winners (1st or 2nd place) can claim rewards.');
      return;
    }
    if (hasClaimed) {
      toast.success('Prize already claimed and settled!');
      return;
    }

    const calculatedClaimAmount = isChampion 
      ? (maxPlayers <= 4 ? rawPrize * 0.70 : rawPrize * 0.50)
      : (maxPlayers <= 4 ? rawPrize * 0.30 : rawPrize * 0.25);

    const pool = (tournament?.prizePool || '').toLowerCase();
    const net = (tournament?.network || '').toLowerCase();
    const isXLayer = tournament?.chainId === 195 || tournament?.chainId === 1952 || tournament?.chainId === 196 || pool.includes('xlayer') || pool.includes('okb') || net.includes('xlayer');
    const targetChainId = isXLayer ? (tournament?.chainId || 1952) : (tournament?.chainId || TARGET_CHAIN_ID);
    const targetChainName = isXLayer 
      ? (targetChainId === 196 ? 'OKX X Layer Mainnet' : 'OKX X Layer Testnet')
      : (targetChainId === 8453 ? 'Base Mainnet' : 'Base Sepolia Testnet');
    const targetContractAddress = isXLayer ? '0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3' : ESCROW_CONTRACT_ADDRESS;

    setConfirmDetails({
      actionTitle: `Claim ${isChampion ? '1st Place' : '2nd Place'} Prize`,
      tournamentTitle,
      gameFormat: tournament?.gameType || 'Chess 3D',
      maxPlayers,
      tokenSymbol: currency,
      amount: formatRawAmountOnly(calculatedClaimAmount),
      chainId: targetChainId,
      chainName: targetChainName,
      contractAddress: targetContractAddress,
    });

    setIsConfirmModalOpen(true);
  };

  const handleConfirmedClaim = async () => {
    setIsClaiming(true);
    setLoadingMessage('Claiming championship reward...');
    let onchainClaimTx: string | undefined = tournament?.onchainSettlementTxHash || undefined;

    try {
      const pool = (tournament?.prizePool || '').toLowerCase();
      const net = (tournament?.network || '').toLowerCase();
      const isXLayer = tournament?.chainId === 195 || tournament?.chainId === 1952 || tournament?.chainId === 196 || pool.includes('xlayer') || pool.includes('okb') || net.includes('xlayer');
      const activeChainId = isXLayer ? (tournament?.chainId || 1952) : (tournament?.chainId || TARGET_CHAIN_ID);

      // 1. Record claim with backend oracle / database
      const token = getAuthToken();
      const res = await fetch(`/api/tournaments/${tournamentId}/claim`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          tournamentId,
          wallet: effectiveAddress,
          walletAddress: effectiveAddress,
          txHash: onchainClaimTx || null,
        }),
      }).then(r => r.json());

      let returnedTx = res?.txHash || null;

      if (!res.success && !res.alreadyClaimed) {
        // Fallback to /api/tournaments/claim
        const fallbackRes = await fetch('/api/tournaments/claim', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            tournamentId,
            walletAddress: effectiveAddress,
            txHash: onchainClaimTx || null,
          }),
        }).then(r => r.json());

        if (!fallbackRes.success && !fallbackRes.alreadyClaimed) {
          throw new Error(fallbackRes.error || res.error || 'Claim recording failed');
        }
        if (fallbackRes?.txHash) returnedTx = fallbackRes.txHash;
      }

      setHasClaimed(true);
      if (res?.explorerUrl) {
        setClaimExplorerUrl(res.explorerUrl);
      }
      const finalTx = returnedTx || onchainClaimTx;
      if (finalTx) {
        setClaimTxHash(finalTx);
      }

      logUserOnchainActivity({
        type: 'PRIZE_CLAIM',
        title: `Claimed ${isChampion ? '1st Place' : '2nd Place'} Prize`,
        description: `Received ${userReward} from ${tournamentTitle}`,
        txHash: finalTx || `claim_${Date.now()}`,
        chainId: activeChainId,
        walletAddress: effectiveAddress,
        amount: userReward,
        tokenSymbol: currency,
        status: 'CONFIRMED',
      });

      setIsConfirmModalOpen(false);
      if (finalTx && finalTx.startsWith('0x')) {
        toast.success(`🎉 ${userReward} (+1,500 XP) successfully claimed onchain!`, { id: 'claim-flow', icon: '🏆' });
      } else {
        toast.success(`🎉 ${userReward} (+1,500 XP) successfully recorded!`, { id: 'claim-flow', icon: '🏆' });
      }
    } catch (err: any) {
      console.error('[Claim Error]:', err);
      toast.error(err?.message || 'Failed to claim prize reward', { id: 'claim-flow' });
    } finally {
      setIsClaiming(false);
    }
  };

  const handleShare = () => {
    const text = `🏆 @${championUsername} is the CHAMPION of ${tournamentTitle} on NexPlay! Won ${championReward} & +1,500 XP! 🚀`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setHasCopied(true);
      toast.success("Victory link copied to clipboard!");
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  if (loadingTournament || !tournament) {
    return (
      <div className={`min-h-screen w-full flex flex-col items-center justify-center p-6 select-none ${
        isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
      }`}>
        <Head>
          <title>Loading Podium... | NexPlay Arcade</title>
        </Head>
        <div className="flex flex-col items-center space-y-4">
          <div className="relative w-24 h-24 flex items-center justify-center">
            <div className={`absolute inset-0 rounded-full blur-xl animate-pulse ${
              isLush ? 'bg-[#22C55E]/30' : 'bg-[#FACC15]/20'
            }`} />
            <div className="w-16 h-16 rounded-full border-4 border-t-[#22C55E] border-r-[#FACC15] border-b-transparent border-l-transparent animate-spin" />
            <Crown className={`w-8 h-8 absolute ${isLush ? 'text-[#16A34A]' : 'text-[#FACC15]'}`} />
          </div>
          <p className="text-xs font-game uppercase tracking-widest animate-pulse opacity-80">
            Loading Championship Podium...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen w-full pb-28 select-none overflow-x-hidden font-sans transition-colors duration-300 ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>{tournamentTitle} | Champion Victory Podium</title>
      </Head>

      <main className="w-full max-w-md md:max-w-5xl lg:max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3 md:pt-6 space-y-6">
        
        {/* Top Header Bar with 3D Back Sprite & Theme Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GameBackButton onClick={() => router.push(`/tournaments/${tournamentId || ''}/bracket`)} />
            <div>
              <h1 className={`text-base md:text-lg font-game uppercase truncate max-w-[200px] md:max-w-md ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                Victory Podium
              </h1>
              <p className={`text-[10px] md:text-xs font-game ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                {tournamentTitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleShare}
              className={`p-2 rounded-2xl border shadow-sm transition-all hover:scale-105 active:scale-95 ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#166534]' : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0] hover:text-white'
              }`}
              title="Share victory link"
            >
              {hasCopied ? <Check className="w-4 h-4 text-[#22C55E]" /> : <Share2 className="w-4 h-4" />}
            </button>
            <div className="md:hidden">
              <ThemeToggle />
            </div>
          </div>
        </div>

        {/* Responsive Dual Column Desktop Layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          {/* Left Column: Champion Winner Avatar & Victory Banner (5 cols on desktop) */}
          <div className="md:col-span-5 space-y-6 text-center">
            
            {/* Glowing Champion Winner Avatar Podium */}
            <motion.div
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', damping: 15 }}
              className="relative w-40 h-40 md:w-52 md:h-52 mx-auto flex items-center justify-center pt-3"
            >
              {/* Ambient Background Aura */}
              <div className={`absolute -inset-4 rounded-full blur-2xl animate-pulse ${
                isLush ? 'bg-[#22C55E]/40' : 'bg-[#FACC15]/30'
              }`} />

              {/* Crown Perched Above Avatar */}
              <motion.div
                initial={{ y: -10, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2, type: 'spring' }}
                className="absolute -top-3 md:-top-4 z-20 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 p-2.5 md:p-3 rounded-full shadow-[0_0_20px_rgba(250,204,21,0.8)] border-2 border-white ring-2 ring-yellow-400/50"
              >
                <Crown className="w-5 h-5 md:w-7 md:h-7 text-black fill-black" />
              </motion.div>

              {/* Avatar Frame */}
              <div className="relative z-10 w-full h-full rounded-full p-1.5 bg-gradient-to-tr from-amber-500 via-yellow-300 to-emerald-400 shadow-[0_0_35px_rgba(250,204,21,0.5)]">
                <div className="w-full h-full rounded-full overflow-hidden border-2 border-white/80 bg-[#0F172A] flex items-center justify-center">
                  <img
                    src={championAvatar}
                    alt={championUsername}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `https://api.dicebear.com/7.x/bottts/svg?seed=${championAddress || championUsername}`;
                    }}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* 1st Place Tag at Base of Avatar */}
              <div className="absolute -bottom-2 z-20 bg-gradient-to-r from-amber-600 via-yellow-500 to-amber-600 text-black font-game font-black text-xs md:text-sm px-3.5 py-0.5 rounded-full border border-yellow-200 shadow-lg uppercase tracking-wider flex items-center gap-1">
                <span>#1 CHAMPION</span>
              </div>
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

            {/* TapeOut Circuit Verified Podium Seal */}
            <div className="w-full">
              <TapeOutCircuitSeal tournamentId={Array.isArray(tournamentId) ? tournamentId[0] : (tournamentId || '')} variant="podium" />
            </div>

            {/* On-Chain Verified Transaction Hash Banner */}
            {activeTxHash && (
              <div className={`p-3 rounded-2xl border flex items-center justify-between text-xs font-mono shadow-sm ${
                isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#0B132B] border-[#1E293B] text-[#38BDF8]'
              }`}>
                <div className="flex items-center gap-1.5 truncate">
                  <ShieldCheck className="w-4 h-4 text-[#22C55E] flex-shrink-0" />
                  <span className="truncate">
                    {claimTxHash || tournament?.onchainSettlementTxHash ? 'Payout: ' : 'Escrow Vault: '}
                    {activeTxHash.slice(0, 8)}...{activeTxHash.slice(-6)}
                  </span>
                </div>
                <a
                  href={getExplorerTxUrl(activeTxHash)}
                  target="_blank"
                  rel="noreferrer"
                  className={`flex items-center gap-1 font-bold underline ml-2 flex-shrink-0 ${
                    isLush ? 'text-[#15803D] hover:text-[#0F172A]' : 'text-[#38BDF8] hover:text-white'
                  }`}
                >
                  <span>{claimTxHash || tournament?.onchainSettlementTxHash ? 'Payout Receipt' : 'Escrow Receipt'}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

          </div>

          {/* Right Column: Podium Standings & Actions (7 cols on desktop) */}
          <div className="md:col-span-7 space-y-4">
            
            {/* Multi-Place Winners Breakdown Card */}
            <div className={`p-4 md:p-6 rounded-3xl border space-y-3 shadow-xl text-left ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
            }`}>
              <h3 className={`text-xs md:text-sm font-game uppercase tracking-wider flex items-center justify-between border-b pb-2.5 ${
                isLush ? 'text-[#0F172A] border-[#E2E8F0]' : 'text-white border-[#1E293B]'
              }`}>
                <span>Podium Standings & Prizes</span>
                <span className={`text-[10px] md:text-xs font-mono ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                  {maxPlayers}-Player Bracket
                </span>
              </h3>

              <div className="space-y-2.5">
                {/* 1st Place */}
                <div className={`p-3 md:p-3.5 rounded-2xl border flex items-center justify-between ${
                  isChampion 
                    ? isLush ? 'bg-[#DCFCE7] border-[#22C55E]' : 'bg-[#052E16] border-[#22C55E]'
                    : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                }`}>
                  <div className="flex items-center gap-2.5">
                    <span className="text-xl">🥇</span>
                    <div>
                      <h4 className={`text-xs md:text-sm font-bold flex items-center gap-1.5 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                        <span>{championUsername}</span>
                        {isChampion && <span className="text-[9px] font-mono text-[#16A34A] font-bold">(You)</span>}
                      </h4>
                      <span className={`text-[10px] md:text-xs font-mono ${isLush ? 'text-[#166534]' : 'text-[#86EFAC]'}`}>
                        1st Place Champion • +1,500 XP
                      </span>
                    </div>
                  </div>
                  <span className={`text-xs md:text-sm font-mono font-black ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`}>
                    {prize1st}
                  </span>
                </div>

                {/* 2nd Place */}
                {runnerUpUsername && runnerUpUsername !== 'Runner-Up' && (
                  <div className={`p-3 md:p-3.5 rounded-2xl border flex items-center justify-between ${
                    isRunnerUp 
                      ? isLush ? 'bg-[#DCFCE7] border-[#22C55E]' : 'bg-[#052E16] border-[#22C55E]'
                      : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                  }`}>
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl">🥈</span>
                      <div>
                        <h4 className={`text-xs md:text-sm font-bold flex items-center gap-1.5 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                          <span>{runnerUpUsername}</span>
                          {isRunnerUp && <span className="text-[9px] font-mono text-[#16A34A] font-bold">(You)</span>}
                        </h4>
                        <span className={`text-[10px] md:text-xs font-mono ${isLush ? 'text-[#166534]' : 'text-[#86EFAC]'}`}>
                          2nd Place Runner-Up • +800 XP
                        </span>
                      </div>
                    </div>
                    <span className={`text-xs md:text-sm font-mono font-black ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`}>
                      {prize2nd}
                    </span>
                  </div>
                )}

                {/* Semifinalists */}
                {semifinalists.length > 0 && (
                  <div className={`p-3 md:p-3.5 rounded-2xl border flex items-center justify-between ${
                    isSemifinalist 
                      ? isLush ? 'bg-[#DCFCE7] border-[#22C55E]' : 'bg-[#052E16] border-[#22C55E]'
                      : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                  }`}>
                    <div className="flex items-center gap-2.5">
                      <span className="text-xl">🥉</span>
                      <div>
                        <h4 className={`text-xs md:text-sm font-bold flex items-center gap-1.5 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                          <span>{semifinalists.map((s: any) => s.username).join(' & ')}</span>
                          {isSemifinalist && <span className="text-[9px] font-mono text-[#16A34A] font-bold">(You)</span>}
                        </h4>
                        <span className={`text-[10px] md:text-xs font-mono ${isLush ? 'text-[#166534]' : 'text-[#86EFAC]'}`}>
                          Semifinalists • +400 XP
                        </span>
                      </div>
                    </div>
                    <span className={`text-xs md:text-sm font-mono font-black ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                      Honors & XP
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Actions Strip */}
            <div className="space-y-2.5 pt-2">
              {isYou ? (
                isAutoDistributed ? (
                  <div className="space-y-2">
                    <div className={`w-full py-3.5 px-4 rounded-2xl border text-xs md:text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm ${
                      isLush ? 'bg-[#DCFCE7] border-[#22C55E] text-[#15803D]' : 'bg-[#052E16] border-[#22C55E] text-[#86EFAC]'
                    }`}>
                      <Check className="w-4 h-4 text-[#22C55E]" />
                      <span>{isChampion ? '1st Place' : '2nd Place'} Prize Paid Out On-Chain ({userReward})</span>
                    </div>
                    {activeTxHash && (
                      <a
                        href={getExplorerTxUrl(activeTxHash)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-3 rounded-2xl bg-cyan-950/70 hover:bg-cyan-900/80 border border-cyan-500/40 text-cyan-300 hover:text-cyan-200 text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all shadow-md active:scale-98"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>View Payout on {tournament?.chainId === 1952 || String(tournament?.prizePool || '').includes('OKB') ? 'OKX X Layer Explorer' : 'Explorer'}</span>
                      </a>
                    )}
                  </div>
                ) : (
                  <>
                  <button
                    onClick={openPreClaimModal}
                    disabled={hasClaimed || isClaiming}
                    className={`w-full py-4 game-pill-btn text-xs md:text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl transition-all ${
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
                        <span>Claim {userReward} ({isChampion ? '1st Place' : '2nd Place'})</span>
                      </>
                    )}
                  </button>

                  {hasClaimed && activeTxHash && (
                    <a
                      href={getExplorerTxUrl(activeTxHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3.5 rounded-2xl bg-cyan-950/70 hover:bg-cyan-900/80 border border-cyan-500/40 text-cyan-300 hover:text-cyan-200 text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all shadow-md active:scale-98"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>
                        View Settlement on {
                          (Number(tournament?.chainId) === 195 || Number(tournament?.chainId) === 1952 || Number(tournament?.chainId) === 196 || String(tournament?.prizePool || '').toLowerCase().includes('xlayer') || String(tournament?.prizePool || '').toLowerCase().includes('okb'))
                            ? 'OKX X Layer Explorer'
                            : 'Basescan'
                        }
                      </span>
                    </a>
                  )}
                </>
                )
              ) : (
                <button
                  onClick={handleShare}
                  className="w-full py-4 game-pill-btn game-pill-blue text-xs md:text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl hover:scale-[1.02] active:scale-98 transition-all"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Share Champion Victory</span>
                </button>
              )}

              <button
                onClick={() => router.push('/tournaments')}
                className={`w-full py-3.5 rounded-2xl border text-xs md:text-sm font-game uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-sm ${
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
      </main>

      {/* Pre-Claim Confirmation Modal */}
      <TransactionConfirmModal
        isOpen={isConfirmModalOpen}
        onClose={() => !isClaiming && setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmedClaim}
        isLoading={isClaiming}
        loadingMessage={loadingMessage}
        details={confirmDetails}
      />
    </div>
  );
}
