import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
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
    ? `https://jumper.exchange/?toChain=8453&toToken=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`
    : `https://jumper.exchange/?toChain=8453`;

  const handleCopy = () => {
    if (!effectiveAddress) return;
    playSound('coin');
    navigator.clipboard.writeText(effectiveAddress);
    setCopied(true);
    toast.success('Address copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenLink = (url: string) => {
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
      <div className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm select-none">
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          className={`w-full max-w-md rounded-[32px] p-6 relative border-4 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
            isLush 
              ? 'bg-gradient-to-b from-white via-[#F0FDF4] to-[#DCFCE7] border-[#22C55E] text-[#0F172A]' 
              : 'bg-gradient-to-b from-[#182848] via-[#0E1A33] to-[#080E1C] border-[#2F69FF] text-white'
          }`}
        >
          {/* Close Button with Cartoon Sprite */}
          <button
            onClick={handleClose}
            className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 active:scale-90 transition-transform z-20"
          >
            <img 
              src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/blue/close.png"} 
              alt="Close" 
              className="w-full h-full object-contain filter drop-shadow" 
            />
          </button>

          {/* Title Header */}
          <div className="text-center mb-4 pt-1">
            <h2 className={`text-2xl font-game uppercase tracking-wide ${
              isLush ? 'text-[#15803D]' : 'text-white'
            }`}>
              BRIDGE TO BASE
            </h2>
            <p className={`text-xs font-medium mt-1 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
              Transfer tokens from any chain to your Base wallet
            </p>
          </div>

          <div className="space-y-3.5 overflow-y-auto pr-0.5 max-h-[62vh]">
            {/* Action Context Banner */}
            {reason && (
              <div className={`flex items-center gap-3 p-3 rounded-2xl border ${
                isLush 
                  ? 'bg-white border-[#BBF7D0] text-[#166534]' 
                  : 'bg-[#0E1626] border-[#1E293B] text-blue-200'
              }`}>
                <img 
                  src={isLush ? "/assets/cartoon_ui/green/info.png" : "/assets/cartoon_ui/blue/info.png"} 
                  alt="Info" 
                  className="w-6 h-6 object-contain shrink-0" 
                />
                <div className="text-xs font-medium">
                  <span className="font-bold">{reason}</span>
                  {recommendedAmount && (
                    <span className="font-game ml-1 text-[#15803D]">
                      ({recommendedAmount} {recommendedToken})
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Base Receiving Address Card */}
            {effectiveAddress && (
              <div className={`p-3.5 rounded-2xl border ${
                isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626] border-[#1E293B]'
              }`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-[11px] font-game uppercase tracking-wider ${
                    isLush ? 'text-[#166534]' : 'text-[#94A3B8]'
                  }`}>
                    Your Base Address
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`flex items-center gap-1 text-xs font-game px-2.5 py-1 rounded-xl border transition-all active:scale-95 ${
                      copied 
                        ? 'bg-[#22C55E] text-white border-[#15803D]' 
                        : isLush 
                          ? 'bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0] hover:bg-[#DCFCE7]' 
                          : 'bg-[#1E293B] text-white border-white/10 hover:bg-[#334155]'
                    }`}
                  >
                    {copied ? (
                      <>
                        <img src="/assets/cartoon_ui/green/check.png" alt="Copied" className="w-3.5 h-3.5 object-contain" />
                        <span>COPIED</span>
                      </>
                    ) : (
                      <span>COPY</span>
                    )}
                  </button>
                </div>
                <div className={`px-3 py-2 rounded-xl font-mono text-xs break-all border select-all ${
                  isLush 
                    ? 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A]' 
                    : 'bg-[#080E1C] border-[#1E293B] text-gray-200'
                }`}>
                  {effectiveAddress}
                </div>
              </div>
            )}

            {/* Provider 1: Relay.link */}
            <div className={`p-4 rounded-2xl border-2 transition-all ${
              isLush 
                ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E]' 
                : 'bg-[#0E1626] border-[#1E293B] hover:border-[#2F69FF]'
            }`}>
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  isLush ? 'bg-[#F0FDF4] border border-[#BBF7D0]' : 'bg-[#1E293B]'
                }`}>
                  <img 
                    src={isLush ? "/assets/cartoon_ui/green/refresh.png" : "/assets/cartoon_ui/blue/refresh.png"} 
                    alt="Relay" 
                    className="w-6 h-6 object-contain" 
                  />
                </div>
                <div>
                  <h4 className={`font-game text-sm uppercase tracking-wide ${
                    isLush ? 'text-[#0F172A]' : 'text-white'
                  }`}>
                    Relay Bridge
                  </h4>
                  <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    Fast cross-chain bridge with direct deposit to Base
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleOpenLink(relayUrl)}
                className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-b from-[#4ADE80] to-[#15803D] border-b-4 border-[#166534] hover:brightness-105 active:border-b-0 active:translate-y-1 text-white font-game text-xs uppercase tracking-wide shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>OPEN RELAY</span>
                <img 
                  src={isLush ? "/assets/cartoon_ui/green/forward.png" : "/assets/cartoon_ui/blue/forward.png"} 
                  alt="Go" 
                  className="w-4 h-4 object-contain" 
                />
              </button>
            </div>

            {/* Provider 2: Jumper Exchange */}
            <div className={`p-4 rounded-2xl border-2 transition-all ${
              isLush 
                ? 'bg-white border-[#BBF7D0] hover:border-[#F59E0B]' 
                : 'bg-[#0E1626] border-[#1E293B] hover:border-[#F59E0B]'
            }`}>
              <div className="flex items-center gap-3 mb-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  isLush ? 'bg-[#FFFBEB] border border-[#FDE68A]' : 'bg-[#1E293B]'
                }`}>
                  <img 
                    src="/assets/cartoon_ui/yellow/play.png" 
                    alt="Jumper" 
                    className="w-6 h-6 object-contain" 
                  />
                </div>
                <div>
                  <h4 className={`font-game text-sm uppercase tracking-wide ${
                    isLush ? 'text-[#0F172A]' : 'text-white'
                  }`}>
                    Jumper Exchange
                  </h4>
                  <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    Swap any multi-chain token directly into Base USDC
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleOpenLink(jumperUrl)}
                className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-b from-[#FCD34D] to-[#D97706] border-b-4 border-[#B45309] hover:brightness-105 active:border-b-0 active:translate-y-1 text-white font-game text-xs uppercase tracking-wide shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>OPEN JUMPER</span>
                <img 
                  src="/assets/cartoon_ui/yellow/forward.png" 
                  alt="Go" 
                  className="w-4 h-4 object-contain" 
                />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
