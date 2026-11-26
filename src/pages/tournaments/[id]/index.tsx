import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Clock, 
  Calendar, 
  Users, 
  ShieldCheck, 
  Sparkles, 
  ExternalLink,
  GitBranch,
  Flame,
  Swords,
  Coins,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import GameBackButton from '@/components/ui/GameBackButton';
import { BottomNav } from '@/components/ui/Navigation';
import { useAccount, useSendTransaction, useSwitchNetwork, useNetwork, usePublicClient } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import toast from 'react-hot-toast';
import { formatPrizeBadge } from '@/lib/tournamentUtils';
import { encodeFunctionData, keccak256, toHex } from 'viem';
import TransactionConfirmModal, { TxConfirmDetails } from '@/components/tournament/TransactionConfirmModal';
import { logUserOnchainActivity } from '@/lib/userActivity';

const ESCROW_CONTRACT_ADDRESS =
  process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS ||
  '0x4A591bD5f4bf04f68B84475189Efe4753aC67962';

const TARGET_CHAIN_ID = 84532; // Base Sepolia Testnet Escrow Vault

const ESCROW_ABI = [
  {
    inputs: [{ name: '_tournamentId', type: 'bytes32' }],
    name: 'cancelTournament',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

export default function TournamentDetailsPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';
  const { address } = useAccount();
  const { chain } = useNetwork();
  const chainId = chain?.id;
  const { user: privyUser } = useUser();
  const { isLush } = useTheme();

  const [activeTab, setActiveTab] = useState<'about' | 'rules' | 'prizes' | 'participants'>('about');
  const [tournament, setTournament] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Host Cancel Escrow State
  const [isCancelling, setIsCancelling] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [confirmDetails, setConfirmDetails] = useState<TxConfirmDetails | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('Confirming in Wallet...');

  const { sendTransactionAsync } = useSendTransaction();
  const { switchNetworkAsync } = useSwitchNetwork();
  const publicClient = usePublicClient();

  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

  useEffect(() => {
    if (!tournamentId) return;
    setLoading(true);

    let localTourney: any = null;
    if (tournamentId === 'tourney_lil_pudgys_16' || tournamentId.toLowerCase().includes('pudgy')) {
      localTourney = {
        id: 'tourney_lil_pudgys_16',
        title: 'LILPUDGYS',
        name: 'LILPUDGYS',
        description: 'Official community cup hosted by LilPudgys on Base. Battle in 3D Chess 16-player single elimination brackets to earn $500 USDC and exclusive honors.',
        game: 'Chess 3D • 16-Player Single Elimination',
        gameKey: 'chess',
        gameType: 'CHESS',
        status: 'UPCOMING',
        registeredCount: 1,
        maxPlayers: 16,
        entryFee: 'Free for NFT Holders',
        prizePool: '500 USDC',
        startTime: 'Upcoming',
        image: '/images/nfts/lil_pudgy.png',
        bannerImage: '/images/nfts/lil_pudgy.png',
        format: '16-Player Single Elimination',
        guildName: 'LilPudgys',
        guildBadge: '🏆',
        contractAddress: '0x524cAB2ec69124574082676e6F654a18df49A048',
        openSeaUrl: 'https://opensea.io/collection/lilpudgys',
        isNftGated: true,
      };
    } else {
      try {
        const stored = typeof window !== 'undefined' ? (localStorage.getItem('nexplay_cached_tournaments') || localStorage.getItem('bsf_created_tournaments')) : null;
        if (stored) {
          const list = JSON.parse(stored);
          localTourney = list.find((t: any) => t.id === tournamentId || t._id === tournamentId || t.slug === tournamentId);
        }
      } catch (e) {}
    }

    if (localTourney) {
      setTournament(localTourney);
      setLoading(false);
    }

    // Background fetch to synchronize real-time bracket & participant state
    const fetchFresh = async () => {
      try {
        const res = await fetch(`/api/tournaments/${tournamentId}`);
        const data = await res.json();
        if (data && (data.tournament || (data as any).id)) {
          setTournament(data.tournament || data);
          return;
        }
      } catch (e) {}

      try {
        const backendRes = await api.tournaments.get(tournamentId);
        if (backendRes && (backendRes.tournament || (backendRes as any).id)) {
          setTournament(backendRes.tournament || backendRes);
          return;
        }
      } catch (e) {}
    };

    fetchFresh().finally(() => setLoading(false));
  }, [tournamentId]);

  // High precision crypto & token amount formatter
  const formatCryptoAmount = (val: number, curr: string) => {
    if (val === 0) return `0 ${curr}`;
    if (val < 0.0001) return `${val.toFixed(6).replace(/\.?0+$/, '')} ${curr}`;
    if (val < 1) return `${val.toFixed(4).replace(/\.?0+$/, '')} ${curr}`;
    return `${val.toFixed(2).replace(/\.?0+$/, '')} ${curr}`;
  };

  // Safe prize parsing helper
  const parseTournamentPrize = (tourney: any) => {
    let amount = 0;
    let curr = 'USDC';
    let extra = '';

    if (tourney?.prizePool && typeof tourney.prizePool === 'object') {
      amount = parseFloat(tourney.prizePool.amount) || 0;
      curr = tourney.prizePool.currency || 'USDC';
      if (tourney.prizePool.nfts) extra = ` + ${tourney.prizePool.nfts} NFT`;
    } else {
      const raw = String(tourney?.prizePool || tourney?.prize_pool || tourney?.reward || '100 USDC');
      const match = raw.match(/([0-9.]+)\s*([A-Za-z]+|\$)/);
      if (match) {
        amount = parseFloat(match[1]) || 0;
        curr = match[2] === '$' ? 'USDC' : match[2] || 'USDC';
      }
    }
    return { amount, curr, extra };
  };

  const { amount: prizeAmount, curr: prizeCurrency, extra: prizeExtra } = parseTournamentPrize(tournament);
  const maxPlayers = Number(tournament?.maxPlayers) || 16;
  const participantsList = tournament?.participants || [];
  const registeredCount = Number(tournament?.registeredCount) || participantsList.length;

  const isUserRegistered = Boolean(
    effectiveAddress &&
    participantsList.some(
      (p: any) =>
        (p?.wallet && p.wallet.toLowerCase() === effectiveAddress.toLowerCase()) ||
        (p?.userId && p.userId.toLowerCase() === effectiveAddress.toLowerCase())
    )
  );

  const isHost = Boolean(
    effectiveAddress &&
    (tournament?.organizerAddress?.toLowerCase() === effectiveAddress.toLowerCase() ||
     tournament?.createdBy?.toLowerCase() === effectiveAddress.toLowerCase())
  );

  const isUpcoming = String(tournament?.status).toUpperCase() === 'UPCOMING' || String(tournament?.status).toUpperCase() === 'CREATED';

  const pool = (tournament?.prizePool || '').toLowerCase();
  const net = (tournament?.network || '').toLowerCase();
  const isXLayer = tournament?.chainId === 195 || tournament?.chainId === 1952 || tournament?.chainId === 196 || pool.includes('xlayer') || pool.includes('okb') || net.includes('xlayer');
  const targetChainId = isXLayer ? (tournament?.chainId || 1952) : (tournament?.chainId || TARGET_CHAIN_ID);
  const targetChainName = isXLayer 
    ? (targetChainId === 196 ? 'OKX X Layer Mainnet (196)' : 'OKX X Layer Testnet (1952)')
    : (targetChainId === 8453 ? 'Base Mainnet (8453)' : 'Base Sepolia (84532)');
  const targetContractAddress = isXLayer ? '0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3' : ESCROW_CONTRACT_ADDRESS;

  // Host Cancel & Refund Action
  const openCancelModal = () => {
    setConfirmDetails({
      actionTitle: 'Cancel Tournament & Refund Escrow',
      tournamentTitle,
      gameFormat: tournament?.gameType || 'Chess 3D',
      maxPlayers,
      tokenSymbol: prizeCurrency,
      amount: prizeAmount,
      chainId: targetChainId,
      chainName: targetChainName.replace(/\s*\(\d+\)/, ''),
      contractAddress: targetContractAddress,
    });
    setIsConfirmModalOpen(true);
  };

  const handleConfirmedCancel = async () => {
    setIsCancelling(true);
    setLoadingMessage('Confirming cancellation in wallet...');
    try {
      if (switchNetworkAsync && chainId !== targetChainId) {
        setLoadingMessage(`Switching to ${targetChainName.replace(/\s*\(\d+\)/, '')}...`);
        await switchNetworkAsync(targetChainId);
      }

      let refundTxHash: string | undefined = undefined;
      const escrowBytes32Id = tournament?.escrowTournamentId || keccak256(toHex(tournamentId));

      if (sendTransactionAsync && tournament?.escrowTxHash) {
        toast.loading('Refunding escrowed prize from vault...', { id: 'cancel-flow' });
        const cancelData = encodeFunctionData({
          abi: ESCROW_ABI,
          functionName: 'cancelTournament',
          args: [escrowBytes32Id as `0x${string}`],
        });

        const tx = await sendTransactionAsync({
          to: ESCROW_CONTRACT_ADDRESS as `0x${string}`,
          data: cancelData,
          account: effectiveAddress as `0x${string}`,
        } as any);

        const hash = typeof tx === 'string' ? tx : tx?.hash;
        if (hash) {
          refundTxHash = hash;
          if (publicClient) {
            setLoadingMessage('Waiting for Base confirmation...');
            await publicClient.waitForTransactionReceipt({ hash: hash as `0x${string}` });
          }
        }
      }

      // Update backend status
      await fetch(`/api/tournaments/${tournamentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'CANCELLED', refundTxHash }),
      });

      if (refundTxHash) {
        logUserOnchainActivity({
          type: 'ESCROW_REFUND',
          title: `Cancelled: ${tournamentTitle}`,
          description: `Reclaimed ${prizeAmount} ${prizeCurrency} from Escrow Vault`,
          txHash: refundTxHash,
          chainId: targetChainId,
          walletAddress: effectiveAddress,
          amount: String(prizeAmount),
          tokenSymbol: prizeCurrency,
          status: 'CONFIRMED',
        });
      }

      toast.success('Tournament cancelled and prize refunded!', { id: 'cancel-flow' });
      setIsConfirmModalOpen(false);
      setTournament((prev: any) => ({ ...prev, status: 'CANCELLED', isCancelled: true }));
    } catch (err: any) {
      console.error('[Cancel Error]:', err);
      toast.error(err?.message || 'Failed to cancel tournament', { id: 'cancel-flow' });
    } finally {
      setIsCancelling(false);
    }
  };

  const tournamentTitle = tournament?.name || tournament?.title || 'Tournament Championship';
  const tournamentGame = tournament?.game || `${tournament?.gameType || 'Chess'} • ${tournament?.format || 'Single Elimination'}`;
  const tournamentImage = tournament?.bannerImage || tournament?.image || (
    tournament?.gameType === 'CHECKERS' ? '/images/checkers_3d.jpg' :
    tournament?.gameType === 'LUDO' ? '/images/ludo_3d.jpg' : '/images/chess_3d.jpg'
  );

  // Start Time & Schedule Formatter
  const formatTournamentSchedule = (tourney: any) => {
    const raw = tourney?.startTime || tourney?.startDate || tourney?.scheduledStartTime || tourney?.startAt;
    if (!raw || raw === 'Upcoming') {
      return {
        formatted: 'Starts when bracket fills',
        dateOnly: 'When filled',
        timeOnly: 'Automated start',
        relative: 'Open Registration',
        isExactDate: false
      };
    }

    const dateObj = new Date(raw);
    if (isNaN(dateObj.getTime()) || dateObj.getFullYear() < 2020) {
      return {
        formatted: String(raw),
        dateOnly: String(raw),
        timeOnly: 'Scheduled',
        relative: 'Upcoming',
        isExactDate: false
      };
    }

    const dateStr = dateObj.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });

    const timeStr = dateObj.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit'
    });

    const now = Date.now();
    const diffMs = dateObj.getTime() - now;
    let relative = 'Starts soon';

    if (diffMs > 0) {
      const hours = Math.floor(diffMs / (3600 * 1000));
      const mins = Math.floor((diffMs % (3600 * 1000)) / (60 * 1000));
      const days = Math.floor(hours / 24);

      if (days > 0) {
        relative = `Starts in ${days}d ${hours % 24}h`;
      } else if (hours > 0) {
        relative = `Starts in ${hours}h ${mins}m`;
      } else {
        relative = `Starts in ${mins}m`;
      }
    } else if (diffMs > -3600 * 1000 * 2) {
      relative = 'Starting now';
    } else {
      relative = 'Live Arena';
    }

    return {
      formatted: `${dateStr} • ${timeStr}`,
      dateOnly: dateStr,
      timeOnly: timeStr,
      relative,
      isExactDate: true
    };
  };

  const scheduleInfo = formatTournamentSchedule(tournament);

  const isLive = String(tournament?.status).toUpperCase() === 'LIVE' || String(tournament?.status).toUpperCase() === 'IN_PROGRESS';

  if (loading && !tournament) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center space-y-3 select-none ${
        isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#070D1B] text-white'
      }`}>
        <Head>
          <title>Loading Tournament... | NexPlay</title>
        </Head>
        <RefreshCw className={`w-8 h-8 animate-spin ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
        <p className={`text-xs font-game uppercase tracking-widest ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
          Loading Tournament Arena...
        </p>
      </div>
    );
  }

  return (
    <div className={`min-h-screen pb-28 font-sans select-none relative overflow-x-hidden ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#070D1B] text-white'
    }`}>
      <Head>
        <title>{tournamentTitle} | NexPlay GaaS</title>
      </Head>

      {/* Top Header */}
      <header className={`sticky top-0 z-40 backdrop-blur-md border-b px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between transition-colors ${
        isLush ? 'bg-[#F0FDF4]/90 border-[#BBF7D0]' : 'bg-[#070D1B]/95 border-[#1E293B]'
      }`}>
        <div className="flex items-center gap-3">
          <GameBackButton onClick={() => router.push('/tournaments')} />
          <h1 className="text-sm md:text-base font-game uppercase tracking-wider font-bold truncate max-w-[200px] md:max-w-md">
            {tournamentTitle}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <span className={`text-[11px] md:text-xs font-mono px-3 py-1 rounded-full border flex items-center gap-1.5 font-bold ${
            isLive 
              ? 'bg-[#DCFCE7] border-[#22C55E] text-[#15803D] animate-pulse'
              : String(tournament?.status).toUpperCase() === 'COMPLETED'
              ? 'bg-[#FEF08A] border-[#FACC15] text-[#854D0E]'
              : String(tournament?.status).toUpperCase() === 'CANCELLED'
              ? 'bg-[#FEE2E2] border-[#EF4444] text-[#B91C1C]'
              : isLush 
              ? 'bg-white border-[#BBF7D0] text-[#166534]' 
              : 'bg-[#0E1626] border-[#1E293B] text-[#38BDF8]'
          }`}>
            <span className={`w-2 h-2 rounded-full ${
              isLive ? 'bg-[#22C55E]' : String(tournament?.status).toUpperCase() === 'COMPLETED' ? 'bg-[#FACC15]' : String(tournament?.status).toUpperCase() === 'CANCELLED' ? 'bg-[#EF4444]' : 'bg-[#38BDF8]'
            }`} />
            <span>{String(tournament?.status || 'UPCOMING').toUpperCase()}</span>
          </span>
          <div className="md:hidden">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="w-full max-w-md md:max-w-6xl lg:max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 md:py-8 space-y-6">
        
        {/* Banner Hero Card */}
        <div className={`relative rounded-3xl overflow-hidden border shadow-xl ${
          isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
        }`}>
          <div className="h-48 md:h-64 lg:h-72 w-full relative overflow-hidden bg-black/40">
            <img
              src={tournamentImage}
              alt={tournamentTitle}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          </div>

          <div className="absolute bottom-4 left-4 right-4 md:bottom-6 md:left-6 md:right-6 flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl md:text-4xl font-game uppercase font-black text-white drop-shadow-lg tracking-wide">
                {tournamentTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-white text-xs font-mono font-medium shadow-sm">
                  <Calendar className="w-3.5 h-3.5 text-[#4ADE80]" />
                  <span>{scheduleInfo.formatted}</span>
                </div>
                {scheduleInfo.isExactDate && (
                  <div className="px-2.5 py-1 rounded-full bg-[#22C55E]/30 backdrop-blur-md border border-[#22C55E]/50 text-[#86EFAC] text-xs font-mono font-bold shadow-sm">
                    {scheduleInfo.relative}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Dual-Column Desktop Grid */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          {/* Left Column: Tabbed Content (8 cols on lg, 7 cols on md) */}
          <div className="md:col-span-7 lg:col-span-8 space-y-4">
            
            {/* Navigation Tabs */}
            <div className={`grid grid-cols-4 p-1.5 rounded-2xl border ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
            }`}>
              {[
                { key: 'about', label: 'About' },
                { key: 'rules', label: 'Rules' },
                { key: 'prizes', label: 'Prizes' },
                { key: 'participants', label: `Players (${registeredCount})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key as any)}
                  className={`py-2.5 rounded-xl text-xs md:text-sm font-bold transition-all ${
                    activeTab === tab.key
                      ? isLush
                        ? 'bg-[#DCFCE7] text-[#15803D] shadow-sm'
                        : 'bg-[#2563EB] text-white shadow-sm'
                      : isLush
                      ? 'text-[#475569] hover:text-black'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className={`p-4 md:p-6 rounded-3xl border space-y-4 shadow-sm ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
            }`}>
              {activeTab === 'about' && (
                <div className="space-y-4 text-xs md:text-sm leading-relaxed">
                  <p className={isLush ? 'text-[#334155]' : 'text-gray-300'}>
                    {tournament?.description || 'Competitive tournament hosted on NexPlay Arcade. Compete against verified players in real-time bracket matches to claim rewards, honors, and platform rating.'}
                  </p>

                  {/* Tournament Highlights */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <div className={`p-3.5 rounded-2xl border space-y-1 ${
                      isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                    }`}>
                      <span className="text-[10px] md:text-xs uppercase font-mono text-gray-400 block">Format</span>
                      <span className="font-bold font-game">{tournament?.format || `${maxPlayers}-Player Bracket`}</span>
                    </div>
                    <div className={`p-3.5 rounded-2xl border space-y-1 ${
                      isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                    }`}>
                      <span className="text-[10px] md:text-xs uppercase font-mono text-gray-400 block">Start Schedule</span>
                      <span className={`font-bold font-game flex items-center gap-1.5 text-xs truncate ${
                        isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'
                      }`}>
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{scheduleInfo.formatted}</span>
                      </span>
                    </div>
                    <div className={`p-3.5 rounded-2xl border space-y-1 ${
                      isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                    }`}>
                      <span className="text-[10px] md:text-xs uppercase font-mono text-gray-400 block">Match Window</span>
                      <span className="font-bold font-game">15m Window • 5m Check-in</span>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'rules' && (
                <div className="space-y-3 text-xs md:text-sm">
                  <div className={`p-3.5 rounded-2xl border space-y-1 ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                    <div className="font-bold text-[#16A34A] flex items-center gap-1.5">
                      <span>⏱️</span>
                      <span>1. Check-In & Strict 5-Minute Window</span>
                    </div>
                    <p className={`text-[11px] md:text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Both players must check in within 5 minutes of the round start. Failure to check in results in an automatic forfeit win for the ready opponent.
                    </p>
                  </div>

                  <div className={`p-3.5 rounded-2xl border space-y-1 ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                    <div className="font-bold text-[#F59E0B] flex items-center gap-1.5">
                      <span>🥊</span>
                      <span>2. Single Elimination Knockout</span>
                    </div>
                    <p className={`text-[11px] md:text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Winners advance directly to the next round in the bracket tree. A single loss eliminates a player from championship contention.
                    </p>
                  </div>

                  <div className={`p-3.5 rounded-2xl border space-y-1 ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                    <div className="font-bold text-[#38BDF8] flex items-center gap-1.5">
                      <span>🛡️</span>
                      <span>3. Smart Contract Escrow & Anti-Cheat</span>
                    </div>
                    <p className={`text-[11px] md:text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      All prize funds are locked in non-custodial smart contracts and distributed trustlessly upon Grand Finals conclusion.
                    </p>
                  </div>
                </div>
              )}

              {activeTab === 'prizes' && (
                <div className="space-y-3 text-xs md:text-sm">
                  {/* 1st Place */}
                  <div className={`p-3.5 md:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                    isLush ? 'bg-[#DCFCE7] border-[#86EFAC]' : 'bg-[#052E16] border-[#22C55E]'
                  }`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-2xl flex-shrink-0">🥇</span>
                      <div className="min-w-0">
                        <h4 className="font-bold text-sm md:text-base truncate">1st Place Champion</h4>
                        <span className={`text-[11px] font-mono block ${isLush ? 'text-[#166534]' : 'text-gray-400'}`}>
                          {maxPlayers <= 4 ? '70%' : '50%'} Pool (95%) • +1,500 XP
                        </span>
                      </div>
                    </div>
                    <div className="self-end sm:self-auto flex-shrink-0 text-right">
                      <span className={`font-mono font-black text-xs sm:text-sm md:text-base px-2.5 py-1 rounded-xl border inline-block ${
                        isLush ? 'bg-white/90 border-[#86EFAC] text-[#B45309]' : 'bg-black/40 border-emerald-500/30 text-yellow-400'
                      }`}>
                        {maxPlayers <= 4 
                          ? formatCryptoAmount(prizeAmount * 0.95 * 0.70, prizeCurrency) 
                          : formatCryptoAmount(prizeAmount * 0.95 * 0.50, prizeCurrency)}
                      </span>
                    </div>
                  </div>

                  {/* 2nd Place */}
                  <div className={`p-3.5 md:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                  }`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-2xl flex-shrink-0">🥈</span>
                      <div className="min-w-0">
                        <h4 className="font-bold text-sm md:text-base truncate">2nd Place Runner-Up</h4>
                        <span className={`text-[11px] font-mono block ${isLush ? 'text-[#166534]' : 'text-gray-400'}`}>
                          {maxPlayers <= 4 ? '30%' : '25%'} Pool (95%) • +800 XP
                        </span>
                      </div>
                    </div>
                    <div className="self-end sm:self-auto flex-shrink-0 text-right">
                      <span className={`font-mono font-black text-xs sm:text-sm md:text-base px-2.5 py-1 rounded-xl border inline-block ${
                        isLush ? 'bg-white/90 border-[#BBF7D0] text-[#B45309]' : 'bg-black/40 border-white/10 text-yellow-400'
                      }`}>
                        {maxPlayers <= 4 
                          ? formatCryptoAmount(prizeAmount * 0.95 * 0.30, prizeCurrency) 
                          : formatCryptoAmount(prizeAmount * 0.95 * 0.25, prizeCurrency)}
                      </span>
                    </div>
                  </div>

                  {/* 3rd & 4th Places (Semifinalists) for 8 & 16-player tournaments */}
                  {maxPlayers > 4 && (
                    <div className={`p-3.5 md:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                    }`}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl flex-shrink-0">🥉</span>
                        <div className="min-w-0">
                          <h4 className="font-bold text-sm md:text-base truncate">3rd & 4th Place (Semifinalists)</h4>
                          <span className={`text-[11px] font-mono block ${isLush ? 'text-[#166534]' : 'text-gray-400'}`}>
                            {maxPlayers >= 16 ? '10% each' : '12.5% each'} Pool • +400 XP
                          </span>
                        </div>
                      </div>
                      <div className="self-end sm:self-auto flex-shrink-0 text-right">
                        <span className={`font-mono font-black text-xs sm:text-sm md:text-base px-2.5 py-1 rounded-xl border inline-block ${
                          isLush ? 'bg-white/90 border-[#BBF7D0] text-[#166534]' : 'bg-black/40 border-white/10 text-[#38BDF8]'
                        }`}>
                          {maxPlayers >= 16 
                            ? `${formatCryptoAmount(prizeAmount * 0.95 * 0.10, prizeCurrency)} each`
                            : `${formatCryptoAmount(prizeAmount * 0.95 * 0.125, prizeCurrency)} each`}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* 5th to 8th Places (Quarterfinalists) for 16-player tournaments */}
                  {maxPlayers >= 16 && (
                    <div className={`p-3.5 md:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                    }`}>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-2xl flex-shrink-0">🎖️</span>
                        <div className="min-w-0">
                          <h4 className="font-bold text-sm md:text-base truncate">5th–8th Place (Quarterfinalists)</h4>
                          <span className={`text-[11px] font-mono block ${isLush ? 'text-[#166534]' : 'text-gray-400'}`}>
                            1.25% each Pool • +200 XP
                          </span>
                        </div>
                      </div>
                      <div className="self-end sm:self-auto flex-shrink-0 text-right">
                        <span className={`font-mono font-black text-xs sm:text-sm md:text-base px-2.5 py-1 rounded-xl border inline-block ${
                          isLush ? 'bg-white/90 border-[#BBF7D0] text-[#166534]' : 'bg-black/40 border-white/10 text-[#38BDF8]'
                        }`}>
                          {prizeAmount > 0 
                            ? `${formatCryptoAmount(prizeAmount * 0.95 * 0.0125, prizeCurrency)} each` 
                            : 'Honors & 200 XP'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* 5% Protocol Revenue Fee */}
                  <div className={`p-3 rounded-2xl border flex items-center justify-between opacity-80 ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14]/60 border-[#1E293B]'
                  }`}>
                    <div className="flex items-center gap-2.5">
                      <span className="text-lg">🏛️</span>
                      <div>
                        <h4 className="font-semibold text-xs md:text-sm text-gray-300">Protocol Revenue & Treasury</h4>
                        <span className={`text-[10px] font-mono ${isLush ? 'text-[#166534]' : 'text-gray-500'}`}>
                          5% automated platform maintenance & gas relay fee
                        </span>
                      </div>
                    </div>
                    <span className={`font-mono font-bold text-xs md:text-sm ${isLush ? 'text-[#166534]' : 'text-gray-400'}`}>
                      {formatCryptoAmount(prizeAmount * 0.05, prizeCurrency)}
                    </span>
                  </div>
                </div>
              )}

              {activeTab === 'participants' && (
                <div className="space-y-2">
                  {participantsList.length === 0 ? (
                    <div className={`py-8 text-center text-xs md:text-sm ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                      No players registered yet. Be the first to claim Seed #1!
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {participantsList.map((player: any, idx: number) => (
                        <div key={idx} className={`p-2.5 rounded-2xl border flex items-center gap-2.5 ${
                          isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                        }`}>
                          <div className="w-9 h-9 rounded-xl overflow-hidden bg-black/60 border border-white/20 flex-shrink-0">
                            <img
                              src={player.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${player.wallet || idx}`}
                              alt={player.username}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <h4 className={`text-xs md:text-sm font-bold truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{player.username}</h4>
                            <span className={`text-[10px] font-mono ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>Seed #{player.seed || idx + 1}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

          </div>

          {/* Right Column: Quick Overview & Actions (4 cols on lg, 5 cols on md) */}
          <div className="md:col-span-5 lg:col-span-4 space-y-4">
            
            {/* Tournament Meta Card */}
            <div className={`p-4 md:p-5 rounded-3xl border shadow-md space-y-3 ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
            }`}>
              <h3 className={`text-xs md:text-sm font-game uppercase tracking-wider flex items-center justify-between border-b pb-2 ${
                isLush ? 'text-[#0F172A] border-[#E2E8F0]' : 'text-white border-[#1E293B]'
              }`}>
                <span>Tournament Overview</span>
                <ShieldCheck className="w-4 h-4 text-[#22C55E]" />
              </h3>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className={isLush ? 'text-[#64748B]' : 'text-gray-400'}>Start Date:</span>
                  <span className={`font-bold font-mono text-[11px] ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    {scheduleInfo.dateOnly}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={isLush ? 'text-[#64748B]' : 'text-gray-400'}>Start Time:</span>
                  <span className={`font-bold font-mono text-[11px] flex items-center gap-1.5 ${
                    isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'
                  }`}>
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>{scheduleInfo.timeOnly}</span>
                  </span>
                </div>
                {scheduleInfo.isExactDate && (
                  <div className="flex items-center justify-between">
                    <span className={isLush ? 'text-[#64748B]' : 'text-gray-400'}>Status:</span>
                    <span className="font-bold text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#22C55E]/15 text-[#16A34A] border border-[#22C55E]/30">
                      {scheduleInfo.relative}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className={isLush ? 'text-[#64748B]' : 'text-gray-400'}>Game Format:</span>
                  <span className={`font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{tournament?.gameType || 'Chess 3D'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={isLush ? 'text-[#64748B]' : 'text-gray-400'}>Capacity:</span>
                  <span className={`font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{registeredCount}/{maxPlayers} Players</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={isLush ? 'text-[#64748B]' : 'text-gray-400'}>Entry Fee:</span>
                  <span className="font-bold text-[#22C55E]">{tournament?.entryFee || 'FREE'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={isLush ? 'text-[#64748B]' : 'text-gray-400'}>Network:</span>
                  <span className={`font-mono text-[11px] ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>{targetChainName}</span>
                </div>
              </div>
            </div>

            {/* Host Controls: Cancel & Refund Escrow */}
            {isHost && isUpcoming && (
              <div className={`p-4 rounded-3xl border space-y-2 ${
                isLush ? 'bg-[#FEF2F2] border-[#FECACA]' : 'bg-[#450A0A]/30 border-[#991B1B]'
              }`}>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold text-red-400 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-red-400" /> Host: Cancel Tournament
                    </h3>
                    <p className="text-[11px] text-gray-400">Reclaim 100% of escrowed prize</p>
                  </div>
                  <button
                    type="button"
                    onClick={openCancelModal}
                    disabled={isCancelling}
                    className="py-2 px-3.5 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-sm transition disabled:opacity-50"
                  >
                    {isCancelling ? 'Refunding...' : 'Cancel & Refund'}
                  </button>
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-1">
              <button
                onClick={() => {
                  playSound('button');
                  router.push(`/tournaments/${tournamentId}/bracket`);
                }}
                className={`w-full py-3.5 rounded-2xl font-game text-xs uppercase tracking-wider flex items-center justify-center gap-2 border shadow-md active:translate-y-0.5 transition-all ${
                  isLush 
                    ? 'bg-white hover:bg-[#F0FDF4] text-[#0F172A] border-[#BBF7D0]' 
                    : 'bg-[#0E1626] hover:bg-[#131E33] text-white border-[#1E293B]'
                }`}
              >
                <GitBranch className={`w-4 h-4 ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
                <span>View Interactive Bracket</span>
              </button>

              {/* Main CTA */}
              {String(tournament?.status).toUpperCase() === 'COMPLETED' ? (
                <button
                  onClick={() => {
                    playSound('button');
                    router.push(`/tournaments/${tournamentId}/champion`);
                  }}
                  className="w-full py-4 game-pill-btn game-pill-yellow text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
                >
                  <Trophy className="w-4 h-4 text-black" />
                  <span className="text-black font-black">🏆 View Champion Podium & Prizes</span>
                </button>
              ) : String(tournament?.status).toUpperCase() === 'LIVE' || String(tournament?.status).toUpperCase() === 'IN_PROGRESS' ? (
                <button
                  onClick={() => {
                    playSound('button');
                    router.push(`/tournaments/${tournamentId}/bracket`);
                  }}
                  className="w-full py-4 game-pill-btn game-pill-green text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
                >
                  <Swords className="w-4 h-4" />
                  <span>⚔️ Enter Live Match Arena</span>
                </button>
              ) : isUserRegistered ? (
                registeredCount >= maxPlayers ? (
                  <button
                    onClick={() => {
                      playSound('button');
                      router.push(`/tournaments/${tournamentId}/bracket`);
                    }}
                    className="w-full py-4 game-pill-btn game-pill-green text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
                  >
                    <Clock className="w-4 h-4" />
                    <span>⏳ Bracket Full — Waiting for Start</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      playSound('button');
                      router.push(`/tournaments/${tournamentId}/lobby`);
                    }}
                    className="w-full py-4 game-pill-btn game-pill-green text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
                  >
                    <Swords className="w-4 h-4" />
                    <span>Enter Match Lobby ({registeredCount}/{maxPlayers} Registered)</span>
                  </button>
                )
              ) : registeredCount >= maxPlayers ? (
                <button
                  onClick={() => {
                    playSound('button');
                    router.push(`/tournaments/${tournamentId}/bracket`);
                  }}
                  className="w-full py-4 game-pill-btn game-pill-blue text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
                >
                  <Users className="w-4 h-4" />
                  <span>🔒 Bracket Full ({maxPlayers}/{maxPlayers}) — Spectate</span>
                </button>
              ) : (
                <button
                  onClick={() => {
                    playSound('button');
                    router.push(`/tournaments/${tournamentId}/tasks`);
                  }}
                  className="w-full py-4 game-pill-btn game-pill-blue text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Register & Claim Seat ({registeredCount}/{maxPlayers})</span>
                </button>
              )}
            </div>

          </div>

        </div>
      </main>

      {/* Host Cancel Confirmation Modal */}
      <TransactionConfirmModal
        isOpen={isConfirmModalOpen}
        onClose={() => !isCancelling && setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmedCancel}
        isLoading={isCancelling}
        loadingMessage={loadingMessage}
        details={confirmDetails}
      />
    </div>
  );
}
