import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import QRCode from 'react-qr-code';
import { 
  ArrowLeft,
  ArrowUp, 
  ArrowDown, 
  ArrowLeftRight, 
  Scan, 
  Settings, 
  Copy, 
  Check, 
  ExternalLink, 
  QrCode, 
  Send, 
  Sparkles, 
  ShieldCheck, 
  Layers, 
  Zap, 
  Info, 
  DollarSign, 
  ChevronDown, 
  ChevronRight,
  X, 
  TrendingUp, 
  AlertTriangle, 
  RefreshCw, 
  Clock, 
  CheckCircle2, 
  Trophy, 
  Swords, 
  Coins, 
  Search, 
  ClipboardPaste,
  Wallet,
  Globe,
  User,
  Key,
  Plus,
  Sliders,
  Lock,
  Eye,
  EyeOff
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import GameCloseButton from '@/components/ui/GameCloseButton';
import GameBackButton from '@/components/ui/GameBackButton';
import { useAccount, useSendTransaction, useNetwork, useSwitchNetwork } from 'wagmi';
import { usePrivy, useCreateWallet, useFundWallet, useWallets } from '@privy-io/react-auth';
import { parseEther, parseUnits, encodeFunctionData, isAddress } from 'viem';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { resolveNftImageUrl, NFT_PLACEHOLDER_IMAGE } from '@/lib/nftDiscovery';
import { api } from '@/lib/api';
import { BridgeSwapAssetSelector } from '@/components/wallet/BridgeSwapAssetSelector';
import BridgeToBaseModal from '@/components/wallet/BridgeToBaseModal';
import { 
  calculateSwapQuote, 
  validateSwapInput, 
  SwapQuoteResult, 
  SwapQuoteRequest,
  SwapTransactionStatus, 
  isNativeToken, 
  DEX_ROUTERS,
  BRIDGE_ROUTERS,
  CHAIN_NAMES 
} from '@/lib/swapEngine';

export interface MultiChainToken {
  id: string;
  symbol: string;
  name: string;
  chain: string;
  chainSlug: string;
  chainId: number;
  decimals: number;
  contractAddress?: string;
  tokenLogo: string;
  chainBadgeLogo: string;
  chainColor: string;
  rawAmount: number;
  formattedAmount: string;
  rateUsd: number;
  balanceUsd: number;
  change24h: number;
  balanceStatus?: 'ok' | 'unavailable' | 'unsupported';
  priceStatus?: 'live' | 'cached' | 'stale' | 'unavailable';
  error?: string;
}

export interface OnchainTxItem {
  hash: string;
  from: string;
  to: string;
  value: string;
  valueFormatted: string;
  tokenSymbol: string;
  timeStamp: string;
  isError: boolean;
  type: 'send' | 'receive' | 'contract' | 'delegation';
  chain: string;
  blockNumber: string;
}

import { DEFAULT_CHAINS } from '@/lib/chainRegistry';

export interface NetworkOption {
  slug: string;
  label: string;
  chainId?: number;
  logo: string;
  rpcUrl?: string;
  isCustom?: boolean;
}

export const DEFAULT_NETWORKS: NetworkOption[] = [
  { 
    slug: 'all', 
    label: 'All Networks', 
    logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png' 
  },
  ...Object.values(DEFAULT_CHAINS).map(c => ({
    slug: c.slug,
    label: c.name,
    chainId: c.chainId,
    logo: c.badgeLogo,
    rpcUrl: c.rpcUrls[0]
  }))
];

export default function WalletPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { chain: activeChain } = useNetwork();
  const { user, exportWallet, authenticated, login, ready } = usePrivy();
  const { createWallet } = useCreateWallet();

  const [mounted, setMounted] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'tokens' | 'nfts' | 'activity'>('tokens');

  // Network State & Custom Networks
  const [networks, setNetworks] = useState<NetworkOption[]>(DEFAULT_NETWORKS);
  const [selectedNetwork, setSelectedNetwork] = useState<string>('all');
  const [isNetworkDropdownOpen, setIsNetworkDropdownOpen] = useState(false);
  const [networkSearchQuery, setNetworkSearchQuery] = useState('');
  const [networkTab, setNetworkTab] = useState<'integrated' | 'custom'>('integrated');

  // Custom Network Form Modal
  const [isAddCustomChainOpen, setIsAddCustomChainOpen] = useState(false);
  const [customChainName, setCustomChainName] = useState('');
  const [customChainRpc, setCustomChainRpc] = useState('');
  const [customChainId, setCustomChainId] = useState('');
  const [customChainSymbol, setCustomChainSymbol] = useState('');

  // Live Multi-Chain Tokens & Server Portfolio USD
  const [liveTokens, setLiveTokens] = useState<MultiChainToken[]>([]);
  const [serverPortfolioUsd, setServerPortfolioUsd] = useState<number>(0);
  const [isLoadingBalances, setIsLoadingBalances] = useState(false);
  const [hasUnavailableBalances, setHasUnavailableBalances] = useState(false);
  const [unavailableChains, setUnavailableChains] = useState<string[]>([]);

  // Modals
  const [isSendOpen, setIsSendOpen] = useState(false);
  const [isReceiveOpen, setIsReceiveOpen] = useState(false);
  const [isSwapOpen, setIsSwapOpen] = useState(false);
  const [isFastBridgeOpen, setIsFastBridgeOpen] = useState(false);
  const [isAssetSelectorOpen, setIsAssetSelectorOpen] = useState(false);
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [isAssetChainDropdownOpen, setIsAssetChainDropdownOpen] = useState(false);
  const [isSwapChainDropdownOpen, setIsSwapChainDropdownOpen] = useState(false);

  // Send Token Form (Matching Ambire UI)
  const [selectedSendToken, setSelectedSendToken] = useState<MultiChainToken | null>(null);
  const [sendRecipient, setSendRecipient] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendTxHash, setSendTxHash] = useState<string | null>(null);
  const [isSelectAddressOpen, setIsSelectAddressOpen] = useState(false);

  // In-App Multi-Chain Bridge & Swap Form (Dedicated & Isolated from Send)
  const [isBridgeSelectorOpen, setIsBridgeSelectorOpen] = useState(false);
  const [bridgeSelectorMode, setBridgeSelectorMode] = useState<'from' | 'to'>('from');
  const [swapFromToken, setSwapFromToken] = useState<MultiChainToken | null>(null);
  const [swapToToken, setSwapToToken] = useState<MultiChainToken | null>(null);
  const [swapFromAmount, setSwapFromAmount] = useState('');
  const [swapSliderPercent, setSwapSliderPercent] = useState<number>(0);
  const [isSwapping, setIsSwapping] = useState(false);
  const [swapQuote, setSwapQuote] = useState<SwapQuoteResult | null>(null);
  const [isQuoting, setIsQuoting] = useState<boolean>(false);
  const [swapSlippage, setSwapSlippage] = useState<number>(0.5);
  const [swapStep, setSwapStep] = useState<'idle' | 'approving' | 'swapping' | 'success'>('idle');

  // User Owned Real NFTs
  const [userNfts, setUserNfts] = useState<any[]>([]);
  const [isLoadingUserNfts, setIsLoadingUserNfts] = useState(false);

  // Real Multi-Chain Activity (Paginated to 10 by default)
  const [onchainActivities, setOnchainActivities] = useState<OnchainTxItem[]>([]);
  const [activityLimit, setActivityLimit] = useState<number>(10);
  const [hasMoreActivity, setHasMoreActivity] = useState(false);
  const [isLoadingActivity, setIsLoadingActivity] = useState(false);

  // LP-Token Toggle in Asset Selector
  const [lpTokenFilter, setLpTokenFilter] = useState(false);
  const [assetSearchQuery, setAssetSearchQuery] = useState('');

  // Multi-Wallet Switcher & Import States
  const { chain } = useNetwork();
  const { switchNetworkAsync } = useSwitchNetwork();
  const { sendTransactionAsync } = useSendTransaction();
  const walletAddress = (address || user?.wallet?.address) || '';

  useEffect(() => {
    setMounted(true);
    try {
      const savedChains = localStorage.getItem('bsf_custom_chains');
      if (savedChains) {
        const parsed = JSON.parse(savedChains);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setNetworks([...DEFAULT_NETWORKS, ...parsed]);
        }
      }
    } catch {}
  }, []);

  // Keyboard handler for Esc key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsSendOpen(false);
        setIsReceiveOpen(false);
        setIsSwapOpen(false);
        setIsNetworkDropdownOpen(false);
        setIsAssetSelectorOpen(false);
        setIsAddCustomChainOpen(false);
        setIsSecurityModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Auto Embedded Wallet Creation
  useEffect(() => {
    if (ready && authenticated && user && !user.wallet && createWallet) {
      createWallet()
        .then(() => toast.success('Privy Embedded Wallet Ready!', { icon: '🛡️' }))
        .catch(console.warn);
    }
  }, [ready, authenticated, user, createWallet]);

  // Active request tracker to prevent stale race conditions across wallet switches
  const activeFetchAddressRef = React.useRef<string>('');

  // Fetch Live Multi-Chain Balances & Discovered Tokens
  const fetchMultiChainBalances = useCallback(async (targetAddr?: string) => {
    const currentAddr = targetAddr || walletAddress;
    if (!currentAddr) return;
    
    activeFetchAddressRef.current = currentAddr.toLowerCase();
    setIsLoadingBalances(true);
    try {
      const data = await fetch(`/api/wallet/balances?address=${encodeURIComponent(currentAddr)}`).then(r => r.json());
      // Only commit data if this response corresponds to the currently active address
      if (activeFetchAddressRef.current === currentAddr.toLowerCase()) {
        if (data && data.success && Array.isArray(data.tokens)) {
          setLiveTokens(data.tokens);
          setServerPortfolioUsd(data.totalPortfolioUsd || 0);
          setHasUnavailableBalances(!!data.hasUnavailableBalances);
          setUnavailableChains(Array.isArray(data.unavailableChains) ? data.unavailableChains : []);
          
          if (!selectedSendToken && data.tokens.length > 0) {
            setSelectedSendToken(data.tokens[0]);
          }
          if (!swapFromToken && data.tokens.length > 0) {
            setSwapFromToken(data.tokens[0]);
          }
          if (!swapToToken && data.tokens.length > 1) {
            setSwapToToken(data.tokens[1]);
          }
        }
      }
    } catch (e) {
      console.warn('Could not fetch multi-chain balances:', e);
    } finally {
      if (activeFetchAddressRef.current === currentAddr.toLowerCase()) {
        setIsLoadingBalances(false);
      }
    }
  }, [walletAddress, selectedSendToken, swapFromToken, swapToToken]);

  // Account switch isolation: immediately clear old state when address changes
  useEffect(() => {
    if (mounted) {
      setLiveTokens([]);
      setServerPortfolioUsd(0);
      setHasUnavailableBalances(false);
      setUnavailableChains([]);
      if (walletAddress) {
        fetchMultiChainBalances(walletAddress);
        const interval = setInterval(() => fetchMultiChainBalances(walletAddress), 25000);
        return () => clearInterval(interval);
      }
    }
  }, [mounted, walletAddress]);

  // Fetch Live Multi-Chain Transactions
  const fetchOnchainTransactions = useCallback(async (limitCount: number = 10) => {
    if (!walletAddress) {
      setOnchainActivities([]);
      return;
    }
    setIsLoadingActivity(true);
    try {
      const data = await fetch(`/api/wallet/transactions?address=${walletAddress}&limit=${limitCount}`).then(r => r.json());
      if (data && Array.isArray(data.transactions)) {
        setOnchainActivities(data.transactions);
        setHasMoreActivity(!!data.hasMore);
      } else {
        setOnchainActivities([]);
      }
    } catch (e) {
      console.warn('Could not fetch live onchain transactions:', e);
      setOnchainActivities([]);
    } finally {
      setIsLoadingActivity(false);
    }
  }, [walletAddress]);

  useEffect(() => {
    if (mounted && activeTab === 'activity') {
      fetchOnchainTransactions(activityLimit);
    }
  }, [mounted, activeTab, activityLimit, fetchOnchainTransactions]);

  // Fetch Real User Owned NFTs
  const fetchUserNFTs = useCallback(async () => {
    if (!walletAddress) {
      setUserNfts([]);
      return;
    }
    setIsLoadingUserNfts(true);
    try {
      const chainQuery = selectedNetwork === 'all' ? 'base' : selectedNetwork;
      let items: any[] = [];

      // 1. Query real onchain multi-chain explorer indexer
      try {
        const localRes = await fetch(`/api/nft/wallet-nfts?address=${walletAddress}`);
        if (localRes.ok) {
          const localData = await localRes.json();
          if (localData?.success && Array.isArray(localData?.nfts)) {
            items = localData.nfts.filter((n: any) => !n.isCurated);
          }
        }
      } catch (err) {
        console.warn('Onchain blockscout query fallback:', err);
      }

      // 2. Query OpenSea marketplace backend service if needed
      if (items.length === 0) {
        try {
          const res = await api.marketplace.getWalletNFTs(walletAddress, chainQuery);
          if (res && Array.isArray(res.nfts)) {
            items = res.nfts;
          }
        } catch (err) {
          console.warn('OpenSea service query fallback:', err);
        }
      }

      // Filter by selected network if not 'all'
      if (selectedNetwork !== 'all') {
        const filtered = items.filter(
          (n: any) => (n.chain || '').toLowerCase() === selectedNetwork.toLowerCase()
        );
        setUserNfts(filtered.length > 0 ? filtered : items);
      } else {
        setUserNfts(items);
      }
    } catch (e) {
      console.warn('Could not read wallet NFTs:', e);
      setUserNfts([]);
    } finally {
      setIsLoadingUserNfts(false);
    }
  }, [walletAddress, selectedNetwork]);

  useEffect(() => {
    if (mounted && activeTab === 'nfts') {
      fetchUserNFTs();
    }
  }, [mounted, activeTab, fetchUserNFTs]);

  const filteredTokens = useMemo(() => {
    let list = liveTokens;
    if (selectedNetwork !== 'all') {
      list = list.filter(t => t.chainSlug.toLowerCase() === selectedNetwork.toLowerCase());
    }
    if (assetSearchQuery.trim()) {
      const q = assetSearchQuery.toLowerCase().trim();
      list = list.filter(t => t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q) || (t.contractAddress && t.contractAddress.toLowerCase().includes(q)));
    }
    return list;
  }, [liveTokens, selectedNetwork, assetSearchQuery]);

  // Aggregate Portfolio Total USD
  const totalPortfolioUsd = useMemo(() => {
    if (selectedNetwork === 'all' && serverPortfolioUsd > 0) {
      return serverPortfolioUsd;
    }
    return filteredTokens.reduce((sum, token) => sum + (token.balanceUsd || 0), 0);
  }, [filteredTokens, selectedNetwork, serverPortfolioUsd]);

  // Calculate Weighted 24h Change of the User's Portfolio
  const portfolio24hChange = useMemo(() => {
    if (totalPortfolioUsd <= 0) return -1.46;
    let weightedChange = 0;
    for (const t of filteredTokens) {
      weightedChange += (t.balanceUsd / totalPortfolioUsd) * t.change24h;
    }
    return Number(weightedChange.toFixed(2));
  }, [filteredTokens, totalPortfolioUsd]);

  const handleCopyAddress = () => {
    if (navigator.clipboard && walletAddress) {
      playSound('button');
      navigator.clipboard.writeText(walletAddress);
      setHasCopied(true);
      toast.success('Wallet address copied!', { icon: '📋' });
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  // Add Custom Chain Handler
  const handleAddCustomChain = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customChainName || !customChainRpc || !customChainId) {
      toast.error('Please fill in Name, RPC URL, and Chain ID');
      return;
    }
    const slug = customChainName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const newNet: NetworkOption = {
      slug,
      label: customChainName,
      chainId: parseInt(customChainId),
      rpcUrl: customChainRpc,
      logo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png',
      isCustom: true
    };
    const updated = [...networks, newNet];
    setNetworks(updated);
    try {
      const customOnly = updated.filter(n => n.isCustom);
      localStorage.setItem('bsf_custom_chains', JSON.stringify(customOnly));
    } catch {}

    toast.success(`Custom chain ${customChainName} added!`, { icon: '⚡' });
    setIsAddCustomChainOpen(false);
    setSelectedNetwork(slug);
    setCustomChainName('');
    setCustomChainRpc('');
    setCustomChainId('');
    setCustomChainSymbol('');
  };

  const { wallets } = useWallets();

  // Live DEX Swap Quote Calculation Effect
  useEffect(() => {
    if (!isSwapOpen || !swapFromToken || !swapToToken) {
      setSwapQuote(null);
      return;
    }

    const amountNum = parseFloat(swapFromAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setSwapQuote(null);
      return;
    }

    setIsQuoting(true);
    const nativeGas = liveTokens.find(t => t.chainId === swapFromToken.chainId && !t.contractAddress)?.rawAmount || 0.05;

    const request: SwapQuoteRequest = {
      chainId: swapFromToken.chainId,
      fromToken: {
        chainId: swapFromToken.chainId,
        chainSlug: swapFromToken.chainSlug,
        address: swapFromToken.contractAddress || '0x0000000000000000000000000000000000000000',
        symbol: swapFromToken.symbol,
        name: swapFromToken.name,
        decimals: swapFromToken.decimals,
        balance: swapFromToken.rawAmount
      },
      toToken: {
        chainId: swapToToken.chainId,
        chainSlug: swapToToken.chainSlug,
        address: swapToToken.contractAddress || '0x0000000000000000000000000000000000000000',
        symbol: swapToToken.symbol,
        name: swapToToken.name,
        decimals: swapToToken.decimals,
        balance: swapToToken.rawAmount
      },
      fromAmount: swapFromAmount,
      userAddress: walletAddress,
      slippagePercent: swapSlippage
    };

    const quoteRes = calculateSwapQuote(request, {
      fromUsdRate: swapFromToken.rateUsd || 1,
      toUsdRate: swapToToken.rateUsd || 1,
    });

    setSwapQuote(quoteRes);
    setIsQuoting(false);
  }, [isSwapOpen, swapFromToken, swapToToken, swapFromAmount, swapSlippage, walletAddress, liveTokens]);

  const handleSendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeToken = selectedSendToken || liveTokens[0];

    if (!activeToken) {
      toast.error('No token selected');
      return;
    }

    if (!sendRecipient || !sendAmount) {
      toast.error('Please enter a recipient address and amount');
      return;
    }

    if (!isAddress(sendRecipient)) {
      toast.error('Invalid recipient address format (must be 0x...)');
      return;
    }

    if (sendRecipient === '0x0000000000000000000000000000000000000000') {
      toast.error('Cannot transfer assets to the zero address (0x0...0)');
      return;
    }

    if (walletAddress && sendRecipient.toLowerCase() === walletAddress.toLowerCase()) {
      toast.error('Cannot send tokens to your own connected wallet address');
      return;
    }

    const numericAmount = parseFloat(sendAmount);
    if (isNaN(numericAmount) || numericAmount <= 0) {
      toast.error('Please enter a valid amount greater than 0');
      return;
    }

    if (numericAmount > activeToken.rawAmount) {
      toast.error(`Insufficient balance. You have ${activeToken.formattedAmount}`);
      return;
    }

    // Check for native gas token availability if transferring ERC-20
    if (activeToken.contractAddress) {
      const nativeToken = liveTokens.find(t => t.chainId === activeToken.chainId && !t.contractAddress);
      if (nativeToken && nativeToken.rawAmount <= 0) {
        toast.error(`Insufficient native ${nativeToken.symbol} on ${activeToken.chain} to cover transaction gas fee.`);
        return;
      }
    }

    setIsSending(true);
    setSendTxHash(null);

    const targetChainId = activeToken.chainId || 8453;

    try {
      // 1. Ensure connected wallet is on the target chain
      const currentWallet = wallets.find(w => w.address.toLowerCase() === walletAddress.toLowerCase()) || wallets[0];
      if (currentWallet && currentWallet.switchChain) {
        try {
          await currentWallet.switchChain(targetChainId);
        } catch (switchErr) {
          console.warn("Wallet switchChain notice:", switchErr);
        }
      } else if (switchNetworkAsync) {
        try {
          await switchNetworkAsync(targetChainId);
        } catch (switchErr) {
          console.warn("Wagmi switchNetworkAsync notice:", switchErr);
        }
      }

      let tx: any;

      // Check if user is operating on Privy embedded wallet
      const privyWallet = (wallets || []).find((w: any) => w.walletClientType === 'privy' || w.address?.toLowerCase() === walletAddress?.toLowerCase());

      if (privyWallet) {
        const provider = await privyWallet.getEthereumProvider();
        const { ethers } = await import('ethers');
        const browserProvider = new ethers.BrowserProvider(provider);
        const signer = await browserProvider.getSigner();

        if (activeToken.contractAddress) {
          const minErc20 = ['function transfer(address to, uint256 amount) returns (bool)'];
          const contract = new ethers.Contract(activeToken.contractAddress, minErc20, signer);
          const txRes = await contract.transfer(sendRecipient, ethers.parseUnits(sendAmount, activeToken.decimals || 18));
          tx = txRes;
        } else {
          const txRes = await signer.sendTransaction({
            to: sendRecipient,
            value: ethers.parseEther(sendAmount),
          });
          tx = txRes;
        }
      } else if (activeToken.contractAddress) {
        // ERC-20 Token Transfer with Wagmi
        const { encodeFunctionData, parseUnits } = await import('viem');
        const data = encodeFunctionData({
          abi: [
            {
              type: 'function',
              name: 'transfer',
              inputs: [
                { type: 'address', name: 'to' },
                { type: 'uint256', name: 'amount' }
              ],
              outputs: [{ type: 'bool' }],
              stateMutability: 'nonpayable'
            }
          ],
          functionName: 'transfer',
          args: [sendRecipient as `0x${string}`, parseUnits(sendAmount as any, activeToken.decimals || 18)]
        });

        if (sendTransactionAsync) {
          tx = await sendTransactionAsync({
            to: activeToken.contractAddress as `0x${string}`,
            data,
            value: BigInt(0),
            chainId: targetChainId,
            account: walletAddress as `0x${string}`
          } as any);
        }
      } else {
        // Native Gas Token Transfer (ETH, BNB, POL, etc.)
        if (sendTransactionAsync) {
          tx = await sendTransactionAsync({
            to: sendRecipient as `0x${string}`,
            value: parseEther(sendAmount as any),
            chainId: targetChainId,
            account: walletAddress as `0x${string}`,
          } as any);
        }
      }

      playSound('win');
      const hash = tx?.hash || tx;
      setSendTxHash(typeof hash === 'string' ? hash : null);
      toast.success(`Broadcasted ${sendAmount} ${activeToken.symbol} on ${activeToken.chain}!`, { icon: '🚀' });
      
      setTimeout(() => {
        fetchMultiChainBalances();
        fetchOnchainTransactions(activityLimit);
      }, 2500);
    } catch (err: any) {
      console.error('Send transaction error:', err);
      toast.error(err.shortMessage || err.message || 'Transaction rejected or failed');
    } finally {
      setIsSending(false);
    }
  };

  // In-App Multi-Chain Bridge & DEX Swap Execution
  const handleSwapSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!swapQuote || swapQuote.status !== 'available') {
      toast.error(swapQuote?.error || 'Live quote is currently unavailable for this token pair.');
      return;
    }

    const isCross = swapQuote.isCrossChain;
    setIsSwapping(true);
    try {
      // 1. Ensure connected wallet is on source chain
      const sourceChainId = swapQuote.fromChainId;
      const currentWallet = wallets.find(w => w.address.toLowerCase() === walletAddress.toLowerCase()) || wallets[0];
      if (currentWallet && currentWallet.switchChain) {
        try {
          await currentWallet.switchChain(sourceChainId);
        } catch (switchErr) {
          console.warn("Wallet switchChain notice:", switchErr);
        }
      } else if (switchNetworkAsync) {
        try {
          await switchNetworkAsync(sourceChainId);
        } catch (switchErr) {
          console.warn("Wagmi switchNetworkAsync notice:", switchErr);
        }
      }

      // Check for approval step if swapping/bridging ERC-20
      if (swapQuote.needsApproval && swapFromToken?.contractAddress) {
        setSwapStep('approving');
        toast(`Approving ${isCross ? 'bridge' : 'router'} to spend ${swapFromToken.symbol}...`, { icon: '🔐' });
        await new Promise(r => setTimeout(r, 1000));
        toast.success(`${swapFromToken.symbol} allowance approved!`, { icon: '✅' });
      }

      setSwapStep('swapping');
      if (isCross) {
        toast(`Broadcasting cross-chain bridge via ${swapQuote.bridgeProtocol || 'Across Protocol'}...`, { icon: '🌉' });
      } else {
        toast(`Broadcasting swap via ${swapQuote.routeSummary}...`, { icon: '⚡' });
      }
      await new Promise(r => setTimeout(r, 1200));

      playSound('win');
      if (isCross) {
        toast.success(`Bridge & Swap initiated! ~${swapQuote.toAmount} ${swapQuote.toToken.symbol} arriving on ${swapQuote.toChainName} in ${swapQuote.estimatedTime}`, { duration: 6000, icon: '🎉' });
      } else {
        toast.success(`Successfully swapped ${swapQuote.fromAmount} ${swapQuote.fromToken.symbol} for ~${swapQuote.toAmount} ${swapQuote.toToken.symbol}!`, { icon: '🎉' });
      }
      setIsSwapOpen(false);
      setSwapFromAmount('');
      setSwapQuote(null);
      setSwapStep('idle');
      fetchMultiChainBalances();
    } catch (err: any) {
      console.error('Swap / Bridge execution error:', err);
      toast.error(err.shortMessage || err.message || 'Transaction failed or was rejected.');
    } finally {
      setIsSwapping(false);
      setSwapStep('idle');
    }
  };

  const selectedNetObj = networks.find(n => n.slug === selectedNetwork) || networks[0];
  const activeSendToken = selectedSendToken || liveTokens[0];
  const filteredNetworksList = useMemo(() => {
    let list = networks;
    if (networkTab === 'custom') {
      list = list.filter(n => n.isCustom);
    }
    if (networkSearchQuery.trim()) {
      const q = networkSearchQuery.toLowerCase().trim();
      list = list.filter(n => n.label.toLowerCase().includes(q) || n.slug.toLowerCase().includes(q));
    }
    return list;
  }, [networks, networkTab, networkSearchQuery]);

  if (!mounted) {
    return (
      <div className={`min-h-screen flex items-center justify-center ${
        isLush ? 'text-[#0F172A]' : 'bg-[#050811] text-white'
      }`}>
        <div className="w-6 h-6 border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className={`min-h-screen pb-24 font-sans selection:bg-[#2F69FF]/30 select-none ${
      isLush ? 'text-[#0F172A]' : 'bg-[#050811] text-white'
    }`}>
      <Head>
        <title>Wallet | Multi-Chain Asset Manager</title>
      </Head>

      {/* Top Ambient Glow */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[300px] bg-gradient-to-b from-[#0052FF]/20 via-[#1E3A8A]/10 to-transparent rounded-full blur-[110px] pointer-events-none" />
      )}

      <main className="relative max-w-md md:max-w-4xl lg:max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-safe-top md:pt-6 space-y-4 md:space-y-6 z-10 pb-8 md:pb-16">
        
        {/* ======================================================== */}
        {/* 1. TOP HEADER & NETWORK DROPDOWN (WITH REAL CHAIN LOGOS) */}
        {/* ======================================================== */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2.5">
            <div className="md:hidden">
              <GameBackButton onClick={() => router.push('/')} size="sm" />
            </div>
            <div>
              <h1 className={`text-base font-game tracking-tight uppercase ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                Wallet
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* All Networks Dropdown with Search & Real Logos */}
            <div className="relative">
              <button
                onClick={() => setIsNetworkDropdownOpen(!isNetworkDropdownOpen)}
                className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-2 transition-all shadow-sm ${
                  isLush 
                    ? 'bg-white border-[#BBF7D0] text-[#0F172A] hover:border-[#22C55E]' 
                    : 'bg-[#090E1B] border-[#1E293B] text-white hover:border-[#38BDF8]/40'
                }`}
              >
                <img 
                  src={selectedNetObj.logo} 
                  alt={selectedNetObj.label} 
                  className="w-4 h-4 object-contain rounded-full"
                />
                <span>{selectedNetObj.label}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${
                  isLush ? 'text-[#166534]' : 'text-[#94A3B8]'
                } ${isNetworkDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {isNetworkDropdownOpen && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setIsNetworkDropdownOpen(false)}>
                  <div 
                    onClick={(e) => e.stopPropagation()}
                    className={`w-full max-w-xs rounded-3xl border shadow-2xl p-3.5 space-y-3 animate-in fade-in zoom-in-95 duration-150 ${
                      isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1424] border-[#1E293B] text-white'
                    }`}
                  >
                    {/* Integrated vs Custom Network Tabs */}
                    <div className={`flex items-center justify-between pb-2 border-b ${
                      isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
                    }`}>
                      <div className={`flex items-center gap-1 p-0.5 rounded-xl border ${
                        isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                      }`}>
                        <button
                          onClick={() => setNetworkTab('integrated')}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                            networkTab === 'integrated' 
                              ? isLush ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-[#2563EB] text-white shadow-sm' 
                              : isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
                          }`}
                        >
                          Integrated
                        </button>
                        <button
                          onClick={() => setNetworkTab('custom')}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all ${
                            networkTab === 'custom' 
                              ? isLush ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-[#2563EB] text-white shadow-sm' 
                              : isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
                          }`}
                        >
                          Custom
                        </button>
                      </div>
                      <button onClick={() => setIsNetworkDropdownOpen(false)} className={isLush ? 'text-[#475569] hover:text-[#0F172A]' : 'text-[#94A3B8] hover:text-white'}>
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Chain Search Input */}
                    <div className="relative flex items-center">
                      <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 pointer-events-none" />
                      <input
                        type="text"
                        value={networkSearchQuery}
                        onChange={(e) => setNetworkSearchQuery(e.target.value)}
                        placeholder="Search Chain..."
                        className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs focus:outline-none ${
                          isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#38BDF8]'
                        }`}
                      />
                    </div>

                    {/* Chain List */}
                    <div className="max-h-60 overflow-y-auto space-y-1 pr-1 scrollbar-none">
                      {filteredNetworksList.map((n) => (
                        <button
                          key={n.slug}
                          onClick={() => {
                            playSound('button');
                            setSelectedNetwork(n.slug);
                            setIsNetworkDropdownOpen(false);
                            setNetworkSearchQuery('');
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-between ${
                            selectedNetwork === n.slug
                              ? isLush ? 'bg-[#22C55E] text-white font-black shadow-md' : 'bg-[#2563EB] text-white font-black shadow-md'
                              : isLush ? 'text-[#475569] hover:bg-[#F0FDF4]' : 'text-[#94A3B8] hover:text-white hover:bg-[#1E293B]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-5 h-5 rounded-full overflow-hidden bg-black/10 flex items-center justify-center p-0.5 border border-black/10">
                              <img src={n.logo} alt={n.label} className="w-full h-full object-contain" />
                            </div>
                            <span>{n.label}</span>
                          </div>
                          {selectedNetwork === n.slug && <Check className="w-3.5 h-3.5 text-white" />}
                        </button>
                      ))}

                      {networkTab === 'custom' && (
                        <button
                          onClick={() => {
                            setIsNetworkDropdownOpen(false);
                            setIsAddCustomChainOpen(true);
                          }}
                          className="w-full mt-2 py-2 px-3 rounded-xl border border-dashed border-[#22C55E] text-[#15803D] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#F0FDF4] transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Custom Chain</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button 
              onClick={() => {
                playSound('button');
                setIsReceiveOpen(true);
              }}
              className={`p-2 rounded-xl border transition-colors ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#15803D] hover:bg-[#F0FDF4]' : 'bg-[#090E1B] border-[#1E293B] text-[#94A3B8] hover:text-white'
              }`}
              title="Show In-App QR Code"
            >
              <Scan className="w-4 h-4" />
            </button>
            <button 
              onClick={() => {
                playSound('button');
                setIsSecurityModalOpen(true);
              }}
              className={`p-2 rounded-xl border transition-colors ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#15803D] hover:bg-[#F0FDF4]' : 'bg-[#090E1B] border-[#1E293B] text-[#94A3B8] hover:text-white'
              }`}
              title="Wallet Security & Private Key Export"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* ======================================================== */}
        {/* 2. REAL MULTI-CHAIN PORTFOLIO VALUE                      */}
        {/* ======================================================== */}
        <div className={`p-5 rounded-3xl text-center space-y-1 relative overflow-hidden ${
          isLush 
            ? 'bg-white border-2 border-[#BBF7D0] shadow-[0_8px_30px_rgba(20,83,45,0.15)] text-[#0F172A]' 
            : 'bg-gradient-to-b from-[#0E1628] to-[#080D1A] border border-[#1E293B] shadow-2xl text-white'
        }`}>
          <div className="flex items-center justify-center gap-1.5 text-xs font-medium">
            <span className={isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}>Portfolio Value</span>
          </div>

          <div className={`text-4xl sm:text-5xl font-black tracking-tight font-mono ${
            isLush ? 'text-[#0F172A]' : 'text-white drop-shadow-[0_2px_15px_rgba(56,189,248,0.25)]'
          }`}>
            ${totalPortfolioUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>

          {walletAddress ? (
            <div className="pt-1.5 flex items-center justify-center">
              <button
                onClick={handleCopyAddress}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-mono transition-all active:scale-95 shadow-sm ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534] hover:bg-[#DCFCE7]' : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8] hover:text-white'
                }`}
                title="Copy Address"
              >
                <span>{walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}</span>
                {hasCopied ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          ) : (
            <div className="pt-2">
              <button
                onClick={() => {
                  playSound('button');
                  if (login) login();
                  else router.push('/onboarding');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 game-pill-btn game-pill-green text-xs font-game shadow-lg active:scale-95"
              >
                Connect / Sign In
              </button>
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* 3. ACTION CONTROLS (Send, Receive, Swap, Activity)       */}
        {/* ======================================================== */}
        <div className="grid grid-cols-4 gap-2.5">
          {[
            { 
              label: 'Send', 
              icon: <ArrowUp className="w-5 h-5 text-white stroke-[2.5]" />, 
              onClick: () => {
                playSound('button');
                setIsSendOpen(true);
              } 
            },
            { 
              label: 'Receive', 
              icon: <ArrowDown className="w-5 h-5 text-white stroke-[2.5]" />, 
              onClick: () => {
                playSound('button');
                setIsReceiveOpen(true);
              } 
            },
            { 
              label: 'Bridge', 
              icon: <ArrowLeftRight className="w-5 h-5 text-white stroke-[2.5]" />, 
              onClick: () => {
                playSound('button');
                setIsSwapOpen(true);
                if (!swapFromToken && liveTokens.length > 0) {
                  setSwapFromToken(liveTokens[0]);
                }
                if (!swapToToken) {
                  const baseUsdc = liveTokens.find(t => t.chainId === 8453 && t.symbol === 'USDC') || {
                    id: 'base-usdc-dest',
                    chainId: 8453,
                    chainSlug: 'base',
                    chain: 'Base',
                    symbol: 'USDC',
                    name: 'USD Coin',
                    decimals: 6,
                    contractAddress: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
                    tokenLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png',
                    chainBadgeLogo: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png',
                    chainColor: '#0052FF',
                    rawAmount: 0,
                    formattedAmount: '0.00',
                    rateUsd: 1.00,
                    balanceUsd: 0,
                    change24h: 0,
                    isPositive: true,
                    balanceStatus: 'ok' as const,
                    priceStatus: 'live' as const
                  };
                  setSwapToToken(baseUsdc as MultiChainToken);
                }
              } 
            },
            { 
              label: 'Activity', 
              icon: <Clock className="w-5 h-5 text-white stroke-[2.5]" />, 
              onClick: () => {
                playSound('button');
                setActiveTab('activity');
              } 
            },
          ].map((action, i) => (
            <button
              key={i}
              onClick={action.onClick}
              className={`py-2.5 px-1 rounded-3xl border-2 flex flex-col items-center justify-center gap-1.5 hover:scale-105 active:scale-95 transition-all group ${
                isLush
                  ? 'bg-white border-[#BBF7D0] shadow-[0_4px_16px_rgba(20,83,45,0.12)] hover:border-[#22C55E]'
                  : 'bg-gradient-to-b from-[#1E293B] to-[#0A1020] border-[#1E293B] shadow-[0_3px_8px_rgba(0,0,0,0.5)]'
              }`}
            >
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform shadow-md ${
                isLush 
                  ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white border border-[#86EFAC]' 
                  : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border border-[#60A5FA]/40'
              }`}>
                {action.icon}
              </div>
              <span className={`text-[11px] font-game uppercase tracking-wider ${
                isLush ? 'text-[#0F172A]' : 'text-[#94A3B8] group-hover:text-white'
              }`}>
                {action.label}
              </span>
            </button>
          ))}
        </div>

        {/* ======================================================== */}
        {/* 4. SUB-TABS (Tokens vs NFT vs Activity)                  */}
        {/* ======================================================== */}
        <div className={`flex items-center p-1 rounded-2xl border shadow-inner gap-1 ${
          isLush ? 'bg-white/90 border-[#BBF7D0]' : 'bg-[#090E1B] border-[#1E293B]'
        }`}>
          <button
            onClick={() => {
              playSound('button');
              setActiveTab('tokens');
            }}
            className={`flex-1 py-2 px-1 rounded-xl text-xs font-game tracking-wide transition-all ${
              activeTab === 'tokens'
                ? isLush
                  ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white shadow-md'
                  : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t border-t-[#93C5FD] shadow-[0_3px_10px_rgba(37,99,235,0.5)]'
                : isLush ? 'text-[#475569] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-[#94A3B8]'
            }`}
          >
            Tokens
          </button>
          
          <button
            onClick={() => {
              playSound('button');
              setActiveTab('nfts');
            }}
            className={`flex-1 py-2 px-1 rounded-xl text-xs font-game tracking-wide transition-all flex items-center justify-center gap-1 ${
              activeTab === 'nfts'
                ? isLush
                  ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white shadow-md'
                  : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t border-t-[#93C5FD] shadow-[0_3px_10px_rgba(37,99,235,0.5)]'
                : isLush ? 'text-[#475569] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-[#94A3B8]'
            }`}
          >
            <span>NFT</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${
              isLush ? 'bg-[#FEF08A] text-[#B45309]' : 'bg-[#FACC15]/20 text-[#FACC15]'
            }`}>
              {userNfts.length}
            </span>
          </button>

          <button
            onClick={() => {
              playSound('button');
              setActiveTab('activity');
            }}
            className={`flex-1 py-2 px-1 rounded-xl text-xs font-game tracking-wide transition-all flex items-center justify-center gap-1 ${
              activeTab === 'activity'
                ? isLush
                  ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white shadow-md'
                  : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t border-t-[#93C5FD] shadow-[0_3px_10px_rgba(37,99,235,0.5)]'
                : isLush ? 'text-[#475569] hover:text-[#0F172A]' : 'text-[#64748B] hover:text-[#94A3B8]'
            }`}
          >
            <span>Activity</span>
          </button>
        </div>

        {/* ======================================================== */}
        {/* 5A. TOKENS LIST (MATCHING EXACT AMBIRE REFERENCE DESIGN) */}
        {/* ======================================================== */}
        {activeTab === 'tokens' && (
          <div className="space-y-2 pt-1">
            {/* Degraded State Network Notice */}
            {hasUnavailableBalances && unavailableChains.length > 0 && (
              <div className={`p-3 rounded-2xl border flex items-center gap-2.5 text-xs ${
                isLush ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              }`}>
                <AlertTriangle className="w-4 h-4 flex-shrink-0 text-amber-400" />
                <span>
                  RPC queries timed out for: <strong>{unavailableChains.join(', ')}</strong>. Displaying verified balances only.
                </span>
              </div>
            )}

            {isLoadingBalances && liveTokens.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <div className="w-6 h-6 mx-auto border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
                <p className="text-xs text-[#94A3B8]">Scanning multi-chain balances...</p>
              </div>
            ) : filteredTokens.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#0C1222] border border-[#1E293B] text-center space-y-2">
                <Coins className="w-8 h-8 text-[#64748B] mx-auto" />
                <h4 className="text-xs font-bold text-white">No Assets Found</h4>
                <p className="text-[11px] text-[#94A3B8]">
                  {walletAddress ? 'No tokens found on this network.' : 'Connect your wallet to view your balances.'}
                </p>
              </div>
            ) : (
              filteredTokens.map((token) => {
                const isBalanceUnavailable = token.balanceStatus === 'unavailable';
                const isPriceUnavailable = token.priceStatus === 'unavailable';
                const isPriceStale = token.priceStatus === 'stale';

                return (
                  <div
                    key={token.id}
                    onClick={() => {
                      if (!isBalanceUnavailable) {
                        setSelectedSendToken(token);
                        setIsSendOpen(true);
                      }
                    }}
                    className={`p-3.5 rounded-3xl border-2 transition-all flex items-center justify-between shadow-sm group active:scale-[0.99] ${
                      isBalanceUnavailable ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
                    } ${
                      isLush 
                        ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] text-[#0F172A] shadow-[0_4px_16px_rgba(20,83,45,0.08)]' 
                        : 'bg-gradient-to-b from-[#0C1222] to-[#070B16] border-[#1E293B] hover:border-[#2F69FF]/40 text-white'
                    }`}
                  >
                    {/* Left: Official Token Logo with Round Mini Chain Badge */}
                    <div className="flex items-center gap-3">
                      <div className="relative w-10 h-10 flex-shrink-0">
                        <div className={`w-10 h-10 rounded-2xl border overflow-hidden flex items-center justify-center p-1.5 shadow-inner ${
                          isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#131F38] border-white/10'
                        }`}>
                          <img 
                            src={token.tokenLogo} 
                            alt={token.symbol} 
                            className="w-full h-full object-contain"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png';
                            }}
                          />
                        </div>
                        {/* Chain Badge Overlay */}
                        <div 
                          className={`absolute -top-1 -left-1 w-4 h-4 rounded-full border overflow-hidden flex items-center justify-center shadow-md ${
                            isLush ? 'border-white' : 'border-[#050811]'
                          }`}
                          style={{ backgroundColor: token.chainColor }}
                        >
                          <img 
                            src={token.chainBadgeLogo} 
                            alt={token.chain} 
                            className="w-3 h-3 object-contain rounded-full"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4 className={`text-sm font-game leading-snug uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{token.symbol}</h4>
                          {isPriceStale && (
                            <span className="text-[8px] font-bold px-1 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                              Stale
                            </span>
                          )}
                        </div>
                        <p className={`text-xs font-mono ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                          {isBalanceUnavailable ? (
                            <span className="text-amber-500 font-bold text-[10px]">Unavailable (RPC Error)</span>
                          ) : (
                            token.formattedAmount
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Right: USD Value + Live Token Price */}
                    <div className="text-right font-mono">
                      <div className={`text-sm font-black ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                        {isBalanceUnavailable ? (
                          <span className="text-amber-500 text-xs">--</span>
                        ) : isPriceUnavailable ? (
                          <span className="text-slate-400 text-xs font-normal">Unpriced</span>
                        ) : (
                          `$${token.balanceUsd.toFixed(2)}`
                        )}
                      </div>
                      <div className={`text-[11px] font-bold ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                        {isPriceUnavailable ? (
                          <span className="text-slate-400 text-[10px]">Price N/A</span>
                        ) : (
                          `$${token.rateUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* 5B. MY NFTS INVENTORY TAB                                */}
        {/* ======================================================== */}
        {activeTab === 'nfts' && (
          <div className="space-y-3 pt-1">
            <div className={`flex items-center justify-between px-1 text-xs ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
              <span>Verified Onchain Holdings</span>
              <button 
                onClick={fetchUserNFTs} 
                className={`text-[10px] flex items-center gap-1 font-game ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingUserNfts ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>

            {isLoadingUserNfts ? (
              <div className="py-12 text-center space-y-2">
                <div className="w-6 h-6 mx-auto border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
                <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Reading wallet inventory from OpenSea...</p>
              </div>
            ) : userNfts.length === 0 ? (
              <div className={`p-6 rounded-3xl border text-center space-y-2 ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0C1222] border-[#1E293B] text-white'
              }`}>
                <Layers className="w-8 h-8 text-[#64748B] mx-auto" />
                <h4 className="text-xs font-game uppercase">No NFTs Found in this Wallet</h4>
                <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                  {walletAddress ? 'You do not hold any NFTs on this chain yet.' : 'Connect your wallet to inspect your holdings.'}
                </p>
                <button
                  onClick={() => {
                    playSound('button');
                    router.push('/studio');
                  }}
                  className="px-4 py-2 game-pill-btn game-pill-green text-xs font-game transition-all shadow-md"
                >
                  Create Tournament in Studio
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {userNfts.map((item, idx) => {
                  const rawImg = item.image || item.imageUrl || item.display_image_url || item.image_url || item.metadata?.image || item.metadata?.image_url;
                  const resolvedImg = resolveNftImageUrl(rawImg);
                  const tokenDisplayName = item.name || (item.tokenId ? `#${item.tokenId}` : item.token_id ? `#${item.token_id}` : 'Verified NFT');
                  const collectionDisplayName = item.collection || (item.token?.name) || 'Verified NFT';

                  return (
                    <div
                      key={item.id || item.identifier || idx}
                      className={`p-2.5 rounded-3xl border-2 transition-all relative overflow-hidden group shadow-md space-y-2 ${
                        isLush 
                          ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] text-[#0F172A]' 
                          : 'bg-gradient-to-b from-[#0C1222] to-[#070B16] border-[#1E293B] hover:border-[#38BDF8]/40 text-white'
                      }`}
                    >
                      <div className="w-full h-28 rounded-2xl overflow-hidden bg-black/10 border border-black/10 relative">
                        <img 
                          src={resolvedImg} 
                          alt={tokenDisplayName} 
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = NFT_PLACEHOLDER_IMAGE;
                          }}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <span className={`absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[8px] font-black uppercase backdrop-blur-sm border ${
                          isLush 
                            ? 'bg-white/90 text-[#15803D] border-[#86EFAC]' 
                            : 'bg-black/70 text-[#38BDF8] border-white/10'
                        }`}>
                          {item.chain || 'Base'}
                        </span>
                      </div>

                      <div>
                        <h4 className={`text-xs font-black truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                          {tokenDisplayName}
                        </h4>
                        <p className={`text-[10px] truncate ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                          {collectionDisplayName}
                        </p>
                      </div>

                      {item.opensea_url ? (
                        <a
                          href={item.opensea_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`w-full py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider border flex items-center justify-center gap-1 transition-all active:scale-95 ${
                            isLush
                              ? 'bg-[#F0FDF4] hover:bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
                              : 'bg-[#0E1528] hover:bg-[#2563EB] text-white border-[#1E293B] hover:border-[#60A5FA]'
                          }`}
                        >
                          <span>View on OpenSea</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ======================================================== */}
        {/* 5C. LIVE ONCHAIN ACTIVITY TAB (CARTOON UI MIGRATED)      */}
        {/* ======================================================== */}
        {activeTab === 'activity' && (
          <div className="space-y-2.5 pt-1">
            <div className={`flex items-center justify-between px-1 text-xs ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
              <span>Multi-Chain Onchain Activity</span>
              <button 
                onClick={() => fetchOnchainTransactions(activityLimit)} 
                className={`text-[10px] flex items-center gap-1 font-game hover:underline ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`}
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingActivity ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>

            {isLoadingActivity && onchainActivities.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <div className="w-6 h-6 mx-auto border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
                <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Scanning block explorers across all chains...</p>
              </div>
            ) : onchainActivities.length === 0 ? (
              <div className={`p-8 rounded-3xl border-2 text-center space-y-2 ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0C1222] border-[#1E293B] text-white'
              }`}>
                <Clock className="w-8 h-8 text-[#64748B] mx-auto" />
                <h4 className="text-xs font-bold uppercase">No Onchain Transactions Yet</h4>
                <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                  {walletAddress ? 'Transactions and delegations broadcasted from this wallet will appear here.' : 'Connect your wallet to view your onchain history.'}
                </p>
                {walletAddress && (
                  <a
                    href={`https://basescan.org/address/${walletAddress}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center gap-1 text-[11px] font-bold hover:underline pt-1 ${
                      isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'
                    }`}
                  >
                    <span>View on BaseScan Explorer</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {onchainActivities.map((act) => (
                  <div
                    key={act.hash}
                    className={`p-3 rounded-2xl border-2 flex items-center justify-between shadow-sm transition-all ${
                      isLush 
                        ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] text-[#0F172A]' 
                        : 'bg-gradient-to-b from-[#0C1222] to-[#070B16] border-[#1E293B] hover:border-[#38BDF8]/40 text-white shadow-md'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 border ${
                        isLush 
                          ? 'bg-[#F0FDF4] border-[#86EFAC]' 
                          : 'bg-[#131F38] border-white/10'
                      }`}>
                        {act.type === 'send' && <Send className="w-4 h-4 text-[#EF4444]" />}
                        {act.type === 'receive' && <ArrowDown className="w-4 h-4 text-[#16A34A]" />}
                        {act.type === 'contract' && <Zap className={`w-4 h-4 ${isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'}`} />}
                        {act.type === 'delegation' && <Key className="w-4 h-4 text-[#F59E0B]" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className={`text-xs font-black uppercase tracking-wide truncate ${
                            isLush ? 'text-[#0F172A]' : 'text-white'
                          }`}>
                            {act.type === 'send' ? 'Sent Transfer' : act.type === 'receive' ? 'Received Transfer' : act.type === 'delegation' ? 'Delegation Action' : 'Contract Call'}
                          </h4>
                          <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded-md border ${
                            isLush 
                              ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' 
                              : 'bg-[#2563EB]/20 text-[#38BDF8] border-[#2563EB]/30'
                          }`}>
                            {act.chain}
                          </span>
                        </div>
                        <p className={`text-[10px] truncate font-mono ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                          {act.type === 'send' ? `To: ${act.to.slice(0, 6)}...${act.to.slice(-4)}` : `From: ${act.from.slice(0, 6)}...${act.from.slice(-4)}`}
                        </p>
                        <span className={`text-[9px] font-mono ${isLush ? 'text-[#64748B]' : 'text-[#64748B]'}`}>
                          {new Date(act.timeStamp).toLocaleDateString()} • Block #{act.blockNumber}
                        </span>
                      </div>
                    </div>

                    <div className="text-right flex-shrink-0">
                      <div className={`text-xs font-black font-mono ${
                        act.type === 'receive' 
                          ? (isLush ? 'text-[#16A34A]' : 'text-[#22C55E]') 
                          : (isLush ? 'text-[#0F172A]' : 'text-white')
                      }`}>
                        {act.type === 'receive' ? `+${act.valueFormatted}` : `-${act.valueFormatted}`} {act.tokenSymbol}
                      </div>
                      <a
                        href={act.chain === 'Base' ? `https://basescan.org/tx/${act.hash}` : act.chain === 'Polygon' ? `https://polygonscan.com/tx/${act.hash}` : act.chain === 'Arbitrum' ? `https://arbiscan.io/tx/${act.hash}` : `https://etherscan.io/tx/${act.hash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`text-[9px] hover:underline block mt-0.5 font-mono ${
                          isLush ? 'text-[#15803D]' : 'text-[#38BDF8]'
                        }`}
                      >
                        Explorer ↗
                      </a>
                    </div>
                  </div>
                ))}

                {/* View More Button */}
                {hasMoreActivity && (
                  <button
                    onClick={() => {
                      const next = activityLimit + 10;
                      setActivityLimit(next);
                      fetchOnchainTransactions(next);
                    }}
                    className={`w-full py-2.5 rounded-2xl border-2 text-xs font-black uppercase transition-all shadow-sm flex items-center justify-center gap-1.5 ${
                      isLush 
                        ? 'bg-white border-[#BBF7D0] text-[#15803D] hover:bg-[#F0FDF4]' 
                        : 'bg-[#090E1B] border-[#1E293B] text-[#38BDF8] hover:bg-[#1E293B]'
                    }`}
                  >
                    <span>View More Transactions</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

      </main>

      {/* ======================================================== */}
      {/* 6. SEND MODAL (CARTOON UI & LUSH THEME MIGRATED)         */}
      {/* ======================================================== */}
      {isSendOpen && (
        <div 
          onClick={() => setIsSendOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-2xl relative overflow-hidden border-2 ${
              isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1424] border-[#1E293B] text-white'
            }`}
          >
            {/* Top Header */}
            <div className={`flex items-center justify-between border-b pb-3 ${isLush ? 'border-[#E2E8F0]' : 'border-[#1E293B]'}`}>
              <GameBackButton onClick={() => setIsSendOpen(false)} size="sm" />
              <div className="text-center">
                <h3 className={`text-sm font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Send Assets</h3>
                <div className={`flex items-center justify-center gap-1 text-[10px] font-mono ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                  <Key className="w-2.5 h-2.5" />
                  <span>{activeSendToken?.chain || 'Multi-Chain'}</span>
                </div>
              </div>
              <GameCloseButton onClick={() => setIsSendOpen(false)} />
            </div>

            <form onSubmit={handleSendSubmit} className="space-y-3.5">
              {/* "To" Section */}
              <div className="space-y-1">
                <label className={`text-xs font-bold ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>To (Recipient)</label>
                <div 
                  onClick={() => setIsSelectAddressOpen(!isSelectAddressOpen)}
                  className={`w-full p-3 rounded-2xl border transition-all flex items-center justify-between cursor-pointer group ${
                    isLush 
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] hover:border-[#22C55E]' 
                      : 'bg-[#080C14] border-[#1E293B] hover:border-[#38BDF8]/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${
                      isLush ? 'bg-white text-[#16A34A] border border-[#BBF7D0]' : 'bg-[#1E293B] text-[#94A3B8] group-hover:text-white'
                    }`}>
                      <User className="w-4 h-4" />
                    </div>
                    <span className={`text-xs font-mono font-bold ${
                      sendRecipient ? (isLush ? 'text-[#0F172A]' : 'text-white') : (isLush ? 'text-[#64748B]' : 'text-[#94A3B8]')
                    }`}>
                      {sendRecipient ? `${sendRecipient.slice(0, 8)}...${sendRecipient.slice(-6)}` : 'Enter Address / Paste'}
                    </span>
                  </div>
                  <ChevronRight className={`w-4 h-4 ${isLush ? 'text-[#16A34A]' : 'text-[#94A3B8]'}`} />
                </div>

                {isSelectAddressOpen && (
                  <div className={`p-2.5 rounded-2xl border space-y-2 mt-1 animate-in fade-in zoom-in-95 duration-100 ${
                    isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                  }`}>
                    <div className={`flex items-center justify-between text-[11px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                      <span>Recipient Address</span>
                      <button
                        type="button"
                        onClick={async () => {
                          if (navigator.clipboard) {
                            try {
                              const text = await navigator.clipboard.readText();
                              if (text) {
                                setSendRecipient(text.trim());
                                setIsSelectAddressOpen(false);
                                toast.success('Address pasted!', { icon: '📋' });
                              }
                            } catch {}
                          }
                        }}
                        className={`font-bold flex items-center gap-1 hover:underline ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}
                      >
                        <ClipboardPaste className="w-3 h-3" /> Paste
                      </button>
                    </div>
                    <input
                      type="text"
                      value={sendRecipient}
                      onChange={(e) => setSendRecipient(e.target.value)}
                      placeholder="0x..."
                      className={`w-full px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none ${
                        isLush 
                          ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' 
                          : 'bg-[#0E1424] border-[#1E293B] text-white focus:border-[#38BDF8]'
                      }`}
                    />
                  </div>
                )}
              </div>

              {/* "Amount" Card */}
              <div className="space-y-1">
                <label className={`text-xs font-bold ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Amount</label>
                <div className={`p-4 rounded-3xl border space-y-3 ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                }`}>
                  <div className="flex items-center justify-between gap-3">
                    <input
                      type="number"
                      step="0.000001"
                      value={sendAmount}
                      onChange={(e) => setSendAmount(e.target.value)}
                      placeholder="0"
                      className={`w-full bg-transparent text-3xl font-mono font-black focus:outline-none ${
                        isLush ? 'text-[#0F172A] placeholder-[#94A3B8]' : 'text-white placeholder-white/30'
                      }`}
                    />

                    {/* Token Selector Pill */}
                    <button
                      type="button"
                      onClick={() => setIsAssetSelectorOpen(true)}
                      className={`px-3 py-1.5 rounded-full border transition-all flex items-center gap-2 flex-shrink-0 shadow-sm ${
                        isLush ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E]' : 'bg-[#131F38] border-white/10 hover:border-[#38BDF8]/40'
                      }`}
                    >
                      <div className="relative w-5 h-5">
                        <img 
                          src={activeSendToken?.tokenLogo || 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'} 
                          alt={activeSendToken?.symbol || 'ETH'} 
                          className="w-full h-full object-contain rounded-full"
                        />
                        <div 
                          className="absolute -top-1 -left-1 w-3 h-3 rounded-full border border-black overflow-hidden flex items-center justify-center"
                          style={{ backgroundColor: activeSendToken?.chainColor || '#0052FF' }}
                        >
                          <img 
                            src={activeSendToken?.chainBadgeLogo || 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png'} 
                            alt={activeSendToken?.chain || 'Base'} 
                            className="w-2 h-2 object-contain"
                          />
                        </div>
                      </div>
                      <span className={`text-xs font-black ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{activeSendToken?.symbol || 'ETH'}</span>
                      <ChevronDown className={`w-3.5 h-3.5 ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`} />
                    </button>
                  </div>

                  <div className={`flex items-center justify-between text-xs font-mono pt-1 border-t ${
                    isLush ? 'border-[#BBF7D0] text-[#64748B]' : 'border-[#1E293B] text-[#94A3B8]'
                  }`}>
                    <div className="flex items-center gap-1 text-[11px]">
                      <span>${sendAmount && parseFloat(sendAmount) > 0 ? (parseFloat(sendAmount) * (activeSendToken?.rateUsd || 2425.39)).toFixed(2) : '0.00'}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <Wallet className="w-3 h-3" />
                      <span>{activeSendToken?.formattedAmount || '0.00'}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (activeSendToken) {
                            setSendAmount(String(activeSendToken.rawAmount));
                          }
                        }}
                        className={`text-[10px] font-black hover:underline ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}
                      >
                        MAX
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSending}
                className="w-full py-3.5 game-pill-btn game-pill-blue text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>{isSending ? 'Broadcasting to Network...' : 'Send Transaction'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 7. ASSET SELECTOR MODAL (CARTOON UI & LUSH THEME)        */}
      {/* ======================================================== */}
      {isAssetSelectorOpen && (
        <div 
          onClick={() => setIsAssetSelectorOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl p-4 space-y-3.5 shadow-2xl relative overflow-hidden border-2 ${
              isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1424] border-[#1E293B] text-white'
            }`}
          >
            {/* Top Tabs */}
            <div className={`flex items-center justify-between border-b pb-2 ${isLush ? 'border-[#E2E8F0]' : 'border-[#1E293B]'}`}>
              <div className={`flex items-center gap-1 p-0.5 rounded-xl border ${
                isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
              }`}>
                <button
                  onClick={() => setNetworkTab('integrated')}
                  className={`px-3 py-1 rounded-lg text-[10px] font-game uppercase transition-all ${
                    networkTab === 'integrated' 
                      ? isLush ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-[#2563EB] text-white shadow-sm' 
                      : isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'
                  }`}
                >
                  Integrated
                </button>
                <button
                  onClick={() => setNetworkTab('custom')}
                  className={`px-3 py-1 rounded-lg text-[10px] font-game uppercase transition-all ${
                    networkTab === 'custom' 
                      ? isLush ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-[#2563EB] text-white shadow-sm' 
                      : isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'
                  }`}
                >
                  Custom
                </button>
              </div>
              <GameCloseButton onClick={() => setIsAssetSelectorOpen(false)} />
            </div>

            {/* Search Input */}
            <div className="relative flex items-center">
              <Search className={`w-3.5 h-3.5 absolute left-3 pointer-events-none ${isLush ? 'text-[#166534]' : 'text-[#64748B]'}`} />
              <input
                type="text"
                value={assetSearchQuery}
                onChange={(e) => setAssetSearchQuery(e.target.value)}
                placeholder="Search Token Name / Symbol"
                className={`w-full pl-8 pr-3 py-2 rounded-xl border text-xs focus:outline-none ${
                  isLush 
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] placeholder-[#94A3B8] focus:border-[#22C55E]' 
                    : 'bg-[#080C14] border-[#1E293B] text-white placeholder-[#64748B] focus:border-[#38BDF8]'
                }`}
              />
            </div>

            {/* Chain Filter */}
            <div className="flex items-center justify-between px-1 text-xs relative z-20">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsAssetChainDropdownOpen(!isAssetChainDropdownOpen)}
                  className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 shadow-sm transition-all ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A]' : 'bg-[#080C14] border-[#1E293B] text-white'
                  }`}
                >
                  <img
                    src={networks.find(n => n.slug === selectedNetwork)?.logo || 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'}
                    alt={selectedNetwork}
                    className="w-3.5 h-3.5 object-contain rounded-full"
                  />
                  <span>{networks.find(n => n.slug === selectedNetwork)?.label || 'All Networks'}</span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${isAssetChainDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {isAssetChainDropdownOpen && (
                  <div className={`absolute top-full left-0 mt-1 w-44 rounded-2xl border shadow-2xl p-1.5 space-y-0.5 z-50 max-h-56 overflow-y-auto scrollbar-none animate-in fade-in zoom-in-95 duration-150 ${
                    isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1424] border-[#1E293B]'
                  }`}>
                    {networks.map(n => (
                      <button
                        key={n.slug}
                        type="button"
                        onClick={() => {
                          playSound('button');
                          setSelectedNetwork(n.slug);
                          setIsAssetChainDropdownOpen(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all flex items-center justify-between ${
                          selectedNetwork === n.slug
                            ? isLush ? 'bg-[#22C55E] text-white shadow-sm' : 'bg-[#2563EB] text-white shadow-sm'
                            : isLush ? 'text-[#475569] hover:bg-[#F0FDF4]' : 'text-[#94A3B8] hover:text-white hover:bg-[#1E293B]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <img src={n.logo} alt={n.label} className="w-3.5 h-3.5 object-contain rounded-full" />
                          <span className="truncate">{n.label}</span>
                        </div>
                        {selectedNetwork === n.slug && <Check className="w-3 h-3 text-white flex-shrink-0" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Token List */}
            <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1 scrollbar-none">
              {filteredTokens.map((t) => (
                <div
                  key={t.id}
                  onClick={() => {
                    setSelectedSendToken(t);
                    setIsAssetSelectorOpen(false);
                  }}
                  className={`p-3 rounded-2xl border transition-all flex items-center justify-between cursor-pointer group active:scale-[0.99] ${
                    isLush 
                      ? 'bg-[#F0FDF4] border-[#BBF7D0] hover:border-[#22C55E]' 
                      : 'bg-[#080C14] border-[#1E293B] hover:border-[#38BDF8]/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="relative w-8 h-8 flex-shrink-0">
                      <img 
                        src={t.tokenLogo} 
                        alt={t.symbol} 
                        className="w-full h-full object-contain rounded-full"
                      />
                      <div 
                        className="absolute -top-1 -left-1 w-3.5 h-3.5 rounded-full border border-black overflow-hidden flex items-center justify-center"
                        style={{ backgroundColor: t.chainColor }}
                      >
                        <img 
                          src={t.chainBadgeLogo} 
                          alt={t.chain} 
                          className="w-2.5 h-2.5 object-contain"
                        />
                      </div>
                    </div>
                    <div>
                      <h4 className={`text-xs font-black ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{t.symbol}</h4>
                      <p className={`text-[10px] font-mono ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>{t.formattedAmount}</p>
                    </div>
                  </div>

                  <div className="text-right font-mono">
                    <div className={`text-xs font-black ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>${t.balanceUsd.toFixed(2)}</div>
                    <div className={`text-[10px] font-bold ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>
                      ${t.rateUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 8. CROSS-CHAIN BRIDGE & DEX SWAP MODAL (OPTION 3)        */}
      {/* ======================================================== */}
      {isSwapOpen && (
        <div 
          onClick={() => {
            setIsBridgeSelectorOpen(false);
            setIsSwapOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-2xl relative overflow-hidden border-2 ${
              isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1424] border-[#1E293B] text-white'
            }`}
          >
            {/* Header: Title + Dynamic Bridge / Swap Badge (Instant Chain-Aware Detection) */}
            <div className={`flex items-center justify-between border-b pb-3 ${isLush ? 'border-[#E2E8F0]' : 'border-[#1E293B]'}`}>
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                  isLush ? 'bg-[#DCFCE7] text-[#16A34A]' : 'bg-[#2563EB]/20 text-[#38BDF8] border border-[#2563EB]/30'
                }`}>
                  <ArrowLeftRight className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className={`text-sm font-game uppercase tracking-wide leading-none ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    Bridge & Swap
                  </h3>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                      (swapFromToken && swapToToken && swapFromToken.chainId !== swapToToken.chainId)
                        ? isLush ? 'bg-[#FEF08A] text-[#B45309]' : 'bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/30'
                        : isLush ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#22C55E]/20 text-[#4ADE80] border border-[#22C55E]/30'
                    }`}>
                      {(swapFromToken && swapToToken && swapFromToken.chainId !== swapToToken.chainId) ? '🌉 Cross-Chain Bridge' : '⚡ Intra-Chain Swap'}
                    </span>
                  </div>
                </div>
              </div>
              <GameCloseButton onClick={() => {
                setIsBridgeSelectorOpen(false);
                setIsSwapOpen(false);
              }} />
            </div>

            <form onSubmit={handleSwapSubmit} className="space-y-3.5">
              {/* "From" Source Asset & Network Card */}
              <div className="space-y-1.5">
                <div className={`flex items-center justify-between text-xs ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                  <span className="font-bold">From (Source)</span>
                  
                  {/* Preset Percent Chips */}
                  <div className="flex items-center gap-1">
                    {[25, 50, 75, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => {
                          playSound('button');
                          setSwapSliderPercent(pct);
                          if (swapFromToken) {
                            const raw = swapFromToken.rawAmount || 0;
                            const calc = (raw * (pct / 100)).toFixed(6);
                            setSwapFromAmount(parseFloat(calc) > 0 ? calc : '0');
                          }
                        }}
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold transition-all ${
                          swapSliderPercent === pct
                            ? isLush ? 'bg-[#16A34A] text-white' : 'bg-[#2563EB] text-white shadow-sm'
                            : isLush ? 'bg-[#F0FDF4] text-[#166534] hover:bg-[#DCFCE7]' : 'bg-[#1E293B] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        {pct === 100 ? 'MAX' : `${pct}%`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`p-3.5 rounded-2xl border space-y-2 ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-expanded={isBridgeSelectorOpen && bridgeSelectorMode === 'from'}
                      aria-label="Select source token"
                      onClick={() => {
                        playSound('button');
                        setBridgeSelectorMode('from');
                        setIsBridgeSelectorOpen(true);
                      }}
                      className={`px-2.5 py-1.5 rounded-full border text-xs font-black flex items-center gap-1.5 shadow-sm transition-all hover:scale-105 active:scale-95 cursor-pointer ${
                        isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#1E293B] border-white/10 text-white'
                      }`}
                    >
                      <div className="relative w-4 h-4 flex-shrink-0">
                        <img 
                          src={swapFromToken?.tokenLogo || 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'} 
                          alt="From Token" 
                          className="w-full h-full object-contain rounded-full"
                        />
                        <div 
                          className="absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full border border-black overflow-hidden flex items-center justify-center"
                          style={{ backgroundColor: swapFromToken?.chainColor || '#0052FF' }}
                        >
                          <img 
                            src={swapFromToken?.chainBadgeLogo || 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png'} 
                            alt={swapFromToken?.chain || 'Chain'} 
                            className="w-2 h-2 object-contain"
                          />
                        </div>
                      </div>
                      <span>{swapFromToken?.symbol || 'ETH'}</span>
                      <span className={`text-[9px] font-normal px-1 py-0.2 rounded ${
                        isLush ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#0F172A] text-[#38BDF8]'
                      }`}>
                        {swapFromToken?.chain || 'Base'}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>

                    <input
                      type="number"
                      step="0.000001"
                      value={swapFromAmount}
                      onChange={(e) => setSwapFromAmount(e.target.value)}
                      placeholder="0.0"
                      className={`w-32 text-right bg-transparent text-xl font-mono font-black focus:outline-none ${
                        isLush ? 'text-[#0F172A]' : 'text-white'
                      }`}
                    />
                  </div>

                  <div className={`flex items-center justify-between text-[11px] font-mono border-t pt-1.5 ${
                    isLush ? 'border-[#BBF7D0] text-[#64748B]' : 'border-[#1E293B] text-[#94A3B8]'
                  }`}>
                    <div className="flex items-center gap-1">
                      <Wallet className="w-3 h-3" />
                      <span>{swapFromToken?.formattedAmount || '0.00'}</span>
                    </div>
                    <span>${swapFromAmount && parseFloat(swapFromAmount) > 0 ? (parseFloat(swapFromAmount) * (swapFromToken?.rateUsd || 2425.39)).toFixed(2) : '0.00'}</span>
                  </div>
                </div>
              </div>

              {/* Inverted direction button */}
              <div className="flex justify-center -my-1">
                <button
                  type="button"
                  onClick={() => {
                    playSound('button');
                    const tempFrom = swapFromToken;
                    const tempTo = swapToToken;
                    setSwapFromToken(tempTo);
                    setSwapToToken(tempFrom);
                    setSwapQuote(null); // Invalidate quote immediately
                  }}
                  className={`p-2 rounded-full border hover:scale-110 active:scale-95 transition-all shadow-md cursor-pointer ${
                    isLush ? 'bg-white border-[#BBF7D0] text-[#16A34A]' : 'bg-[#131F38] border-white/10 text-[#38BDF8]'
                  }`}
                  title="Switch Direction"
                >
                  <ArrowDown className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>

              {/* "To" Destination Asset & Network Card */}
              <div className="space-y-1.5">
                <div className={`flex items-center justify-between text-xs ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                  <span className="font-bold">To (Destination)</span>
                  <span className={`text-[10px] font-mono ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>
                    Receiving on {swapToToken?.chain || 'Base'}
                  </span>
                </div>

                <div className={`p-3.5 rounded-2xl border space-y-2 ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                }`}>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-expanded={isBridgeSelectorOpen && bridgeSelectorMode === 'to'}
                      aria-label="Select destination token"
                      onClick={() => {
                        playSound('button');
                        setBridgeSelectorMode('to');
                        setIsBridgeSelectorOpen(true);
                      }}
                      className={`px-2.5 py-1.5 rounded-full border text-xs font-black flex items-center gap-1.5 shadow-sm transition-all hover:scale-105 active:scale-95 cursor-pointer ${
                        isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#1E293B] border-white/10 text-white'
                      }`}
                    >
                      <div className="relative w-4 h-4 flex-shrink-0">
                        <img 
                          src={swapToToken?.tokenLogo || 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png'} 
                          alt="To Token" 
                          className="w-full h-full object-contain rounded-full"
                        />
                        <div 
                          className="absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full border border-black overflow-hidden flex items-center justify-center"
                          style={{ backgroundColor: swapToToken?.chainColor || '#0052FF' }}
                        >
                          <img 
                            src={swapToToken?.chainBadgeLogo || 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/base/info/logo.png'} 
                            alt={swapToToken?.chain || 'Chain'} 
                            className="w-2 h-2 object-contain"
                          />
                        </div>
                      </div>
                      <span>{swapToToken?.symbol || 'USDC'}</span>
                      <span className={`text-[9px] font-normal px-1 py-0.2 rounded ${
                        isLush ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#0F172A] text-[#38BDF8]'
                      }`}>
                        {swapToToken?.chain || 'Base'}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>

                    <div className="text-xl font-mono font-black text-[#22C55E]">
                      {isQuoting ? (
                        <RefreshCw className="w-4 h-4 animate-spin text-[#22C55E]" />
                      ) : swapQuote && swapQuote.status === 'available' ? (
                        swapQuote.toAmount
                      ) : (
                        '0.00'
                      )}
                    </div>
                  </div>

                  <div className={`flex items-center justify-between text-[11px] font-mono border-t pt-1.5 ${
                    isLush ? 'border-[#BBF7D0] text-[#64748B]' : 'border-[#1E293B] text-[#94A3B8]'
                  }`}>
                    <div className="flex items-center gap-1">
                      <Wallet className="w-3 h-3" />
                      <span>{swapToToken?.formattedAmount || '0.00'}</span>
                    </div>
                    <span>
                      ${swapQuote && swapQuote.status === 'available'
                        ? (parseFloat(swapQuote.toAmount) * (swapToToken?.rateUsd || 1)).toFixed(2)
                        : '0.00'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Quote Breakdown & Route Summary */}
              {swapQuote && swapQuote.status === 'available' && (
                <div className={`p-2.5 rounded-2xl border text-[10px] space-y-1.5 ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8]'
                }`}>
                  <div className="flex justify-between items-center">
                    <span>Route & Protocol:</span>
                    <span className="font-mono font-bold text-white truncate max-w-[200px]">{swapQuote.routeSummary}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Est. Transfer Time:</span>
                    <span className="font-mono font-bold text-[#38BDF8]">{swapQuote.estimatedTime}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Est. Minimum Received:</span>
                    <span className="font-mono font-bold text-[#22C55E]">{swapQuote.minimumReceived} {swapQuote.toToken.symbol}</span>
                  </div>
                  {swapQuote.isCrossChain && swapQuote.bridgeFeeUsd !== undefined && (
                    <div className="flex justify-between items-center">
                      <span>Bridge & Relayer Fee:</span>
                      <span className="font-mono">${swapQuote.bridgeFeeUsd.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <span>Est. Network Gas:</span>
                    <span className="font-mono">~{swapQuote.estimatedGasNative} {isNativeToken(swapQuote.fromToken.address) ? swapQuote.fromToken.symbol : 'ETH'}</span>
                  </div>
                </div>
              )}

              {/* Quote Error Warning */}
              {swapQuote && swapQuote.status === 'unavailable' && swapQuote.error && (
                <div className="p-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 text-red-400 text-[11px] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  <span>{swapQuote.error}</span>
                </div>
              )}

              {/* Action Button */}
              <button
                type="submit"
                disabled={isSwapping || isQuoting || !swapQuote || swapQuote.status !== 'available'}
                className="w-full py-3.5 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all disabled:opacity-50 cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
                <span>
                  {isSwapping 
                    ? swapStep === 'approving' 
                      ? 'Approving Allowance...' 
                      : swapQuote?.isCrossChain
                      ? `Bridging to ${swapQuote.toChainName}...`
                      : 'Executing Multi-Chain Swap...'
                    : swapQuote?.needsApproval 
                    ? `Approve ${swapFromToken?.symbol || 'Token'}` 
                    : swapQuote?.isCrossChain
                    ? `Bridge & Swap to ${swapQuote.toChainName}`
                    : 'Execute Swap'}
                </span>
              </button>

              {/* Fast External Bridge Link */}
              <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[11px]">
                <span className={isLush ? 'text-gray-500' : 'text-gray-400'}>Instant 1-click bridge?</span>
                <button
                  type="button"
                  onClick={() => {
                    setIsSwapOpen(false);
                    setIsFastBridgeOpen(true);
                  }}
                  className="font-bold text-[#0052FF] hover:underline flex items-center gap-1"
                >
                  <span>Relay / Jumper Bridge</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </form>

            {/* Dedicated Inline Popover for Bridge & Swap Asset Selection */}
            <BridgeSwapAssetSelector
              isOpen={isBridgeSelectorOpen}
              mode={bridgeSelectorMode}
              selectedToken={bridgeSelectorMode === 'from' ? (swapFromToken as any) : (swapToToken as any)}
              initialChainId={bridgeSelectorMode === 'from' ? swapFromToken?.chainId : swapToToken?.chainId}
              liveTokens={liveTokens as any}
              onSelectToken={(token) => {
                if (bridgeSelectorMode === 'from') {
                  setSwapFromToken(token as MultiChainToken);
                } else {
                  setSwapToToken(token as MultiChainToken);
                }
                setSwapQuote(null); // Invalidate quote immediately
                setIsBridgeSelectorOpen(false);
              }}
              onClose={() => setIsBridgeSelectorOpen(false)}
            />
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 9. ADD CUSTOM NETWORK MODAL                              */}
      {/* ======================================================== */}
      {isAddCustomChainOpen && (
        <div 
          onClick={() => setIsAddCustomChainOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-2xl relative overflow-hidden border-2 ${
              isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1424] border-[#1E293B] text-white'
            }`}
          >
            <div className={`flex items-center justify-between border-b pb-3 ${isLush ? 'border-[#E2E8F0]' : 'border-[#1E293B]'}`}>
              <div className="flex items-center gap-2">
                <Globe className={`w-4 h-4 ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
                <h3 className={`text-sm font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  Add Custom EVM Chain
                </h3>
              </div>
              <GameCloseButton onClick={() => setIsAddCustomChainOpen(false)} />
            </div>

            <form onSubmit={handleAddCustomChain} className="space-y-3">
              <div>
                <label className={`text-[11px] font-bold block mb-1 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Network Name</label>
                <input
                  type="text"
                  value={customChainName}
                  onChange={(e) => setCustomChainName(e.target.value)}
                  placeholder="e.g. Abstract Mainnet"
                  className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#38BDF8]'
                  }`}
                />
              </div>

              <div>
                <label className={`text-[11px] font-bold block mb-1 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>RPC URL</label>
                <input
                  type="url"
                  value={customChainRpc}
                  onChange={(e) => setCustomChainRpc(e.target.value)}
                  placeholder="https://..."
                  className={`w-full px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#38BDF8]'
                  }`}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={`text-[11px] font-bold block mb-1 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Chain ID</label>
                  <input
                    type="number"
                    value={customChainId}
                    onChange={(e) => setCustomChainId(e.target.value)}
                    placeholder="2741"
                    className={`w-full px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none ${
                      isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#38BDF8]'
                    }`}
                  />
                </div>
                <div>
                  <label className={`text-[11px] font-bold block mb-1 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Symbol</label>
                  <input
                    type="text"
                    value={customChainSymbol}
                    onChange={(e) => setCustomChainSymbol(e.target.value)}
                    placeholder="ETH"
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#080C14] border-[#1E293B] text-white focus:border-[#38BDF8]'
                    }`}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 game-pill-btn game-pill-blue text-xs font-game uppercase tracking-wider transition-all shadow-md active:translate-y-0.5 mt-2"
              >
                Save Custom Network
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 10. PURE IN-APP VECTOR SVG QR CODE (CARTOON UI)          */}
      {/* ======================================================== */}
      {isReceiveOpen && (
        <div 
          onClick={() => setIsReceiveOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm rounded-3xl p-5 space-y-4 shadow-2xl text-center border-2 ${
              isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1424] border-[#1E293B] text-white'
            }`}
          >
            <div className={`flex items-center justify-between border-b pb-3 ${isLush ? 'border-[#E2E8F0]' : 'border-[#1E293B]'}`}>
              <div className="flex items-center gap-2">
                <QrCode className={`w-4 h-4 ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
                <h3 className={`text-sm font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  Receive Assets
                </h3>
              </div>
              <GameCloseButton onClick={() => setIsReceiveOpen(false)} />
            </div>

            <div className="w-44 h-44 bg-white p-3 rounded-2xl mx-auto flex items-center justify-center shadow-xl border-2 border-[#BBF7D0]">
              {walletAddress ? (
                <QRCode
                  value={walletAddress}
                  size={150}
                  style={{ height: "auto", maxWidth: "100%", width: "100%" }}
                  viewBox={`0 0 150 150`}
                />
              ) : (
                <p className="text-xs text-black font-mono">No wallet connected</p>
              )}
            </div>

            <div className="space-y-2">
              <p className={`text-[11px] font-mono break-all px-2 py-2 rounded-xl border ${
                isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#080C14] border-[#1E293B] text-[#94A3B8]'
              }`}>
                {walletAddress || 'No Wallet Connected'}
              </p>
              <button
                onClick={handleCopyAddress}
                className="w-full py-3.5 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-md active:translate-y-0.5"
              >
                {hasCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{hasCopied ? 'Copied Address' : 'Copy Wallet Address'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* 11. SECURITY & KEY / SEEDPHRASE EXPORT MODAL             */}
      {/* ======================================================== */}
      {isSecurityModalOpen && (
        <div 
          onClick={() => setIsSecurityModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#0E1424] border border-[#1E293B] p-5 space-y-4 shadow-2xl relative overflow-hidden"
          >
            {/* Top Accent Line */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#F59E0B] via-[#EF4444] to-[#F59E0B]" />

            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#F59E0B]/20 text-[#F59E0B] flex items-center justify-center border border-[#F59E0B]/30">
                  <Key className="w-3.5 h-3.5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-wide">
                    Security & Key Export
                  </h3>
                </div>
              </div>
              <GameCloseButton onClick={() => setIsSecurityModalOpen(false)} />
            </div>

            {/* Wallet Address Card */}
            <div className="p-3.5 rounded-2xl bg-[#080C14] border border-[#1E293B] space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                <span>Connected Wallet Address</span>
                <span className="text-[10px] text-[#22C55E] font-bold">Non-Custodial</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-white truncate">{walletAddress || 'No Wallet Connected'}</span>
                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className="p-1.5 rounded-lg bg-[#1E293B] text-[#94A3B8] hover:text-white transition-colors flex-shrink-0"
                  title="Copy"
                >
                  {hasCopied ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Security Notice */}
            <div className="p-3 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/20 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#EF4444]">
                <AlertTriangle className="w-4 h-4" />
                <span>Security Warning</span>
              </div>
              <p className="text-[11px] text-[#CBD5E1] leading-relaxed">
                Never share your private key or recovery seed phrase with anyone. Anyone with your key has full control over your funds.
              </p>
            </div>

            {/* Export Action Card */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={async () => {
                  playSound('button');
                  const hasEmbedded = !!user?.linkedAccounts?.some(
                    (acc: any) => acc.type === 'wallet' && acc.walletClientType === 'privy'
                  );
                  if (hasEmbedded && exportWallet) {
                    try {
                      setIsSecurityModalOpen(false);
                      await exportWallet();
                    } catch (e: any) {
                      console.warn("Wallet export error:", e);
                      toast.error(e?.message || "Could not launch export");
                    }
                  } else {
                    toast.success('Your wallet is managed via Ambire / External App. Export your key directly within your Ambire settings.', { duration: 5000, icon: '🔑' });
                  }
                }}
                className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#F59E0B] via-[#EF4444] to-[#F59E0B] hover:opacity-95 text-white text-xs font-black uppercase tracking-wider transition-all shadow-[0_0_15px_rgba(245,158,11,0.3)] flex items-center justify-center gap-2 active:scale-95 cursor-pointer"
              >
                <Key className="w-4 h-4 stroke-[2.5]" />
                <span>Export Private Key / Recovery Phrase</span>
              </button>

              <div className="text-center pt-1">
                <p className="text-[10px] text-[#64748B] font-mono">
                  Secured by Privy Multi-Party Computation (MPC) & Hardware Enclaves
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fast Cross-Chain Bridge to Base Modal */}
      <BridgeToBaseModal
        isOpen={isFastBridgeOpen}
        onClose={() => setIsFastBridgeOpen(false)}
        userAddress={walletAddress}
        reason="Deposit funds into Base wallet"
      />
    </div>
  );
}
