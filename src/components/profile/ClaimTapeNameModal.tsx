import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, Check, ArrowRight, ShieldCheck, Tag, AlertCircle } from 'lucide-react';
import { useAccount, useSendTransaction, useNetwork, useSwitchNetwork, usePublicClient } from 'wagmi';
import { useWallets, usePrivy } from '@privy-io/react-auth';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import {
  TAPE_NAME_RESOLVER_ADDRESS,
  cleanTapeName,
  isValidTapeName,
  encodeRegisterTapeName,
  resolveTapeName,
} from '@/lib/tapeResolver';
import { switchOrAddChain } from '@/lib/okxWallet';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (registeredName: string) => void;
}

export default function ClaimTapeNameModal({ isOpen, onClose, onSuccess }: Props) {
  const { address } = useAccount();
  const { chain } = useNetwork();
  const { switchNetworkAsync } = useSwitchNetwork();
  const { sendTransactionAsync } = useSendTransaction();
  const { wallets } = useWallets();
  const { user: privyUser } = usePrivy();
  const publicClient = usePublicClient({ chainId: 1952 });
  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

  const [inputName, setInputName] = useState('');
  const [isChecking, setIsChecking] = useState(false);
  const [isAvailable, setIsAvailable] = useState<boolean | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const clean = cleanTapeName(inputName);
  const isValidFormat = isValidTapeName(clean);

  const handleCheckAvailability = async () => {
    if (!isValidFormat) return;
    setIsChecking(true);
    setIsAvailable(null);

    try {
      const existingOwner = await resolveTapeName(clean, publicClient);
      if (existingOwner && existingOwner !== '0x0000000000000000000000000000000000000000') {
        setIsAvailable(false);
      } else {
        setIsAvailable(true);
      }
    } catch (e) {
      setIsAvailable(true);
    } finally {
      setIsChecking(false);
    }
  };

  const handleRegister = async () => {
    if (!isValidFormat || !effectiveAddress) return;

    const privyEmbedded = wallets.find(
      (w) => w.walletClientType === 'privy' && w.address?.toLowerCase() === effectiveAddress.toLowerCase()
    ) || wallets.find((w) => w.address?.toLowerCase() === effectiveAddress.toLowerCase());

    if (!privyEmbedded && !sendTransactionAsync) {
      toast.error('Wallet transaction provider not ready');
      return;
    }

    setIsSubmitting(true);
    playSound('button');

    try {
      // 1. Ensure user is on OKX X Layer Testnet (Chain ID 1952)
      const targetChainId = 1952;
      const txData = encodeRegisterTapeName(clean);
      let hash: string | undefined;

      if (privyEmbedded) {
        toast.loading('Switching wallet to OKX X Layer Testnet...', { id: 'tape-reg' });
        await privyEmbedded.switchChain(targetChainId);
        toast.loading(`Registering ${clean}.tape on OKX X Layer...`, { id: 'tape-reg' });
        const provider = await privyEmbedded.getEthereumProvider();
        hash = await provider.request({
          method: 'eth_sendTransaction',
          params: [
            {
              from: privyEmbedded.address,
              to: TAPE_NAME_RESOLVER_ADDRESS,
              data: txData,
              chainId: '0x7a0', // 1952 (OKX X Layer Testnet)
            },
          ],
        });
      } else {
        if (chain?.id !== targetChainId) {
          toast.loading('Switching to OKX X Layer Testnet...', { id: 'tape-reg' });
          try {
            const switched = await switchOrAddChain(targetChainId);
            if (!switched && switchNetworkAsync) {
              await switchNetworkAsync(targetChainId);
            }
          } catch (switchErr: any) {
            console.warn('[Network Switch/Add Error]:', switchErr);
            toast.error(switchErr?.message || 'Please approve switching to OKX X Layer Testnet in your wallet', { id: 'tape-reg' });
            setIsSubmitting(false);
            return;
          }
        }

        toast.loading(`Registering ${clean}.tape on OKX X Layer...`, { id: 'tape-reg' });
        const tx = await sendTransactionAsync({
          to: TAPE_NAME_RESOLVER_ADDRESS,
          data: txData,
          chainId: targetChainId,
        } as any);
        hash = typeof tx === 'string' ? tx : (tx as any)?.hash;
      }

      if (hash && publicClient) {
        await publicClient.waitForTransactionReceipt({
          hash: hash as `0x${string}`,
          pollingInterval: 2000,
          timeout: 45000,
        });
      }

      // Record in local MongoDB cache for immediate cross-device resolution
      try {
        await fetch('/api/tape/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: clean, owner: effectiveAddress, txHash: hash }),
        });
      } catch (dbErr) {
        console.warn('Database sync notice:', dbErr);
      }

      playSound('win');
      toast.success(`${clean}.tape registered successfully!`, { id: 'tape-reg' });
      if (onSuccess) onSuccess(`${clean}.tape`);
      onClose();
    } catch (err: any) {
      console.error('[Register Tape Name] Error:', err);
      toast.error(err?.shortMessage || err?.message || 'Registration failed', { id: 'tape-reg' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !mounted) return null;

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-4 overflow-y-auto select-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="relative w-full max-w-md my-auto max-h-[calc(100vh-2rem)] overflow-y-auto rounded-3xl bg-white/95 dark:bg-[#0E1424]/95 border-2 border-[#86EFAC] dark:border-[#1E293B] p-5 sm:p-6 text-[#0F172A] dark:text-white shadow-[0_20px_50px_rgba(22,163,74,0.18)] space-y-4 sm:space-y-5 backdrop-blur-xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#86EFAC]/40 dark:border-white/10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#DCFCE7] dark:bg-emerald-500/15 border border-[#86EFAC] dark:border-emerald-500/30 flex items-center justify-center shadow-sm">
                <Tag className="w-5 h-5 text-[#16A34A] dark:text-[#4ADE80]" />
              </div>
              <div>
                <h3 className="font-game text-base uppercase tracking-tight text-[#064E3B] dark:text-white">
                  Claim .tape Handle
                </h3>
                <p className="text-[11px] font-bold text-[#15803D] dark:text-[#A0AEC0]">
                  TapeOut Protocol on OKX X Layer
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 flex items-center justify-center text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Form */}
          <div className="space-y-4">
            <div>
              <label className="text-xs font-black uppercase text-[#15803D] dark:text-gray-300 block mb-1.5 tracking-wider">
                Choose .tape Username
              </label>
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={inputName}
                  onChange={(e) => {
                    setInputName(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                    setIsAvailable(null);
                  }}
                  onBlur={handleCheckAvailability}
                  placeholder="e.g. champion"
                  maxLength={24}
                  className="w-full py-3 pl-4 pr-16 rounded-2xl bg-[#F0FDF4] dark:bg-black/50 border-2 border-[#86EFAC] dark:border-white/10 text-[#0F172A] dark:text-white font-mono text-sm font-bold focus:outline-none focus:border-[#22C55E] dark:focus:border-emerald-500 transition-colors shadow-inner"
                />
                <span className="absolute right-4 font-mono text-xs font-black text-[#16A34A] dark:text-emerald-400 bg-[#DCFCE7] dark:bg-white/10 px-2 py-0.5 rounded-md">
                  .tape
                </span>
              </div>
              <p className="text-[10px] text-gray-500 dark:text-gray-400 mt-1.5 font-medium">
                3 to 24 characters (lowercase letters, numbers, hyphens).
              </p>
            </div>

            {/* Availability Check Result */}
            {isValidFormat && (
              <div className="flex items-center justify-between p-3 rounded-2xl bg-[#F0FDF4] dark:bg-black/30 border border-[#86EFAC] dark:border-white/10 text-xs font-mono">
                <span className="font-bold text-[#064E3B] dark:text-gray-200">{clean}.tape</span>
                {isChecking ? (
                  <span className="text-[#16A34A] dark:text-emerald-400 font-bold animate-pulse">Checking...</span>
                ) : isAvailable === true ? (
                  <span className="text-[#16A34A] dark:text-emerald-400 font-bold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" /> Available to Claim
                  </span>
                ) : isAvailable === false ? (
                  <span className="text-red-500 font-bold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Already Claimed
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleCheckAvailability}
                    className="text-[#16A34A] dark:text-emerald-400 font-bold underline hover:opacity-80"
                  >
                    Check Availability
                  </button>
                )}
              </div>
            )}

            {/* Network & Gas Details */}
            <div className="p-3.5 rounded-2xl bg-[#DCFCE7]/60 dark:bg-emerald-950/20 border border-[#86EFAC] dark:border-emerald-500/20 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[#15803D] dark:text-gray-400 font-bold">Network</span>
                <span className="text-[#064E3B] dark:text-emerald-300 font-mono font-bold">OKX X Layer Testnet (1952)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#15803D] dark:text-gray-400 font-bold">Registration</span>
                <span className="text-[#16A34A] dark:text-white font-mono font-black">Free (Gas Only)</span>
              </div>
            </div>

            {/* Submit Action */}
            <button
              type="button"
              onClick={handleRegister}
              disabled={!isValidFormat || isSubmitting || isAvailable === false || !address}
              className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#16A34A] to-[#22C55E] hover:from-[#15803D] hover:to-[#16A34A] text-white font-game text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_4px_16px_rgba(34,197,94,0.35)] hover:scale-[1.02] active:scale-98 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              <span>{isSubmitting ? 'Registering on OKX X Layer...' : `Claim ${clean ? clean + '.tape' : 'Handle'}`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
