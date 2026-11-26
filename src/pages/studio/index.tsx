import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Upload, 
  Image as ImageIcon, 
  Loader2, 
  RefreshCw, 
  Copy, 
  Sliders, 
  ExternalLink,
  ChevronDown,
  Sparkles,
  Trophy,
  Users,
  Gamepad2,
  Calendar,
  Lock,
  Globe,
  Share2,
  CheckCircle2,
  AlertCircle,
  Award,
  Coins,
  ShieldCheck,
  Check,
  Search,
  Plus,
  Layers,
  Wallet,
  X,
  Trash2,
  Zap,
  ArrowUpRight
} from 'lucide-react';
import GameBackButton from '@/components/ui/GameBackButton';
import GameCloseButton from '@/components/ui/GameCloseButton';
import CustomGameSelect from '@/components/ui/CustomGameSelect';
import BridgeToBaseModal from '@/components/wallet/BridgeToBaseModal';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { hasSessionFor } from '@/lib/authToken';
import { useAccount, useSendTransaction, useNetwork, useSwitchNetwork, usePublicClient } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { parseEther, parseUnits, encodeFunctionData, keccak256, toHex } from 'viem';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { playSound } from '@/utils/sound';
import { ONCHAIN_PRIZES_ENABLED, REAL_MONEY_DISABLED_MESSAGE, EXPLORER_URL } from '@/lib/env';
import { useTheme } from '@/providers/ThemeProvider';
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
] as const;

const ERC721_ABI = [
  {
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'tokenId', type: 'uint256' },
    ],
    name: 'approve',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

export interface WalletTokenHolding {
  symbol: string;
  name: string;
  balance: string;
  decimals: number;
  icon: string;
  contractAddress?: string;
  chain?: string;
  chainSlug?: string;
  chainBadgeLogo?: string;
  chainColor?: string;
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
  const publicClient = usePublicClient();
  const { sendTransactionAsync } = useSendTransaction();
  const { user: privyUser } = useUser();
  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

  // Main Studio Navigation Tabs
  const [activeTab, setActiveTab] = useState<'create' | 'realms' | 'analytics'>('create');

  // ==========================================
  // 1. Core Event & Community Identity
  // ==========================================
  const [eventTitle, setEventTitle] = useState('');
  const [eventDescription, setEventDescription] = useState('');
  const [organizerName, setOrganizerName] = useState('');
  const [eventLogo, setEventLogo] = useState('');
  const [eventBanner, setEventBanner] = useState('');

  // ==========================================
  // 2. 3D Game Arena & Format
  // ==========================================
  const [selectedGame, setSelectedGame] = useState<'chess' | 'checkers' | 'ludo'>('ludo');
  const [eventFormat, setEventFormat] = useState<'GAME_NIGHT' | 'BLITZ' | 'BRACKET'>('GAME_NIGHT');
  const [bracketSize, setBracketSize] = useState('8');
  const [blitzDuration, setBlitzDuration] = useState('72'); // 3 days default

  // ==========================================
  // 3. Rewards, Escrow & Member Progression
  // ==========================================
  const [xpMultiplier, setXpMultiplier] = useState<'1x' | '2x' | '3x'>('2x');
  const [trophyBadge, setTrophyBadge] = useState('Community Champion');
  const [isEscrowEnabled, setIsEscrowEnabled] = useState(false);
  const [isTokenPrizeEnabled, setIsTokenPrizeEnabled] = useState(true);
  const [isNftPrizeEnabled, setIsNftPrizeEnabled] = useState(false);
  const [escrowAmount, setEscrowAmount] = useState('');
  const [lastEscrowTxHash, setLastEscrowTxHash] = useState<string | null>(null);

  // Live Wallet Asset Scanner State
  const [walletTokens, setWalletTokens] = useState<WalletTokenHolding[]>([
    { symbol: 'OKB (Testnet)', name: 'OKB (OKX X Layer Testnet)', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/4463/small/okb_token.png', chain: 'OKX X Layer Testnet', chainSlug: 'xlayer-testnet', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', chainId: 1952 },
    { symbol: 'ETH', name: 'Ethereum', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png', chain: 'Ethereum', chainSlug: 'eth', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', chainId: 1 },
    { symbol: 'USDC', name: 'USD Coin', balance: '0.00', decimals: 6, icon: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png', contractAddress: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', chain: 'Base', chainSlug: 'base', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', chainId: 8453 },
    { symbol: 'DEGEN', name: 'Degen Token', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/34515/small/degen.png', contractAddress: '0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed', chain: 'Base', chainSlug: 'base', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', chainId: 8453 },
    { symbol: 'OKB', name: 'OKB (OKX X Layer)', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/4463/small/okb_token.png', chain: 'OKX X Layer', chainSlug: 'xlayer', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', chainId: 196 },
  ]);
  const [walletNfts, setWalletNfts] = useState<WalletNftHolding[]>([]);
  const [selectedToken, setSelectedToken] = useState<WalletTokenHolding | null>({
    symbol: 'OKB (Testnet)',
    name: 'OKB (OKX X Layer Testnet)',
    balance: '0.00',
    decimals: 18,
    icon: 'https://assets.coingecko.com/coins/images/4463/small/okb_token.png',
    chain: 'OKX X Layer Testnet',
    chainSlug: 'xlayer-testnet',
    chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
    chainId: 1952,
  });
  const [selectedNfts, setSelectedNfts] = useState<WalletNftHolding[]>([]);
  const [isLoadingHoldings, setIsLoadingHoldings] = useState(false);
  const [tokenSearchQuery, setTokenSearchQuery] = useState('');
  const [tokenNetworkFilter, setTokenNetworkFilter] = useState<'ALL' | 'MAINNET' | 'TESTNET'>('ALL');
  const [isTokenDropdownOpen, setIsTokenDropdownOpen] = useState(false);
  const [nftSearchQuery, setNftSearchQuery] = useState('');
  const [isNftDropdownOpen, setIsNftDropdownOpen] = useState(false);
  const [customTokenAddress, setCustomTokenAddress] = useState('');
  const [isInspectingCustomToken, setIsInspectingCustomToken] = useState(false);
  const [customNftAddress, setCustomNftAddress] = useState('');
  const [customNftTokenId, setCustomNftTokenId] = useState('');
  const [isInspectingCustomNft, setIsInspectingCustomNft] = useState(false);
  const [inspectedGatedCollection, setInspectedGatedCollection] = useState<any | null>(null);

  // ==========================================
  // 4. Social Links (Collapsible Accordion)
  // ==========================================
  const [socialX, setSocialX] = useState('');
  const [socialDiscord, setSocialDiscord] = useState('');
  const [socialTelegram, setSocialTelegram] = useState('');
  const [socialWebsite, setSocialWebsite] = useState('');

  // ==========================================
  // 5. Advanced Settings (Collapsible Accordion)
  // ==========================================
  const [isNftGated, setIsNftGated] = useState(false);
  const [contractAddress, setContractAddress] = useState('');
  const [detectedChain, setDetectedChain] = useState('Base');
  const [detectedChainId, setDetectedChainId] = useState<number>(84532);
  const [isInspectingContract, setIsInspectingContract] = useState(false);

  // Partner Projects
  const [partnerContracts, setPartnerContracts] = useState<PartnerCollection[]>([]);
  const [newPartnerInput, setNewPartnerInput] = useState('');
  const [isAddingPartner, setIsAddingPartner] = useState(false);

  // Timing & Passcode
  const [eventStartTime, setEventStartTime] = useState(() => {
    const d = new Date(Date.now() + 2 * 3600 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [registrationWindow, setRegistrationWindow] = useState('24h');
  const [isPrivatePasscode, setIsPrivatePasscode] = useState(false);
  const [accessPasscode, setAccessPasscode] = useState('');

  // Modals & Submissions
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdTournament, setCreatedTournament] = useState<any | null>(null);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [isBridgeModalOpen, setIsBridgeModalOpen] = useState(false);

  // Active Projects / Realms
  const [projects, setProjects] = useState<StudioProject[]>([]);
  const [analyticsData, setAnalyticsData] = useState<{
    activePlayers: number;
    matchesPlayed: number;
    prizeVolume: string;
    tournamentCups: number;
  }>({
    activePlayers: 48,
    matchesPlayed: 162,
    prizeVolume: '0.0 ETH',
    tournamentCups: 8,
  });

  // File Upload Refs
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  // Scan Wallet Holdings for Tokens & NFTs
  const scanWalletHoldings = async () => {
    if (!effectiveAddress) return;
    setIsLoadingHoldings(true);
    try {
      // 1. Fetch live multi-chain tokens
      const tokenRes = await fetch(`/api/wallet/balances?address=${effectiveAddress}`).then(r => r.json()).catch(() => null);
      let tokens: WalletTokenHolding[] = [];
      if (tokenRes?.tokens && Array.isArray(tokenRes.tokens) && tokenRes.tokens.length > 0) {
        tokens = tokenRes.tokens.map((t: any) => ({
          symbol: t.symbol,
          name: t.name,
          balance: t.formattedAmount || String(t.rawAmount || '0.00'),
          decimals: t.decimals || 18,
          icon: t.tokenLogo || 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
          contractAddress: t.contractAddress,
          chain: t.chain || 'Base',
          chainSlug: t.chainSlug || 'base',
          chainBadgeLogo: t.chainBadgeLogo || '',
          chainColor: t.chainColor || '#0052FF',
          chainId: t.chainId || 8453,
        }));
      }

      if (tokens.length === 0) {
        tokens = [
          { symbol: 'ETH (Testnet)', name: 'Base Sepolia Ether', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png', chain: 'Base Sepolia', chainSlug: 'base-sepolia', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', chainId: 84532 },
          { symbol: 'USDC (Testnet)', name: 'USD Coin (Base Sepolia)', balance: '0.00', decimals: 6, icon: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png', contractAddress: '0x036CbD53842c5426634e7929541eC2318f3dCF7e', chain: 'Base Sepolia', chainSlug: 'base-sepolia', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', chainId: 84532 },
          { symbol: 'ETH', name: 'Ethereum (Base)', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png', chain: 'Base', chainSlug: 'base', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', chainId: 8453 },
          { symbol: 'USDC', name: 'USD Coin (Base)', balance: '0.00', decimals: 6, icon: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png', contractAddress: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', chain: 'Base', chainSlug: 'base', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', chainId: 8453 },
          { symbol: 'DEGEN', name: 'Degen Token', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/34515/small/degen.png', contractAddress: '0x4ed4E862860beD51a9570b96d89aF5E1B0Efefed', chain: 'Base', chainSlug: 'base', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', chainId: 8453 },
          { symbol: 'BRETT', name: 'Brett (Base)', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/35495/small/Brett.png', contractAddress: '0x532f27101965dd16442e59d40670faf5ebb142e4', chain: 'Base', chainSlug: 'base', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', chainId: 8453 },
          { symbol: 'AERO', name: 'Aerodrome (Base)', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/31745/small/aerodrome.png', contractAddress: '0x940181a94a35a4569e4529a3cdfb74e38fd98631', chain: 'Base', chainSlug: 'base', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png', chainId: 8453 },
          // Multi-chain holdings
          { symbol: 'ETH (Arb Sepolia)', name: 'Arbitrum Sepolia Ether', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png', chain: 'Arbitrum Sepolia', chainSlug: 'arbitrum-sepolia', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png', chainId: 421614 },
          { symbol: 'ETH (OP Sepolia)', name: 'Optimism Sepolia Ether', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png', chain: 'Optimism Sepolia', chainSlug: 'optimism-sepolia', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/optimism/info/logo.png', chainId: 11155420 },
          { symbol: 'ETH (Sepolia)', name: 'Ethereum Sepolia Ether', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png', chain: 'Ethereum Sepolia', chainSlug: 'sepolia', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', chainId: 11155111 },
          { symbol: 'POL (Amoy)', name: 'Polygon Amoy POL', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/4713/small/polygon.png', chain: 'Polygon Amoy', chainSlug: 'polygon-amoy', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/polygon/info/logo.png', chainId: 80002 },
          { symbol: 'ETH', name: 'Ethereum (Mainnet)', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png', chain: 'Ethereum', chainSlug: 'eth', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png', chainId: 1 },
          { symbol: 'ETH (Arbitrum)', name: 'Ethereum (Arbitrum)', balance: '0.00', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png', chain: 'Arbitrum', chainSlug: 'arbitrum', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png', chainId: 42161 },
          { symbol: 'USDC', name: 'USD Coin (Robinhood)', balance: '0.00', decimals: 6, icon: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png', chain: 'Robinhood', chainSlug: 'robinhood', chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/arbitrum/info/logo.png', chainId: 4668 },
        ];
      }

      // Prioritize Base tokens at the top of the list
      tokens.sort((a, b) => {
        const isBaseA = a.chainId === 8453 || a.chainId === 84532 || (a.chain && a.chain.toLowerCase().includes('base')) ? 1 : 0;
        const isBaseB = b.chainId === 8453 || b.chainId === 84532 || (b.chain && b.chain.toLowerCase().includes('base')) ? 1 : 0;
        return isBaseB - isBaseA;
      });

      setWalletTokens(tokens);
      if (!selectedToken) {
        setSelectedToken(tokens[0]);
      }

      // 2. Fetch live wallet NFTs
      const nftRes = await fetch(`/api/nft/wallet-nfts?address=${effectiveAddress}`).then(r => r.json()).catch(() => null);
      if (nftRes?.nfts && Array.isArray(nftRes.nfts) && nftRes.nfts.length > 0) {
        const nfts: WalletNftHolding[] = nftRes.nfts.map((n: any) => ({
          contractAddress: n.contract || n.contractAddress || '',
          tokenId: String(n.tokenId || '1'),
          name: n.name || `NFT #${n.tokenId || 1}`,
          collectionName: n.collection || n.collectionName || 'NFT Collection',
          image: n.image || '',
          chain: n.chain || 'Base',
        }));
        setWalletNfts(nfts);
        if (selectedNfts.length === 0 && nfts.length > 0) {
          setSelectedNfts([nfts[0]]);
        }
      }
      toast.success('Wallet holdings updated');
    } catch (err) {
      console.error('Failed to scan wallet holdings:', err);
    } finally {
      setIsLoadingHoldings(false);
    }
  };

  useEffect(() => {
    if (effectiveAddress) {
      scanWalletHoldings();
    }
  }, [effectiveAddress]);

  // Known verified tokens map for instant resolution
  const KNOWN_ERC20_TOKENS: Record<string, { symbol: string; name: string; decimals: number; icon: string }> = {
    '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913': { symbol: 'USDC', name: 'USD Coin', decimals: 6, icon: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png' },
    '0x4ed4e862860bed51a9570b96d89af5e1b0efefed': { symbol: 'DEGEN', name: 'Degen Token', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/34515/small/degen.png' },
    '0x940181a94a35a4569e4529a3cdfb74e38fd98631': { symbol: 'AERO', name: 'Aerodrome', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/31745/small/aerodrome.png' },
    '0x532f27101965dd16442e59d40670faf5ebb142e4': { symbol: 'BRETT', name: 'Brett', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/35495/small/Brett.png' },
    '0x4200000000000000000000000000000000000006': { symbol: 'WETH', name: 'Wrapped Ether', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png' },
    '0xcbb7c0000ab88b473b1f5afd9ef808440eed33bf': { symbol: 'cbBTC', name: 'Coinbase Wrapped BTC', decimals: 8, icon: 'https://assets.coingecko.com/coins/images/39999/small/cbbtc.png' },
    '0x0578d8a7d9d21a3f84b66ddab26e0cc4acda324c': { symbol: 'HIGHER', name: 'higher', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/36259/small/higher.png' },
    '0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca': { symbol: 'USDbC', name: 'USD Base Coin', decimals: 6, icon: 'https://assets.coingecko.com/coins/images/6319/small/usdc.png' },
    '0x50c5725949a6f0c72e6c4a641f24049a917db0cb': { symbol: 'DAI', name: 'Dai Stablecoin', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/9956/small/Badge_Dai.png' },
    '0xac1bd2486aaf3b5c0fc3fd868558b082a531b2b4': { symbol: 'TOSHI', name: 'Toshi', decimals: 18, icon: 'https://assets.coingecko.com/coins/images/31206/small/toshi.png' },
  };

  // Handle Custom ERC-20 Token Addition
  const handleAddCustomToken = async (queryAddr: string) => {
    const cleanAddr = (queryAddr || '').trim();
    if (!cleanAddr || !/^0x[a-fA-F0-9]{40}$/.test(cleanAddr)) {
      toast.error('Please enter a valid 42-character ERC-20 contract address (0x...)');
      return;
    }

    setIsInspectingCustomToken(true);
    try {
      const lowerAddr = cleanAddr.toLowerCase();
      let resolvedSymbol = 'CUSTOM';
      let resolvedName = `Token (${cleanAddr.slice(0, 6)}...${cleanAddr.slice(-4)})`;
      let resolvedDecimals = 18;
      let resolvedIcon = 'https://assets.coingecko.com/coins/images/279/small/ethereum.png';

      // 1. Check known tokens directory
      if (KNOWN_ERC20_TOKENS[lowerAddr]) {
        const known = KNOWN_ERC20_TOKENS[lowerAddr];
        resolvedSymbol = known.symbol;
        resolvedName = known.name;
        resolvedDecimals = known.decimals;
        resolvedIcon = known.icon;
      } else {
        // 2. Query DexScreener API for token pair metadata & symbol
        try {
          const dexRes = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${cleanAddr}`).then(r => r.json()).catch(() => null);
          if (dexRes?.pairs && Array.isArray(dexRes.pairs) && dexRes.pairs.length > 0) {
            const pair = dexRes.pairs[0];
            const baseToken = pair.baseToken?.address?.toLowerCase() === lowerAddr ? pair.baseToken : pair.quoteToken;
            if (baseToken) {
              if (baseToken.symbol) resolvedSymbol = baseToken.symbol.toUpperCase();
              if (baseToken.name) resolvedName = baseToken.name;
            }
            if (pair.info?.imageUrl) {
              resolvedIcon = pair.info.imageUrl;
            }
          }
        } catch {}

        // 3. Query onchain RPC for exact decimals (0x313ce567 = decimals())
        try {
          const rpcRes = await fetch('https://mainnet.base.org', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              method: 'eth_call',
              params: [{ to: cleanAddr, data: '0x313ce567' }, 'latest'],
            }),
          }).then(r => r.json()).catch(() => null);

          if (rpcRes?.result && rpcRes.result !== '0x') {
            const decNum = parseInt(rpcRes.result, 16);
            if (!isNaN(decNum) && decNum >= 0 && decNum <= 36) {
              resolvedDecimals = decNum;
            }
          }
        } catch {}
      }

      // Check if user already holds a balance for this token
      const existingHolding = walletTokens.find(t => t.contractAddress?.toLowerCase() === lowerAddr);
      const customTok: WalletTokenHolding = {
        symbol: resolvedSymbol,
        name: resolvedName,
        balance: existingHolding ? existingHolding.balance : 'Custom in Wallet',
        decimals: resolvedDecimals,
        icon: resolvedIcon,
        contractAddress: cleanAddr,
        chain: 'Base',
        chainSlug: 'base',
        chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png',
        chainColor: '#0052FF',
        chainId: 8453,
      };

      setWalletTokens(prev => [customTok, ...prev.filter(t => t.contractAddress?.toLowerCase() !== lowerAddr)]);
      setSelectedToken(customTok);
      setCustomTokenAddress('');
      setIsTokenDropdownOpen(false);
      playSound('button');
      toast.success(`Selected ${customTok.name} (${customTok.symbol}, ${customTok.decimals} decimals)`);
    } catch (e) {
      toast.error('Could not load token contract details');
    } finally {
      setIsInspectingCustomToken(false);
    }
  };

  // Handle Custom ERC-721 NFT Addition
  const handleAddCustomNft = async (addr: string, tokenId: string) => {
    if (!addr || addr.trim().length < 10) {
      toast.error('Enter a valid NFT contract address');
      return;
    }
    setIsInspectingCustomNft(true);
    try {
      const res = await fetch(`/api/nft/collection?query=${encodeURIComponent(addr.trim())}`).then(r => r.json()).catch(() => null);
      const cleanTokenId = tokenId.trim() || '1';
      const customNftItem: WalletNftHolding = {
        contractAddress: addr.trim(),
        tokenId: cleanTokenId,
        name: `${res?.collection?.name || 'NFT'} #${cleanTokenId}`,
        collectionName: res?.collection?.name || 'Custom NFT',
        image: res?.collection?.avatar || '',
        chain: res?.collection?.chain || 'Base',
      };
      setWalletNfts(prev => [customNftItem, ...prev.filter(n => !(n.contractAddress?.toLowerCase() === addr.toLowerCase() && n.tokenId === cleanTokenId))]);
      setSelectedNfts(prev => [...prev.filter(n => !(n.contractAddress?.toLowerCase() === addr.toLowerCase() && n.tokenId === cleanTokenId)), customNftItem]);
      setCustomNftAddress('');
      setCustomNftTokenId('');
      setIsNftDropdownOpen(false);
      playSound('button');
      toast.success(`Added ${customNftItem.name} to sponsored rewards`);
    } catch (e) {
      toast.error('Could not load NFT contract details');
    } finally {
      setIsInspectingCustomNft(false);
    }
  };

  // Router Query Tab Listener
  useEffect(() => {
    if (router.query.tab && typeof router.query.tab === 'string') {
      const tab = router.query.tab.toLowerCase();
      if (tab === 'realms' || tab === 'projects') setActiveTab('realms');
      else if (tab === 'analytics') setActiveTab('analytics');
      else setActiveTab('create');
    }
  }, [router.query.tab]);

  // Load Saved Realms from LocalStorage & API
  useEffect(() => {
    try {
      const saved = localStorage.getItem('nexplay_user_realms');
      if (saved) {
        setProjects(JSON.parse(saved));
      }
    } catch (e) {}

    fetch('/api/studio/analytics')
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && data.analytics) {
          setAnalyticsData(data.analytics);
        }
      })
      .catch(() => {});
  }, []);

  // Client-side image compression helper to prevent large payload errors
  const compressImage = (file: File, maxDim = 800, quality = 0.85): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', quality));
          } else {
            resolve(reader.result as string);
          }
        };
        img.onerror = () => resolve(reader.result as string);
        img.src = e.target?.result as string;
      };
      reader.readAsDataURL(file);
    });
  };

  // Handle Logo Upload with Auto-compression
  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 400, 0.85);
      setEventLogo(compressed);
      playSound('button');
      toast.success('Logo uploaded successfully');
    } catch {
      toast.error('Failed to process logo image');
    }
  };

  // Handle Banner Upload with Auto-compression
  const handleUploadBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImage(file, 900, 0.82);
      setEventBanner(compressed);
      playSound('button');
      toast.success('Banner uploaded successfully');
    } catch {
      toast.error('Failed to process banner image');
    }
  };

  // Handle NFT Contract Verification (Inspection Only - No Overriding User Data)
  const handleInspectContract = async (queryAddress: string) => {
    if (!queryAddress || queryAddress.trim().length < 5) {
      toast.error('Enter a valid contract address or slug');
      return;
    }

    setIsInspectingContract(true);
    playSound('button');

    try {
      const cleanQuery = queryAddress.trim();
      const data = await fetch(`/api/nft/collection?query=${encodeURIComponent(cleanQuery)}`).then((r) => r.json());

      if (data && data.success && data.collection) {
        const col = data.collection;
        setInspectedGatedCollection(col);
        setDetectedChain(col.chain || 'Base');
        setDetectedChainId(col.chainId || 84532);
        setContractAddress(col.contractAddress || cleanQuery);

        playSound('win');
        toast.success(`Verified collection: ${col.name}`);
      } else {
        toast.error(data?.error || 'Could not verify contract details.');
      }
    } catch (err: any) {
      toast.error('Failed to probe contract.');
    } finally {
      setIsInspectingContract(false);
    }
  };

  // Add Partner Collection
  const handleAddPartner = async () => {
    if (!newPartnerInput || newPartnerInput.trim().length < 10) {
      toast.error('Enter a valid partner contract address');
      return;
    }

    setIsAddingPartner(true);
    try {
      const data = await fetch(`/api/nft/collection?query=${encodeURIComponent(newPartnerInput.trim())}`).then((r) => r.json());
      if (data && data.success && data.collection) {
        const col = data.collection;
        setPartnerContracts((prev) => [
          ...prev,
          {
            name: col.name || 'Partner Collection',
            contractAddress: col.contractAddress || newPartnerInput,
            logo: col.avatar,
            chain: col.chain || detectedChain,
          },
        ]);
        setNewPartnerInput('');
        playSound('button');
        toast.success(`Added ${col.name} as partner`);
      } else {
        setPartnerContracts((prev) => [
          ...prev,
          {
            name: `Partner (${newPartnerInput.slice(0, 6)}...${newPartnerInput.slice(-4)})`,
            contractAddress: newPartnerInput,
            chain: detectedChain,
          },
        ]);
        setNewPartnerInput('');
        toast.success('Partner contract added');
      }
    } catch (e) {
      toast.error('Could not add partner contract');
    } finally {
      setIsAddingPartner(false);
    }
  };

  // Launch Event Submission Handler
  const handleLaunchEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    playSound('button');

    if (!eventTitle.trim()) {
      toast.error('Please enter an event or tournament title');
      return;
    }

    setIsSubmitting(true);
    try {
      let reservedId: string | undefined = undefined;
      let txHash: string | undefined = undefined;

      // Determine target chain from selected token or active network
      const targetChainId = selectedToken?.chainId || (chain?.id && isXLayerChain(chain.id) ? chain.id : selectedToken?.chainSlug === 'sepolia' ? 11155111 : selectedToken?.chainSlug === 'base-sepolia' ? 84532 : 8453);
      const isXLayer = isXLayerChain(targetChainId);

      // Smart Contract Escrow Prize Deposit Flow
      const escrowDepositIds: string[] = [];
      if (isEscrowEnabled) {
        if (!effectiveAddress) {
          toast.error('Please connect your wallet to deposit into the prize escrow');
          setIsSubmitting(false);
          return;
        }

        const hasTokenPrize = isTokenPrizeEnabled && selectedToken && Number(escrowAmount) > 0;
        const hasNftPrize = isNftPrizeEnabled && selectedNfts.length > 0;

        if (!hasTokenPrize && !hasNftPrize) {
          toast.error('Please configure at least one Token prize or NFT prize');
          setIsSubmitting(false);
          return;
        }

        // Ensure authenticated session exists if wallet is connected
        if (effectiveAddress && !hasSessionFor(effectiveAddress)) {
          try {
            await api.auth.verifyWallet(effectiveAddress, targetChainId, undefined, undefined, false);
          } catch (authErr) {
            console.warn('[Studio] Silent session sync notice:', authErr);
          }
        }

        toast.loading('1/2 Reserving onchain tournament escrow ID...', { id: 'escrow-flow' });
        const reserveRes = await api.tournaments.reserve({ creatorAddress: effectiveAddress });
        if (!reserveRes?.id || !reserveRes?.escrowTournamentId) {
          throw new Error('Failed to reserve tournament escrow key');
        }
        reservedId = reserveRes.id;

        if (!sendTransactionAsync) {
          throw new Error('Wallet transaction provider not ready');
        }

        // Auto-prompt wallet to switch to the exact target chain (e.g. Sepolia vs Base)
        if (switchNetworkAsync && chain?.id !== targetChainId) {
          toast.loading(`Switching wallet to ${selectedToken?.chain || 'target network'}...`, { id: 'escrow-flow' });
          try {
            await switchNetworkAsync(targetChainId);
          } catch (switchErr: any) {
            console.warn('Network switch warning:', switchErr);
          }
        }

        // Resolve multi-chain escrow target contract
        const escrowContract = getEscrowContractAddress(targetChainId);

        // Lock Token Prize if configured
        if (hasTokenPrize && selectedToken) {
          const cleanAmount = (escrowAmount || '0') as `${number}`;
          const parsedAmount = parseUnits(cleanAmount, selectedToken.decimals || 18);
          const subKey = keccak256(toHex(`${reservedId}_0`));
          const isNative = !selectedToken.contractAddress || selectedToken.contractAddress === '0x0000000000000000000000000000000000000000';

          if (isNative) {
            toast.loading(`2/2 Depositing ${escrowAmount} ${selectedToken.symbol} into escrow...`, { id: 'escrow-flow' });
            const nativeFunctionName = isXLayer ? 'fundTournamentOKB' : 'fundTournamentETH';
            const tx = await sendTransactionAsync({
              chainId: targetChainId,
              to: escrowContract,
              value: parsedAmount,
              data: encodeFunctionData({
                abi: ESCROW_ABI,
                functionName: nativeFunctionName as any,
                args: [subKey],
              }),
            } as any);
            const ethHash = typeof tx === 'string' ? tx : (tx as any)?.hash;
            if (ethHash && publicClient) {
              await publicClient.waitForTransactionReceipt({ hash: ethHash });
            }
            txHash = ethHash;
            escrowDepositIds.push(subKey);
          } else {
            toast.loading(`2/2 Approving ${selectedToken.symbol}...`, { id: 'escrow-flow' });
            const tokenAddress = selectedToken.contractAddress as `0x${string}`;
            const approveTx = await sendTransactionAsync({
              chainId: targetChainId,
              to: tokenAddress,
              data: encodeFunctionData({
                abi: ERC20_ABI,
                functionName: 'approve',
                args: [escrowContract, parsedAmount],
              }),
            } as any);
            const approveHash = typeof approveTx === 'string' ? approveTx : (approveTx as any)?.hash;
            if (approveHash && publicClient) {
              await publicClient.waitForTransactionReceipt({ hash: approveHash });
            }

            toast.loading(`Depositing ${escrowAmount} ${selectedToken.symbol} into escrow...`, { id: 'escrow-flow' });
            const depositTx = await sendTransactionAsync({
              chainId: targetChainId,
              to: escrowContract,
              data: encodeFunctionData({
                abi: ESCROW_ABI,
                functionName: 'fundTournamentERC20',
                args: [subKey, tokenAddress, parsedAmount],
              }),
            } as any);
            const depositHash = typeof depositTx === 'string' ? depositTx : (depositTx as any)?.hash;
            if (depositHash && publicClient) {
              await publicClient.waitForTransactionReceipt({ hash: depositHash });
            }
            txHash = depositHash;
            escrowDepositIds.push(subKey);
          }
        }

        // Lock NFT Prizes if configured
        if (hasNftPrize) {
          for (let i = 0; i < selectedNfts.length; i++) {
            const nft = selectedNfts[i];
            const nftSubKey = keccak256(toHex(`${reservedId}_${escrowDepositIds.length}`));
            const nftContract = nft.contractAddress as `0x${string}`;
            const nftTokenId = BigInt(nft.tokenId);

            toast.loading(`Approving NFT ${nft.name || `#${nft.tokenId}`}...`, { id: 'escrow-flow' });
            const approveNftTx = await sendTransactionAsync({
              chainId: targetChainId,
              to: nftContract,
              data: encodeFunctionData({
                abi: ERC721_ABI,
                functionName: 'approve',
                args: [escrowContract, nftTokenId],
              }),
            } as any);
            const approveNftHash = typeof approveNftTx === 'string' ? approveNftTx : (approveNftTx as any)?.hash;
            if (approveNftHash && publicClient) {
              await publicClient.waitForTransactionReceipt({ hash: approveNftHash });
            }

            toast.loading(`Locking NFT ${nft.name || `#${nft.tokenId}`} in escrow...`, { id: 'escrow-flow' });
            const depositNftTx = await sendTransactionAsync({
              chainId: targetChainId,
              to: escrowContract,
              data: encodeFunctionData({
                abi: ESCROW_ABI,
                functionName: 'fundTournamentNFT',
                args: [nftSubKey, nftContract, nftTokenId],
              }),
            } as any);
            const depositNftHash = typeof depositNftTx === 'string' ? depositNftTx : (depositNftTx as any)?.hash;
            if (depositNftHash && publicClient) {
              await publicClient.waitForTransactionReceipt({ hash: depositNftHash });
            }
            if (!txHash) txHash = depositNftHash;
            escrowDepositIds.push(nftSubKey);
          }
        }
        toast.success('Escrow prize deposit successfully confirmed onchain!', { id: 'escrow-flow' });
      }

      const resolvedFormat =
        eventFormat === 'GAME_NIGHT'
          ? 'Casual'
          : eventFormat === 'BLITZ'
          ? `${blitzDuration === '24' ? '24h' : blitzDuration === '72' ? '3-Day' : blitzDuration === '120' ? '5-Day' : '7-Day Sprint'} Leaderboard`
          : `${bracketSize}-Player Bracket Mode`;

      const cleanSymbol = selectedToken?.symbol ? selectedToken.symbol.replace(/\s*\([^)]*\)/g, '').trim() : 'ETH';
      const prizeComponents: string[] = [];
      if (isTokenPrizeEnabled && selectedToken && Number(escrowAmount) > 0) {
        prizeComponents.push(`${escrowAmount} ${cleanSymbol}`);
      }
      if (isNftPrizeEnabled && selectedNfts.length > 0) {
        if (selectedNfts.length === 1) {
          prizeComponents.push(`${selectedNfts[0].name || `NFT #${selectedNfts[0].tokenId}`}`);
        } else {
          prizeComponents.push(`${selectedNfts.length}x NFTs`);
        }
      }
      if (prizeComponents.length === 0) {
        if (Number(escrowAmount) > 0) {
          prizeComponents.push(`${escrowAmount} ${cleanSymbol || 'TOKEN'}`);
        } else {
          prizeComponents.push('100 USDC');
        }
      }

      const resolvedPrizeStr = prizeComponents.join(' + ');
      const perksList: string[] = [];
      if (xpMultiplier && xpMultiplier !== '1x') perksList.push(`${xpMultiplier} NEX XP`);
      if (trophyBadge) perksList.push(trophyBadge);

      const startMs = eventStartTime ? new Date(eventStartTime).getTime() : Date.now();
      const calculatedEndTime = new Date(startMs + (Number(blitzDuration) || 72) * 3600 * 1000).toISOString();

      const payload: any = {
        name: eventTitle.trim(),
        title: eventTitle.trim(),
        description: eventDescription || `${organizerName || 'Community'} game event hosted on Nexplay.`,
        gameType: selectedGame.toUpperCase(),
        gameKey: selectedGame.toLowerCase(),
        maxPlayers: eventFormat === 'BRACKET' ? Number(bracketSize) : 100,
        minPlayers: eventFormat === 'BRACKET' ? Number(bracketSize) : 4,
        prizePool: resolvedPrizeStr,
        perks: perksList,
        xpMultiplier,
        trophyBadge,
        entryFee: isNftGated ? 'Free for NFT Holders' : isPrivatePasscode ? 'Discord Member Gated' : 'Free Entry',
        startTime: eventStartTime ? new Date(eventStartTime).toISOString() : new Date().toISOString(),
        endTime: calculatedEndTime,
        durationHours: Number(blitzDuration) || 72,
        format: resolvedFormat,
        tournamentType: eventFormat === 'BRACKET' ? 'BRACKET' : 'LEADERBOARD',
        isNftGated,
        contractAddress: isNftGated ? contractAddress : '',
        isDiscordGated: isPrivatePasscode,
        discordServerId: accessPasscode,
        accessPasscode,
        bannerImage: eventBanner || '',
        logo: eventLogo || '',
        organizerName: organizerName.trim() || 'Community Guild',
        socials: {
          x: socialX,
          discord: socialDiscord,
          telegram: socialTelegram,
          website: socialWebsite,
        },
        createdBy: effectiveAddress || address?.toLowerCase() || 'COMMUNITY_HOST',
      };

      if (reservedId) payload.id = reservedId;
      if (txHash) payload.escrowTxHash = txHash;
      if (escrowDepositIds.length > 0) payload.escrowDepositIds = escrowDepositIds;
      payload.isNft = Boolean(isNftPrizeEnabled && selectedNfts.length > 0 && (!isTokenPrizeEnabled || Number(escrowAmount) <= 0));
      payload.isEscrowEnabled = Boolean(isEscrowEnabled);
      payload.chainId = targetChainId;
      payload.networkChainId = targetChainId;
      payload.network = isXLayer ? 'XLAYER' : 'BASE';
      payload.prizeToken = cleanSymbol;
      if (selectedToken?.contractAddress) payload.tokenAddress = selectedToken.contractAddress;

      const res = await api.tournaments.create(payload);
      const tourney = (res as any).tournament || res;

      if (tourney) {
        setCreatedTournament(tourney);
        setIsSuccessModalOpen(true);

        const newRealm: StudioProject = {
          id: tourney.id || `realm_${Date.now()}`,
          name: organizerName || eventTitle,
          slug: (organizerName || eventTitle).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          badge: eventFormat === 'GAME_NIGHT' ? 'Game Night' : 'Championship',
          category: isNftGated ? 'NFT Collection' : 'Community Realm',
          avatar: eventLogo || (selectedGame === 'ludo' ? '/images/ludo_3d.jpg' : '/images/chess_3d.jpg'),
          banner: eventBanner || '/images/hero-banner.jpg',
          holders: 'All Members',
          tournaments: 1,
          players: 'Live',
          verified: true,
          chain: detectedChain,
          contractAddress: contractAddress || '',
          floorPrice: '0.00',
          totalSupply: 0,
          primaryColor: '#22C55E',
          secondaryColor: '#15803D',
          accentColor: '#38BDF8',
          boardTheme: 'cyber_neon',
          headingFont: 'font-sans',
          bodyFont: 'font-sans',
          bgStyle: 'gradient',
          enabledGames: { chess: true, checkers: true, ludo: true },
          features: { tournaments: true, leaderboards: true, chat: true, nftGating: isNftGated },
          xpMultiplier: xpMultiplier === '3x' ? 30 : xpMultiplier === '2x' ? 20 : 10,
          sponsoredPrizePool: resolvedPrizeStr,
          socials: { x: socialX, discord: socialDiscord, telegram: socialTelegram, website: socialWebsite },
        };

        const updatedProjects = [newRealm, ...projects.filter((p) => p.id !== newRealm.id)];
        setProjects(updatedProjects);
        try {
          localStorage.setItem('nexplay_user_realms', JSON.stringify(updatedProjects));
        } catch (e) {}

        playSound('win');
        toast.success(`Event "${eventTitle}" created successfully`);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to create event. Please check inputs.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyShareLink = (idOrSlug: string) => {
    playSound('button');
    const url = `https://nexplaygame.xyz/tournaments/${idOrSlug}`;
    navigator.clipboard.writeText(url);
    toast.success('Shareable link copied to clipboard');
  };

  return (
    <div className={`min-h-screen pb-24 font-sans select-none relative ${
      isLush ? 'bg-[#F4FDF6] text-slate-900' : 'bg-[#070D1B] text-slate-100'
    }`}>
      <Head>
        <title>Nexplay Studio | Community Gaming Engine</title>
      </Head>

      {/* Hidden File Upload Inputs */}
      <input type="file" ref={logoInputRef} onChange={handleUploadLogo} accept="image/*" className="hidden" />
      <input type="file" ref={bannerInputRef} onChange={handleUploadBanner} accept="image/*" className="hidden" />

      {/* Top Ambient Glow (Dark Mode) */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[300px] bg-gradient-to-b from-emerald-500/10 via-sky-500/5 to-transparent rounded-full blur-[120px] pointer-events-none" />
      )}

      {/* Studio Header Bar */}
      <header className={`sticky top-0 z-30 border-b backdrop-blur-xl px-4 py-3.5 ${
        isLush ? 'bg-white/90 border-[#BBF7D0]' : 'bg-[#070D1B]/90 border-slate-800'
      }`}>
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GameBackButton onClick={() => router.push('/')} />
            <div>
              <h1 className={`text-base font-semibold tracking-tight ${isLush ? 'text-slate-900' : 'text-white'}`}>
                GaaS Studio
              </h1>
              <p className={`text-xs ${isLush ? 'text-emerald-800' : 'text-slate-400'}`}>
                Launch branded games, tournaments, and events
              </p>
            </div>
          </div>

          {/* Desktop Segmented Navigation (Hidden on Mobile) */}
          <div className={`hidden md:flex items-center p-1 rounded-2xl border ${
            isLush ? 'bg-emerald-50/70 border-emerald-200' : 'bg-slate-900 border-slate-800'
          }`}>
            <button
              onClick={() => { playSound('button'); setActiveTab('create'); }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 ${
                activeTab === 'create'
                  ? isLush ? 'bg-emerald-600 text-white shadow-sm' : 'bg-blue-600 text-white shadow-sm'
                  : isLush ? 'text-emerald-800 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Create Event</span>
            </button>

            <button
              onClick={() => { playSound('button'); setActiveTab('realms'); }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 ${
                activeTab === 'realms'
                  ? isLush ? 'bg-emerald-600 text-white shadow-sm' : 'bg-blue-600 text-white shadow-sm'
                  : isLush ? 'text-emerald-800 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Realms ({projects.length})</span>
            </button>

            <button
              onClick={() => { playSound('button'); setActiveTab('analytics'); }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all flex items-center gap-1.5 ${
                activeTab === 'analytics'
                  ? isLush ? 'bg-emerald-600 text-white shadow-sm' : 'bg-blue-600 text-white shadow-sm'
                  : isLush ? 'text-emerald-800 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Analytics</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-6xl mx-auto px-4 py-6">

        {/* TAB 1: UNIFIED CREATE & HOST EVENT FLOW (SPLIT-SCREEN) */}
        {activeTab === 'create' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* LEFT COLUMN: THE UNIFIED FORM (7 COLS) */}
            <div className="lg:col-span-7 space-y-5">
              <form id="create-tournament-form" onSubmit={handleLaunchEvent} className="space-y-5">

                {/* 1. Identity & Details Card */}
                <section className={`p-5 rounded-3xl border shadow-sm space-y-4 ${
                  isLush ? 'bg-white border-2 border-emerald-100' : 'bg-[#0E1626] border-slate-800'
                }`}>
                  <div className="flex items-center gap-2.5 border-b pb-3 border-inherit">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                      isLush ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-800 text-sky-400'
                    }`}>
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold tracking-tight">1. Event & Community Details</h2>
                      <p className={`text-xs ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                        Set tournament title, host name, and artwork
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3.5">
                    <div>
                      <label className={`text-xs font-medium block mb-1.5 ${isLush ? 'text-slate-700' : 'text-slate-300'}`}>
                        Event Title *
                      </label>
                      <input
                        type="text"
                        required
                        value={eventTitle}
                        onChange={(e) => setEventTitle(e.target.value)}
                        placeholder="e.g. Friday Community Cup, Guild Ludo Night"
                        className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs outline-none transition-all ${
                          isLush 
                            ? 'bg-emerald-50/40 border-emerald-200 text-slate-900 focus:border-emerald-500 focus:bg-white' 
                            : 'bg-slate-900/80 border-slate-800 text-white focus:border-sky-500'
                        }`}
                      />
                    </div>

                    <div>
                      <label className={`text-xs font-medium block mb-1.5 ${isLush ? 'text-slate-700' : 'text-slate-300'}`}>
                        Organizer / Community Name
                      </label>
                      <input
                        type="text"
                        value={organizerName}
                        onChange={(e) => setOrganizerName(e.target.value)}
                        placeholder="e.g. Base Gaming Guild, Pudgy Clan, Cyber DAO"
                        className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs outline-none transition-all ${
                          isLush 
                            ? 'bg-emerald-50/40 border-emerald-200 text-slate-900 focus:border-emerald-500 focus:bg-white' 
                            : 'bg-slate-900/80 border-slate-800 text-white focus:border-sky-500'
                        }`}
                      />
                    </div>

                    <div>
                      <label className={`text-xs font-medium block mb-1.5 ${isLush ? 'text-slate-700' : 'text-slate-300'}`}>
                        Description (Optional)
                      </label>
                      <textarea
                        rows={2}
                        value={eventDescription}
                        onChange={(e) => setEventDescription(e.target.value)}
                        placeholder="What is this game event about? Tell your community what to expect."
                        className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs outline-none resize-none transition-all ${
                          isLush 
                            ? 'bg-emerald-50/40 border-emerald-200 text-slate-900 focus:border-emerald-500 focus:bg-white' 
                            : 'bg-slate-900/80 border-slate-800 text-white focus:border-sky-500'
                        }`}
                      />
                    </div>

                    {/* Artwork Upload Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div 
                        onClick={() => logoInputRef.current?.click()}
                        className={`p-3 rounded-2xl border-2 border-dashed cursor-pointer flex items-center gap-3 transition-all ${
                          isLush 
                            ? 'bg-emerald-50/30 border-emerald-200 hover:border-emerald-500 hover:bg-emerald-50/60' 
                            : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="w-11 h-11 rounded-xl overflow-hidden bg-slate-200/50 dark:bg-slate-800 flex items-center justify-center flex-shrink-0 border border-black/5">
                          {eventLogo ? (
                            <img src={eventLogo} alt="Logo" className="w-full h-full object-cover" />
                          ) : (
                            <Upload className={`w-4 h-4 ${isLush ? 'text-emerald-700' : 'text-slate-400'}`} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className={`text-xs font-semibold block truncate ${isLush ? 'text-slate-900' : 'text-white'}`}>
                            {eventLogo ? 'Change Logo' : 'Upload Logo'}
                          </span>
                          <span className={`text-[11px] block ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                            Square PNG / JPG
                          </span>
                        </div>
                      </div>

                      <div 
                        onClick={() => bannerInputRef.current?.click()}
                        className={`p-3 rounded-2xl border-2 border-dashed cursor-pointer flex items-center gap-3 transition-all ${
                          isLush 
                            ? 'bg-emerald-50/30 border-emerald-200 hover:border-emerald-500 hover:bg-emerald-50/60' 
                            : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="w-11 h-11 rounded-xl overflow-hidden bg-slate-200/50 dark:bg-slate-800 flex items-center justify-center flex-shrink-0 border border-black/5">
                          {eventBanner ? (
                            <img src={eventBanner} alt="Banner" className="w-full h-full object-cover" />
                          ) : (
                            <ImageIcon className={`w-4 h-4 ${isLush ? 'text-emerald-700' : 'text-slate-400'}`} />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className={`text-xs font-semibold block truncate ${isLush ? 'text-slate-900' : 'text-white'}`}>
                            {eventBanner ? 'Change Banner' : 'Upload Banner'}
                          </span>
                          <span className={`text-[11px] block ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                            Wide 16:9 Artwork
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>

                {/* 2. 3D Game Arena & Format Card (Includes Timing & Registration) */}
                <section className={`p-5 rounded-3xl border shadow-sm space-y-4 ${
                  isLush ? 'bg-white border-2 border-emerald-100' : 'bg-[#0E1626] border-slate-800'
                }`}>
                  <div className="flex items-center gap-2.5 border-b pb-3 border-inherit">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                      isLush ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-800 text-sky-400'
                    }`}>
                      <Gamepad2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold tracking-tight">2. Game Arena & Format</h2>
                      <p className={`text-xs ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                        Choose game arena, format, and tournament schedule
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {/* 3D Game Arena Dropdown */}
                    <CustomGameSelect
                      label="Select Arena Game"
                      value={selectedGame}
                      onChange={(val) => setSelectedGame(val as any)}
                      options={[
                        { value: 'ludo', label: 'Ludo 3D' },
                        { value: 'chess', label: 'Chess 3D' },
                        { value: 'checkers', label: 'Checkers 3D' },
                      ]}
                    />

                    {/* Competition Format Dropdown */}
                    <CustomGameSelect
                      label="Event Format"
                      value={eventFormat}
                      onChange={(val) => setEventFormat(val as any)}
                      options={[
                        { value: 'GAME_NIGHT', label: 'Casual', sublabel: 'Casual open play & multiplayer lobbies' },
                        { value: 'BLITZ', label: 'Leaderboard', sublabel: 'Open point ladder with live leaderboard' },
                        { value: 'BRACKET', label: 'Bracket Mode', sublabel: 'Single elimination seeded tournament bracket' },
                      ]}
                    />

                    {/* Sub-options based on format */}
                    {eventFormat === 'BRACKET' && (
                      <CustomGameSelect
                        label="Bracket Tournament Size"
                        value={bracketSize}
                        onChange={(val) => setBracketSize(val)}
                        options={[
                          { value: '4', label: '4 Players Bracket', sublabel: '2 Rounds • Semifinals & Finals (Quick Cup)' },
                          { value: '8', label: '8 Players Bracket', sublabel: '3 Rounds • Fast Knockout' },
                          { value: '16', label: '16 Players Bracket', sublabel: '4 Rounds • Standard Championship' },
                          { value: '32', label: '32 Players Bracket', sublabel: '5 Rounds • Large Community Cup' },
                          { value: '64', label: '64 Players Bracket', sublabel: '6 Rounds • Mega Tournament' },
                        ]}
                      />
                    )}

                    {eventFormat === 'BLITZ' && (
                      <CustomGameSelect
                        label="Blitz Leaderboard Duration"
                        value={blitzDuration}
                        onChange={(val) => setBlitzDuration(val)}
                        options={[
                          { value: '24', label: '24 Hours', sublabel: '1-Day Rapid Blitz Arena' },
                          { value: '72', label: '3 Days (Weekend)', sublabel: 'Weekend Community Cup' },
                          { value: '120', label: '5 Days', sublabel: 'Mid-Week Community Cup' },
                          { value: '168', label: '7 Days (1 Week)', sublabel: 'Full 1-Week Season' },
                        ]}
                      />
                    )}

                    {/* Schedule Timing & Registration Window */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                      <div>
                        <label className={`text-xs font-medium block mb-1.5 ${isLush ? 'text-slate-700' : 'text-slate-300'}`}>
                          Start Date & Time
                        </label>
                        <input
                          type="datetime-local"
                          value={eventStartTime}
                          onChange={(e) => setEventStartTime(e.target.value)}
                          className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs outline-none transition-all ${
                            isLush ? 'bg-emerald-50/40 border-emerald-200 text-slate-900 focus:bg-white focus:border-emerald-500' : 'bg-slate-900/80 border-slate-800 text-white focus:border-sky-500'
                          }`}
                        />
                      </div>

                      <div>
                        <label className={`text-xs font-medium block mb-1.5 ${isLush ? 'text-slate-700' : 'text-slate-300'}`}>
                          Registration Window
                        </label>
                        <select
                          value={registrationWindow}
                          onChange={(e) => setRegistrationWindow(e.target.value)}
                          className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs outline-none transition-all ${
                            isLush ? 'bg-emerald-50/40 border-emerald-200 text-slate-900 focus:bg-white focus:border-emerald-500' : 'bg-slate-900/80 border-slate-800 text-white focus:border-sky-500'
                          }`}
                        >
                          <option value="1h">1 Hour Before Start</option>
                          <option value="24h">24 Hours Before Start</option>
                          <option value="open">Open until Tournament Starts</option>
                        </select>
                      </div>
                    </div>

                  </div>
                </section>

                {/* 3. Rewards & Prize Pool Card */}
                <section className={`p-5 rounded-3xl border shadow-sm space-y-4 ${
                  isLush ? 'bg-white border-2 border-emerald-100' : 'bg-[#0E1626] border-slate-800'
                }`}>
                  <div className="flex items-center gap-2.5 border-b pb-3 border-inherit">
                    <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                      isLush ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-800 text-sky-400'
                    }`}>
                      <Trophy className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-semibold tracking-tight">3. Rewards & Prize Pool</h2>
                      <p className={`text-xs ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                        Reward participants with onchain escrow prize pools, NEX XP boosts, and winner titles
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {/* Onchain Smart Contract Escrow Toggle */}
                    <div className={`p-4 rounded-2xl border space-y-3.5 ${
                      isLush ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-900/60 border-slate-800'
                    }`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <span className={`text-xs font-semibold block flex items-center gap-1.5 ${isLush ? 'text-slate-900' : 'text-white'}`}>
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            Onchain Escrow Prize Pool (Sponsored)
                          </span>
                          <span className={`text-xs ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                            Deposit crypto or NFTs into smart contract escrow. Automatically distributed to winners.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => { playSound('button'); setIsEscrowEnabled(!isEscrowEnabled); }}
                          className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                            isEscrowEnabled ? 'bg-emerald-600' : isLush ? 'bg-slate-300' : 'bg-slate-700'
                          }`}
                        >
                          <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                            isEscrowEnabled ? 'translate-x-5' : 'translate-x-0'
                          }`} />
                        </button>
                      </div>

                      {isEscrowEnabled && (
                        <div className="space-y-4 pt-2 border-t border-inherit">
                          {/* Multi-Reward Selector Toggles: Token and NFT Rewards */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                playSound('button');
                                setIsTokenPrizeEnabled(!isTokenPrizeEnabled);
                              }}
                              className={`py-2.5 px-3.5 rounded-2xl text-xs font-semibold flex items-center justify-between border transition-all ${
                                isTokenPrizeEnabled
                                  ? isLush ? 'bg-emerald-50 border-emerald-500 text-emerald-900 shadow-xs' : 'bg-emerald-950/40 border-emerald-500 text-emerald-300'
                                  : isLush ? 'bg-white border-emerald-200 text-slate-500 hover:bg-emerald-50/50' : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <Coins className="w-4 h-4 text-emerald-600" />
                                <span>Token Prize Pool</span>
                              </div>
                              <div className={`w-4 h-4 rounded-md flex items-center justify-center border ${
                                isTokenPrizeEnabled ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-400'
                              }`}>
                                {isTokenPrizeEnabled && <Check className="w-3 h-3" />}
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                playSound('button');
                                setIsNftPrizeEnabled(!isNftPrizeEnabled);
                              }}
                              className={`py-2.5 px-3.5 rounded-2xl text-xs font-semibold flex items-center justify-between border transition-all ${
                                isNftPrizeEnabled
                                  ? isLush ? 'bg-purple-50 border-purple-500 text-purple-900 shadow-xs' : 'bg-purple-950/40 border-purple-500 text-purple-300'
                                  : isLush ? 'bg-white border-emerald-200 text-slate-500 hover:bg-emerald-50/50' : 'bg-slate-900 border-slate-800 text-slate-400 hover:bg-slate-800'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <Layers className="w-4 h-4 text-purple-600" />
                                <span>NFT Prize Rewards</span>
                              </div>
                              <div className={`w-4 h-4 rounded-md flex items-center justify-center border ${
                                isNftPrizeEnabled ? 'bg-purple-600 border-purple-600 text-white' : 'border-slate-400'
                              }`}>
                                {isNftPrizeEnabled && <Check className="w-3 h-3" />}
                              </div>
                            </button>
                          </div>

                          {/* REWARD TYPE 1: TOKEN PRIZE POOL */}
                          {isTokenPrizeEnabled && (
                            <div className={`p-4 rounded-2xl border space-y-3.5 ${
                              isLush ? 'bg-white border-emerald-200' : 'bg-slate-900/80 border-slate-800'
                            }`}>
                              <div className="flex items-center justify-between">
                                <span className={`text-xs font-semibold flex items-center gap-1.5 ${isLush ? 'text-slate-900' : 'text-white'}`}>
                                  <Coins className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Token Selection</span>
                                </span>
                                <button
                                  type="button"
                                  disabled={isLoadingHoldings}
                                  onClick={scanWalletHoldings}
                                  className={`text-[11px] font-medium flex items-center gap-1 transition-colors ${
                                    isLush ? 'text-emerald-700 hover:text-emerald-800' : 'text-sky-400 hover:text-sky-300'
                                  }`}
                                >
                                  <RefreshCw className={`w-3 h-3 ${isLoadingHoldings ? 'animate-spin' : ''}`} />
                                  <span>{isLoadingHoldings ? 'Scanning wallet...' : 'Scan wallet'}</span>
                                </button>
                              </div>

                              {/* Selected Token Display Box & Trigger */}
                              <div className="relative">
                                <div
                                  onClick={() => setIsTokenDropdownOpen(!isTokenDropdownOpen)}
                                  className={`w-full p-2.5 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                                    isLush ? 'bg-white border-emerald-200 hover:border-emerald-400' : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="relative flex-shrink-0">
                                      <img
                                        src={selectedToken?.icon || 'https://assets.coingecko.com/coins/images/279/small/ethereum.png'}
                                        alt={selectedToken?.symbol || 'ETH'}
                                        className="w-8 h-8 rounded-full object-cover"
                                        onError={(e) => { (e.target as any).src = 'https://assets.coingecko.com/coins/images/279/small/ethereum.png'; }}
                                      />
                                      {selectedToken?.chainBadgeLogo && (
                                        <img
                                          src={selectedToken.chainBadgeLogo}
                                          alt={selectedToken.chain || 'Chain'}
                                          className="w-3.5 h-3.5 rounded-full absolute -bottom-0.5 -right-0.5 border border-white dark:border-slate-900 bg-white shadow-xs"
                                          onError={(e) => { (e.target as any).style.display = 'none'; }}
                                        />
                                      )}
                                    </div>
                                    <div className="min-w-0 text-left">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className={`text-xs font-semibold ${isLush ? 'text-slate-900' : 'text-white'}`}>
                                          {selectedToken?.symbol || 'ETH'}
                                        </span>
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                          isLush ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-800 text-slate-300 border border-slate-700'
                                        }`}>
                                          {selectedToken?.chain || 'Base'}
                                        </span>
                                      </div>
                                      <p className={`text-[11px] truncate ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                                        {selectedToken?.name || 'Ethereum'}
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 flex-shrink-0">
                                    <div className="text-right">
                                      <span className={`text-[10px] block ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                                        Wallet Balance
                                      </span>
                                      <span className={`text-xs font-mono font-medium ${isLush ? 'text-slate-900' : 'text-emerald-400'}`}>
                                        {selectedToken?.balance || '0.00'}
                                      </span>
                                    </div>
                                    <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isTokenDropdownOpen ? 'rotate-180' : ''}`} />
                                  </div>
                                </div>

                                {/* Searchable Token Dropdown List */}
                                {isTokenDropdownOpen && (
                                  <div className={`mt-2 p-3 rounded-2xl border shadow-xl space-y-2.5 z-20 transition-all ${
                                    isLush ? 'bg-white border-emerald-200' : 'bg-[#0E1626] border-slate-700'
                                  }`}>
                                    {/* Search Bar */}
                                    <div className="relative">
                                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                      <input
                                        type="text"
                                        value={tokenSearchQuery}
                                        onChange={(e) => setTokenSearchQuery(e.target.value)}
                                        placeholder="Search token name, symbol, chain..."
                                        className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs outline-none ${
                                          isLush ? 'bg-emerald-50/40 border-emerald-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                                        }`}
                                      />
                                    </div>

                                    {/* Network Filter Tabs */}
                                    <div className={`flex items-center gap-1 p-1 rounded-xl border text-[10px] font-semibold ${
                                      isLush ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'
                                    }`}>
                                      {(['ALL', 'MAINNET', 'TESTNET'] as const).map((filterMode) => (
                                        <button
                                          key={filterMode}
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setTokenNetworkFilter(filterMode);
                                          }}
                                          className={`flex-1 py-1 px-1.5 rounded-lg transition-all text-center ${
                                            tokenNetworkFilter === filterMode
                                              ? 'bg-emerald-500 text-white shadow-xs font-bold'
                                              : isLush ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-slate-200'
                                          }`}
                                        >
                                          {filterMode === 'ALL' ? 'All Networks' : filterMode === 'MAINNET' ? 'Base Mainnet' : 'Sepolia (Testnet)'}
                                        </button>
                                      ))}
                                    </div>

                                    {/* Tokens List */}
                                    <div className="max-h-48 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                                      {walletTokens
                                        .filter((t) => {
                                          const isSepolia = t.chainId === 84532 || (t.chain && t.chain.toLowerCase().includes('sepolia')) || t.symbol.toLowerCase().includes('testnet');
                                          if (tokenNetworkFilter === 'MAINNET' && isSepolia) return false;
                                          if (tokenNetworkFilter === 'TESTNET' && !isSepolia) return false;
                                          return (
                                            t.symbol.toLowerCase().includes(tokenSearchQuery.toLowerCase()) ||
                                            t.name.toLowerCase().includes(tokenSearchQuery.toLowerCase()) ||
                                            (t.chain && t.chain.toLowerCase().includes(tokenSearchQuery.toLowerCase())) ||
                                            (t.contractAddress && t.contractAddress.toLowerCase().includes(tokenSearchQuery.toLowerCase()))
                                          );
                                        })
                                        .map((t, idx) => {
                                          const isSelected = selectedToken?.symbol === t.symbol && selectedToken?.chain === t.chain && selectedToken?.contractAddress === t.contractAddress;
                                          return (
                                            <div
                                              key={idx}
                                              onClick={() => {
                                                setSelectedToken(t);
                                                setIsTokenDropdownOpen(false);
                                                playSound('button');
                                              }}
                                              className={`p-2 rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                                                isSelected
                                                  ? isLush ? 'bg-emerald-100/60 text-emerald-900' : 'bg-emerald-950/40 text-emerald-300'
                                                  : isLush ? 'hover:bg-emerald-50/50 text-slate-800' : 'hover:bg-slate-800/60 text-slate-200'
                                              }`}
                                            >
                                              <div className="flex items-center gap-2.5 min-w-0">
                                                <div className="relative flex-shrink-0">
                                                  <img
                                                    src={t.icon || 'https://assets.coingecko.com/coins/images/279/small/ethereum.png'}
                                                    alt={t.symbol}
                                                    className="w-7 h-7 rounded-full object-cover"
                                                    onError={(e) => { (e.target as any).src = 'https://assets.coingecko.com/coins/images/279/small/ethereum.png'; }}
                                                  />
                                                  {t.chainBadgeLogo && (
                                                    <img
                                                      src={t.chainBadgeLogo}
                                                      alt={t.chain || 'Chain'}
                                                      className="w-3 h-3 rounded-full absolute -bottom-0.5 -right-0.5 border border-white dark:border-slate-900 bg-white"
                                                      onError={(e) => { (e.target as any).style.display = 'none'; }}
                                                    />
                                                  )}
                                                </div>
                                                <div className="truncate text-left">
                                                  <div className="flex items-center gap-1.5">
                                                    <span className="text-xs font-semibold block leading-tight">{t.symbol}</span>
                                                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                                                      isLush ? 'bg-slate-100 text-slate-700' : 'bg-slate-800 text-slate-300'
                                                    }`}>
                                                      {t.chain || 'Base'}
                                                    </span>
                                                  </div>
                                                  <span className={`text-[10px] truncate block ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>{t.name}</span>
                                                </div>
                                              </div>
                                              <div className="flex items-center gap-2 flex-shrink-0">
                                                <div className="text-right">
                                                  <span className="text-xs font-mono font-medium">{t.balance}</span>
                                                </div>
                                                {isSelected && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                                              </div>
                                            </div>
                                          );
                                        })}
                                    </div>

                                    {/* Custom ERC-20 Contract Input */}
                                    <div className="pt-2 border-t border-inherit space-y-1.5">
                                      <span className={`text-[10px] font-medium block ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                                        Add Custom EVM Token Contract:
                                      </span>
                                      <div className="flex gap-1.5">
                                        <input
                                          type="text"
                                          value={customTokenAddress}
                                          onChange={(e) => setCustomTokenAddress(e.target.value)}
                                          placeholder="0x... contract address"
                                          className={`flex-1 px-2.5 py-1.5 rounded-xl border text-[11px] font-mono outline-none ${
                                            isLush ? 'bg-emerald-50/30 border-emerald-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                                          }`}
                                        />
                                        <button
                                          type="button"
                                          disabled={isInspectingCustomToken}
                                          onClick={() => handleAddCustomToken(customTokenAddress)}
                                          className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-medium hover:bg-emerald-700 transition-colors flex items-center gap-1"
                                        >
                                          {isInspectingCustomToken ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                                          <span>Add</span>
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Multi-Chain Escrow & Bridge Status Banner */}
                              {(() => {
                                const isSelectedTokenXLayer = selectedToken && (
                                  selectedToken.chainId === 195 || 
                                  selectedToken.chainId === 196 || 
                                  selectedToken.chainId === 1952 || 
                                  (selectedToken.chain && selectedToken.chain.toLowerCase().includes('x layer')) ||
                                  selectedToken.symbol === 'OKB' ||
                                  selectedToken.symbol === 'WOKB'
                                );
                                const isSelectedTokenBase = selectedToken && (
                                  selectedToken.chainId === 8453 || 
                                  selectedToken.chainId === 84532 || 
                                  (selectedToken.chain && selectedToken.chain.toLowerCase().includes('base'))
                                );

                                if (isSelectedTokenXLayer) {
                                  return (
                                    <div className={`p-4 rounded-3xl border-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm ${
                                      isLush 
                                        ? 'bg-gradient-to-r from-[#DCFCE7] via-white to-[#F0FDF4] border-[#86EFAC]' 
                                        : 'bg-[#0A1220] border-emerald-500/30'
                                    }`}>
                                      <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                                          isLush ? 'bg-[#F0FDF4] border border-[#BBF7D0]' : 'bg-emerald-950/60 border border-emerald-500/30'
                                        }`}>
                                          <ShieldCheck className="w-5 h-5 text-emerald-400" />
                                        </div>
                                        <div>
                                          <div className="flex items-center gap-2">
                                            <h5 className={`font-game text-xs sm:text-sm uppercase tracking-wide ${
                                              isLush ? 'text-[#15803D]' : 'text-emerald-300'
                                            }`}>
                                              Native OKX X Layer Escrow
                                            </h5>
                                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                              Chain {selectedToken.chainId || 1952}
                                            </span>
                                          </div>
                                          <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-gray-300'}`}>
                                            Prize pool is locked directly into the on-chain OKX X Layer Escrow contract (<span className="font-mono text-cyan-300">0x9772...5073</span>) using native {selectedToken.symbol}. No bridge required.
                                          </p>
                                        </div>
                                      </div>
                                      {Number(selectedToken.balance || 0) === 0 ? (
                                        <a
                                          href="https://www.okx.com/xlayer/faucet"
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="py-2 px-4 rounded-2xl font-game text-xs uppercase tracking-wide flex items-center gap-1.5 shadow-md transition-all active:scale-95 shrink-0 bg-gradient-to-b from-[#F59E0B] to-[#D97706] text-white hover:brightness-105"
                                        >
                                          <span>Claim Faucet</span>
                                          <ArrowUpRight className="w-3.5 h-3.5" />
                                        </a>
                                      ) : (
                                        <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-mono font-bold shrink-0">
                                          ✓ Ready to Fund
                                        </span>
                                      )}
                                    </div>
                                  );
                                }

                                if (selectedToken && !isSelectedTokenBase) {
                                  return (
                                    <div className={`p-4 rounded-3xl border-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm ${
                                      isLush 
                                        ? 'bg-gradient-to-r from-[#DCFCE7] via-white to-[#F0FDF4] border-[#86EFAC]' 
                                        : 'bg-[#0E1626] border-[#1E293B]'
                                    }`}>
                                      <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                                          isLush ? 'bg-[#F0FDF4] border border-[#BBF7D0]' : 'bg-[#1E293B]'
                                        }`}>
                                          <img 
                                            src={isLush ? "/assets/cartoon_ui/green/refresh.png" : "/assets/cartoon_ui/blue/refresh.png"} 
                                            alt="Bridge" 
                                            className="w-6 h-6 object-contain" 
                                          />
                                        </div>
                                        <div>
                                          <h5 className={`font-game text-xs sm:text-sm uppercase tracking-wide ${
                                            isLush ? 'text-[#15803D]' : 'text-white'
                                          }`}>
                                            Token is on {selectedToken?.chain || 'another chain'}
                                          </h5>
                                          <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                                            Escrow prize pools settle on Base or OKX X Layer. Bridge your {selectedToken?.symbol} to Base.
                                          </p>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          playSound('button');
                                          setIsBridgeModalOpen(true);
                                        }}
                                        className={`py-2 px-4 rounded-2xl font-game text-xs uppercase tracking-wide flex items-center gap-2 shadow-md transition-all active:border-b-0 active:translate-y-1 shrink-0 ${
                                          isLush 
                                            ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] border-b-4 border-[#166534] text-white hover:brightness-105' 
                                            : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] border-b-4 border-[#1E40AF] text-white hover:brightness-105'
                                        }`}
                                      >
                                        <span>Bridge to Base</span>
                                        <img 
                                          src={isLush ? "/assets/cartoon_ui/green/forward.png" : "/assets/cartoon_ui/blue/forward.png"} 
                                          alt="Go" 
                                          className="w-3.5 h-3.5 object-contain" 
                                        />
                                      </button>
                                    </div>
                                  );
                                }

                                return null;
                              })()}

                              {/* Amount Input */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <div>
                                  <label className={`text-xs font-medium block mb-1.5 ${isLush ? 'text-slate-700' : 'text-slate-300'}`}>
                                    Prize Pool Amount ({selectedToken?.symbol || 'ETH'})
                                  </label>
                                  <div className="relative">
                                    <input
                                      type="number"
                                      step="any"
                                      min="0.0001"
                                      value={escrowAmount}
                                      onChange={(e) => setEscrowAmount(e.target.value)}
                                      placeholder="0.00"
                                      className={`w-full px-3.5 py-2 rounded-xl border text-xs font-mono outline-none ${
                                        isLush ? 'bg-white border-emerald-200 text-slate-900' : 'bg-slate-950 border-slate-800 text-white'
                                      }`}
                                    />
                                    {selectedToken?.balance && Number(selectedToken.balance) > 0 && (
                                      <button
                                        type="button"
                                        onClick={() => setEscrowAmount(selectedToken.balance)}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-emerald-600 hover:text-emerald-700 px-1.5 py-0.5 rounded bg-emerald-50"
                                      >
                                        MAX
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div>
                                  <label className={`text-xs font-medium block mb-1.5 ${isLush ? 'text-slate-700' : 'text-slate-300'}`}>
                                    Quick Amount Presets
                                  </label>
                                  <div className="grid grid-cols-4 gap-1.5 w-full">
                                    {[10, 25, 50, 100].map((pct) => (
                                      <button
                                        type="button"
                                        key={pct}
                                        onClick={() => {
                                          playSound('button');
                                          const balNum = parseFloat(selectedToken?.balance?.replace(/,/g, '') || '0');
                                          if (balNum > 0) {
                                            const calculated = (balNum * pct) / 100;
                                            const formatted = calculated >= 1 ? calculated.toFixed(4).replace(/\.?0+$/, '') : calculated.toFixed(6).replace(/\.?0+$/, '');
                                            setEscrowAmount(formatted);
                                          } else {
                                            toast.error(`No ${selectedToken?.symbol || 'token'} balance in wallet`);
                                          }
                                        }}
                                        className={`w-full py-2 px-0.5 rounded-xl text-[11px] sm:text-xs font-semibold border text-center transition-all active:scale-95 ${
                                          isLush ? 'bg-white border-emerald-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-300' : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                                        }`}
                                      >
                                        {pct === 100 ? '100% MAX' : `${pct}%`}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              </div>

                              {/* Multi-Chain Helper Footer */}
                              <div className="flex items-center justify-between mt-2 pt-2 border-t border-inherit">
                                {selectedToken && (selectedToken.chainId === 195 || selectedToken.chainId === 196 || selectedToken.chainId === 1952 || selectedToken.symbol === 'OKB' || selectedToken.symbol === 'WOKB' || (selectedToken.chain && selectedToken.chain.toLowerCase().includes('x layer'))) ? (
                                  <>
                                    <span className={`text-[11px] ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                                      Need testnet OKB on OKX X Layer?
                                    </span>
                                    <a
                                      href="https://www.okx.com/xlayer/faucet"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[11px] font-bold text-[#F59E0B] hover:text-[#FBBF24] flex items-center gap-1 transition hover:underline"
                                    >
                                      <span>Claim OKX X Layer Testnet Faucet</span>
                                      <ArrowUpRight className="w-3.5 h-3.5" />
                                    </a>
                                  </>
                                ) : (
                                  <>
                                    <span className={`text-[11px] ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                                      Need funds on Base?
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setIsBridgeModalOpen(true)}
                                      className="text-[11px] font-bold text-[#0052FF] hover:text-[#3B82F6] flex items-center gap-1 transition hover:underline"
                                    >
                                      <span>Bridge from Arbitrum, Ethereum, Solana & 20+ chains (Relay / Jumper)</span>
                                      <ArrowUpRight className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                              </div>

                              {/* Automated Payout Splits Breakdown */}
                              {Number(escrowAmount) > 0 && (
                                <div className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
                                  isLush ? 'bg-emerald-100/40 border-emerald-200 text-emerald-900' : 'bg-slate-950 border-slate-800 text-slate-200'
                                }`}>
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                      Automated Trustless Payout Split
                                    </span>
                                    <span className="text-[10px] font-mono text-slate-400">
                                      5% Protocol Revenue • 95% Player Pool
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-3 gap-2 text-center pt-1">
                                    <div className="p-2 rounded-xl bg-black/5 dark:bg-white/5">
                                      <span className="block text-[10px] text-slate-500">1st Place (66.5%)</span>
                                      <span className="font-semibold text-xs font-mono">{(Number(escrowAmount) * 0.95 * 0.70).toFixed(4)} {selectedToken?.symbol || 'ETH'}</span>
                                    </div>
                                    <div className="p-2 rounded-xl bg-black/5 dark:bg-white/5">
                                      <span className="block text-[10px] text-slate-500">2nd Place (28.5%)</span>
                                      <span className="font-semibold text-xs font-mono">{(Number(escrowAmount) * 0.95 * 0.30).toFixed(4)} {selectedToken?.symbol || 'ETH'}</span>
                                    </div>
                                    <div className="p-2 rounded-xl bg-black/5 dark:bg-white/5">
                                      <span className="block text-[10px] text-slate-500">Protocol Fee (5%)</span>
                                      <span className="font-semibold text-xs font-mono">{(Number(escrowAmount) * 0.05).toFixed(4)} {selectedToken?.symbol || 'ETH'}</span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {/* REWARD TYPE 2: NFT PRIZE REWARDS (SEARCHABLE DROPDOWN) */}
                          {isNftPrizeEnabled && (
                            <div className={`p-4 rounded-2xl border space-y-3.5 ${
                              isLush ? 'bg-white border-purple-200' : 'bg-slate-900/80 border-slate-800'
                            }`}>
                              <div className="flex items-center justify-between">
                                <span className={`text-xs font-semibold flex items-center gap-1.5 ${isLush ? 'text-slate-900' : 'text-white'}`}>
                                  <Layers className="w-3.5 h-3.5 text-purple-600" />
                                  <span>NFT Rewards Selection</span>
                                </span>
                                <button
                                  type="button"
                                  disabled={isLoadingHoldings}
                                  onClick={scanWalletHoldings}
                                  className={`text-[11px] font-medium flex items-center gap-1 transition-colors ${
                                    isLush ? 'text-purple-700 hover:text-purple-800' : 'text-sky-400 hover:text-sky-300'
                                  }`}
                                >
                                  <RefreshCw className={`w-3 h-3 ${isLoadingHoldings ? 'animate-spin' : ''}`} />
                                  <span>{isLoadingHoldings ? 'Scanning NFTs...' : 'Scan wallet'}</span>
                                </button>
                              </div>

                              {/* Searchable NFT Dropdown Selector */}
                              <div className="relative">
                                <div
                                  onClick={() => setIsNftDropdownOpen(!isNftDropdownOpen)}
                                  className={`w-full p-2.5 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                                    isLush ? 'bg-white border-purple-200 hover:border-purple-400' : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-8 h-8 rounded-xl bg-purple-100 dark:bg-purple-950 flex items-center justify-center text-purple-600 flex-shrink-0">
                                      <Layers className="w-4 h-4" />
                                    </div>
                                    <div className="min-w-0 text-left">
                                      <span className={`text-xs font-semibold block truncate ${isLush ? 'text-slate-900' : 'text-white'}`}>
                                        {selectedNfts.length > 0 
                                          ? `${selectedNfts.length} NFT(s) Configured for Escrow` 
                                          : 'Select NFT from wallet or add custom contract...'}
                                      </span>
                                      <span className={`text-[11px] block truncate ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                                        {selectedNfts.length > 0
                                          ? selectedNfts.map((n) => n.name).join(', ')
                                          : 'Click to expand NFT selector'}
                                      </span>
                                    </div>
                                  </div>
                                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isNftDropdownOpen ? 'rotate-180' : ''}`} />
                                </div>

                                {/* Dropdown Menu Content */}
                                {isNftDropdownOpen && (
                                  <div className={`mt-2 p-3 rounded-2xl border shadow-xl space-y-3 z-20 transition-all ${
                                    isLush ? 'bg-white border-purple-200' : 'bg-[#0E1626] border-slate-700'
                                  }`}>
                                    {/* Search Bar */}
                                    <div className="relative">
                                      <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                      <input
                                        type="text"
                                        value={nftSearchQuery}
                                        onChange={(e) => setNftSearchQuery(e.target.value)}
                                        placeholder="Search NFT name or collection..."
                                        className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs outline-none ${
                                          isLush ? 'bg-purple-50/40 border-purple-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                                        }`}
                                      />
                                    </div>

                                    {/* Wallet NFTs List */}
                                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                                      {walletNfts.length > 0 ? (
                                        walletNfts
                                          .filter(
                                            (n) =>
                                              n.name.toLowerCase().includes(nftSearchQuery.toLowerCase()) ||
                                              n.collectionName.toLowerCase().includes(nftSearchQuery.toLowerCase()) ||
                                              n.contractAddress.toLowerCase().includes(nftSearchQuery.toLowerCase())
                                          )
                                          .map((nft, idx) => {
                                            const isSelected = selectedNfts.some(
                                              (n) => n.contractAddress.toLowerCase() === nft.contractAddress.toLowerCase() && n.tokenId === nft.tokenId
                                            );
                                            return (
                                              <div
                                                key={idx}
                                                onClick={() => {
                                                  if (isSelected) {
                                                    setSelectedNfts((prev) =>
                                                      prev.filter(
                                                        (n) => !(n.contractAddress.toLowerCase() === nft.contractAddress.toLowerCase() && n.tokenId === nft.tokenId)
                                                      )
                                                    );
                                                  } else {
                                                    setSelectedNfts((prev) => [...prev, nft]);
                                                  }
                                                  playSound('button');
                                                }}
                                                className={`p-2 rounded-xl flex items-center justify-between cursor-pointer transition-colors ${
                                                  isSelected
                                                    ? isLush ? 'bg-purple-100/70 text-purple-950' : 'bg-purple-950/50 text-purple-200'
                                                    : isLush ? 'hover:bg-purple-50/50 text-slate-800' : 'hover:bg-slate-800/60 text-slate-200'
                                                }`}
                                              >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                  <div className="w-8 h-8 rounded-lg overflow-hidden bg-black/10 flex-shrink-0 flex items-center justify-center">
                                                    {nft.image ? (
                                                      <img src={nft.image} alt={nft.name} className="w-full h-full object-cover" />
                                                    ) : (
                                                      <ImageIcon className="w-4 h-4 text-slate-400" />
                                                    )}
                                                  </div>
                                                  <div className="truncate text-left">
                                                    <span className="text-xs font-semibold block leading-tight">{nft.name}</span>
                                                    <span className={`text-[10px] truncate block ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                                                      {nft.collectionName} #{nft.tokenId}
                                                    </span>
                                                  </div>
                                                </div>
                                                <div className={`w-4 h-4 rounded-md flex items-center justify-center border ${
                                                  isSelected ? 'bg-purple-600 border-purple-600 text-white' : 'border-slate-400'
                                                }`}>
                                                  {isSelected && <Check className="w-3 h-3" />}
                                                </div>
                                              </div>
                                            );
                                          })
                                      ) : (
                                        <div className="p-3 text-center text-xs text-slate-400">
                                          No indexed NFTs found in wallet. Add custom ERC-721 contract below:
                                        </div>
                                      )}
                                    </div>

                                    {/* Custom ERC-721 Contract Input */}
                                    <div className="pt-2.5 border-t border-inherit space-y-1.5">
                                      <span className={`text-[10px] font-medium block ${isLush ? 'text-slate-600' : 'text-slate-400'}`}>
                                        Add Custom ERC-721 NFT:
                                      </span>
                                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                                        <input
                                          type="text"
                                          value={customNftAddress}
                                          onChange={(e) => setCustomNftAddress(e.target.value)}
                                          placeholder="Contract 0x..."
                                          className={`sm:col-span-2 px-2.5 py-1.5 rounded-xl border text-[11px] font-mono outline-none ${
                                            isLush ? 'bg-purple-50/30 border-purple-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                                          }`}
                                        />
                                        <div className="flex gap-1">
                                          <input
                                            type="text"
                                            value={customNftTokenId}
                                            onChange={(e) => setCustomNftTokenId(e.target.value)}
                                            placeholder="Token ID"
                                            className={`w-16 px-2 py-1.5 rounded-xl border text-[11px] font-mono outline-none ${
                                              isLush ? 'bg-purple-50/30 border-purple-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                                            }`}
                                          />
                                          <button
                                            type="button"
                                            disabled={isInspectingCustomNft}
                                            onClick={() => handleAddCustomNft(customNftAddress, customNftTokenId)}
                                            className="flex-1 px-2.5 py-1.5 rounded-xl bg-purple-600 text-white text-[11px] font-medium hover:bg-purple-700 transition-colors flex items-center justify-center gap-1"
                                          >
                                            {isInspectingCustomNft ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                                            <span>Add</span>
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Selected NFTs List with Rank Placement & Remove Button */}
                              {selectedNfts.length > 0 && (
                                <div className="space-y-2 pt-1">
                                  <span className={`text-[11px] font-medium block ${isLush ? 'text-slate-600' : 'text-slate-400'}`}>
                                    Configured NFT Rewards ({selectedNfts.length}):
                                  </span>
                                  <div className="space-y-1.5">
                                    {selectedNfts.map((nft, idx) => {
                                      const rankLabel = idx === 0 ? '1st Place Prize' : idx === 1 ? '2nd Place Prize' : idx === 2 ? '3rd Place Prize' : `Sponsored Prize #${idx + 1}`;
                                      return (
                                        <div
                                          key={idx}
                                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                                            isLush ? 'bg-purple-50/60 border-purple-200' : 'bg-slate-950 border-slate-800'
                                          }`}
                                        >
                                          <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="w-9 h-9 rounded-lg overflow-hidden bg-black/10 flex-shrink-0 flex items-center justify-center">
                                              {nft.image ? (
                                                <img src={nft.image} alt={nft.name} className="w-full h-full object-cover" />
                                              ) : (
                                                <ImageIcon className="w-4 h-4 text-purple-600" />
                                              )}
                                            </div>
                                            <div className="min-w-0 text-left">
                                              <div className="flex items-center gap-1.5">
                                                <span className="text-xs font-semibold truncate leading-tight">{nft.name}</span>
                                                <span className={`text-[10px] px-1.5 py-0.2 rounded font-medium ${
                                                  idx === 0 
                                                    ? 'bg-amber-100 text-amber-900 border border-amber-300' 
                                                    : idx === 1 
                                                    ? 'bg-slate-200 text-slate-800 border border-slate-300' 
                                                    : 'bg-purple-100 text-purple-900 border border-purple-300'
                                                }`}>
                                                  {rankLabel}
                                                </span>
                                              </div>
                                              <span className={`text-[10px] truncate block ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                                                {nft.collectionName} #{nft.tokenId}
                                              </span>
                                            </div>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setSelectedNfts((prev) => prev.filter((_, i) => i !== idx));
                                              playSound('button');
                                              toast.success(`Removed ${nft.name}`);
                                            }}
                                            className="p-1 rounded-lg hover:bg-red-500/10 text-slate-400 hover:text-red-500 transition-colors"
                                            title="Remove NFT prize"
                                          >
                                            <X className="w-4 h-4" />
                                          </button>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* XP Multiplier Dropdown */}
                    <CustomGameSelect
                      label="$NEX Platform XP Boost"
                      value={xpMultiplier}
                      onChange={(val) => setXpMultiplier(val as any)}
                      options={[
                        { value: '1x', label: '1x Normal XP', sublabel: 'Standard match XP reward' },
                        { value: '2x', label: '2x XP Boost', sublabel: 'Double XP earned during event' },
                        { value: '3x', label: '3x XP Superboost', sublabel: 'Triple XP rewards for participants' },
                      ]}
                    />

                    {/* Winner Trophy & Badge Title */}
                    <div>
                      <label className={`text-xs font-medium block mb-1.5 ${isLush ? 'text-slate-700' : 'text-slate-300'}`}>
                        Winner Trophy & Profile Badge Title
                      </label>
                      <input
                        type="text"
                        value={trophyBadge}
                        onChange={(e) => setTrophyBadge(e.target.value)}
                        placeholder="e.g. Community Champion, Master of the Arena"
                        className={`w-full px-3.5 py-2.5 rounded-2xl border text-xs outline-none transition-all ${
                          isLush 
                            ? 'bg-emerald-50/40 border-emerald-200 text-slate-900 focus:border-emerald-500 focus:bg-white' 
                            : 'bg-slate-900/80 border-slate-800 text-white focus:border-sky-500'
                        }`}
                      />
                    </div>
                  </div>
                </section>

                {/* 4. Social Links (Collapsible Accordion) */}
                <details className={`p-5 rounded-3xl border shadow-sm group transition-all ${
                  isLush ? 'bg-white border-2 border-emerald-100' : 'bg-[#0E1626] border-slate-800'
                }`}>
                  <summary className="flex items-center justify-between cursor-pointer list-none select-none">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                        isLush ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-800 text-sky-400'
                      }`}>
                        <Globe className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold tracking-tight">4. Social Links & Community Hubs</h3>
                        <p className={`text-xs ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                          Links to your Discord server, X, and Telegram
                        </p>
                      </div>
                    </div>
                    <ChevronDown className="w-4 h-4 text-slate-400 transition-transform duration-200 group-open:rotate-180" />
                  </summary>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-4 mt-3 border-t border-inherit">
                    <div>
                      <label className={`text-xs font-medium block mb-1 ${isLush ? 'text-slate-700' : 'text-slate-400'}`}>
                        X / Twitter Link
                      </label>
                      <input
                        type="text"
                        value={socialX}
                        onChange={(e) => setSocialX(e.target.value)}
                        placeholder="https://x.com/YourCommunity"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs outline-none ${
                          isLush ? 'bg-emerald-50/40 border-emerald-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                        }`}
                      />
                    </div>

                    <div>
                      <label className={`text-xs font-medium block mb-1 ${isLush ? 'text-slate-700' : 'text-slate-400'}`}>
                        Discord Server Invite
                      </label>
                      <input
                        type="text"
                        value={socialDiscord}
                        onChange={(e) => setSocialDiscord(e.target.value)}
                        placeholder="https://discord.gg/yourserver"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs outline-none ${
                          isLush ? 'bg-emerald-50/40 border-emerald-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                        }`}
                      />
                    </div>

                    <div>
                      <label className={`text-xs font-medium block mb-1 ${isLush ? 'text-slate-700' : 'text-slate-400'}`}>
                        Telegram Community Link
                      </label>
                      <input
                        type="text"
                        value={socialTelegram}
                        onChange={(e) => setSocialTelegram(e.target.value)}
                        placeholder="https://t.me/yourgroup"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs outline-none ${
                          isLush ? 'bg-emerald-50/40 border-emerald-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                        }`}
                      />
                    </div>

                    <div>
                      <label className={`text-xs font-medium block mb-1 ${isLush ? 'text-slate-700' : 'text-slate-400'}`}>
                        Website Link
                      </label>
                      <input
                        type="text"
                        value={socialWebsite}
                        onChange={(e) => setSocialWebsite(e.target.value)}
                        placeholder="https://yourproject.io"
                        className={`w-full px-3.5 py-2 rounded-xl border text-xs outline-none ${
                          isLush ? 'bg-emerald-50/40 border-emerald-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                        }`}
                      />
                    </div>
                  </div>
                </details>

                {/* 5. Advanced Settings (Collapsible Accordion) */}
                <details className={`p-5 rounded-3xl border shadow-sm group transition-all ${
                  isLush ? 'bg-white border-2 border-emerald-100' : 'bg-[#0E1626] border-slate-800'
                }`}>
                  <summary className="flex items-center justify-between cursor-pointer list-none select-none">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                        isLush ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-800 text-sky-400'
                      }`}>
                        <Sliders className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold tracking-tight">5. Advanced Settings</h3>
                        <p className={`text-xs ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                          NFT Gating, Partner Collections, and Discord Verification
                        </p>
                      </div>
                    </div>
                    <ChevronDown className="w-4 h-4 text-slate-400 transition-transform duration-200 group-open:rotate-180" />
                  </summary>

                  <div className="space-y-4 pt-4 mt-3 border-t border-inherit">

                    {/* A. NFT Gating Switch & Contract Inspector */}
                    <div className={`p-4 rounded-2xl border space-y-3 ${
                      isLush ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-900/60 border-slate-800'
                    }`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <span className={`text-xs font-semibold block ${isLush ? 'text-slate-900' : 'text-white'}`}>
                            Token / NFT Collection Gating
                          </span>
                          <span className={`text-xs ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                            Require players to hold an NFT in their connected wallet to play
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => { playSound('button'); setIsNftGated(!isNftGated); }}
                          className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                            isNftGated ? 'bg-emerald-600' : isLush ? 'bg-slate-300' : 'bg-slate-700'
                          }`}
                        >
                          <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                            isNftGated ? 'translate-x-5' : 'translate-x-0'
                          }`} />
                        </button>
                      </div>

                      {isNftGated && (
                        <div className="space-y-3 pt-1">
                          <div>
                            <label className={`text-xs font-medium block mb-1 ${isLush ? 'text-slate-700' : 'text-slate-300'}`}>
                              NFT Contract Address or OpenSea Slug
                            </label>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={contractAddress}
                                onChange={(e) => {
                                  setContractAddress(e.target.value);
                                  setInspectedGatedCollection(null);
                                }}
                                placeholder="0x... or lilpudgys"
                                className={`flex-1 px-3.5 py-2 rounded-xl border text-xs font-mono outline-none ${
                                  isLush ? 'bg-white border-emerald-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                                }`}
                              />
                              <button
                                type="button"
                                disabled={isInspectingContract}
                                onClick={() => handleInspectContract(contractAddress)}
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-medium flex items-center gap-1.5 shadow-sm whitespace-nowrap hover:bg-emerald-700 transition-colors"
                              >
                                {isInspectingContract ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                                <span>Verify</span>
                              </button>
                            </div>
                          </div>

                          {/* Verification Confirmation Card */}
                          {inspectedGatedCollection && (
                            <div className={`p-3 rounded-2xl border flex items-center justify-between gap-3 animate-in fade-in ${
                              isLush ? 'bg-emerald-100/50 border-emerald-300 text-emerald-950' : 'bg-slate-950 border-slate-700 text-white'
                            }`}>
                              <div className="flex items-center gap-2.5 min-w-0">
                                <img
                                  src={inspectedGatedCollection.avatar || 'https://assets.coingecko.com/coins/images/279/small/ethereum.png'}
                                  alt={inspectedGatedCollection.name}
                                  className="w-9 h-9 rounded-xl object-cover border border-emerald-400/30 flex-shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-semibold truncate">{inspectedGatedCollection.name}</span>
                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-emerald-600/10 text-emerald-700 border border-emerald-600/20">
                                      {inspectedGatedCollection.chain || 'Base'}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1 mt-0.5">
                                    <Check className="w-3 h-3" />
                                    <span>Verified: Players must hold this NFT to join</span>
                                  </p>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* B. Add Partner Projects */}
                    <div className={`p-4 rounded-2xl border space-y-3 ${
                      isLush ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-900/60 border-slate-800'
                    }`}>
                      <div>
                        <span className={`text-xs font-semibold block ${isLush ? 'text-slate-900' : 'text-white'}`}>
                          Partner Projects & Joint Communities
                        </span>
                        <span className={`text-xs ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                          Allow partner collection holders or joint DAOs to participate
                        </span>
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newPartnerInput}
                          onChange={(e) => setNewPartnerInput(e.target.value)}
                          placeholder="Partner NFT contract address or slug"
                          className={`flex-1 px-3.5 py-2 rounded-xl border text-xs font-mono outline-none ${
                            isLush ? 'bg-white border-emerald-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                          }`}
                        />
                        <button
                          type="button"
                          disabled={isAddingPartner}
                          onClick={handleAddPartner}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-medium shadow-sm whitespace-nowrap hover:bg-emerald-700 transition-colors"
                        >
                          {isAddingPartner ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : '+ Add'}
                        </button>
                      </div>

                      {partnerContracts.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {partnerContracts.map((p, idx) => (
                            <span key={idx} className="px-2.5 py-1 rounded-lg bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-1">
                              <span>{p.name}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* C. Discord Server Membership Verification Gate */}
                    <div className={`p-4 rounded-2xl border space-y-2 ${
                      isLush ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-900/60 border-slate-800'
                    }`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <span className={`text-xs font-semibold block ${isLush ? 'text-slate-900' : 'text-white'}`}>
                            Discord Server Membership Gating
                          </span>
                          <span className={`text-xs ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                            Require players to connect Discord to their profile and be in your server
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => { playSound('button'); setIsPrivatePasscode(!isPrivatePasscode); }}
                          className={`w-11 h-6 rounded-full transition-colors relative p-0.5 ${
                            isPrivatePasscode ? 'bg-emerald-600' : isLush ? 'bg-slate-300' : 'bg-slate-700'
                          }`}
                        >
                          <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                            isPrivatePasscode ? 'translate-x-5' : 'translate-x-0'
                          }`} />
                        </button>
                      </div>

                      {isPrivatePasscode && (
                        <div className="space-y-1.5 pt-2">
                          <label className={`text-xs font-medium block ${isLush ? 'text-slate-700' : 'text-slate-300'}`}>
                            Discord Server ID or Server Invite URL
                          </label>
                          <input
                            type="text"
                            value={accessPasscode}
                            onChange={(e) => setAccessPasscode(e.target.value)}
                            placeholder="e.g. 109823478912384910 or https://discord.gg/yourserver"
                            className={`w-full px-3.5 py-2 rounded-xl border text-xs outline-none ${
                              isLush ? 'bg-white border-emerald-200 text-slate-900' : 'bg-slate-900 border-slate-800 text-white'
                            }`}
                          />
                          <p className={`text-[11px] ${isLush ? 'text-emerald-700' : 'text-slate-400'}`}>
                            Players will be verified automatically via their connected Discord account upon joining.
                          </p>
                        </div>
                      )}
                    </div>

                  </div>
                </details>

              </form>
            </div>

            {/* RIGHT COLUMN: STICKY REAL-TIME LIVE PREVIEW (5 COLS) & LAUNCH BUTTON */}
            <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
              
              <div className={`p-5 rounded-3xl border shadow-sm space-y-4 ${
                isLush ? 'bg-white border-2 border-emerald-100' : 'bg-[#0E1626] border-slate-800'
              }`}>
                
                <div className="flex items-center justify-between border-b pb-3 border-inherit">
                  <h3 className={`text-sm font-semibold tracking-tight ${
                    isLush ? 'text-slate-900' : 'text-white'
                  }`}>
                    Preview
                  </h3>
                </div>

                {/* Visual Card Preview Box */}
                <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm relative bg-slate-50 dark:bg-slate-900">
                  {/* Banner Image */}
                  <div className="relative h-32 w-full bg-gradient-to-r from-emerald-700 to-teal-800 overflow-hidden">
                    {eventBanner ? (
                      <img src={eventBanner} alt="Banner Preview" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center opacity-30">
                        <ImageIcon className="w-10 h-10 text-white" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                    
                    {/* Game Arena Badge */}
                    <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-xl bg-black/60 backdrop-blur-md text-[11px] font-medium text-white border border-white/20">
                      {selectedGame === 'ludo' ? 'Ludo 3D' : selectedGame === 'chess' ? 'Chess 3D' : 'Checkers 3D'}
                    </span>
                  </div>

                  {/* Overlaid Logo Avatar & Info */}
                  <div className={`p-4 relative ${isLush ? 'bg-white' : 'bg-[#0E1626]'}`}>
                    <div className="flex items-start gap-3 -mt-8 mb-2">
                      <div className="w-14 h-14 rounded-2xl overflow-hidden bg-white border-2 border-white shadow-md flex-shrink-0 flex items-center justify-center">
                        {eventLogo ? (
                          <img src={eventLogo} alt="Logo Preview" className="w-full h-full object-cover" />
                        ) : (
                          <Upload className="w-5 h-5 text-emerald-700" />
                        )}
                      </div>
                      <div className="min-w-0 pt-3">
                        <h3 className={`text-sm font-semibold tracking-tight truncate ${isLush ? 'text-slate-900' : 'text-white'}`}>
                          {eventTitle || 'Your Event Title'}
                        </h3>
                        <p className={`text-xs truncate ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                          by {organizerName || 'Your Community'}
                        </p>
                      </div>
                    </div>

                    {/* Badge Chips */}
                    <div className="flex flex-wrap gap-1.5 pt-2">
                      {isEscrowEnabled && isTokenPrizeEnabled && Number(escrowAmount) > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-semibold">
                          {escrowAmount} {selectedToken?.symbol || 'ETH'} Pool
                        </span>
                      )}
                      {isEscrowEnabled && isNftPrizeEnabled && selectedNfts.length > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-purple-100 border border-purple-300 text-purple-900 text-[11px] font-semibold">
                          {selectedNfts.length} NFT Prize{selectedNfts.length > 1 ? 's' : ''}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium">
                        {xpMultiplier} NEX XP
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-medium">
                        {eventFormat === 'GAME_NIGHT' ? 'Casual' : eventFormat === 'BLITZ' ? 'Leaderboard' : `${bracketSize}P Bracket Mode`}
                      </span>
                      {isNftGated ? (
                        <span className="px-2 py-0.5 rounded-lg bg-purple-50 border border-purple-200 text-purple-800 text-[11px] font-medium">
                          NFT Gated
                        </span>
                      ) : isPrivatePasscode ? (
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 text-[11px] font-medium">
                          Discord Gated
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium">
                          Open Access
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Launch Summary Terms */}
                <div className={`p-3.5 rounded-2xl border space-y-2 text-xs ${
                  isLush ? 'bg-emerald-50/50 border-emerald-200' : 'bg-slate-900 border-slate-800'
                }`}>
                  <div className="flex justify-between items-center">
                    <span className={isLush ? 'text-slate-600' : 'text-slate-400'}>Setup Cost:</span>
                    <span className="font-semibold text-emerald-600">
                      {isEscrowEnabled && (
                        (isTokenPrizeEnabled && Number(escrowAmount) > 0) || (isNftPrizeEnabled && selectedNfts.length > 0)
                      )
                        ? [
                            isTokenPrizeEnabled && Number(escrowAmount) > 0 ? `${escrowAmount} ${selectedToken?.symbol || 'ETH'}` : null,
                            isNftPrizeEnabled && selectedNfts.length > 0 ? `${selectedNfts.length} NFT(s)` : null,
                          ].filter(Boolean).join(' + ') + ' Escrow Deposit'
                        : 'Free (0 Gas)'}
                    </span>
                  </div>
                  {isEscrowEnabled && isTokenPrizeEnabled && Number(escrowAmount) > 0 && (
                    <div className="flex justify-between items-center">
                      <span className={isLush ? 'text-slate-600' : 'text-slate-400'}>Escrow Prize Pool:</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {escrowAmount} {selectedToken?.symbol || 'ETH'} (60/25/15%)
                      </span>
                    </div>
                  )}
                  {isEscrowEnabled && isNftPrizeEnabled && selectedNfts.length > 0 && (
                    <div className="flex justify-between items-center">
                      <span className={isLush ? 'text-slate-600' : 'text-slate-400'}>Escrow NFT Prizes:</span>
                      <span className="font-semibold text-purple-700 dark:text-purple-400 truncate max-w-[200px] text-right">
                        {selectedNfts.map((n) => n.name).join(', ')}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <span className={isLush ? 'text-slate-600' : 'text-slate-400'}>Winner Reward:</span>
                    <span className={`font-semibold ${isLush ? 'text-slate-900' : 'text-white'}`}>{trophyBadge}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className={isLush ? 'text-slate-600' : 'text-slate-400'}>Match Arena:</span>
                    <span className={`font-semibold ${isLush ? 'text-slate-900' : 'text-white'}`}>
                      {selectedGame === 'ludo' ? 'Ludo 3D' : selectedGame === 'chess' ? 'Chess 3D' : 'Checkers 3D'}
                    </span>
                  </div>
                </div>

                {/* Launch Tournament Action Button (Placed right after Preview) */}
                <button
                  type="submit"
                  form="create-tournament-form"
                  disabled={isSubmitting}
                  className={`w-full py-3.5 rounded-2xl text-xs font-semibold tracking-wide flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all ${
                    isLush 
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200' 
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/30'
                  }`}
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>
                    {isSubmitting
                      ? isEscrowEnabled ? 'Depositing escrow & launching...' : 'Launching tournament...'
                      : isEscrowEnabled && isTokenPrizeEnabled && Number(escrowAmount) > 0 && isNftPrizeEnabled && selectedNfts.length > 0
                      ? `Fund ${escrowAmount} ${selectedToken?.symbol || 'ETH'} + ${selectedNfts.length} NFT(s) & Launch`
                      : isEscrowEnabled && isTokenPrizeEnabled && Number(escrowAmount) > 0
                      ? `Fund ${escrowAmount} ${selectedToken?.symbol || 'ETH'} & Launch`
                      : isEscrowEnabled && isNftPrizeEnabled && selectedNfts.length > 0
                      ? `Deposit ${selectedNfts.length} NFT(s) & Launch`
                      : 'Launch tournament'
                    }
                  </span>
                </button>

              </div>

            </div>

          </div>
        )}

        {/* TAB 2: ACTIVE REALMS & EVENTS LIST */}
        {activeTab === 'realms' && (
          <div className="space-y-4 max-w-3xl mx-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold tracking-tight">
                Active Community Realms & Events ({projects.length})
              </h2>
              <button
                onClick={() => { playSound('button'); setActiveTab('create'); }}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-medium shadow-sm hover:bg-emerald-700 transition-colors"
              >
                + New Event
              </button>
            </div>

            {projects.length === 0 ? (
              <div className={`p-8 rounded-3xl border text-center space-y-3 shadow-sm ${
                isLush ? 'bg-white border-2 border-emerald-100' : 'bg-[#0E1626] border-slate-800'
              }`}>
                <div className={`w-12 h-12 mx-auto rounded-2xl flex items-center justify-center ${
                  isLush ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-800 text-sky-400'
                }`}>
                  <Gamepad2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xs font-semibold">No Realms Created Yet</h3>
                  <p className={`text-xs mt-0.5 ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                    Host your first community game night or tournament now
                  </p>
                </div>
                <button
                  onClick={() => { playSound('button'); setActiveTab('create'); }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-medium hover:bg-emerald-700 transition-colors"
                >
                  Create Event
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {projects.map((p) => (
                  <div
                    key={p.id}
                    className={`p-4 rounded-3xl border space-y-3 shadow-sm ${
                      isLush ? 'bg-white border-2 border-emerald-100' : 'bg-[#0E1626] border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <img src={p.avatar} alt={p.name} className="w-12 h-12 rounded-2xl object-cover border border-black/5" />
                        <div>
                          <h4 className="text-xs font-semibold tracking-tight">{p.name}</h4>
                          <span className={`text-[11px] block ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                            {p.category} • {p.badge}
                          </span>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-400 border border-cyan-500/30">
                              🏷️ {(p as any).slug || p.name?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'realm'}.tape
                            </span>
                            <a
                              href={`https://tapeout.link/resolve?domain=${(p as any).slug || p.name?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'realm'}.tape`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] font-mono text-cyan-400 hover:underline flex items-center gap-0.5"
                            >
                              DeWEB <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-medium border border-emerald-200">
                        Active
                      </span>
                    </div>

                    <div className={`grid grid-cols-3 gap-2 pt-2 border-t ${isLush ? 'border-emerald-100' : 'border-slate-800'}`}>
                      <button
                        onClick={() => copyShareLink(p.id)}
                        className={`py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 border shadow-sm transition-colors ${
                          isLush ? 'bg-emerald-50/50 border-emerald-200 text-emerald-800 hover:bg-emerald-100' : 'bg-slate-900 border-slate-800 text-white hover:bg-slate-800'
                        }`}
                      >
                        <Copy className="w-3.5 h-3.5" /> Copy Link
                      </button>
                      <button
                        onClick={() => router.push(`/realms/${(p as any).slug || p.name?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'pudgy'}`)}
                        className={`py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 border shadow-sm transition-colors ${
                          isLush ? 'bg-cyan-50 border-cyan-200 text-cyan-900 hover:bg-cyan-100' : 'bg-cyan-600/20 border-cyan-500/30 text-cyan-300 hover:bg-cyan-600/30'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5" /> Open Realm
                      </button>
                      <button
                        onClick={() => router.push(`/tournaments`)}
                        className={`py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 border shadow-sm transition-colors ${
                          isLush ? 'bg-emerald-100 border-emerald-200 text-emerald-900 hover:bg-emerald-200' : 'bg-blue-600/20 border-blue-500/30 text-sky-400 hover:bg-blue-600/30'
                        }`}
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Tournament
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: LIVE ANALYTICS & STATS */}
        {activeTab === 'analytics' && (
          <div className="space-y-4 max-w-3xl mx-auto">
            <h2 className="text-sm font-semibold tracking-tight">Studio Ecosystem Analytics</h2>
            
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Active Players', value: `${analyticsData.activePlayers}`, icon: Users, color: '#38BDF8' },
                { label: 'Matches Played', value: `${analyticsData.matchesPlayed}`, icon: Gamepad2, color: '#818CF8' },
                { label: 'Trophies Awarded', value: `${analyticsData.tournamentCups}`, icon: Trophy, color: '#22C55E' },
                { label: 'Events Hosted', value: `${projects.length || 3}`, icon: Sparkles, color: '#FACC15' },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div key={kpi.label} className={`p-4 rounded-3xl border space-y-2 shadow-sm ${
                    isLush ? 'bg-white border-2 border-emerald-100' : 'bg-[#0E1626] border-slate-800'
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-medium ${isLush ? 'text-slate-500' : 'text-slate-400'}`}>
                        {kpi.label}
                      </span>
                      <Icon className="w-4 h-4" style={{ color: kpi.color }} />
                    </div>
                    <div className="text-xl font-bold font-mono">{kpi.value}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      </main>

      {/* SUCCESS SHARE MODAL */}
      {isSuccessModalOpen && createdTournament && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md select-none animate-in fade-in">
          <div className={`w-full max-w-md rounded-3xl p-6 space-y-4 shadow-xl relative ${
            isLush ? 'bg-white border-2 border-emerald-100 text-slate-900' : 'bg-[#0E1626] border border-slate-800 text-white'
          }`}>
            <div className="flex items-center justify-between border-b pb-3 border-inherit">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-semibold">Event Published</h3>
              </div>
              <GameCloseButton onClick={() => setIsSuccessModalOpen(false)} />
            </div>

            <div className="text-center py-2 space-y-2">
              <div className="w-12 h-12 mx-auto rounded-full bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-600">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="text-base font-semibold">{createdTournament.name || eventTitle}</h4>
              <p className="text-xs text-emerald-600 font-medium">Ready to play and share with your community</p>
            </div>

            {/* Share Link Box */}
            <div className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
              isLush ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-900 border-slate-800'
            }`}>
              <span className="text-xs font-mono truncate text-emerald-700">
                https://nexplaygame.xyz/tournaments/{createdTournament.id}
              </span>
              <button
                onClick={() => copyShareLink(createdTournament.id)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shadow-sm transition-colors"
              >
                <Copy className="w-3.5 h-3.5" /> Copy
              </button>
            </div>

            {/* Escrow Deposit Blockchain Receipt */}
            {lastEscrowTxHash && (
              <div className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
                isLush ? 'bg-emerald-100/60 border-emerald-300 text-emerald-900' : 'bg-emerald-950/40 border-emerald-800 text-emerald-200'
              }`}>
                <span className="flex items-center gap-1.5 font-medium truncate">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  Escrow Deposit: {lastEscrowTxHash.slice(0, 10)}...
                </span>
                <a
                  href={`${EXPLORER_URL}/tx/${lastEscrowTxHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1 hover:underline flex-shrink-0"
                >
                  Explorer <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                onClick={() => {
                  setIsSuccessModalOpen(false);
                  router.push(`/tournaments/${createdTournament.id}`);
                }}
                className="py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium text-center transition-colors"
              >
                Open Arena
              </button>
              <button
                onClick={() => setIsSuccessModalOpen(false)}
                className={`py-2.5 rounded-xl border text-xs font-medium text-center transition-colors ${
                  isLush ? 'bg-emerald-50 border-emerald-200 text-slate-700 hover:bg-emerald-100' : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Fixed Bottom Navigation Bar (Visible only on Mobile) */}
      <div className={`md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-xl border-t px-3 py-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lg ${
        isLush ? 'bg-white/95 border-emerald-200 shadow-emerald-950/5' : 'bg-[#070D1B]/95 border-slate-800'
      }`}>
        <div className="max-w-md mx-auto grid grid-cols-3 gap-1.5">
          <button
            onClick={() => { playSound('button'); setActiveTab('create'); }}
            className={`py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
              activeTab === 'create'
                ? isLush ? 'bg-emerald-600 text-white font-semibold shadow-sm' : 'bg-blue-600 text-white font-semibold shadow-sm'
                : isLush ? 'text-slate-600 hover:text-slate-900 bg-emerald-50/50' : 'text-slate-400 hover:text-white bg-slate-900/60'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span className="text-[11px] tracking-tight">Create Event</span>
          </button>

          <button
            onClick={() => { playSound('button'); setActiveTab('realms'); }}
            className={`py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
              activeTab === 'realms'
                ? isLush ? 'bg-emerald-600 text-white font-semibold shadow-sm' : 'bg-blue-600 text-white font-semibold shadow-sm'
                : isLush ? 'text-slate-600 hover:text-slate-900 bg-emerald-50/50' : 'text-slate-400 hover:text-white bg-slate-900/60'
            }`}
          >
            <Users className="w-4 h-4" />
            <span className="text-[11px] tracking-tight">Realms ({projects.length})</span>
          </button>

          <button
            onClick={() => { playSound('button'); setActiveTab('analytics'); }}
            className={`py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
              activeTab === 'analytics'
                ? isLush ? 'bg-emerald-600 text-white font-semibold shadow-sm' : 'bg-blue-600 text-white font-semibold shadow-sm'
                : isLush ? 'text-slate-600 hover:text-slate-900 bg-emerald-50/50' : 'text-slate-400 hover:text-white bg-slate-900/60'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span className="text-[11px] tracking-tight">Analytics</span>
          </button>
        </div>
      </div>

      {/* Cross-chain Bridge to Base Modal */}
      <BridgeToBaseModal
        isOpen={isBridgeModalOpen}
        onClose={() => setIsBridgeModalOpen(false)}
        userAddress={effectiveAddress}
        recommendedAmount={escrowAmount}
        recommendedToken={selectedToken?.symbol || 'ETH'}
        reason="Fund Tournament Prize Pool on Base"
      />

    </div>
  );
}
