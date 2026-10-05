import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  ExternalLink, 
  Copy, 
  Check, 
  Zap, 
  Layers, 
  ShieldCheck, 
  ArrowUpRight,
  Info
} from 'lucide-react';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { useTheme } from '@/providers/ThemeProvider';
import toast from 'react-hot-toast';

interface BridgeToBaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  userAddress?: string;
  recommendedAmount?: string;
  recommendedToken?: string;
  reason?: string;
}

export default function BridgeToBaseModal({
  isOpen,
  onClose,
  userAddress: propAddress,
  recommendedAmount,
  recommendedToken = 'USDC',
  reason,
}: BridgeToBaseModalProps) {
  const { isLush } = useTheme();
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const [copied, setCopied] = useState(false);

  const effectiveAddress = propAddress || resolveEffectiveWalletAddress({ address, privyUser }) || '';

  const relayUrl = effectiveAddress 
    ? `https://relay.link/bridge/base?toAddress=${effectiveAddress}`
    : 'https://relay.link/bridge/base';

  const jumperUrl = effectiveAddress
    ? `https://jumper.exchange/?toChain=8453&toToken=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913` // Base Native USDC
    : `https://jumper.exchange/?toChain=8453`;

  const handleCopy = () => {
    if (!effectiveAddress) return;
    navigator.clipboard.writeText(effectiveAddress);
    setCopied(true);
    toast.success('Base address copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenLink = (url: string, platform: string) => {
    if (typeof window !== 'undefined' && (window as any).Telegram?.WebApp?.openLink) {
      (window as any).Telegram.WebApp.openLink(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 15 }}
          className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
            isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0B132B] border-[#1E293B] text-white'
          }`}
        >
          {/* Header */}
          <div className={`px-5 py-4 border-b flex items-center justify-between ${
            isLush ? 'bg-[#F0FDF4] border-[#E2E8F0]' : 'bg-[#070D1B] border-[#1E293B]'
          }`}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#0052FF]/15 border border-[#0052FF]/30 flex items-center justify-center text-[#0052FF] font-black text-sm shadow-sm">
                🔷
              </div>
              <div>
                <h3 className="font-bold text-sm tracking-wide flex items-center gap-2">
                  Bridge Funds to Base
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-[#0052FF]/20 text-[#0052FF] font-black">
                    Base L2
                  </span>
                </h3>
                <p className={`text-xs ${isLush ? 'text-gray-500' : 'text-gray-400'}`}>
                  Deposit assets from Ethereum, Arbitrum, Solana & 20+ chains
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className={`p-2 rounded-xl transition ${
                isLush ? 'hover:bg-gray-100 text-gray-500' : 'hover:bg-white/10 text-gray-400'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 overflow-y-auto">
            {/* Context / Reason Banner */}
            {reason && (
              <div className={`p-3 rounded-2xl border flex items-start gap-2.5 text-xs ${
                isLush 
                  ? 'bg-blue-50 border-blue-200 text-blue-900' 
                  : 'bg-blue-950/40 border-blue-800/50 text-blue-200'
              }`}>
                <Info className="w-4 h-4 text-[#3B82F6] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Required on Base: </span>
                  {reason}
                  {recommendedAmount && (
                    <span className="ml-1 font-mono font-bold text-blue-500">
                      (~{recommendedAmount} {recommendedToken})
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Destination Address Card */}
            {effectiveAddress && (
              <div className={`p-3.5 rounded-2xl border ${
                isLush ? 'bg-gray-50 border-gray-200' : 'bg-[#070D1B] border-[#1E293B]'
              }`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[11px] font-semibold uppercase tracking-wider ${
                    isLush ? 'text-gray-500' : 'text-gray-400'
                  }`}>
                    Your Base Receiving Address
                  </span>
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1 text-[11px] font-bold text-[#0052FF] hover:underline"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-green-500" />
                        <span className="text-green-500">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <div className={`px-3 py-2 rounded-xl font-mono text-xs break-all border select-all ${
                  isLush 
                    ? 'bg-white border-gray-200 text-gray-800' 
                    : 'bg-[#0B132B] border-white/5 text-gray-300'
                }`}>
                  {effectiveAddress}
                </div>
              </div>
            )}

            {/* Recommended Bridge Providers */}
            <div className="space-y-3 pt-1">
              <label className={`block text-xs font-bold uppercase tracking-wider ${
                isLush ? 'text-gray-500' : 'text-gray-400'
              }`}>
                Choose a Bridge Protocol
              </label>

              {/* Relay.link Option */}
              <div className={`p-4 rounded-2xl border transition hover:border-[#0052FF]/60 hover:shadow-lg ${
                isLush ? 'bg-white border-gray-200' : 'bg-[#070D1B] border-[#1E293B]'
              }`}>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#0052FF] flex items-center justify-center text-white font-black text-xs shadow-md">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm flex items-center gap-1.5">
                        Relay.link
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 border border-emerald-500/20">
                          ⚡ Sub-second
                        </span>
                      </h4>
                      <p className={`text-[11px] ${isLush ? 'text-gray-500' : 'text-gray-400'}`}>
                        Instant cross-chain execution with lowest gas overhead
                      </p>
                    </div>
                  </div>
                </div>

                <div className={`text-xs space-y-1 mb-3 ${isLush ? 'text-gray-600' : 'text-gray-400'}`}>
                  <p className="flex items-center gap-1.5">
                    <span className="text-emerald-500 font-bold">✓</span> Supports Arbitrum, Optimism, Polygon, Ethereum, Solana
                  </p>
                  <p className="flex items-center gap-1.5">
                    <span className="text-emerald-500 font-bold">✓</span> Pre-filled with your Base deposit address
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenLink(relayUrl, 'Relay')}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0052FF] hover:bg-[#0045D8] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-[#0052FF]/20 transition active:scale-[0.99]"
                >
                  Bridge via Relay
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Jumper.exchange Option */}
              <div className={`p-4 rounded-2xl border transition hover:border-[#F59E0B]/60 hover:shadow-lg ${
                isLush ? 'bg-white border-gray-200' : 'bg-[#070D1B] border-[#1E293B]'
              }`}>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-400 flex items-center justify-center text-black font-black text-xs shadow-md">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm flex items-center gap-1.5">
                        Jumper Exchange
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 border border-amber-500/20">
                          LI.FI Aggregator
                        </span>
                      </h4>
                      <p className={`text-[11px] ${isLush ? 'text-gray-500' : 'text-gray-400'}`}>
                        Aggregates Across, Stargate, Hop & 30+ DEXs for best rates
                      </p>
                    </div>
                  </div>
                </div>

                <div className={`text-xs space-y-1 mb-3 ${isLush ? 'text-gray-600' : 'text-gray-400'}`}>
                  <p className="flex items-center gap-1.5">
                    <span className="text-amber-500 font-bold">✓</span> Deep liquidity across 20+ chains and any token
                  </p>
                  <p className="flex items-center gap-1.5">
                    <span className="text-amber-500 font-bold">✓</span> Auto-swaps any asset directly to Base USDC or ETH
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenLink(jumperUrl, 'Jumper')}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/20 transition active:scale-[0.99]"
                >
                  Bridge via Jumper
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Safety & Confirmation Note */}
            <div className={`p-3 rounded-xl border flex items-center gap-2.5 text-[11px] ${
              isLush ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-emerald-950/30 border-emerald-800/40 text-emerald-300'
            }`}>
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>
                Once bridged, your Base balance updates automatically in NexPlay for immediate tournament participation.
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
