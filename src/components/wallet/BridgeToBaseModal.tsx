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
  Sparkles,
  Globe,
  Coins
} from 'lucide-react';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';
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
    playSound('coin');
    navigator.clipboard.writeText(effectiveAddress);
    setCopied(true);
    toast.success('Base address copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenLink = (url: string, platform: string) => {
    playSound('button');
    if (typeof window !== 'undefined' && (window as any).Telegram?.WebApp?.openLink) {
      (window as any).Telegram.WebApp.openLink(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleClose = () => {
    playSound('button');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[250] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
        <motion.div
          initial={{ scale: 0.92, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.92, opacity: 0, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
          className={`w-full max-w-lg rounded-3xl border-2 shadow-[0_0_50px_rgba(0,82,255,0.25)] overflow-hidden flex flex-col max-h-[92vh] ${
            isLush 
              ? 'bg-[#0F291E] border-[#22C55E]/60 text-[#F0FDF4]' 
              : 'bg-[#080E1C] border-[#0052FF]/60 text-white'
          }`}
        >
          {/* Cyber Arcade Top Bar */}
          <div className={`px-5 py-4 border-b flex items-center justify-between relative overflow-hidden ${
            isLush 
              ? 'bg-gradient-to-r from-[#143E2B] via-[#0F291E] to-[#143E2B] border-[#22C55E]/30' 
              : 'bg-gradient-to-r from-[#0C1938] via-[#080E1C] to-[#0C1938] border-[#0052FF]/30'
          }`}>
            {/* Ambient Top Glow */}
            <div className={`absolute -top-10 left-1/2 -translate-x-1/2 w-48 h-20 blur-2xl pointer-events-none rounded-full ${
              isLush ? 'bg-[#22C55E]/20' : 'bg-[#00E5FF]/20'
            }`} />

            <div className="flex items-center gap-3 relative z-10">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-base shadow-lg border ${
                isLush 
                  ? 'bg-gradient-to-br from-[#22C55E] to-[#15803D] text-white border-[#86EFAC]/40 shadow-[0_0_15px_rgba(34,197,94,0.4)]' 
                  : 'bg-gradient-to-br from-[#00E5FF] to-[#0052FF] text-black border-[#00E5FF]/50 shadow-[0_0_20px_rgba(0,229,255,0.4)]'
              }`}>
                ⚡
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-extrabold text-sm sm:text-base tracking-wider uppercase font-mono">
                    Bridge to Base L2
                  </h3>
                  <span className={`text-[10px] font-mono font-black uppercase px-2 py-0.5 rounded-full border ${
                    isLush 
                      ? 'bg-[#22C55E]/20 text-[#86EFAC] border-[#22C55E]/40' 
                      : 'bg-[#0052FF]/30 text-[#00E5FF] border-[#00E5FF]/40 shadow-[0_0_10px_rgba(0,229,255,0.2)]'
                  }`}>
                    Fast Portal
                  </span>
                </div>
                <p className={`text-[11px] font-medium ${isLush ? 'text-emerald-300/80' : 'text-blue-200/70'}`}>
                  Deposit assets from Ethereum, Arbitrum, Solana & 20+ chains
                </p>
              </div>
            </div>

            <button
              onClick={handleClose}
              className={`p-2 rounded-xl border transition-all active:scale-90 relative z-10 ${
                isLush 
                  ? 'bg-emerald-950/60 border-emerald-700/50 hover:bg-emerald-800 text-emerald-300' 
                  : 'bg-[#0B152B] border-blue-800/60 hover:bg-blue-900/60 text-blue-300 hover:text-white'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar">
            {/* Context / Reason HUD Pill */}
            {reason && (
              <div className={`p-3 rounded-2xl border flex items-center gap-2.5 text-xs font-mono shadow-inner ${
                isLush 
                  ? 'bg-emerald-950/70 border-emerald-600/40 text-emerald-200' 
                  : 'bg-[#0D1B3E]/80 border-[#0052FF]/40 text-cyan-200 shadow-[0_0_15px_rgba(0,82,255,0.15)]'
              }`}>
                <Sparkles className="w-4 h-4 text-[#00E5FF] shrink-0 animate-pulse" />
                <div className="flex-1">
                  <span className="font-bold uppercase tracking-wide text-white">Action: </span>
                  <span>{reason}</span>
                  {recommendedAmount && (
                    <span className="ml-1 font-bold text-[#00E5FF]">
                      ({recommendedAmount} {recommendedToken})
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Tactile Base Receiving Address Card */}
            {effectiveAddress && (
              <div className={`p-3.5 rounded-2xl border transition-all ${
                isLush 
                  ? 'bg-[#143E2B]/60 border-emerald-600/40' 
                  : 'bg-[#0C152B]/80 border-[#1E2E56] hover:border-[#0052FF]/60 shadow-inner'
              }`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#00E5FF] animate-ping" />
                    <span className={`text-[10px] font-mono font-bold uppercase tracking-wider ${
                      isLush ? 'text-emerald-300' : 'text-blue-300'
                    }`}>
                      Target Base Recipient Address
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-lg border transition-all active:scale-95 ${
                      copied 
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40' 
                        : 'bg-[#0052FF]/20 text-[#00E5FF] border-[#0052FF]/40 hover:bg-[#0052FF]/40 hover:border-[#00E5FF]/60'
                    }`}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>COPIED</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>COPY</span>
                      </>
                    )}
                  </button>
                </div>
                <div className={`px-3 py-2 rounded-xl font-mono text-[11px] sm:text-xs break-all border select-all ${
                  isLush 
                    ? 'bg-emerald-950/80 border-emerald-800 text-emerald-200' 
                    : 'bg-[#070B16] border-[#182647] text-cyan-100 font-semibold'
                }`}>
                  {effectiveAddress}
                </div>
              </div>
            )}

            {/* Arcade Bridge Route Selectors */}
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-between px-0.5">
                <span className={`text-[10px] font-mono font-extrabold uppercase tracking-widest ${
                  isLush ? 'text-emerald-400' : 'text-cyan-400'
                }`}>
                  SELECT BRIDGE ROUTE
                </span>
                <span className="text-[10px] font-mono text-gray-400">
                  Instant Settlement
                </span>
              </div>

              {/* ROUTE 1: Relay.link (Hyper Speed) */}
              <div className={`p-4 rounded-2xl border-2 transition-all hover:scale-[1.01] relative overflow-hidden group ${
                isLush 
                  ? 'bg-gradient-to-b from-[#133D29] to-[#0D2419] border-emerald-500/40 hover:border-emerald-400 hover:shadow-[0_0_20px_rgba(34,197,94,0.3)]' 
                  : 'bg-gradient-to-b from-[#0F1B38] to-[#080E1C] border-[#0052FF]/50 hover:border-[#00E5FF] hover:shadow-[0_0_25px_rgba(0,229,255,0.25)]'
              }`}>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#00E5FF] to-[#0052FF] flex items-center justify-center text-black font-black text-sm shadow-md shadow-[#0052FF]/40 group-hover:rotate-6 transition-transform">
                      <Zap className="w-5 h-5 fill-current" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-extrabold text-sm sm:text-base tracking-wide text-white">
                          Relay.link
                        </h4>
                        <span className="text-[9px] font-mono font-black px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          ⚡ ~15s Speed
                        </span>
                      </div>
                      <p className={`text-[11px] font-medium pt-0.5 ${isLush ? 'text-emerald-200/70' : 'text-blue-200/70'}`}>
                        Cross-chain fast execution with lowest gas overhead
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-[10px] font-mono text-gray-300 mb-3.5 bg-black/30 px-3 py-1.5 rounded-xl border border-white/5">
                  <span className="text-emerald-400 font-black">●</span>
                  <span>Arbitrum, Optimism, Polygon, Solana, Ethereum ➔ Base</span>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenLink(relayUrl, 'Relay')}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#0052FF] to-[#00E5FF] hover:from-[#0047E0] hover:to-[#00D4EC] text-black font-black text-xs uppercase tracking-wider font-mono flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,82,255,0.4)] transition-all active:scale-[0.98]"
                >
                  <span>Launch Bridge (Relay)</span>
                  <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>

              {/* ROUTE 2: Jumper Exchange (Universal Aggregator) */}
              <div className={`p-4 rounded-2xl border-2 transition-all hover:scale-[1.01] relative overflow-hidden group ${
                isLush 
                  ? 'bg-gradient-to-b from-[#1E2E1E] to-[#121E14] border-amber-500/40 hover:border-amber-400 hover:shadow-[0_0_20px_rgba(245,158,11,0.3)]' 
                  : 'bg-gradient-to-b from-[#1C162E] to-[#0B0918] border-purple-500/40 hover:border-amber-400 hover:shadow-[0_0_25px_rgba(245,158,11,0.25)]'
              }`}>
                <div className="flex items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-600 flex items-center justify-center text-black font-black text-sm shadow-md shadow-amber-500/40 group-hover:rotate-6 transition-transform">
                      <Globe className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-extrabold text-sm sm:text-base tracking-wide text-white">
                          Jumper Exchange
                        </h4>
                        <span className="text-[9px] font-mono font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          LI.FI Multi-Chain
                        </span>
                      </div>
                      <p className={`text-[11px] font-medium pt-0.5 ${isLush ? 'text-emerald-200/70' : 'text-purple-200/70'}`}>
                        Auto-swap any multi-chain token directly into Base USDC
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-[10px] font-mono text-gray-300 mb-3.5 bg-black/30 px-3 py-1.5 rounded-xl border border-white/5">
                  <span className="text-amber-400 font-black">●</span>
                  <span>Deep Liquidity • 20+ Chains • Any Asset Swap</span>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenLink(jumperUrl, 'Jumper')}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 text-black font-black text-xs uppercase tracking-wider font-mono flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(245,158,11,0.4)] transition-all active:scale-[0.98]"
                >
                  <span>Launch Bridge (Jumper)</span>
                  <ArrowUpRight className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>

            {/* Arcade HUD Bottom Security Badge */}
            <div className={`p-3 rounded-2xl border flex items-center gap-2.5 text-[11px] font-medium ${
              isLush 
                ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-300' 
                : 'bg-[#0C152B]/60 border-[#1E2E56] text-blue-200/80'
            }`}>
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Funds land directly in your connected Base wallet address. Balance updates automatically in NexPlay.
              </span>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
