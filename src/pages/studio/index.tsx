import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Upload, 
  Image as ImageIcon, 
  Loader2, 
  RefreshCw, 
  Coins, 
  Gift, 
  Ticket, 
  Copy, 
  Sliders, 
  ShieldCheck,
  ExternalLink,
  Share2,
  Flame
} from 'lucide-react';
import GameBackButton from '@/components/ui/GameBackButton';
import GameCloseButton from '@/components/ui/GameCloseButton';
import GameSprite from '@/components/ui/GameSprite';
import CustomGameSelect from '@/components/ui/CustomGameSelect';
import TokenSelectDropdown from '@/components/ui/TokenSelectDropdown';
import GameDateTimePicker from '@/components/ui/GameDateTimePicker';
import CollabWlAnnouncementVideo from '@/components/studio/CollabWlAnnouncementVideo';
import CollabWlModal from '@/components/studio/CollabWlModal';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { useAccount, useSendTransaction, useNetwork, useSwitchNetwork } from 'wagmi';
import { encodeFunctionData, parseEther, parseUnits } from 'viem';
import { playSound } from '@/utils/sound';
import { ONCHAIN_PRIZES_ENABLED, REAL_MONEY_DISABLED_MESSAGE } from '@/lib/env';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';

export interface WalletTokenHolding {
  symbol: string;
  name: string;
  balance: string;
  decimals: number;
  icon: string;
  contractAddress?: string;
  chain?: string;
  chainId?: number;
  openSeaUrl?: string;
}

export interface WalletNftHolding {
  contractAddress: string;
  tokenId: string;
  name: string;
  collectionName: string;
  image: string;
  chain: string;
  chainId?: number;
  openSeaUrl?: string;
}

export interface PartnerCollection {
  name: string;
  contractAddress: string;
  logo?: string;
  chain?: string;
}

export interface StudioProject {
  id: string;
  name: string;
  slug: string;
  badge: string;
  category: string;
  avatar: string;
  banner: string;
  holders: string;
  tournaments: number;
  players: string;
  verified: boolean;
  chain: string;
  contractAddress: string;
  floorPrice: string;
  totalSupply: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  boardTheme: string;
  headingFont: string;
  bodyFont: string;
  bgStyle: 'gradient' | 'image' | 'pattern';
  enabledGames: { chess: boolean; checkers: boolean; ludo: boolean };
  features: { tournaments: boolean; leaderboards: boolean; chat: boolean; nftGating: boolean };
  xpMultiplier: number;
  sponsoredPrizePool: string;
  socials: { website?: string; x: string; discord: string; telegram: string };
  partnerCollections?: PartnerCollection[];
}

export default function StudioMasterPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { chain } = useNetwork();
  const { switchNetworkAsync } = useSwitchNetwork();
  const { sendTransactionAsync } = useSendTransaction();

  // Active Screen View
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'customization'>('dashboard');
  const [customizationSubTab, setCustomizationSubTab] = useState<'branding' | 'games' | 'assets'>('branding');
  const [dashboardNavTab, setDashboardNavTab] = useState<'dashboard' | 'projects' | 'tournaments' | 'analytics' | 'settings'>('dashboard');

  // Deployed Onchain State
  const [deployedTxHash, setDeployedTxHash] = useState<string | null>(null);
  const [deployedChainId, setDeployedChainId] = useState<number>(84532);

  const getExplorerTxUrl = (cId: number, hash: string) => {
    if (!hash) return '#';
    switch (cId) {
      case 8453:
        return `https://basescan.org/tx/${hash}`;
      case 84532:
        return `https://sepolia.basescan.org/tx/${hash}`;
      case 57073:
        return `https://explorer.inkonchain.com/tx/${hash}`;
      case 763373:
        return `https://explorer-sepolia.inkonchain.com/tx/${hash}`;
      case 42161:
        return `https://arbiscan.io/tx/${hash}`;
      case 421614:
        return `https://sepolia.arbiscan.io/tx/${hash}`;
      case 11155111:
        return `https://sepolia.etherscan.io/tx/${hash}`;
      case 1:
        return `https://etherscan.io/tx/${hash}`;
      default:
        return `https://sepolia.basescan.org/tx/${hash}`;
    }
  };

  // Active Projects List
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');

  // Step 1: Project Metadata & Contract Auto-Fill State
  const [contractAddress, setContractAddress] = useState('');
  const [detectedChain, setDetectedChain] = useState('EVM');
  const [detectedChainId, setDetectedChainId] = useState<number>(0);
  const [projectName, setProjectName] = useState('');
  const [projectSlug, setProjectSlug] = useState('');
  const [shortDesc, setShortDesc] = useState('');
  const [projectLogo, setProjectLogo] = useState('');
  const [projectBanner, setProjectBanner] = useState('');
  const [isInspectingContract, setIsInspectingContract] = useState(false);

  // Mandatory Social Accounts State
  const [socialX, setSocialX] = useState('');
  const [socialDiscord, setSocialDiscord] = useState('');
  const [socialTelegram, setSocialTelegram] = useState('');
  const [socialWebsite, setSocialWebsite] = useState('');

  // Step 2: Partnership & Gating Rules State
  const [isNftGated, setIsNftGated] = useState(true);
  const [partnerContracts, setPartnerContracts] = useState<PartnerCollection[]>([]);
  const [newPartnerInput, setNewPartnerInput] = useState('');
  const [isAddingPartner, setIsAddingPartner] = useState(false);

  // Step 3: Games Toggles & Board Skins
  const [gameChess, setGameChess] = useState(true);
  const [gameCheckers, setGameCheckers] = useState(true);
  const [gameLudo, setGameLudo] = useState(true);
  const [boardTheme, setBoardTheme] = useState('cyber_neon');
  const [xpMultiplier, setXpMultiplier] = useState(25);

  // Step 4: Multi-Asset Prize Pool & Tournament Scheduler State
  const [newTourneyTitle, setNewTourneyTitle] = useState('');
  const [newTourneyGame, setNewTourneyGame] = useState('chess');
  const [tourneyFormatType, setTourneyFormatType] = useState<'BRACKET' | 'LEADERBOARD'>('BRACKET');
  const [leaderboardDuration, setLeaderboardDuration] = useState('72'); // default 3 days
  const [leaderboardMinPlayers, setLeaderboardMinPlayers] = useState('8'); // minimum players cap to award prizes
  const [newTourneyPlayers, setNewTourneyPlayers] = useState('16');
  const [prizePoolType, setPrizePoolType] = useState<'TOKEN' | 'NFT' | 'WL'>('TOKEN');
  const [newTourneyPrize, setNewTourneyPrize] = useState('1.0');
  const [newTourneyPrizeToken, setNewTourneyPrizeToken] = useState<string>('ETH');
  const [wlSpotsCount, setWlSpotsCount] = useState('10');
  const [isCollabModalOpen, setIsCollabModalOpen] = useState(false);
  const [nftPrizeContract, setNftPrizeContract] = useState('');
  const [nftPrizeTokenId, setNftPrizeTokenId] = useState('');
  const [newTourneyEntryType, setNewTourneyEntryType] = useState<'FREE' | 'PAID'>('FREE');
  const [newTourneyEntryFee, setNewTourneyEntryFee] = useState('0.005');
  const [newTourneyDesc, setNewTourneyDesc] = useState('');

  // Competition Start Time & Registration Window
  const [newTourneyStartTime, setNewTourneyStartTime] = useState(() => {
    const d = new Date(Date.now() + 2 * 3600 * 1000);
    return d.toISOString().slice(0, 16);
  });
  const [newTourneyRegWindow, setNewTourneyRegWindow] = useState('24h');

  // Escrow Funding Modal State
  const [isFundingModalOpen, setIsFundingModalOpen] = useState(false);
  const [isFundingSubmitting, setIsFundingSubmitting] = useState(false);
  const [createdTournament, setCreatedTournament] = useState<any | null>(null);

  // Real Backend Sourced Analytics State
  const [analyticsData, setAnalyticsData] = useState<{
    activePlayers: number;
    matchesPlayed: number;
    prizeVolume: string;
    tournamentCups: number;
    recentTournaments: any[];
  }>({
    activePlayers: 0,
    matchesPlayed: 0,
    prizeVolume: '0.0 ETH',
    tournamentCups: 0,
    recentTournaments: [],
  });
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false);

  // Founder Wallet Holdings Scanner State
  const [walletTokens, setWalletTokens] = useState<WalletTokenHolding[]>([
    { symbol: 'ETH', name: 'Ethereum Native', balance: '0.0000', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png', chain: 'Base Sepolia', chainId: 84532 },
  ]);
  const [selectedWalletToken, setSelectedWalletToken] = useState<WalletTokenHolding | null>(null);
  const [walletNfts, setWalletNfts] = useState<WalletNftHolding[]>([]);
  const [isScanningHoldings, setIsScanningHoldings] = useState(false);
  const [selectedWalletNft, setSelectedWalletNft] = useState<WalletNftHolding | null>(null);
  const [isCustomNftMode, setIsCustomNftMode] = useState(false);

  // Scan Founder Wallet Holdings for Tokens and NFTs
  const scanWalletHoldings = async (targetAddr?: string) => {
    const scanAddress = targetAddr || address;
    if (!scanAddress) return;
    setIsScanningHoldings(true);
    try {
      const data = await fetch(`/api/wallet/holdings?address=${encodeURIComponent(scanAddress)}&chain=${encodeURIComponent(detectedChain)}`).then(r => r.json());
      if (data && data.success) {
        if (data.tokens && data.tokens.length > 0) {
          setWalletTokens(data.tokens);
          if (!selectedWalletToken) {
            setSelectedWalletToken(data.tokens[0]);
            setNewTourneyPrizeToken(data.tokens[0].symbol);
          }
        }
        if (data.nfts) {
          setWalletNfts(data.nfts);
        }
      }
    } catch (err) {
      console.warn('Holdings scan error:', err);
    } finally {
      setIsScanningHoldings(false);
    }
  };

  useEffect(() => {
    scanWalletHoldings(address);
  }, [address, detectedChain, contractAddress]);

  // File Upload Refs
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  // Fetch real backend analytics
  const fetchAnalytics = async () => {
    setIsLoadingAnalytics(true);
    try {
      const data = await fetch('/api/studio/analytics').then(r => r.json());
      if (data && data.success && data.analytics) {
        setAnalyticsData(data.analytics);
      }
    } catch (err) {
      console.error('Failed to load studio analytics:', err);
    } finally {
      setIsLoadingAnalytics(false);
    }
  };

  // Router Query Tab Listener
  useEffect(() => {
    if (router.query.tab && typeof router.query.tab === 'string') {
      const tab = router.query.tab.toLowerCase();
      if (tab === 'tournaments' || tab === 'analytics' || tab === 'projects' || tab === 'dashboard' || tab === 'settings') {
        setDashboardNavTab(tab as any);
        setCurrentScreen('dashboard');
      }
    }
  }, [router.query.tab]);

  useEffect(() => {
    fetchAnalytics();
    if (address) {
      api.auth.verifyWallet(address).catch(console.warn);
    }
  }, [address]);

  // Handle Logo Upload (Local File to Base64 Preview)
  const handleUploadLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProjectLogo(reader.result);
        playSound('button');
        toast.success('Logo artwork uploaded!');
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle Banner Upload (Local File to Base64 Preview)
  const handleUploadBanner = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProjectBanner(reader.result);
        playSound('button');
        toast.success('Banner artwork uploaded!');
      }
    };
    reader.readAsDataURL(file);
  };

  // Handle Multi-Chain Contract Auto-Fill
  const handleInspectContract = async (queryAddress: string) => {
    if (!queryAddress || queryAddress.trim().length < 5) {
      toast.error('Please enter a valid NFT contract address or slug');
      return;
    }

    setIsInspectingContract(true);
    playSound('button');

    try {
      const cleanQuery = queryAddress.trim();
      const data = await fetch(`/api/nft/collection?query=${encodeURIComponent(cleanQuery)}`).then(r => r.json());

      if (data && data.success && data.collection) {
        const col = data.collection;
        setProjectName(col.name || 'NFT Realm');
        setProjectSlug(col.slug || col.name?.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'nft-realm');
        setDetectedChain(col.chain || 'Ink');
        setDetectedChainId(col.chainId || 57073);
        setContractAddress(col.contractAddress || cleanQuery);

        if (col.avatar) setProjectLogo(col.avatar);
        if (col.banner) setProjectBanner(col.banner);
        if (col.twitter) setSocialX(col.twitter);
        if (col.discord) setSocialDiscord(col.discord);
        if (col.telegram) setSocialTelegram(col.telegram);
        if (col.website) setSocialWebsite(col.website);
        if (col.description) setShortDesc(col.description);

        // Return exact project name without adding championship or suffixes
        setNewTourneyTitle(col.name || 'NFT Realm');

        playSound('win');
        toast.success(`⚡ Detected ${col.name} on ${col.chain || 'Ink'}! Data auto-filled.`, {
          icon: '✨',
          duration: 4000,
        });
      } else {
        toast.error(data?.error || 'Could not auto-fill metadata. Please enter details manually.');
      }
    } catch (err: any) {
      toast.error('Failed to probe contract onchain.');
    } finally {
      setIsInspectingContract(false);
    }
  };

  // Add Partner NFT Contract
  const handleAddPartner = async (partnerAddress: string) => {
    if (!partnerAddress || partnerAddress.trim().length < 10) {
      toast.error('Enter a valid partner contract address');
      return;
    }

    setIsAddingPartner(true);
    try {
      const data = await fetch(`/api/nft/collection?query=${encodeURIComponent(partnerAddress.trim())}`).then(r => r.json());
      if (data && data.success && data.collection) {
        const col = data.collection;
        setPartnerContracts((prev) => [
          ...prev,
          {
            name: col.name || 'Partner NFT',
            contractAddress: col.contractAddress || partnerAddress,
            logo: col.avatar,
            chain: col.chain || detectedChain,
          },
        ]);
        setNewPartnerInput('');
        playSound('button');
        toast.success(`🤝 Added ${col.name} as partner collection!`);
      } else {
        setPartnerContracts((prev) => [
          ...prev,
          {
            name: `Partner (${partnerAddress.slice(0, 6)}...${partnerAddress.slice(-4)})`,
            contractAddress: partnerAddress,
            chain: detectedChain,
          },
        ]);
        setNewPartnerInput('');
        toast.success('Partner contract added!');
      }
    } catch (e) {
      toast.error('Could not add partner contract');
    } finally {
      setIsAddingPartner(false);
    }
  };

  // Start New Tournament Wizard
  const handleStartNewProject = () => {
    playSound('button');
    setDashboardNavTab('tournaments');
    setCurrentScreen('dashboard');
  };

  // Open Funding Escrow Modal
  const handleOpenFundingModal = (e: React.FormEvent) => {
    e.preventDefault();
    playSound('button');

    if (!newTourneyTitle.trim()) {
      toast.error('Please enter a tournament title');
      return;
    }

    setCreatedTournament(null);
    setIsFundingModalOpen(true);
  };

  // Confirm and Execute Live Onchain Escrow Deposit & Tournament Publishing
  const handleConfirmAndFundTournament = async () => {
    // Onchain prize escrow is flagged off for v1. Refuse the asset-moving prize
    // types rather than quietly creating an unfunded tournament that claims a
    // prize pool: the escrow contract itself has open findings (deferred, since it
    // is unreachable while this flag is off), so no real assets are accepted yet.
    if (!ONCHAIN_PRIZES_ENABLED) {
      toast.error(REAL_MONEY_DISABLED_MESSAGE, { icon: '🛡️' });
      return;
    }

    setIsFundingSubmitting(true);
    let reservedTournamentId: string | null = null;
    try {
      let txHash = '';

      // Escrow Contract Registry across Mainnet & Testnets
      const ESCROW_REGISTRY: Record<number, `0x${string}`> = {
        8453: '0x4A591bD5f4bf04f68B84475189Efe4753aC67962', // Base Mainnet
        84532: '0x4A591bD5f4bf04f68B84475189Efe4753aC67962', // Base Sepolia (Live Escrow)
        57073: '0x4A591bD5f4bf04f68B84475189Efe4753aC67962', // Ink Mainnet
        763373: '0x4A591bD5f4bf04f68B84475189Efe4753aC67962', // Ink Sepolia
        42161: '0x4A591bD5f4bf04f68B84475189Efe4753aC67962', // Arbitrum
        11155111: '0x4A591bD5f4bf04f68B84475189Efe4753aC67962', // Sepolia
      };

      // 1. Identify the Exact Target Chain for the Selected Token/Asset
      const targetToken = selectedWalletToken || walletTokens.find(
        (t) => t.symbol.toUpperCase() === newTourneyPrizeToken.toUpperCase()
      );

      const requiredChainId =
        prizePoolType === 'TOKEN'
          ? (targetToken?.chainId || detectedChainId || 84532)
          : (selectedWalletNft?.chainId || detectedChainId || 84532);

      const requiredChainName =
        prizePoolType === 'TOKEN'
          ? (targetToken?.chain || detectedChain || 'Base Sepolia')
          : (selectedWalletNft?.chain || detectedChain || 'Base Sepolia');

      setDeployedChainId(requiredChainId);

      const chainConfigs: Record<number, any> = {
        84532: {
          chainId: '0x14a34',
          chainName: 'Base Sepolia',
          nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
          rpcUrls: ['https://sepolia.base.org'],
          blockExplorerUrls: ['https://sepolia.basescan.org'],
        },
        763373: {
          chainId: '0xba5e5',
          chainName: 'Ink Sepolia',
          nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
          rpcUrls: ['https://rpc-gel-sepolia.inkonchain.com'],
          blockExplorerUrls: ['https://explorer-sepolia.inkonchain.com'],
        },
        8453: {
          chainId: '0x2105',
          chainName: 'Base',
          nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
          rpcUrls: ['https://mainnet.base.org'],
          blockExplorerUrls: ['https://basescan.org'],
        },
        57073: {
          chainId: '0xded1',
          chainName: 'Ink',
          nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
          rpcUrls: ['https://rpc-gel.inkonchain.com'],
          blockExplorerUrls: ['https://explorer.inkonchain.com'],
        },
        42161: {
          chainId: '0xa4b1',
          chainName: 'Arbitrum One',
          nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
          rpcUrls: ['https://arb1.arbitrum.io/rpc'],
          blockExplorerUrls: ['https://arbiscan.io'],
        },
        421614: {
          chainId: '0x66eee',
          chainName: 'Arbitrum Sepolia',
          nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
          rpcUrls: ['https://sepolia-rollup.arbitrum.io/rpc'],
          blockExplorerUrls: ['https://sepolia.arbiscan.io'],
        },
        11155111: {
          chainId: '0xaa36a7',
          chainName: 'Sepolia',
          nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
          rpcUrls: ['https://rpc.sepolia.org'],
          blockExplorerUrls: ['https://sepolia.etherscan.io'],
        },
      };

      // 2. Strict Network Verification & Auto-Switch to Token Chain via window.ethereum and wagmi
      if (typeof window !== 'undefined' && (window as any).ethereum) {
        const provider = (window as any).ethereum;
        const hexChainId = `0x${requiredChainId.toString(16)}`;
        try {
          await provider.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: hexChainId }],
          });
        } catch (switchError: any) {
          if (switchError.code === 4902 || switchError.message?.includes('Unrecognized chain') || switchError.message?.includes('4902')) {
            if (chainConfigs[requiredChainId]) {
              await provider.request({
                method: 'wallet_addEthereumChain',
                params: [chainConfigs[requiredChainId]],
              });
            }
          } else if (switchNetworkAsync) {
            await switchNetworkAsync(requiredChainId);
          }
        }
      } else if (switchNetworkAsync && chain?.id !== requiredChainId) {
        await switchNetworkAsync(requiredChainId);
      }

      const escrowAddress = ESCROW_REGISTRY[requiredChainId] || '0x4A591bD5f4bf04f68B84475189Efe4753aC67962';

      // Reserve the tournament id AND its bytes32 escrow key on the server before any
      // asset moves. This used to be minted here from
      // `keccak256(Date.now() + address + Math.random())` and never sent anywhere,
      // while the settlement cron derived its own key from the tournament id — so the
      // two never matched and escrowed prizes were locked under a key nothing could
      // name. The server now owns that derivation and persists it.
      const reserved = await api.tournaments.reserve();
      reservedTournamentId = reserved.id;
      const tournamentId = reserved.escrowTournamentId;

      // 3. Live Onchain Prize Escrow Smart Contract Execution
      if (prizePoolType === 'TOKEN') {
        const prizeAmountNum = parseFloat(newTourneyPrize);
        if (isNaN(prizeAmountNum) || prizeAmountNum <= 0) {
          throw new Error('Please enter a valid prize pool amount.');
        }

        const isErc20 = Boolean(
          targetToken?.contractAddress && 
          targetToken.contractAddress !== '0x0000000000000000000000000000000000000000' &&
          targetToken.symbol.toUpperCase() !== 'ETH'
        );

        if (!isErc20) {
          // Live Native Gas Coin (ETH) Escrow Deposit on required chain
          const data = encodeFunctionData({
            abi: [
              {
                type: 'function',
                name: 'fundTournamentETH',
                inputs: [{ type: 'bytes32', name: '_tournamentId' }],
                outputs: [],
                stateMutability: 'payable',
              },
            ],
            functionName: 'fundTournamentETH',
            args: [tournamentId],
          });

          if (!sendTransactionAsync) {
            throw new Error('Wallet transaction signer unavailable. Please reconnect wallet.');
          }

          toast.loading(`Please sign the ${newTourneyPrize} ETH deposit on ${requiredChainName}...`, { id: 'escrow-tx' });

          const tx = await sendTransactionAsync({
            to: escrowAddress,
            data,
            value: parseEther(newTourneyPrize as `${number}`),
            account: address as `0x${string}`,
          } as any);

          txHash = (typeof tx === 'string' ? tx : tx?.hash) || '';
          toast.success(`Live Escrow Prize Pool Funded on ${requiredChainName}!`, { id: 'escrow-tx', icon: '💎' });
        } else {
          // Live ERC-20 Token (e.g. USDC) Escrow Deposit on required chain
          const tokenContract = targetToken!.contractAddress as `0x${string}`;
          const tokenDecimals = targetToken!.decimals || 18;
          const parsedAmount = parseUnits(newTourneyPrize as `${number}`, tokenDecimals);

          if (!sendTransactionAsync) {
            throw new Error('Wallet transaction signer unavailable. Please reconnect wallet.');
          }

          // Step 1: Approve Token Allowance
          toast.loading(`Step 1/2: Approve ${targetToken!.symbol} in wallet...`, { id: 'escrow-tx' });
          const approveData = encodeFunctionData({
            abi: [
              {
                type: 'function',
                name: 'approve',
                inputs: [
                  { name: 'spender', type: 'address' },
                  { name: 'amount', type: 'uint256' },
                ],
                outputs: [{ name: '', type: 'bool' }],
                stateMutability: 'nonpayable',
              },
            ],
            functionName: 'approve',
            args: [escrowAddress, parsedAmount],
          });

          await sendTransactionAsync({
            to: tokenContract,
            data: approveData,
            value: BigInt(0),
            account: address as `0x${string}`,
          } as any);

          // Step 2: Lock into Escrow
          toast.loading(`Step 2/2: Deposit ${newTourneyPrize} ${targetToken!.symbol} into Escrow on ${requiredChainName}...`, { id: 'escrow-tx' });
          const depositData = encodeFunctionData({
            abi: [
              {
                type: 'function',
                name: 'fundTournamentERC20',
                inputs: [
                  { type: 'bytes32', name: '_tournamentId' },
                  { type: 'address', name: '_tokenAddress' },
                  { type: 'uint256', name: '_amount' },
                ],
                outputs: [],
                stateMutability: 'nonpayable',
              },
            ],
            functionName: 'fundTournamentERC20',
            args: [tournamentId, tokenContract, parsedAmount],
          });

          const tx = await sendTransactionAsync({
            to: escrowAddress,
            data: depositData,
            value: BigInt(0),
            account: address as `0x${string}`,
          } as any);

          txHash = (typeof tx === 'string' ? tx : tx?.hash) || '';
          toast.success(`Live ${targetToken!.symbol} Escrow Funded on ${requiredChainName}!`, { id: 'escrow-tx', icon: '💎' });
        }
      } else if (prizePoolType === 'NFT') {
        const nftContract = (selectedWalletNft?.contractAddress || nftPrizeContract) as `0x${string}`;
        const tokenId = BigInt(selectedWalletNft?.tokenId || nftPrizeTokenId || '1');

        if (!nftContract) {
          throw new Error('Please select or enter an NFT contract address.');
        }

        if (!sendTransactionAsync) {
          throw new Error('Wallet transaction signer unavailable. Please reconnect wallet.');
        }

        // Step 1: Approve NFT
        toast.loading(`Step 1/2: Approve NFT in wallet...`, { id: 'escrow-tx' });
        const approveNftData = encodeFunctionData({
          abi: [
            {
              type: 'function',
              name: 'approve',
              inputs: [
                { name: 'to', type: 'address' },
                { name: 'tokenId', type: 'uint256' },
              ],
              outputs: [],
              stateMutability: 'nonpayable',
            },
          ],
          functionName: 'approve',
          args: [escrowAddress, tokenId],
        });

        await sendTransactionAsync({
          to: nftContract,
          data: approveNftData,
          value: BigInt(0),
          account: address as `0x${string}`,
        } as any);

        // Step 2: Fund NFT into Escrow
        toast.loading(`Step 2/2: Deposit NFT into Escrow on ${requiredChainName}...`, { id: 'escrow-tx' });
        const fundNftData = encodeFunctionData({
          abi: [
            {
              type: 'function',
              name: 'fundTournamentNFT',
              inputs: [
                { type: 'bytes32', name: '_tournamentId' },
                { type: 'address', name: '_nftContract' },
                { type: 'uint256', name: '_tokenId' },
              ],
              outputs: [],
              stateMutability: 'nonpayable',
            },
          ],
          functionName: 'fundTournamentNFT',
          args: [tournamentId, nftContract, tokenId],
        });

        const tx = await sendTransactionAsync({
          to: escrowAddress,
          data: fundNftData,
          value: BigInt(0),
          account: address as `0x${string}`,
        } as any);

        txHash = (typeof tx === 'string' ? tx : tx?.hash) || '';
        toast.success(`Live NFT Locked in Smart Prize Escrow on ${requiredChainName}!`, { id: 'escrow-tx', icon: '🏆' });
      } else {
        // Community Whitelist Spots — recorded without any onchain asset
        // transfer, so there is no escrow transaction and escrowTxHash stays
        // empty. (It previously carried a synthetic `WL_…` string, which is not
        // a transaction hash and must never be stored as one.)
        txHash = '';
      }

      setDeployedTxHash(txHash);

      const resolvedPrizeStr =
        prizePoolType === 'TOKEN'
          ? `${newTourneyPrize} ${newTourneyPrizeToken}`
          : prizePoolType === 'WL'
          ? `${wlSpotsCount} Guaranteed Whitelist (WL) Spots`
          : `NFT: ${selectedWalletNft?.name || (nftPrizeContract ? `Token #${nftPrizeTokenId}` : 'Championship Trophy')}`;

      // 4. Publish the reserved tournament. escrowTxHash is sent only when a real
      //    onchain deposit was made; the server rejects it while prizes are flagged off.
      const res = await api.tournaments.create({
        id: reservedTournamentId || undefined,
        name: newTourneyTitle,
        title: newTourneyTitle,
        description: newTourneyDesc || `${projectName || 'Community'} tournament hosted by ${projectName || 'the community'}.`,
        gameType: newTourneyGame.toUpperCase(),
        gameKey: newTourneyGame.toLowerCase(),
        maxPlayers: tourneyFormatType === 'LEADERBOARD' ? 100 : (Number(newTourneyPlayers) || 16),
        minPlayers: tourneyFormatType === 'LEADERBOARD' ? (Number(leaderboardMinPlayers) || 8) : (Number(newTourneyPlayers) || 16),
        prizePool: resolvedPrizeStr,
        entryFee: newTourneyEntryType === 'FREE' ? (isNftGated ? 'Free for NFT Holders' : 'Free Entry') : `${newTourneyEntryFee} ETH`,
        startTime: newTourneyStartTime ? new Date(newTourneyStartTime).toISOString() : new Date(Date.now() + 3600 * 1000).toISOString(),
        endTime: new Date((newTourneyStartTime ? new Date(newTourneyStartTime).getTime() : Date.now() + 3600 * 1000) + (Number(leaderboardDuration) || 72) * 3600 * 1000).toISOString(),
        durationHours: Number(leaderboardDuration) || 72,
        registrationDeadline: new Date(new Date(newTourneyStartTime).getTime() - 15 * 60 * 1000).toISOString(),
        format: tourneyFormatType === 'LEADERBOARD' 
          ? `${leaderboardDuration === '24' ? '24h' : leaderboardDuration === '72' ? '3-Day' : leaderboardDuration === '120' ? '5-Day' : '7-Day'} Open Leaderboard` 
          : `${newTourneyPlayers}-Player Single Elimination`,
        tournamentType: tourneyFormatType,
        isNftGated,
        socialTasks: [],
        bannerImage: projectBanner || '',
        logo: projectLogo || '',
        organizerName: projectName || 'Community DAO',
        contractAddress: contractAddress || '',
        openSeaUrl: (() => {
          if (contractAddress && contractAddress.toLowerCase() === '0x16fa56bd08ade1e549b01637e2691bb3d7a046ca') return 'https://opensea.io/collection/dinos-of-wallstreet1';
          if (contractAddress && contractAddress.toLowerCase() === '0x112aabdf4038a93616c4cfd72de4f9ec84754d16') return 'https://opensea.io/collection/beyond-hands-by-dhiraj';
          if (contractAddress && contractAddress.toLowerCase() === '0x524cab2ec69124574082676e6f654a18df49a048') return 'https://opensea.io/collection/lilpudgys';
          if (contractAddress && contractAddress.toLowerCase() === '0xbd3531da5cf5857e7cfaa92426877b022e612cf8') return 'https://opensea.io/collection/pudgypenguins';
          if (contractAddress && contractAddress.toLowerCase() === '0x79fcdef22feed20eddacbb2587640e45491b757f') return 'https://opensea.io/collection/mfers';
          if (contractAddress && contractAddress.toLowerCase() === '0x08e3328e67a783709b1109927dc02e1b10a905be') return 'https://opensea.io/collection/based-fellas';
          if (targetToken?.openSeaUrl && targetToken.openSeaUrl.startsWith('http')) return targetToken.openSeaUrl;
          if (contractAddress) {
            const rawChain = (targetToken?.chain || detectedChain || 'Base').toLowerCase();
            const cleanChain = rawChain.includes('eth') ? 'ethereum' : rawChain.includes('poly') || rawChain.includes('matic') ? 'matic' : rawChain.includes('arb') ? 'arbitrum' : rawChain.includes('opt') ? 'optimism' : 'base';
            return `https://opensea.io/assets/${cleanChain}/${contractAddress}`;
          }
          return '';
        })(),
        createdBy: address?.toLowerCase() || 'COMMUNITY_FOUNDER',
        escrowTxHash: txHash || undefined,
      });

      const tourney = (res as any).tournament || res;
      if (tourney) {
        setCreatedTournament(tourney);
        playSound('win');
        toast.success(
          ONCHAIN_PRIZES_ENABLED
            ? `🎉 Tournament "${newTourneyTitle}" created & escrow deployed!`
            : `🎉 Tournament "${newTourneyTitle}" created!`,
          { icon: '🏆', duration: 5000 }
        );
        setProjects((prev) => prev.map((p) => ({ ...p, tournaments: (p.tournaments || 0) + 1 })));
        fetchAnalytics();
      }
    } catch (err: any) {
      console.error('Escrow deployment error:', err);
      toast.dismiss('escrow-tx');
      toast.error(err.shortMessage || err.message || 'Transaction rejected or failed');
    } finally {
      setIsFundingSubmitting(false);
    }
  };

  const copyShareLink = (slug: string) => {
    playSound('button');
    navigator.clipboard.writeText(`https://sportfantasy.io/${slug}`);
    toast.success('Shareable Realm URL copied to clipboard!', { icon: '📋' });
  };

  return (
    <div className={`min-h-screen pb-28 font-sans selection:bg-[#2563EB]/30 select-none relative overflow-x-hidden ${
      isLush ? 'text-[#0F172A]' : 'bg-[#070D1B] text-white'
    }`}>
      <Head>
        <title>GaaS Studio | Web3 Tournament & Realm Suite</title>
      </Head>

      {/* Hidden File Inputs for Working Uploads */}
      <input
        type="file"
        ref={logoInputRef}
        onChange={handleUploadLogo}
        accept="image/*"
        className="hidden"
      />
      <input
        type="file"
        ref={bannerInputRef}
        onChange={handleUploadBanner}
        accept="image/*"
        className="hidden"
      />

      {/* Top Ambient Glow */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[280px] bg-gradient-to-b from-[#2563EB]/25 via-[#4F46E5]/15 to-transparent rounded-full blur-[100px] pointer-events-none" />
      )}

      {/* ========================================================================= */}
      {/* SCREEN 1: STUDIO MASTER DASHBOARD                                         */}
      {/* ========================================================================= */}
      {currentScreen === 'dashboard' && (
        <div className="max-w-md mx-auto px-4 pt-3 space-y-4 relative z-10">
          
          {/* Header Bar with 3D Back Sprite */}
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <GameBackButton onClick={() => router.push('/')} />
              <div>
                <h1 className={`text-base font-game tracking-tight uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  GaaS Studio
                </h1>
                <p className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Deploy Community Games & Escrows</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => router.push('/tournaments')}
                className={`px-3 py-1.5 rounded-2xl border text-[11px] font-game flex items-center gap-1.5 shadow-md active:scale-95 transition-all ${
                  isLush ? 'bg-white border-[#BBF7D0] text-[#B45309]' : 'bg-[#0E1626] border-[#1E293B] text-[#FACC15]'
                }`}
              >
                <GameSprite name="trophy" size="xs" />
                <span>Tournaments</span>
              </button>
            </div>
          </header>

          {/* DASHBOARD TAB VIEW */}
          {dashboardNavTab === 'dashboard' && (
            <div className="space-y-4">
              {/* Hero Banner with 3D Game Action */}
              <div className={`p-5 rounded-3xl border-2 space-y-3.5 shadow-2xl relative overflow-hidden ${
                isLush 
                  ? 'bg-white border-[#BBF7D0] text-[#0F172A] shadow-[0_8px_30px_rgba(20,83,45,0.12)]' 
                  : 'bg-gradient-to-b from-[#131D33] via-[#0E1626] to-[#080D1A] border-[#38BDF8]/40 text-white'
              }`}>
                <div className="space-y-1 relative z-10">
                  <div className="flex items-center gap-2 mb-1">
                    <GameSprite name="star" size="sm" glow />
                    <span className={`text-[10px] font-game tracking-widest uppercase ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>Game as a Service</span>
                  </div>
                  <h2 className={`text-lg font-game uppercase leading-tight ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    Launch Your Branded<br />
                    <span className={isLush ? 'text-[#15803D]' : 'bg-gradient-to-r from-[#38BDF8] via-[#818CF8] to-[#00E5FF] bg-clip-text text-transparent'}>
                      Web3 Gaming Realm
                    </span>
                  </h2>
                  <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    Auto-detect your NFT collection, partner with top communities, and sponsor onchain tournaments with automated escrow payouts.
                  </p>
                </div>

                <button
                  onClick={handleStartNewProject}
                  className={`w-full py-3.5 px-4 rounded-2xl text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all ${
                    isLush 
                      ? 'game-pill-btn game-pill-green' 
                      : 'bg-gradient-to-r from-[#2563EB] via-[#1D4ED8] to-[#00E5FF] text-white shadow-[0_4px_20px_rgba(37,99,235,0.6)] border-t border-t-[#93C5FD] border-b-2 border-b-[#0F172A]'
                  }`}
                >
                  <GameSprite name="trophy" size="xs" />
                  <span>Create & Host Tournament</span>
                </button>
              </div>

              {/* High-Energy Motion Graphics Collab & WL Spots Announcement Video */}
              <CollabWlAnnouncementVideo 
                onOpenCollabModal={() => setIsCollabModalOpen(true)}
                onHostWlTournament={() => {
                  setPrizePoolType('WL');
                  setDashboardNavTab('tournaments');
                }}
              />

              {/* Your Projects Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className={`text-xs font-game uppercase tracking-wider flex items-center gap-1.5 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    <GameSprite name="star" size="xs" /> Your Active Realms
                  </h3>
                  <button 
                    onClick={() => setDashboardNavTab('projects')}
                    className={`text-xs hover:underline font-bold ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}
                  >
                    View All
                  </button>
                </div>

                {projects.length === 0 ? (
                  <div className={`p-6 rounded-3xl border text-center space-y-3 shadow-lg ${
                    isLush ? 'bg-white border-2 border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
                  }`}>
                    <div className={`w-12 h-12 mx-auto rounded-2xl border flex items-center justify-center ${
                      isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#38BDF8]/30'
                    }`}>
                      <GameSprite name="gamepad" size="md" />
                    </div>
                    <div>
                      <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>No Realms Created Yet</h4>
                      <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                        Launch your first branded NFT gaming arena on Base or Ink.
                      </p>
                    </div>
                    <button
                      onClick={handleStartNewProject}
                      className="px-4 py-2 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider shadow-md active:scale-95"
                    >
                      + Create Tournament Realm
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {projects.map((proj) => (
                      <div
                        key={proj.id}
                        onClick={() => {
                          setSelectedProjectId(proj.id);
                          setProjectName(proj.name);
                          setProjectSlug(proj.slug);
                        }}
                        className={`p-3.5 rounded-3xl border cursor-pointer transition-all shadow-md group ${
                          isLush ? 'bg-white border-2 border-[#BBF7D0] hover:border-[#22C55E]' : 'bg-[#0E1626] hover:bg-[#131D33] border-[#1E293B]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <img src={proj.avatar} alt="Logo" className="w-10 h-10 rounded-xl object-cover border border-black/10" />
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className={`text-xs font-game uppercase tracking-tight ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{proj.name}</h4>
                                <span className="text-[8px] font-bold px-1.5 py-0.2 rounded bg-[#22C55E]/20 text-[#22C55E] border border-[#22C55E]/40 font-mono">
                                  {proj.chain}
                                </span>
                              </div>
                              <span className={`text-[10px] block ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>{proj.badge}</span>
                            </div>
                          </div>

                          <div className="w-16 h-12 rounded-xl overflow-hidden border border-black/10 opacity-80 group-hover:opacity-100 transition-opacity">
                            <img src={proj.banner} alt="Banner" className="w-full h-full object-cover" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PROJECTS MANAGEMENT TAB VIEW */}
          {dashboardNavTab === 'projects' && (
            <div className="space-y-3.5">
              <div className="flex items-center justify-between px-1">
                <h3 className={`text-xs font-game uppercase tracking-wider flex items-center gap-1.5 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  <GameSprite name="star" size="xs" /> Active Realms ({projects.length})
                </h3>
                <button
                  onClick={handleStartNewProject}
                  className="px-3 py-1.5 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider flex items-center gap-1.5 shadow-md active:scale-95"
                >
                  <GameSprite name="trophy" size="xs" /> + New Tournament
                </button>
              </div>

              {projects.length === 0 ? (
                <div className={`p-8 rounded-3xl border text-center space-y-3 shadow-lg ${
                  isLush ? 'bg-white border-2 border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
                }`}>
                  <div className={`w-12 h-12 mx-auto rounded-2xl border flex items-center justify-center ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#38BDF8]/30'
                  }`}>
                    <GameSprite name="gamepad" size="md" />
                  </div>
                  <div>
                    <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>No Active Realms Found</h4>
                    <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Launch your project realm to enable custom games, brackets & leaderboards.
                    </p>
                  </div>
                  <button onClick={handleStartNewProject} className="px-4 py-2 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider shadow-md">
                    + Launch Realm
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {projects.map((p) => (
                    <div key={p.id} className={`p-4 rounded-3xl border space-y-3 shadow-lg ${
                      isLush ? 'bg-white border-2 border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
                    }`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <img src={p.avatar} alt={p.name} className="w-10 h-10 rounded-xl object-cover border border-black/10" />
                          <div>
                            <h4 className={`text-xs font-game uppercase tracking-tight ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{p.name}</h4>
                            <span className={`text-[10px] font-mono ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>sportfantasy.io/{p.slug}</span>
                          </div>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30">
                          {p.chain}
                        </span>
                      </div>

                      <div className={`grid grid-cols-2 gap-2 pt-2 border-t ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
                        <button
                          onClick={() => copyShareLink(p.slug)}
                          className={`py-2 rounded-xl text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 border shadow-sm ${
                            isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534] hover:bg-[#DCFCE7]' : 'bg-[#070D1B] hover:bg-[#1E293B] text-white border-[#1E293B]'
                          }`}
                        >
                          <Copy className="w-3.5 h-3.5 text-[#166534]" /> Copy Link
                        </button>
                        <button
                          onClick={() => {
                            playSound('button');
                            setSelectedProjectId(p.id);
                            setDashboardNavTab('settings');
                            setCurrentScreen('dashboard');
                            toast.success(`Configuring ${p.name}`);
                          }}
                          className={`py-2 rounded-xl text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 border shadow-sm ${
                            isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D] hover:bg-[#BBF7D0]' : 'bg-[#2563EB]/20 hover:bg-[#2563EB]/30 text-[#38BDF8] border-[#2563EB]/40'
                          }`}
                        >
                          <Sliders className="w-3.5 h-3.5" /> Customize
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TOURNAMENTS SCHEDULER TAB VIEW */}
          {dashboardNavTab === 'tournaments' && (
            <div className="space-y-4">
              <div className={`p-4 sm:p-5 rounded-3xl border space-y-4 shadow-2xl ${
                isLush ? 'bg-white border-2 border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1626]/95 border-[#1E293B] text-white'
              }`}>
                
                {/* Header Title */}
                <div className={`border-b pb-3 ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
                  <h3 className={`text-sm font-game uppercase tracking-wider flex items-center gap-2 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    <GameSprite name="trophy" size="sm" glow />
                    <span>Create & Host Tournament</span>
                  </h3>
                  <p className={`text-[11px] mt-0.5 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Non-custodial smart escrow prize pools for your NFT community</p>
                </div>

                <form onSubmit={handleOpenFundingModal} className="space-y-4">
                  
                  {/* Card 1: Full-Width Banner & Overlaid Logo Avatar Header */}
                  <div className="relative w-full h-36 sm:h-40 rounded-2xl overflow-hidden bg-black/10 border border-black/10 shadow-xl group">
                    {projectBanner ? (
                      <img
                        src={projectBanner}
                        alt="Banner Preview"
                        className="w-full h-full object-cover"
                        onError={() => setProjectBanner('')}
                      />
                    ) : (
                      <div className={`w-full h-full flex flex-col items-center justify-center text-center p-3 ${
                        isLush ? 'bg-gradient-to-tr from-[#F0FDF4] to-[#DCFCE7]' : 'bg-gradient-to-tr from-[#0F172A] via-[#1E293B] to-[#070D1B]'
                      }`}>
                        <Upload className="w-6 h-6 text-[#166534] mb-1" />
                        <span className={`text-[11px] font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>No Banner Uploaded</span>
                        <span className={`text-[9px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Click &apos;Change Banner&apos; to upload artwork</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
                    
                    {/* Upload Banner Action Button */}
                    <button
                      type="button"
                      onClick={() => bannerInputRef.current?.click()}
                      className="absolute top-2.5 right-2.5 px-3 py-1.5 rounded-xl bg-black/75 hover:bg-black/90 backdrop-blur-md text-[10px] font-bold text-white border border-white/20 flex items-center gap-1.5 shadow-md active:scale-95 transition-all z-10"
                    >
                      <Upload className="w-3 h-3 text-[#38BDF8]" />
                      <span>Change Banner</span>
                    </button>

                    {/* Overlaid Logo Avatar */}
                    <div className="absolute bottom-3 left-3 flex items-center gap-3 z-10">
                      <div className="relative group/avatar">
                        <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white/20 border-2 border-white shadow-2xl flex-shrink-0 flex items-center justify-center">
                          {projectLogo ? (
                            <img
                              src={projectLogo}
                              alt="Logo Avatar"
                              className="w-full h-full object-cover"
                              onError={() => setProjectLogo('')}
                            />
                          ) : (
                            <Upload className="w-5 h-5 text-white" />
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => logoInputRef.current?.click()}
                          className="absolute -bottom-1 -right-1 p-1.5 bg-[#22C55E] hover:bg-[#16A34A] rounded-xl text-white shadow-md border border-white/20 active:scale-95"
                          title="Upload Logo"
                        >
                          <Upload className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="text-left">
                        <h3 className="text-sm font-game uppercase tracking-wide text-white drop-shadow-md">
                          {projectName || 'Your NFT Community'}
                        </h3>
                      </div>
                    </div>
                  </div>

                  {/* Card 2: Contract Auto-Fill Section */}
                  <div className={`p-3.5 rounded-2xl border space-y-2 ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                  }`}>
                    <label className={`text-[11px] font-game uppercase tracking-wider flex items-center gap-1.5 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                      <GameSprite name="star" size="xs" /> NFT Contract Address
                    </label>
                    <div className="flex gap-1.5">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          value={contractAddress}
                          onChange={(e) => {
                            const val = e.target.value;
                            setContractAddress(val);
                            if (val.trim().length >= 42 || val.includes('opensea.io')) {
                              handleInspectContract(val);
                            }
                          }}
                          onBlur={() => {
                            if (contractAddress.trim()) {
                              handleInspectContract(contractAddress);
                            }
                          }}
                          placeholder="0x... or opensea.io/collection/..."
                          className={`w-full px-3 py-2 rounded-xl border text-xs font-mono outline-none pr-8 ${
                            isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#0E1626] border-[#1E293B] text-white focus:border-[#38BDF8]'
                          }`}
                        />
                        {isInspectingContract && (
                          <RefreshCw className={`w-4 h-4 animate-spin absolute right-2.5 top-2.5 ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`} />
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={isInspectingContract}
                        onClick={() => handleInspectContract(contractAddress)}
                        className="px-3.5 py-2 rounded-xl game-pill-btn game-pill-green text-[11px] font-game uppercase tracking-wider flex items-center gap-1 shadow-md active:scale-95 whitespace-nowrap"
                      >
                        {isInspectingContract ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GameSprite name="star" size="xs" />}
                        <span>Auto-Fill</span>
                      </button>
                    </div>
                    <p className={`text-[9px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Auto-detects chain & loads collection artwork across Ink, Base, Ethereum, Arbitrum, Polygon, etc.
                    </p>
                  </div>

                  {/* Card 3: Tournament Title */}
                  <div className="space-y-1">
                    <label className={`text-[11px] font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-[#CBD5E1]'}`}>Tournament Title *</label>
                    <input
                      type="text"
                      required
                      value={newTourneyTitle}
                      onChange={(e) => setNewTourneyTitle(e.target.value)}
                      placeholder="e.g. Rekt Ink Championship Cup #1"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none ${
                        isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#070D1B] border-[#1E293B] text-white focus:border-[#38BDF8]'
                      }`}
                    />
                  </div>

                  {/* Card 4: Visual 3D Game Arena Selection */}
                  <div className="space-y-2">
                    <label className={`text-[11px] font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-[#CBD5E1]'}`}>Select 3D Game Arena</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'chess', title: 'Chess 3D', sub: 'Royal Strategy', img: '/images/chess_3d.jpg' },
                        { id: 'checkers', title: 'Checkers 3D', sub: 'Tactical Jump', img: '/images/checkers_3d.jpg' },
                        { id: 'ludo', title: 'Ludo 3D', sub: '4-Way Battle', img: '/images/ludo_3d.jpg' },
                      ].map((g) => {
                        const isSelected = newTourneyGame === g.id;
                        return (
                          <button
                            type="button"
                            key={g.id}
                            onClick={() => {
                              playSound('button');
                              setNewTourneyGame(g.id);
                            }}
                            className={`p-2 rounded-2xl flex flex-col items-center text-center gap-1.5 border-2 transition-all active:scale-95 relative overflow-hidden ${
                              isSelected
                                ? isLush 
                                  ? 'bg-[#DCFCE7] border-[#22C55E] shadow-sm' 
                                  : 'bg-gradient-to-b from-[#1E293B] to-[#0E1626] border-[#38BDF8] shadow-[0_0_16px_rgba(56,189,248,0.4)]'
                                : isLush
                                ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E]'
                                : 'bg-[#070D1B] border-[#1E293B] text-[#94A3B8] hover:border-white/20'
                            }`}
                          >
                            <div className="w-full h-16 rounded-xl overflow-hidden border border-black/10 relative">
                              <img src={g.img} alt={g.title} className="w-full h-full object-cover" />
                              {isSelected && (
                                <div className="absolute top-1 right-1">
                                  <GameSprite name="check" size="xs" color="green" glow />
                                </div>
                              )}
                            </div>
                            <div>
                              <span className={`text-[11px] font-game uppercase block ${isSelected ? (isLush ? 'text-[#15803D]' : 'text-white') : (isLush ? 'text-[#0F172A]' : 'text-[#CBD5E1]')}`}>
                                {g.title}
                              </span>
                              <span className={`text-[8px] font-bold block ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>{g.sub}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Card 5: Tournament Type & Elimination / Leaderboard Format */}
                  <div className={`p-4 rounded-2xl border space-y-3 ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                  }`}>
                    <div className="flex items-center gap-1.5">
                      <GameSprite name="star" size="xs" glow />
                      <span className={`text-[11px] font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                        Tournament Competition Format
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setTourneyFormatType('BRACKET')}
                        className={`p-3 rounded-2xl border flex flex-col text-left gap-1 transition-all active:scale-95 ${
                          tourneyFormatType === 'BRACKET'
                            ? isLush
                              ? 'bg-[#DCFCE7] border-[#22C55E] text-[#15803D] shadow-sm'
                              : 'bg-gradient-to-b from-[#1E293B] to-[#0E1626] border-[#38BDF8] text-white shadow-[0_0_15px_rgba(56,189,248,0.35)]'
                            : isLush
                            ? 'bg-white border-[#BBF7D0] text-[#64748B]'
                            : 'bg-[#070D1B] border-[#1E293B] text-[#94A3B8]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black uppercase font-game">Bracket Knockout</span>
                          {tourneyFormatType === 'BRACKET' && <GameSprite name="check" size="xs" color="green" glow />}
                        </div>
                        <p className="text-[10px] opacity-80 leading-snug">Fixed single-elimination bracket with direct seed matches</p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setTourneyFormatType('LEADERBOARD')}
                        className={`p-3 rounded-2xl border flex flex-col text-left gap-1 transition-all active:scale-95 ${
                          tourneyFormatType === 'LEADERBOARD'
                            ? isLush
                              ? 'bg-[#DCFCE7] border-[#22C55E] text-[#15803D] shadow-sm'
                              : 'bg-gradient-to-b from-[#1E293B] to-[#0E1626] border-[#38BDF8] text-white shadow-[0_0_15px_rgba(56,189,248,0.35)]'
                            : isLush
                            ? 'bg-white border-[#BBF7D0] text-[#64748B]'
                            : 'bg-[#070D1B] border-[#1E293B] text-[#94A3B8]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-black uppercase font-game">Leaderboard Ladder</span>
                          {tourneyFormatType === 'LEADERBOARD' && <GameSprite name="check" size="xs" color="green" glow />}
                        </div>
                        <p className="text-[10px] opacity-80 leading-snug">Open point arena; matches score points toward rankings</p>
                      </button>
                    </div>

                    {tourneyFormatType === 'BRACKET' ? (
                      <CustomGameSelect
                        label="Bracket Size"
                        value={newTourneyPlayers}
                        onChange={(val) => setNewTourneyPlayers(val)}
                        options={[
                          { value: '8', label: '8 Players', sublabel: 'Single Elimination • 3 Rounds' },
                          { value: '16', label: '16 Players', sublabel: 'Single Elimination • 4 Rounds' },
                          { value: '32', label: '32 Players', sublabel: 'Single Elimination • 5 Rounds' },
                          { value: '64', label: '64 Players', sublabel: 'Single Elimination • 6 Rounds' },
                        ]}
                      />
                    ) : (
                      <div className="space-y-3">
                        <CustomGameSelect
                          label="Tournament Competition Duration"
                          value={leaderboardDuration}
                          onChange={(val) => setLeaderboardDuration(val)}
                          options={[
                            { value: '24', label: '24 Hours', sublabel: '1-Day Quick Arena Blitz' },
                            { value: '72', label: '3 Days', sublabel: 'Weekend Tournament (Recommended)' },
                            { value: '120', label: '5 Days', sublabel: 'Mid-Week Community Cup' },
                            { value: '168', label: '7 Days (1 Week)', sublabel: 'Full 1-Week Project Season' },
                          ]}
                        />
                        <CustomGameSelect
                          label="Minimum Participants Cap (To Award Prizes)"
                          value={leaderboardMinPlayers}
                          onChange={(val) => setLeaderboardMinPlayers(val)}
                          options={[
                            { value: '8', label: '8 Players Min', sublabel: 'Standard community threshold' },
                            { value: '16', label: '16 Players Min', sublabel: 'Medium tournament threshold' },
                            { value: '32', label: '32 Players Min', sublabel: 'Large tournament threshold' },
                          ]}
                        />
                        <div className={`p-2.5 rounded-xl border text-[11px] space-y-1 ${
                          isLush ? 'bg-white border-[#BBF7D0] text-[#166534]' : 'bg-[#0E1626] border-[#1E293B] text-[#38BDF8]'
                        }`}>
                          <div className="font-bold flex items-center gap-1.5">
                            <GameSprite name="trophy" size="xs" />
                            <span>Open Community Leaderboard Points System</span>
                          </div>
                          <p className={`text-[10px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                            Community members can play matches freely during the {leaderboardDuration === '24' ? '24-hour' : leaderboardDuration === '72' ? '3-day' : leaderboardDuration === '120' ? '5-day' : '7-day'} tournament window. Requires at least {leaderboardMinPlayers} participants to settle prizes (otherwise 100% refunded). Every victory awards +3 pts, draws +1 pt. Top leaderboard ranks receive prize rewards!
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Card 6: Multi-Asset Prize Pool Vault */}
                  <div className={`p-4 rounded-2xl border space-y-3.5 ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                  }`}>
                    <div className="flex items-center gap-1.5">
                      <GameSprite name="trophy" size="xs" glow />
                      <span className={`text-[11px] font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                        Prize Pool Asset
                      </span>
                    </div>

                    {/* 3 Active Mode Buttons: Tokens, NFTs, and WL Spots */}
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'TOKEN', label: 'Tokens', sub: 'Wallet Balance', icon: Coins },
                        { id: 'NFT', label: 'NFT Prize', sub: 'Holdings', icon: Gift },
                        { id: 'WL', label: 'WL Spots', sub: 'Collab Drop', icon: Ticket },
                      ].map((t) => {
                        const isSelected = prizePoolType === t.id;
                        const Icon = t.icon;
                        return (
                          <button
                            type="button"
                            key={t.id}
                            onClick={() => {
                              playSound('button');
                              setPrizePoolType(t.id as any);
                            }}
                            className={`p-2.5 rounded-2xl text-center flex flex-col items-center justify-center gap-1 border-2 transition-all active:scale-95 ${
                              isSelected
                                ? isLush
                                  ? 'bg-[#DCFCE7] border-[#22C55E] text-[#15803D] shadow-sm font-bold'
                                  : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] border-[#38BDF8] shadow-[0_0_14px_rgba(56,189,248,0.35)] text-white'
                                : isLush
                                ? 'bg-white border-[#BBF7D0] text-[#0F172A] hover:border-[#22C55E]'
                                : 'bg-[#0E1626] border-[#1E293B] text-[#94A3B8] hover:border-white/20'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                            <span className="text-[11px] font-game uppercase leading-tight">{t.label}</span>
                            <span className={`text-[8.5px] font-bold ${isSelected ? (isLush ? 'text-[#166534]' : 'text-[#93C5FD]') : 'text-[#64748B]'}`}>
                              {t.sub}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* WL Spots Count Selector */}
                    {prizePoolType === 'WL' && (
                      <div className={`p-3.5 rounded-2xl border space-y-2.5 animate-fadeIn ${
                        isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
                      }`}>
                        <div className="flex items-center justify-between">
                          <label className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>
                            <Ticket className="w-3.5 h-3.5" />
                            Guaranteed Whitelist Spots Allocation
                          </label>
                          <span className={`text-[10px] px-2 py-0.5 rounded-md font-black ${isLush ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#22C55E]/20 text-[#4ADE80]'}`}>
                            Zero Gas Escrow
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {['10', '20', '35', '50'].map((amt) => (
                            <button
                              type="button"
                              key={amt}
                              onClick={() => {
                                playSound('button');
                                setWlSpotsCount(amt);
                              }}
                              className={`py-2 rounded-xl text-xs font-game transition-all active:scale-95 border ${
                                wlSpotsCount === amt
                                  ? isLush
                                    ? 'bg-[#15803D] text-white border-[#15803D]'
                                    : 'bg-[#38BDF8] text-[#070D1B] border-[#38BDF8] font-black'
                                  : isLush
                                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A]'
                                  : 'bg-[#070D1B] border-[#1E293B] text-[#94A3B8]'
                              }`}
                            >
                              {amt} WL
                            </button>
                          ))}
                        </div>
                        <p className={`text-[10px] leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                          Top {wlSpotsCount} players on the tournament leaderboard / bracket finals will be awarded guaranteed partner Whitelist spots!
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Card 7: Competition Start Time & Registration Window */}
                  <div className={`p-4 rounded-2xl border space-y-3.5 ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                  }`}>
                    <GameDateTimePicker
                      label="Competition Start Time *"
                      value={newTourneyStartTime}
                      onChange={(val) => setNewTourneyStartTime(val)}
                    />

                    <CustomGameSelect
                      label="Registration Window"
                      value={newTourneyRegWindow}
                      onChange={(val) => setNewTourneyRegWindow(val)}
                      options={[
                        { value: '12h', label: '12 Hours', sublabel: 'Fast Registration Window' },
                        { value: '24h', label: '24 Hours', sublabel: 'Standard Registration Window' },
                        { value: '3d', label: '3 Days', sublabel: 'Extended Community Window' },
                        { value: 'until_full', label: 'Until Full', sublabel: 'Closes when all slots filled' },
                      ]}
                    />
                  </div>

                  {/* Card 8: Mandatory Host Social Links */}
                  <div className={`p-4 rounded-2xl border space-y-3 ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                  }`}>
                    <span className={`text-[11px] font-game uppercase tracking-wider block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                      Mandatory Host Social Links
                    </span>
                    <div className="space-y-2.5">
                      <div>
                        <label className={`text-[9px] font-bold block mb-1 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>X (Twitter) Profile URL *</label>
                        <input
                          type="text"
                          required
                          value={socialX}
                          onChange={(e) => setSocialX(e.target.value)}
                          placeholder="https://x.com/YourProject"
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none ${
                            isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#0E1626] border-[#1E293B] text-white focus:border-[#38BDF8]'
                          }`}
                        />
                      </div>
                      <div>
                        <label className={`text-[9px] font-bold block mb-1 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Discord Server Invite *</label>
                        <input
                          type="text"
                          required
                          value={socialDiscord}
                          onChange={(e) => setSocialDiscord(e.target.value)}
                          placeholder="https://discord.gg/yourproject"
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none ${
                            isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#0E1626] border-[#1E293B] text-white focus:border-[#38BDF8]'
                          }`}
                        />
                      </div>
                      <div>
                        <label className={`text-[9px] font-bold block mb-1 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Telegram Community Link *</label>
                        <input
                          type="text"
                          required
                          value={socialTelegram}
                          onChange={(e) => setSocialTelegram(e.target.value)}
                          placeholder="https://t.me/yourproject"
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none ${
                            isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#0E1626] border-[#1E293B] text-white focus:border-[#38BDF8]'
                          }`}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Submit Button */}
                  <button
                    type="submit"
                    className={`w-full py-4 rounded-2xl text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all ${
                      isLush ? 'game-pill-btn game-pill-green' : 'bg-gradient-to-r from-[#2563EB] via-[#1D4ED8] to-[#00E5FF] text-white shadow-[0_4px_20px_rgba(37,99,235,0.6)] border-t border-t-[#93C5FD]'
                    }`}
                  >
                    <GameSprite name="trophy" size="sm" glow />
                    <span>Review & Launch Tournament</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ANALYTICS TAB VIEW */}
          {dashboardNavTab === 'analytics' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Active Players', value: `${analyticsData.activePlayers}`, sprite: 'star' as const, color: '#38BDF8' },
                  { label: 'Matches Played', value: `${analyticsData.matchesPlayed}`, sprite: 'gamepad' as const, color: '#818CF8' },
                  { label: 'Prize Escrow Volume', value: `${analyticsData.prizeVolume}`, sprite: 'trophy' as const, color: '#22C55E' },
                  { label: 'Tournament Cups', value: `${analyticsData.tournamentCups}`, sprite: 'trophy' as const, color: '#FACC15' },
                ].map((kpi) => (
                  <div key={kpi.label} className={`p-4 rounded-3xl border space-y-1 shadow-md ${
                    isLush ? 'bg-white border-2 border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-game uppercase ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>{kpi.label}</span>
                      <GameSprite name={kpi.sprite} size="xs" />
                    </div>
                    <div className={`text-lg font-black font-mono ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{kpi.value}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SETTINGS TAB VIEW */}
          {dashboardNavTab === 'settings' && (
            <div className="space-y-3.5">
              <div className={`p-4 rounded-3xl border space-y-3 shadow-lg ${
                isLush ? 'bg-white border-2 border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
              }`}>
                <h3 className={`text-xs font-game uppercase tracking-wider flex items-center gap-1.5 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  <GameSprite name="settings" size="xs" /> Realm Studio Configurations
                </h3>
                
                <div className="space-y-2 text-xs">
                  <div className={`p-3 rounded-2xl border space-y-1 ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                  }`}>
                    <span className={`block text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Connected Wallet Address</span>
                    <span className={`font-mono font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{address || '0x...'}</span>
                  </div>

                  <div className={`p-3 rounded-2xl border flex items-center justify-between ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                  }`}>
                    <div>
                      <span className={`font-bold block ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Escrow Referee Bot</span>
                      <span className={`text-[10px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Automated onchain match dispute oracle</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#22C55E] text-[10px] font-bold">
                      ACTIVE
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ========================================================================= */}
      {/* 3D CARTOON BOTTOM NAVIGATION (ALL 5 TABS WITH SPRITES)                    */}
      {/* ========================================================================= */}
      <div className={`fixed bottom-0 left-0 right-0 z-40 backdrop-blur-xl px-3 py-2 border-t ${
        isLush ? 'bg-white/95 border-t-2 border-[#BBF7D0] shadow-lg' : 'bg-[#070D1B]/95 border-[#1E293B]'
      }`}>
        <div className="max-w-md mx-auto grid grid-cols-5 gap-1">
          {[
            { id: 'dashboard', label: 'Dashboard', sprite: 'home' as const },
            { id: 'projects', label: 'Realms', sprite: 'star' as const },
            { id: 'tournaments', label: 'Host Cup', sprite: 'trophy' as const },
            { id: 'analytics', label: 'Analytics', sprite: 'gamepad' as const },
            { id: 'settings', label: 'Settings', sprite: 'settings' as const },
          ].map((tab) => {
            const isSelected = dashboardNavTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setDashboardNavTab(tab.id as any);
                  setCurrentScreen('dashboard');
                }}
                className={`py-1 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                  isSelected
                    ? isLush ? 'text-[#15803D] scale-[1.05]' : 'text-[#38BDF8] scale-[1.05]'
                    : isLush ? 'text-[#64748B] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-[#94A3B8]'
                }`}
              >
                <div className={`w-9 h-9 rounded-2xl flex items-center justify-center transition-all ${
                  isSelected
                    ? isLush 
                      ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] shadow-md border-2 border-[#86EFAC]' 
                      : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] shadow-[0_0_14px_rgba(56,189,248,0.5)] border-t border-t-[#93C5FD]'
                    : isLush 
                      ? 'bg-[#F0FDF4] border border-[#BBF7D0]' 
                      : 'bg-[#0E1626] border border-[#1E293B]'
                }`}>
                  <GameSprite name={tab.sprite} size="xs" glow={isSelected} />
                </div>
                <span className="text-[9px] font-game uppercase tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Escrow Confirmation & Deployment Modal */}
      {isFundingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200 select-none">
          <div className={`w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-2xl relative ${
            isLush ? 'bg-white border-2 border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0F172A] border border-[#1E293B] text-white'
          }`}>
            <div className={`flex items-center justify-between border-b pb-3 ${isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'}`}>
              <div className="flex items-center gap-2.5">
                <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${
                  isLush ? 'bg-[#F0FDF4] border border-[#BBF7D0]' : 'bg-black/60 border border-[#38BDF8]'
                }`}>
                  <GameSprite name="trophy" size="xs" glow />
                </div>
                <div>
                  <h3 className={`text-sm font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{ONCHAIN_PRIZES_ENABLED ? 'Confirm & Deploy Escrow' : 'Confirm & Publish Tournament'}</h3>
                  <p className={`text-[10px] ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>{ONCHAIN_PRIZES_ENABLED ? 'Smart contract holds prize pool' : 'Whitelist prizes — no onchain deposit'}</p>
                </div>
              </div>
              <GameCloseButton onClick={() => setIsFundingModalOpen(false)} />
            </div>

            {createdTournament ? (
              <div className="space-y-3.5 text-center py-2">
                <div className="w-14 h-14 mx-auto rounded-full bg-[#22C55E]/20 border-2 border-[#22C55E] flex items-center justify-center text-[#22C55E]">
                  <GameSprite name="check" size="md" color="green" glow />
                </div>
                <h4 className={`text-sm font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{createdTournament.name}</h4>
                <p className="text-xs text-[#22C55E] font-bold">Prize Pool Locked & Scheduled Onchain</p>

                {deployedTxHash && deployedTxHash.startsWith('0x') && (
                  <div className={`p-2.5 rounded-xl border flex items-center justify-between text-left ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                  }`}>
                    <div>
                      <span className={`text-[9px] font-mono block ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Onchain Escrow Tx</span>
                      <span className={`text-[11px] font-mono font-bold ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>
                        {deployedTxHash.slice(0, 10)}...{deployedTxHash.slice(-8)}
                      </span>
                    </div>
                    <a
                      href={getExplorerTxUrl(deployedChainId, deployedTxHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold flex items-center gap-1 transition-all ${
                        isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A] hover:bg-[#F0FDF4]' : 'bg-[#0E1626] hover:bg-[#1E293B] border-[#1E293B] text-white'
                      }`}
                    >
                      <span>Explorer</span>
                      <ExternalLink className="w-3 h-3 text-[#15803D]" />
                    </a>
                  </div>
                )}

                <button
                  onClick={() => router.push(`/tournaments/${createdTournament.id}`)}
                  className="w-full py-3.5 rounded-2xl game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider shadow-lg active:scale-95"
                >
                  View in Tournament Center
                </button>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                <div className={`p-3.5 rounded-2xl border space-y-2 ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                }`}>
                  <div className="flex justify-between">
                    <span className={isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}>Tournament:</span>
                    <span className={`font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{newTourneyTitle}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className={isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}>Arena Game:</span>
                    <span className={`font-bold ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}>
                      {newTourneyGame === 'ludo' ? 'Ludo 3D' : newTourneyGame === 'checkers' ? 'Checkers 3D' : 'Chess 3D'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className={isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}>Deduction Network:</span>
                    <span className={`px-2 py-0.5 rounded-md font-bold text-[10px] border ${
                      isLush ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' : 'bg-[#2563EB]/20 border-[#38BDF8]/40 text-[#38BDF8]'
                    }`}>
                      {prizePoolType === 'TOKEN'
                        ? (selectedWalletToken?.chain || detectedChain || 'Base Sepolia')
                        : prizePoolType === 'NFT'
                        ? (selectedWalletNft?.chain || detectedChain || 'Base Sepolia')
                        : 'Off-Chain / Social'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className={isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}>Prize Pool:</span>
                    <span className={`font-bold ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`}>
                      {prizePoolType === 'TOKEN'
                        ? `${newTourneyPrize} ${selectedWalletToken?.symbol || newTourneyPrizeToken}`
                        : prizePoolType === 'WL'
                        ? `${wlSpotsCount} Guaranteed Whitelist (WL) Spots`
                        : `NFT: ${selectedWalletNft?.name || (nftPrizeContract ? `Token #${nftPrizeTokenId}` : 'Championship Trophy')}`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className={isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}>Bracket:</span>
                    <span className={`font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{newTourneyPlayers} Players</span>
                  </div>
                </div>

                <button
                  disabled={isFundingSubmitting}
                  onClick={handleConfirmAndFundTournament}
                  className={`w-full py-3.5 rounded-2xl text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all ${
                    isLush 
                      ? 'game-pill-btn game-pill-green' 
                      : 'bg-gradient-to-r from-[#2563EB] via-[#1D4ED8] to-[#00E5FF] text-white'
                  }`}
                >
                  {isFundingSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                  <span>
                    {isFundingSubmitting
                      ? ONCHAIN_PRIZES_ENABLED
                        ? `Locking Escrow on ${selectedWalletToken?.chain || (prizePoolType === 'NFT' ? selectedWalletNft?.chain : null) || detectedChain}...`
                        : 'Publishing tournament...'
                      : ONCHAIN_PRIZES_ENABLED
                      ? 'Confirm & Deploy Escrow'
                      : 'Confirm & Publish Tournament'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Collab & Whitelist Spots Announcement Modal */}
      <CollabWlModal
        isOpen={isCollabModalOpen}
        onClose={() => setIsCollabModalOpen(false)}
        defaultProjectName={projects[0]?.name || projectName || 'NexPlay Realm'}
        onLaunchTournament={(config) => {
          setNewTourneyTitle(config.title);
          setWlSpotsCount(config.wlSpots);
          setNewTourneyGame(config.game.toLowerCase());
          setPrizePoolType('WL');
          setDashboardNavTab('tournaments');
        }}
      />

    </div>
  );
}
