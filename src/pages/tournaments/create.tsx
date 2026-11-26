import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Sparkles, 
  ShieldCheck, 
  Coins, 
  Lock, 
  Loader2, 
  ArrowUpRight,
  Upload,
  Image as ImageIcon,
  Check,
  AlertCircle
} from 'lucide-react';
import { useAccount, useSendTransaction, useSwitchNetwork, useNetwork, usePublicClient } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { parseEther, parseUnits, encodeFunctionData } from 'viem';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';
import GameBackButton from '@/components/ui/GameBackButton';
import GameCloseButton from '@/components/ui/GameCloseButton';
import { useTelegram } from '@/hooks/useTelegram';
import { useDiscordSDK } from '@/providers/DiscordSDKProvider';
import TransactionConfirmModal, { TxConfirmDetails } from '@/components/tournament/TransactionConfirmModal';
import BridgeToBaseModal from '@/components/wallet/BridgeToBaseModal';
import { logUserOnchainActivity } from '@/lib/userActivity';
import { compressImage, TOURNAMENT_BANNER_LIMITS } from '@/utils/imageCompressor';
import { getEscrowContractAddress, isXLayerChain, UNIVERSAL_ESCROW_ABI } from '@/lib/escrowRegistry';

const ESCROW_ABI = UNIVERSAL_ESCROW_ABI;

const ERC20_ABI = [
  {
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'approve',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    name: 'allowance',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [],
    name: 'decimals',
    outputs: [{ name: '', type: 'uint8' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

const KNOWN_TOKENS: Record<string, { address: `0x${string}`; decimals: number; name: string }> = {
  USDC: {
    address: '0x036CbD53842c5426634e7929541eC2318f3dCF7e', // Base Sepolia USDC
    decimals: 6,
    name: 'USD Coin',
  },
};

export default function CreateTournamentPage() {
  const router = useRouter();
  const { address } = useAccount();
  const { chain } = useNetwork();
  const chainId = chain?.id;
  const { user: privyUser } = useUser();
  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });
  const { isTelegram, hapticImpact } = useTelegram();
  const { isDiscordActivity, guildId: discordGuildId, channelId: discordChannelId } = useDiscordSDK();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tournamentType, setTournamentType] = useState<'BRACKET' | 'LEADERBOARD'>('BRACKET');
  const [leagueDurationDays, setLeagueDurationDays] = useState<number>(3);
  const [selectedGame, setSelectedGame] = useState<'CHESS' | 'CHECKERS' | 'LUDO'>('CHESS');
  const [maxPlayers, setMaxPlayers] = useState<number>(8);
  const [isNftGated, setIsNftGated] = useState(false);
  const [nftContractAddress, setNftContractAddress] = useState('');
  const [isDiscordGated, setIsDiscordGated] = useState(false);
  const [discordRoleRequired, setDiscordRoleRequired] = useState('');
  const [prizeToken, setPrizeToken] = useState<'OKB' | 'ETH' | 'USDC' | 'NONE'>('OKB');
  const [prizeAmount, setPrizeAmount] = useState('0.05');
  const [bannerUrl, setBannerUrl] = useState('/images/chess_3d.jpg');
  const [isCompressingBanner, setIsCompressingBanner] = useState(false);
  const [compressedStats, setCompressedStats] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Confirming in Wallet...');

  const getTargetChainId = () => {
    if (prizeToken === 'OKB') {
      return chainId === 196 ? 196 : 1952;
    }
    return chainId === 8453 ? 8453 : 84532;
  };

  const handleBannerFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Please upload a valid image file (JPG, PNG, or WEBP)');
      return;
    }

    setIsCompressingBanner(true);
    const toastId = toast.loading('Auto-compressing image to optimized WebP...');

    try {
      const result = await compressImage(file, TOURNAMENT_BANNER_LIMITS);
      setBannerUrl(result.dataUrl);
      setCompressedStats(`${result.sizeFormatted} (${result.compressionRatio} optimized)`);
      toast.success(`Banner ready! ${result.originalSizeFormatted} → ${result.sizeFormatted}`, { id: toastId });
    } catch (err: any) {
      console.warn('Image compression notice:', err);
      toast.error(err.message || 'Image compression failed. Maximum file size is 1.5MB.', { id: toastId });
    } finally {
      setIsCompressingBanner(false);
    }
  };

  // Pre-confirmation modal state
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [confirmDetails, setConfirmDetails] = useState<TxConfirmDetails | null>(null);

  // Cross-chain bridge to Base modal state
  const [isBridgeModalOpen, setIsBridgeModalOpen] = useState(false);

  const { sendTransactionAsync } = useSendTransaction();
  const { switchNetworkAsync } = useSwitchNetwork();
  const publicClient = usePublicClient();

  const getPrizeSplits = (amountNum: number, token: string, players: number) => {
    if (players <= 4) {
      return [
        { place: '1st Place', percent: 70, amount: `${(amountNum * 0.70).toFixed(2)} ${token}` },
        { place: '2nd Place', percent: 30, amount: `${(amountNum * 0.30).toFixed(2)} ${token}` },
      ];
    }
    return [
      { place: '1st Place', percent: 50, amount: `${(amountNum * 0.50).toFixed(2)} ${token}` },
      { place: '2nd Place', percent: 25, amount: `${(amountNum * 0.25).toFixed(2)} ${token}` },
      { place: 'Semifinalists', percent: 25, amount: `${(amountNum * 0.125).toFixed(2)} ${token} each` },
    ];
  };

  const handlePreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Please provide a tournament title');
      return;
    }

    hapticImpact('medium');

    const numAmount = parseFloat(prizeAmount) || 0;
    const splits = prizeToken !== 'NONE' && numAmount > 0 
      ? getPrizeSplits(numAmount, prizeToken, maxPlayers) 
      : [];

    const targetChainId = getTargetChainId();
    const escrowTarget = getEscrowContractAddress(targetChainId);
    const chainName = isXLayerChain(targetChainId)
      ? (targetChainId === 196 ? 'OKX X Layer Mainnet' : 'OKX X Layer Testnet')
      : (targetChainId === 8453 ? 'Base Mainnet' : 'Base Sepolia Testnet');

    setConfirmDetails({
      actionTitle: 'Deposit & Fund Tournament Escrow',
      tournamentTitle: title.trim(),
      gameFormat: selectedGame === 'CHESS' ? 'Chess 3D' : selectedGame === 'CHECKERS' ? 'Checkers' : 'Ludo 4P',
      maxPlayers,
      tokenSymbol: prizeToken,
      amount: prizeToken !== 'NONE' ? prizeAmount : '0',
      chainId: targetChainId,
      chainName,
      contractAddress: escrowTarget,
      splits,
    });

    setIsConfirmModalOpen(true);
  };

  const executeConfirmedCreation = async () => {
    setIsSubmitting(true);
    setLoadingMessage('Reserving tournament onchain...');

    const targetChainId = getTargetChainId();
    const escrowTarget = getEscrowContractAddress(targetChainId);
    const isXLayer = isXLayerChain(targetChainId);

    try {
      // 1. Check & auto-switch chain if required
      if (switchNetworkAsync && chainId !== targetChainId) {
        const targetName = isXLayer ? 'OKX X Layer' : 'Base';
        setLoadingMessage(`Switching to ${targetName} network...`);
        try {
          await switchNetworkAsync(targetChainId);
        } catch (switchErr: any) {
          toast.error(`Please switch to ${isXLayer ? 'OKX X Layer Testnet' : 'Base Sepolia'} in your wallet`);
          setIsSubmitting(false);
          return;
        }
      }

      // 2. Reserve official tournament ID and onchain bytes32 key from backend
      const reserveRes = await api.tournaments.reserve();
      const tournamentId = reserveRes.id;
      const escrowBytes32Id = reserveRes.escrowTournamentId;

      let escrowTxHash: string | null = null;
      const numAmount = parseFloat(prizeAmount) || 0;

      // 3. Execute On-chain Escrow Deposit if prize funding is configured
      if (prizeToken !== 'NONE' && numAmount > 0 && effectiveAddress && sendTransactionAsync) {
        if (prizeToken === 'OKB') {
          setLoadingMessage('Confirm OKB Deposit in Wallet...');
          toast.loading('Confirming prize escrow deposit on OKX X Layer...', { id: 'escrow' });

          const valueWei = parseEther((prizeAmount || '0') as `${number}`);
          const data = encodeFunctionData({
            abi: ESCROW_ABI,
            functionName: 'fundTournamentOKB',
            args: [escrowBytes32Id],
          });

          const tx = await sendTransactionAsync({
            chainId: targetChainId,
            to: escrowTarget,
            data,
            value: valueWei,
            account: effectiveAddress as `0x${string}`,
          } as any);

          const hash = typeof tx === 'string' ? tx : (tx as any)?.hash;
          escrowTxHash = hash || null;
          if (publicClient && hash) {
            setLoadingMessage('Waiting for X Layer confirmation...');
            await publicClient.waitForTransactionReceipt({ hash: hash as `0x${string}` });
          }
        } else if (prizeToken === 'ETH') {
          setLoadingMessage('Confirm ETH Deposit in Wallet...');
          toast.loading('Confirming prize escrow deposit on Base...', { id: 'escrow' });

          const valueWei = parseEther((prizeAmount || '0') as `${number}`);
          const data = encodeFunctionData({
            abi: ESCROW_ABI,
            functionName: 'fundTournamentETH',
            args: [escrowBytes32Id],
          });

          const tx = await sendTransactionAsync({
            chainId: targetChainId,
            to: escrowTarget,
            data,
            value: valueWei,
            account: effectiveAddress as `0x${string}`,
          } as any);

          const hash = typeof tx === 'string' ? tx : (tx as any)?.hash;
          escrowTxHash = hash || null;
          if (publicClient && hash) {
            setLoadingMessage('Waiting for Base confirmation...');
            await publicClient.waitForTransactionReceipt({ hash: hash as `0x${string}` });
          }
        } else if (prizeToken === 'USDC') {
          const tokenInfo = KNOWN_TOKENS.USDC;
          const rawAmount = parseUnits((prizeAmount || '0') as `${number}`, tokenInfo.decimals);

          // Step A: Check Allowance and Approve if needed
          if (publicClient) {
            setLoadingMessage('Checking token allowance...');
            const allowance = (await publicClient.readContract({
              address: tokenInfo.address,
              abi: ERC20_ABI,
              functionName: 'allowance',
              args: [effectiveAddress as `0x${string}`, escrowTarget],
            })) as bigint;

            if (allowance < rawAmount) {
              setLoadingMessage('Approve USDC in Wallet...');
              toast.loading('Step 1/2: Approving USDC deposit...', { id: 'escrow' });
              const approveData = encodeFunctionData({
                abi: ERC20_ABI,
                functionName: 'approve',
                args: [escrowTarget, rawAmount],
              });

              const approveTx = await sendTransactionAsync({
                chainId: targetChainId,
                to: tokenInfo.address,
                data: approveData,
                account: effectiveAddress as `0x${string}`,
              } as any);

              const approveHash = typeof approveTx === 'string' ? approveTx : (approveTx as any)?.hash;
              if (approveHash) {
                await publicClient.waitForTransactionReceipt({ hash: approveHash as `0x${string}` });
              }
            }
          }

          // Step B: Deposit ERC20 into TournamentPrizeEscrow
          setLoadingMessage('Confirm Escrow Deposit in Wallet...');
          toast.loading('Step 2/2: Depositing USDC into Escrow...', { id: 'escrow' });

          const fundData = encodeFunctionData({
            abi: ESCROW_ABI,
            functionName: 'fundTournamentERC20',
            args: [escrowBytes32Id, tokenInfo.address, rawAmount],
          });

          const depositTx = await sendTransactionAsync({
            chainId: targetChainId,
            to: escrowTarget,
            data: fundData,
            account: effectiveAddress as `0x${string}`,
          } as any);

          const hash = typeof depositTx === 'string' ? depositTx : (depositTx as any)?.hash;
          escrowTxHash = hash || null;
          if (publicClient && hash) {
            setLoadingMessage('Waiting for Base confirmation...');
            await publicClient.waitForTransactionReceipt({ hash: hash as `0x${string}` });
          }
        }

        toast.success('Prize pool safely escrowed onchain!', { id: 'escrow' });

        // 4. Log to User Onchain Activity Store
        if (escrowTxHash) {
          logUserOnchainActivity({
            type: 'TOURNAMENT_ESCROW_DEPOSIT',
            title: `Funded Tournament: ${title.trim()}`,
            description: `Deposited ${prizeAmount} ${prizeToken} prize pool into Escrow Vault`,
            txHash: escrowTxHash,
            chainId: targetChainId,
            walletAddress: effectiveAddress,
            amount: prizeAmount,
            tokenSymbol: prizeToken,
            status: 'CONFIRMED',
          });
        }
      }

      // 5. Publish to Database
      const now = new Date();
      const payload = {
        id: tournamentId,
        name: title.trim(),
        title: title.trim(),
        description: description.trim(),
        gameType: selectedGame,
        gameKey: selectedGame.toLowerCase(),
        tournamentType,
        format: tournamentType === 'LEADERBOARD' ? 'Round-Robin League' : 'Single Elimination',
        leagueDurationDays: tournamentType === 'LEADERBOARD' ? leagueDurationDays : null,
        startDate: now.toISOString(),
        endDate: tournamentType === 'LEADERBOARD'
          ? new Date(now.getTime() + leagueDurationDays * 24 * 60 * 60 * 1000).toISOString()
          : new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString(),
        maxPlayers,
        status: 'upcoming',
        isNftGated,
        contractAddress: isNftGated ? nftContractAddress.trim() : null,
        isDiscordGated,
        discordGuildId: isDiscordGated ? (discordGuildId || null) : null,
        discordChannelId: isDiscordGated ? (discordChannelId || null) : null,
        discordRoleRequirement: isDiscordGated ? discordRoleRequired.trim() : null,
        prizePool: prizeToken !== 'NONE' ? `${prizeAmount} ${prizeToken}` : 'Bragging Rights & SR',
        prizeToken,
        prizeAmount: prizeToken !== 'NONE' ? parseFloat(prizeAmount) : 0,
        escrowTxHash,
        escrowTournamentId: escrowBytes32Id,
        bannerImage: bannerUrl,
        organizerAddress: effectiveAddress || '0x0000000000000000000000000000000000000000',
        registeredCount: 0,
        participants: [],
      };

      await api.tournaments.create(payload);
      toast.success('Tournament created and live!');
      setIsConfirmModalOpen(false);
      router.push(`/tournaments/${tournamentId}`);
    } catch (err: any) {
      console.error('[Create Tournament Error]:', err);
      toast.error(err?.message || 'Failed to create tournament');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070D1B] text-white selection:bg-[#2563EB] selection:text-white pb-24">
      <Head>
        <title>Create Tournament | NexPlay GaaS</title>
      </Head>

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#070D1B]/95 backdrop-blur-md border-b border-[#1E293B] px-4 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <GameBackButton onClick={() => router.push('/tournaments')} />
          <div>
            <h1 className="text-base font-bold text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#F59E0B]" />
              Host a Community Tournament
            </h1>
            <p className="text-[11px] text-gray-400">Launch an on-chain tournament with Discord & NFT gating</p>
          </div>
        </div>
        <GameCloseButton onClick={() => router.push('/tournaments')} />
      </header>

      <main className="w-full max-w-2xl md:max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
        <form onSubmit={handlePreSubmit} className="space-y-6">
          {/* Section 1: Basic Info */}
          <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-gray-200 uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#3B82F6]" />
              Tournament Details
            </h2>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1.5">Tournament Title</label>
              <input
                type="text"
                placeholder="e.g. Base Gods Chess Championship 2026"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full bg-[#070D1B] border border-[#1E293B] focus:border-[#3B82F6] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-500 outline-none transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1.5">Game Format</label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { key: 'CHESS', label: 'Chess 3D', icon: '♟️' },
                  { key: 'CHECKERS', label: 'Checkers', icon: '🔴' },
                  { key: 'LUDO', label: 'Ludo 4P', icon: '🎲' },
                ].map((game) => (
                  <button
                    key={game.key}
                    type="button"
                    onClick={() => setSelectedGame(game.key as any)}
                    className={`flex flex-col items-center justify-center p-3.5 rounded-xl border transition ${
                      selectedGame === game.key
                        ? 'bg-[#2563EB]/20 border-[#3B82F6] text-white shadow-lg shadow-[#2563EB]/10'
                        : 'bg-[#070D1B] border-[#1E293B] text-gray-400 hover:border-gray-700'
                    }`}
                  >
                    <span className="text-2xl mb-1">{game.icon}</span>
                    <span className="text-xs font-bold">{game.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1.5">Tournament Structure</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setTournamentType('BRACKET')}
                  className={`p-3.5 rounded-xl border text-left transition ${
                    tournamentType === 'BRACKET'
                      ? 'bg-[#2563EB]/20 border-[#3B82F6] text-white shadow-md'
                      : 'bg-[#070D1B] border-[#1E293B] text-gray-400 hover:border-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">⚔️</span>
                    <span className="text-xs font-bold">Single Elimination Bracket</span>
                  </div>
                  <p className="text-[11px] text-gray-400">Fast knockout rounds. Winners advance directly to finals.</p>
                </button>

                <button
                  type="button"
                  onClick={() => setTournamentType('LEADERBOARD')}
                  className={`p-3.5 rounded-xl border text-left transition ${
                    tournamentType === 'LEADERBOARD'
                      ? 'bg-[#10B981]/20 border-[#10B981] text-white shadow-md'
                      : 'bg-[#070D1B] border-[#1E293B] text-gray-400 hover:border-gray-700'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">📊</span>
                    <span className="text-xs font-bold">Round-Robin Leaderboard</span>
                  </div>
                  <p className="text-[11px] text-gray-400">All vs all season. Ranked on 3 pts/win, 1 pt/draw table.</p>
                </button>
              </div>
            </div>

            {tournamentType === 'LEADERBOARD' && (
              <div className="p-4 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[#34D399] flex items-center gap-1.5">
                    <span>🗓️ Season Duration Window</span>
                  </label>
                  <span className="text-[10px] text-gray-300">Open window to play all fixtures</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setLeagueDurationDays(3)}
                    className={`p-3 rounded-xl border text-center transition ${
                      leagueDurationDays === 3
                        ? 'bg-[#10B981] border-[#34D399] text-white font-bold'
                        : 'bg-[#070D1B] border-[#1E293B] text-gray-400 hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-bold">3 Days (Weekend Cup)</div>
                    <div className="text-[10px] opacity-80 mt-0.5">Short sprint league window</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLeagueDurationDays(7)}
                    className={`p-3 rounded-xl border text-center transition ${
                      leagueDurationDays === 7
                        ? 'bg-[#10B981] border-[#34D399] text-white font-bold'
                        : 'bg-[#070D1B] border-[#1E293B] text-gray-400 hover:text-white'
                    }`}
                  >
                    <div className="text-xs font-bold">7 Days (Weekly League)</div>
                    <div className="text-[10px] opacity-80 mt-0.5">Flexible week-long season</div>
                  </button>
                </div>
                <p className="text-[11px] text-[#A7F3D0]">
                  💡 All {maxPlayers - 1} fixtures per participant are generated at kickoff using Berger circle pairing. Players can complete their matches flexibly anytime during the {leagueDurationDays}-day window.
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                Max Players {tournamentType === 'LEADERBOARD' ? '(League Size)' : '(Single Elimination)'}
              </label>
              <div className="grid grid-cols-5 gap-2">
                {[4, 8, 16, 32, 64].map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setMaxPlayers(size)}
                    className={`py-2.5 rounded-xl border text-xs font-bold transition ${
                      maxPlayers === size
                        ? 'bg-[#2563EB] border-[#3B82F6] text-white shadow-md'
                        : 'bg-[#070D1B] border-[#1E293B] text-gray-400 hover:border-gray-700'
                    }`}
                  >
                    {size} Players
                  </button>
                ))}
              </div>
            </div>

            {/* Tournament Banner with Client-Side Auto-Compressor */}
            <div className="pt-2 border-t border-white/5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <label className="block text-xs font-semibold text-gray-300">Tournament Banner</label>
                  <p className="text-[11px] text-gray-400">Max upload limit: 1.5MB (Auto-compressed to high-speed WebP)</p>
                </div>
                {compressedStats && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#10B981]/20 text-[#34D399] border border-[#10B981]/40">
                    ⚡ {compressedStats}
                  </span>
                )}
              </div>

              {/* Banner Presets & Upload Picker */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Chess 3D', url: '/images/chess_3d.jpg' },
                  { label: 'Checkers', url: '/images/checkers_3d.jpg' },
                  { label: 'Ludo 3D', url: '/images/ludo_3d.jpg' },
                ].map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => {
                      setBannerUrl(preset.url);
                      setCompressedStats(null);
                    }}
                    className={`p-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition ${
                      bannerUrl === preset.url
                        ? 'bg-[#2563EB]/20 border-[#3B82F6] text-white'
                        : 'bg-[#070D1B] border-[#1E293B] text-gray-400 hover:text-white'
                    }`}
                  >
                    {bannerUrl === preset.url && <Check className="w-3 h-3 text-[#3B82F6]" />}
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>

              {/* Custom Image Upload Dropzone */}
              <label className="relative border-2 border-dashed border-[#1E293B] hover:border-[#3B82F6]/60 rounded-xl p-3.5 flex items-center justify-between cursor-pointer transition group bg-[#070D1B]">
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/jpg"
                  onChange={handleBannerFileChange}
                  disabled={isCompressingBanner}
                  className="hidden"
                />
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#0E1424] border border-[#1E293B] flex items-center justify-center text-gray-400 group-hover:text-white">
                    {isCompressingBanner ? (
                      <Loader2 className="w-5 h-5 animate-spin text-[#3B82F6]" />
                    ) : (
                      <Upload className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-gray-200 block group-hover:text-[#3B82F6]">
                      {isCompressingBanner ? 'Compressing Image...' : 'Upload Custom Banner'}
                    </span>
                    <span className="text-[10px] text-gray-500">
                      PNG, JPG, WEBP • Auto-downscaled to 1200x630
                    </span>
                  </div>
                </div>

                {bannerUrl && !bannerUrl.startsWith('/images/') && (
                  <div className="w-12 h-8 rounded-md overflow-hidden border border-[#3B82F6] flex-shrink-0">
                    <img src={bannerUrl} alt="Preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </label>
            </div>
          </div>

          {/* Section 2: Gating Options */}
          <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-gray-200 uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#10B981]" />
              Access & Community Gating
            </h2>

            {/* Discord Role-Gating */}
            <div className="p-4 bg-[#070D1B] border border-[#1E293B] rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span className="text-[#5865F2]">🎮</span> Discord Role Gate
                  </h3>
                  <p className="text-[11px] text-gray-400">Require participants to hold a specific Discord role</p>
                </div>
                <input
                  type="checkbox"
                  checked={isDiscordGated}
                  onChange={(e) => setIsDiscordGated(e.target.checked)}
                  className="w-4 h-4 accent-[#5865F2] cursor-pointer"
                />
              </div>

              {isDiscordGated && (
                <div className="pt-2 space-y-2">
                  <label className="block text-[11px] font-semibold text-gray-300">Required Role Name or ID</label>
                  <input
                    type="text"
                    placeholder="e.g. OG Member, VIP, or role ID"
                    value={discordRoleRequired}
                    onChange={(e) => setDiscordRoleRequired(e.target.value)}
                    className="w-full bg-[#0B132B] border border-[#1E293B] focus:border-[#5865F2] rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 outline-none"
                  />
                  <div className="p-2.5 rounded-lg bg-[#5865F2]/10 border border-[#5865F2]/30 text-[11px] text-[#A5B4FC] flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-[#818CF8] flex-shrink-0 mt-0.5" />
                    <span>
                      <strong>Bot Role Hierarchy Tip:</strong> Ensure the <strong>NexPlay Bot</strong> role is positioned above the target role in your Discord Server Settings so the bot can verify and assign roles.
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* NFT-Gating */}
            <div className="p-4 bg-[#070D1B] border border-[#1E293B] rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#F59E0B]" /> NFT Holder Gate
                  </h3>
                  <p className="text-[11px] text-gray-400">Only verified NFT collection holders can register</p>
                </div>
                <input
                  type="checkbox"
                  checked={isNftGated}
                  onChange={(e) => setIsNftGated(e.target.checked)}
                  className="w-4 h-4 accent-[#F59E0B] cursor-pointer"
                />
              </div>

              {isNftGated && (
                <div className="pt-2">
                  <label className="block text-[11px] font-semibold text-gray-300 mb-1">ERC-721 / ERC-1155 Contract Address</label>
                  <input
                    type="text"
                    placeholder="0x... (on Base, Ethereum, or Polygon)"
                    value={nftContractAddress}
                    onChange={(e) => setNftContractAddress(e.target.value)}
                    className="w-full bg-[#0B132B] border border-[#1E293B] focus:border-[#F59E0B] rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 outline-none font-mono"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Prize Pool Escrow */}
          <div className="bg-[#0B132B]/80 border border-[#1E293B] rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-gray-200 uppercase tracking-wider flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#F59E0B]" />
              Prize Pool Escrow
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { key: 'OKB', label: 'OKB (X Layer)', icon: '🟧' },
                { key: 'USDC', label: 'USDC (Base)', icon: '💵' },
                { key: 'ETH', label: 'ETH (Base)', icon: '🔷' },
                { key: 'NONE', label: 'No Prize Pool', icon: '🎮' },
              ].map((token) => (
                <button
                  key={token.key}
                  type="button"
                  onClick={() => {
                    setPrizeToken(token.key as any);
                    if (token.key === 'OKB' && prizeAmount === '100') {
                      setPrizeAmount('0.05');
                    } else if (token.key === 'USDC' && prizeAmount === '0.05') {
                      setPrizeAmount('100');
                    }
                  }}
                  className={`flex flex-col items-center justify-center p-3 rounded-xl border transition ${
                    prizeToken === token.key
                      ? 'bg-[#2563EB]/20 border-[#3B82F6] text-white shadow-lg shadow-[#2563EB]/20'
                      : 'bg-[#070D1B] border-[#1E293B] text-gray-400 hover:border-gray-700'
                  }`}
                >
                  <span className="text-xl mb-1">{token.icon}</span>
                  <span className="text-xs font-bold">{token.label}</span>
                </button>
              ))}
            </div>

            {prizeToken !== 'NONE' && (
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">Prize Pool Amount ({prizeToken})</label>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    value={prizeAmount}
                    onChange={(e) => setPrizeAmount(e.target.value)}
                    placeholder={prizeToken === 'OKB' ? '0.05' : '100'}
                    className="w-full bg-[#070D1B] border border-[#1E293B] focus:border-[#3B82F6] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-500 outline-none"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-gray-400">
                    {prizeToken}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
                  <span className="text-[11px] text-gray-400">
                    {prizeToken === 'OKB' ? 'Need OKB on X Layer Testnet?' : 'Need funds on Base?'}
                  </span>
                  {prizeToken === 'OKB' ? (
                    <a
                      href="https://www.okx.com/xlayer/faucet"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-[#F59E0B] hover:text-[#FBBF24] flex items-center gap-1 transition hover:underline"
                    >
                      <span>Claim OKX X Layer Testnet Faucet</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsBridgeModalOpen(true)}
                      className="text-[11px] font-bold text-[#3B82F6] hover:text-[#60A5FA] flex items-center gap-1 transition hover:underline"
                    >
                      <span>Bridge from other chains (Relay / Jumper)</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-gray-500 mt-1.5">
                  🛡️ Funds are held securely by <span className="text-gray-300 font-mono">TournamentPrizeEscrow.sol</span> and auto-released to the champion's wallet upon Grand Finals conclusion.
                </p>
              </div>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-4 rounded-xl font-black text-sm uppercase tracking-wider bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white shadow-lg shadow-[#2563EB]/25 flex items-center justify-center gap-2 transition active:scale-[0.99] disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                {loadingMessage}
              </>
            ) : (
              <>
                <Trophy className="w-5 h-5" />
                Review & Launch Tournament ({maxPlayers} Bracket)
              </>
            )}
          </button>
        </form>
      </main>

      {/* Plain English Confirmation Modal */}
      <TransactionConfirmModal
        isOpen={isConfirmModalOpen}
        onClose={() => !isSubmitting && setIsConfirmModalOpen(false)}
        onConfirm={executeConfirmedCreation}
        isLoading={isSubmitting}
        loadingMessage={loadingMessage}
        details={confirmDetails}
      />

      {/* Cross-chain Bridge to Base Modal */}
      <BridgeToBaseModal
        isOpen={isBridgeModalOpen}
        onClose={() => setIsBridgeModalOpen(false)}
        userAddress={effectiveAddress}
        recommendedAmount={prizeAmount}
        recommendedToken={prizeToken}
        reason="Fund Tournament Prize Pool"
      />
    </div>
  );
}
