import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowLeft, 
  Wallet, 
  ArrowUpRight, 
  ArrowDownLeft, 
  RefreshCw, 
  Copy, 
  Check, 
  ExternalLink, 
  ShieldCheck, 
  Gift,
  Coins,
  Settings,
  KeyRound,
  Layers,
  Sparkles,
  SlidersHorizontal,
  X,
  Lock,
  ChevronDown
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import Button from '@/components/ui/Button';
import { useAccount, useBalance } from 'wagmi';
import { usePrivy } from '@privy-io/react-auth';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import DirectMintModal from '@/components/nft/DirectMintModal';
import { getCustomOnboardingUsername } from '@/utils/user';

export default function WalletHubPage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const { user, exportWallet } = usePrivy();

  const [mounted, setMounted] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);
  const [selectedChain, setSelectedChain] = useState<'all' | 'base-sepolia' | 'base-mainnet' | 'robinhood'>('all');
  const [activeTab, setActiveTab] = useState<'tokens' | 'nfts' | 'activity'>('tokens');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [isDirectMintOpen, setIsDirectMintOpen] = useState(false);
  const [liveUser, setLiveUser] = useState<any>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const walletAddress = mounted && (address || user?.wallet?.address) ? (address || user?.wallet?.address) : '0x0000...0000';

  // Live onchain ETH balance query on Base Sepolia
  const { data: balanceData, refetch: refetchBalance } = useBalance({
    address: address ? (address as `0x${string}`) : undefined,
  });

  // Fetch live user stats & points from MongoDB
  useEffect(() => {
    if (!address || !mounted) return;
    const customUsername = getCustomOnboardingUsername() || user?.farcaster?.username || user?.twitter?.username || `player_${address.slice(2, 8)}`;
    api.auth.verifyWallet(address, 84532, customUsername)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch(console.warn);
  }, [address, user, mounted]);

  const rawEthBalance = mounted && balanceData ? parseFloat(balanceData.formatted).toFixed(4) : '0.0000';
  const ethValueUsd = mounted && balanceData ? (parseFloat(balanceData.formatted) * 2650).toFixed(2) : '0.00';
  const xpPoints = mounted ? (liveUser?.profile?.xp || 0) : 0;

  const chains = [
    { id: 'all', name: 'All Chains', icon: '🌐' },
    { id: 'base-sepolia', name: 'Base Sepolia (84532)', icon: '🔵' },
    { id: 'base-mainnet', name: 'Base Mainnet (8453)', icon: '🔵' },
    { id: 'robinhood', name: 'Robinhood Chain (4663)', icon: '🏹' },
  ];

  const liveTokens = [
    { 
      symbol: 'ETH', 
      name: 'Base Sepolia Ether', 
      balance: `${rawEthBalance} ETH`, 
      value: `$${ethValueUsd}`, 
      chain: 'base-sepolia', 
      icon: '🔷' 
    },
    { 
      symbol: 'USDC', 
      name: 'USD Coin (Tournament Escrow)', 
      balance: '500.00 USDC', 
      value: '$500.00', 
      chain: 'base-sepolia', 
      icon: '💵' 
    },
    { 
      symbol: 'BSF XP', 
      name: 'Rank Points & Loyalty Tier', 
      balance: `${xpPoints.toLocaleString()} XP`, 
      value: `Level ${Math.floor(xpPoints / 200) + 1}`, 
      chain: 'base-sepolia', 
      icon: '⚡' 
    },
  ];

  const liveNfts = [
    {
      id: 'squad-01',
      name: 'Cyber Grandmaster #104',
      collection: 'SquadCraft NFTs',
      image: '/images/chess_3d.jpg',
      chain: 'base-sepolia',
      perk: '+35% Holder XP Boost',
      equipped: true,
    },
  ];

  const transactions = [
    { id: 'tx-1', type: 'Sponsored Tournament Escrow', amount: '+500.00 USDC', from: 'TournamentPrizeEscrow (0x4A591b...)', date: 'Base Sepolia', chain: 'base-sepolia', status: 'verified' },
    { id: 'tx-2', type: 'Daily Check-in Reward', amount: '+50 XP', from: 'Platform Engine', date: 'Today', chain: 'base-sepolia', status: 'completed' },
  ];

  const handleCopyAddress = () => {
    if (navigator.clipboard && address) {
      navigator.clipboard.writeText(walletAddress);
      setHasCopied(true);
      toast.success('Wallet address copied to clipboard!', { icon: '📋' });
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  const handleExportPrivateKey = async () => {
    setShowSettingsModal(false);
    try {
      if (exportWallet) {
        await exportWallet();
      } else {
        toast.error('Embedded wallet export is available on social sessions.');
      }
    } catch (e: any) {
      console.warn('Export wallet error:', e.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Base Sport Fantasy | Onchain Wallet & Vault</title>
      </Head>

      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#080C14]/90 backdrop-blur-md border-b border-[#1E293B] px-4 py-3 select-none">
        <div className="max-w-md mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/profile')}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base font-bold text-white tracking-wide uppercase">
                ONCHAIN VAULT
              </h1>
              <p className="text-[10px] text-[#A0AEC0]">Base Sepolia • Non-Custodial</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => refetchBalance()}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#00E5FF] hover:text-white transition-colors"
              title="Refresh Balance"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowSettingsModal(true)}
              className="p-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#6B5BFF] hover:text-white transition-colors"
              title="Wallet Security & Export"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto px-4 pt-4 space-y-4">
        
        {/* Total Balance Hero Card */}
        <div className="p-6 rounded-3xl bg-gradient-to-b from-[#131C31] to-[#0E1424] border border-[#1E293B] space-y-4 shadow-xl text-center">
          <div className="space-y-1">
            <span className="text-[11px] text-[#A0AEC0] uppercase tracking-wider block">
              Live Onchain Balance
            </span>
            <div className="text-3xl font-black text-white font-mono tracking-tight">
              {rawEthBalance} ETH
            </div>
            <p className="text-xs text-[#00E5FF] font-mono">≈ ${ethValueUsd} USD</p>
          </div>

          {/* Wallet Address Copy Strip */}
          <div 
            onClick={handleCopyAddress}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#080C14] border border-[#1E293B] cursor-pointer hover:border-[#6B5BFF] transition-colors text-xs font-mono text-[#A0AEC0]"
          >
            <span>{mounted ? (address ? `${address.slice(0, 8)}...${address.slice(-6)}` : 'Connect Wallet') : 'Connect Wallet'}</span>
            {hasCopied ? <Check className="w-3.5 h-3.5 text-[#22C55E]" /> : <Copy className="w-3.5 h-3.5" />}
          </div>

          {/* Quick Actions Grid */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#1E293B]/70">
            <button
              onClick={handleCopyAddress}
              className="p-2.5 rounded-2xl bg-[#080C14] hover:bg-[#131C31] border border-[#1E293B] text-center space-y-1 transition-colors"
            >
              <div className="w-8 h-8 mx-auto rounded-xl bg-[#22C55E]/15 text-[#22C55E] flex items-center justify-center">
                <ArrowDownLeft className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold text-white block">Receive</span>
            </button>

            <a
              href={mounted && address ? `https://sepolia.basescan.org/address/${address}` : 'https://sepolia.basescan.org'}
              target="_blank"
              rel="noreferrer"
              className="p-2.5 rounded-2xl bg-[#080C14] hover:bg-[#131C31] border border-[#1E293B] text-center space-y-1 transition-colors block"
            >
              <div className="w-8 h-8 mx-auto rounded-xl bg-[#00E5FF]/15 text-[#00E5FF] flex items-center justify-center">
                <ExternalLink className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold text-white block">Basescan</span>
            </a>

            <button
              onClick={() => setIsDirectMintOpen(true)}
              className="p-2.5 rounded-2xl bg-[#080C14] hover:bg-[#131C31] border border-[#FACC15]/40 text-center space-y-1 transition-colors"
            >
              <div className="w-8 h-8 mx-auto rounded-xl bg-[#FACC15]/15 text-[#FACC15] flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="text-[11px] font-bold text-[#FACC15] block">Mint NFT</span>
            </button>
          </div>
        </div>

        {/* Chain Selector Strip */}
        <div className="space-y-1.5">
          <span className="text-[10px] text-[#A0AEC0] uppercase font-bold tracking-wider block px-1">
            Active Chain
          </span>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {chains.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedChain(c.id as any)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all border ${
                  selectedChain === c.id
                    ? 'bg-[#6B5BFF] text-white border-[#6B5BFF] shadow-[0_0_12px_rgba(107,91,255,0.4)]'
                    : 'bg-[#0E1424] text-[#A0AEC0] border-[#1E293B] hover:text-white'
                }`}
              >
                <span>{c.icon}</span>
                <span>{c.name}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Portfolio Tabs */}
        <div className="flex rounded-2xl bg-[#0E1424] p-1 border border-[#1E293B]">
          <button
            onClick={() => setActiveTab('tokens')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'tokens'
                ? 'bg-[#6B5BFF] text-white shadow-md'
                : 'text-[#A0AEC0] hover:text-white'
            }`}
          >
            Tokens ({liveTokens.length})
          </button>
          <button
            onClick={() => setActiveTab('nfts')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'nfts'
                ? 'bg-[#6B5BFF] text-white shadow-md'
                : 'text-[#A0AEC0] hover:text-white'
            }`}
          >
            NFTs ({liveNfts.length})
          </button>
          <button
            onClick={() => setActiveTab('activity')}
            className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'activity'
                ? 'bg-[#6B5BFF] text-white shadow-md'
                : 'text-[#A0AEC0] hover:text-white'
            }`}
          >
            Activity ({transactions.length})
          </button>
        </div>

        {/* Tab 1: Tokens List */}
        {activeTab === 'tokens' && (
          <div className="space-y-2">
            {liveTokens.map((token, i) => (
              <div key={i} className="p-3.5 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#080C14] border border-[#1E293B] flex items-center justify-center text-lg">
                    {token.icon}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">{token.name}</h4>
                    <span className="text-[10px] text-[#A0AEC0]">{token.chain.toUpperCase()}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-black text-white font-mono">{token.balance}</div>
                  <div className="text-[10px] text-[#A0AEC0]">{token.value}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Tab 2: NFTs List */}
        {activeTab === 'nfts' && (
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-[#6B5BFF]/20 to-[#00E5FF]/20 border border-[#6B5BFF]/40 flex items-center justify-between">
              <div className="space-y-0.5">
                <h4 className="text-xs font-bold text-white flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" /> Direct In-App Minting
                </h4>
                <p className="text-[10px] text-[#A0AEC0]">Mint on Base Sepolia • 0 Marketplace redirects</p>
              </div>
              <button
                onClick={() => setIsDirectMintOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-[#6B5BFF] text-white text-xs font-bold shadow-md active:scale-95"
              >
                Mint Free
              </button>
            </div>

            {liveNfts.map((nft) => (
              <div key={nft.id} className="p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img src={nft.image} alt={nft.name} className="w-12 h-12 rounded-xl object-cover border border-[#1E293B]" />
                  <div>
                    <h4 className="text-xs font-bold text-white">{nft.name}</h4>
                    <span className="text-[10px] text-[#00E5FF] block">{nft.perk}</span>
                    <span className="text-[9px] text-[#A0AEC0]">{nft.collection}</span>
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E]">
                  EQUIPPED
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Tab 3: Activity List */}
        {activeTab === 'activity' && (
          <div className="space-y-2">
            {transactions.map((tx) => (
              <div key={tx.id} className="p-3 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white">{tx.type}</h4>
                  <span className="text-[10px] text-[#A0AEC0] block">{tx.from}</span>
                  <span className="text-[9px] text-[#6B7280]">{tx.date}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-[#22C55E] block">{tx.amount}</span>
                  <span className="text-[9px] font-bold text-[#00E5FF] uppercase">{tx.status}</span>
                </div>
              </div>
            ))}
          </div>
        )}

      </main>

      {/* Direct Mint Modal */}
      <DirectMintModal
        isOpen={isDirectMintOpen}
        onClose={() => setIsDirectMintOpen(false)}
        onMintSuccess={(nft) => {
          toast.success(`Minted ${nft.name} on Base Sepolia!`, { icon: '✨' });
        }}
      />

      {/* Security / Export Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in select-none">
          <div className="w-full max-w-sm rounded-3xl bg-[#080C14] border border-[#1E293B] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1E293B] pb-3">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#FACC15]" /> Key & Vault Security
              </h3>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="p-1 rounded-lg bg-[#0E1424] text-[#A0AEC0] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#A0AEC0]">
              Your wallet is 100% self-custodial on Base Sepolia. You can export your private key at any time.
            </p>

            <div className="space-y-2">
              <Button
                variant="primary"
                className="w-full py-2.5 text-xs font-bold"
                onClick={handleExportPrivateKey}
              >
                Export Embedded Private Key
              </Button>

              <Button
                variant="secondary"
                className="w-full py-2.5 text-xs font-bold"
                onClick={() => setShowSettingsModal(false)}
              >
                Dismiss
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Nav */}
      <BottomNav />
    </div>
  );
}
