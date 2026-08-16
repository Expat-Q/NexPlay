import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  ArrowUp, 
  ArrowDown, 
  CreditCard, 
  Store, 
  ArrowLeftRight, 
  Scan, 
  Settings, 
  ChevronDown, 
  X,
  Copy,
  Check,
  ExternalLink
} from 'lucide-react';
import { BottomNav } from '@/components/ui/Navigation';
import { useAccount, useBalance } from 'wagmi';
import { usePrivy } from '@privy-io/react-auth';
import toast from 'react-hot-toast';

export default function WalletPage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const { user, exportWallet } = usePrivy();

  const [mounted, setMounted] = useState(false);
  const [showEarnCard, setShowEarnCard] = useState(true);
  const [hasCopied, setHasCopied] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const walletAddress = mounted && (address || user?.wallet?.address) ? (address || user?.wallet?.address) : '0x0000...0000';

  // Live onchain ETH balance query on Base Sepolia
  const { data: balanceData } = useBalance({
    address: address ? (address as `0x${string}`) : undefined,
  });

  const ethBalanceNum = mounted && balanceData ? parseFloat(balanceData.formatted) : 0.1;
  const liveEthUsd = (ethBalanceNum * 2996.50).toFixed(2);

  // Dynamic calculation for Total balance
  const btcVal = 2472.68;
  const ethVal = parseFloat(liveEthUsd);
  const totalBalanceUsd = (btcVal + ethVal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const cryptoTokens = [
    {
      id: 'btc',
      name: 'Bitcoin',
      symbol: 'BTC',
      price: '$61,719.37',
      change: '-0.38%',
      isPositive: false,
      balanceUsd: '$2,472.68',
      amount: '0,1188 BTC',
      iconBg: '#F7931A',
      iconSymbol: '₿',
    },
    {
      id: 'eth',
      name: 'Ethereum',
      symbol: 'ETH',
      price: '$2,996.50',
      change: '+0.15%',
      isPositive: true,
      balanceUsd: `$${liveEthUsd}`,
      amount: `${ethBalanceNum.toFixed(4)} ETH`,
      iconBg: '#627EEA',
      iconSymbol: '⧫',
    },
    {
      id: 'trx',
      name: 'Tron',
      symbol: 'TRX',
      price: '$0.13',
      change: '+3.07%',
      isPositive: true,
      balanceUsd: '$0.00',
      amount: '0 TRX',
      iconBg: '#EB0029',
      iconSymbol: '▲',
    },
    {
      id: 'usdt',
      name: 'Tether',
      symbol: 'USDT',
      price: '$1.00',
      change: '+0.02%',
      isPositive: true,
      balanceUsd: '$0.00',
      amount: '0 USDT',
      iconBg: '#26A17B',
      iconSymbol: '₮',
    },
    {
      id: 'bnb',
      name: 'BNB',
      symbol: 'BNB',
      price: '$594.40',
      change: '+1.17%',
      isPositive: true,
      balanceUsd: '$0.00',
      amount: '0 BNB',
      iconBg: '#F3BA2F',
      iconSymbol: '❖',
    },
  ];

  const handleActionClick = (actionName: string) => {
    toast.success(`${actionName} gateway ready`, { icon: '⚡' });
  };

  const handleCopyAddress = () => {
    if (navigator.clipboard && address) {
      navigator.clipboard.writeText(walletAddress);
      setHasCopied(true);
      toast.success('Wallet address copied!', { icon: '📋' });
      setTimeout(() => setHasCopied(false), 2000);
    }
  };

  if (!mounted) {
    return (
      <div className="min-h-screen bg-[#060913] text-white flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#2F69FF] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050811] text-white pb-24 font-sans selection:bg-[#2F69FF]/30">
      <Head>
        <title>Wallet | Base Sport Fantasy</title>
      </Head>

      <main className="max-w-md mx-auto px-4 pt-3 space-y-5">
        
        {/* Top Header */}
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-1.5 cursor-pointer hover:opacity-80 transition-opacity">
            <div className="w-8 h-8 rounded-full bg-[#E11D48] flex items-center justify-center p-1.5 shadow-md shadow-red-500/20">
              <div className="w-3.5 h-3.5 rounded-full border-2 border-white" />
            </div>
            <ChevronDown className="w-4 h-4 text-[#94A3B8]" />
          </div>

          <h1 className="text-base font-bold text-white tracking-tight">Home</h1>

          <div className="flex items-center gap-3">
            <button 
              onClick={() => toast('QR Scanner active', { icon: '📷' })}
              className="text-[#94A3B8] hover:text-white transition-colors"
            >
              <Scan className="w-5 h-5" />
            </button>
            <button 
              onClick={() => {
                if (exportWallet) exportWallet();
                else toast.success('Wallet settings active');
              }}
              className="text-[#94A3B8] hover:text-white transition-colors"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Total Balance Card */}
        <div className="text-center py-2 space-y-1">
          <span className="text-xs font-medium text-[#94A3B8]">Total balance</span>
          <div className="text-4xl sm:text-5xl font-black tracking-tight text-[#38BDF8] drop-shadow-[0_0_20px_rgba(56,189,248,0.2)]">
            ${totalBalanceUsd}
          </div>
          {address && (
            <button
              onClick={handleCopyAddress}
              className="inline-flex items-center gap-1.5 px-3 py-1 mt-1 rounded-full bg-[#0E1528] border border-[#1E293B] text-[11px] font-mono text-[#94A3B8] hover:text-white transition-colors"
            >
              {walletAddress.slice(0, 6)}...{walletAddress.slice(-4)}
              {hasCopied ? <Check className="w-3 h-3 text-[#22C55E]" /> : <Copy className="w-3 h-3" />}
            </button>
          )}
        </div>

        {/* Quick Action Circular Buttons (Send, Receive, Buy, P2P, Swap) */}
        <div className="grid grid-cols-5 gap-2 px-1">
          {[
            { label: 'Send', icon: <ArrowUp className="w-5 h-5 text-white" /> },
            { label: 'Receive', icon: <ArrowDown className="w-5 h-5 text-white" /> },
            { label: 'Buy', icon: <CreditCard className="w-5 h-5 text-white" /> },
            { label: 'P2P', icon: <Store className="w-5 h-5 text-white" /> },
            { label: 'Swap', icon: <ArrowLeftRight className="w-5 h-5 text-white" /> },
          ].map((action, i) => (
            <div 
              key={i} 
              onClick={() => handleActionClick(action.label)}
              className="flex flex-col items-center gap-1.5 cursor-pointer group active:scale-95 transition-transform"
            >
              <div className="w-12 h-12 rounded-full bg-[#1D4ED8] hover:bg-[#2563EB] flex items-center justify-center shadow-lg shadow-blue-600/30 transition-colors">
                {action.icon}
              </div>
              <span className="text-xs font-medium text-[#94A3B8] group-hover:text-white transition-colors">
                {action.label}
              </span>
            </div>
          ))}
        </div>

        {/* Earn Money Banner */}
        {showEarnCard && (
          <div className="relative overflow-hidden p-4 rounded-2xl bg-gradient-to-r from-[#0C1938] via-[#0E2046] to-[#0A1632] border border-[#1E3A8A]/40 shadow-xl">
            <button 
              onClick={() => setShowEarnCard(false)}
              className="absolute top-3 right-3 text-[#64748B] hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-between">
              <div className="space-y-1 max-w-[210px]">
                <h3 className="text-sm font-bold text-white">Earn money</h3>
                <p className="text-xs text-[#94A3B8] leading-tight">
                  Discover the power of staking and DeFi
                </p>
                <div 
                  onClick={() => toast.success('Staking vault opening...', { icon: '⚡' })}
                  className="pt-1.5 text-xs font-semibold text-[#38BDF8] flex items-center gap-1 cursor-pointer hover:underline"
                >
                  Learn more →
                </div>
              </div>

              {/* Glowing 3D Dollar Orb */}
              <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#1E40AF] to-[#3B82F6] flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.5)] border border-[#60A5FA]/30 flex-shrink-0">
                <span className="text-2xl font-black text-white/90 drop-shadow-md">$</span>
              </div>
            </div>
          </div>
        )}

        {/* Token Asset List */}
        <div className="space-y-1 pt-1">
          {cryptoTokens.map((token) => (
            <div
              key={token.id}
              onClick={() => handleActionClick(token.name)}
              className="p-3 rounded-2xl hover:bg-[#0E1528]/80 transition-colors flex items-center justify-between cursor-pointer border border-transparent hover:border-[#1E293B]"
            >
              {/* Left: Token Icon + Name + 24h Change */}
              <div className="flex items-center gap-3">
                <div 
                  className="w-10 h-10 rounded-full flex items-center justify-center text-base font-black text-white shadow-sm flex-shrink-0"
                  style={{ backgroundColor: token.iconBg }}
                >
                  {token.iconSymbol}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white leading-snug">{token.name}</h4>
                  <div className="flex items-center gap-1.5 text-xs">
                    <span className="text-[#94A3B8]">{token.price}</span>
                    <span className={`font-semibold ${token.isPositive ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                      {token.change}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: User Balance USD + Token Amount */}
              <div className="text-right">
                <div className="text-sm font-bold text-white font-mono">{token.balanceUsd}</div>
                <div className="text-xs text-[#94A3B8] font-mono">{token.amount}</div>
              </div>
            </div>
          ))}
        </div>

      </main>

      <BottomNav />
    </div>
  );
}
