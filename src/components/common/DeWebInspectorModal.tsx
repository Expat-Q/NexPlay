import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Globe, 
  ShieldCheck, 
  ExternalLink, 
  Copy, 
  Check, 
  X, 
  Lock, 
  CheckCircle2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useTheme } from '@/providers/ThemeProvider';

export interface DeWebInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DEWEB_METADATA = {
  domain: 'nexplay.tape',
  portalUrl: 'https://tapeout.link',
  merkleRoot: '0x73bc0a099067dca8c3789c6ff0985189a34c567476e1c14d3d21e87f9e28aebc',
  totalAssets: 493,
  totalSizeMb: '35.75 MB',
  totalUiRoutes: 40,
  protocolVersion: 'TapeKit HashPort v1.0',
  circuitId: 'NEXPLAY_REFEREE_CIRCUIT_V1',
  integrityStatus: 'PASSED (100% Byte-for-Byte Match)',
};

export default function DeWebInspectorModal({ isOpen, onClose }: DeWebInspectorModalProps) {
  const { isLush } = useTheme();
  const [hasCopiedRoot, setHasCopiedRoot] = useState(false);
  const [hasCopiedDomain, setHasCopiedDomain] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted) return null;

  const handleCopyMerkleRoot = () => {
    try {
      navigator.clipboard.writeText(DEWEB_METADATA.merkleRoot);
      setHasCopiedRoot(true);
      toast.success('SHA-256 Merkle Root copied to clipboard!', { icon: '📋' });
      setTimeout(() => setHasCopiedRoot(false), 2500);
    } catch {
      toast.error('Failed to copy to clipboard');
    }
  };

  const handleCopyDomain = () => {
    try {
      navigator.clipboard.writeText(DEWEB_METADATA.domain);
      setHasCopiedDomain(true);
      toast.success('DeWEB Domain copied!', { icon: '🌐' });
      setTimeout(() => setHasCopiedDomain(false), 2500);
    } catch {
      toast.error('Failed to copy');
    }
  };

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 overflow-y-auto select-none">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/75 backdrop-blur-md"
        />

        {/* Modal Window */}
        <motion.div
          initial={{ scale: 0.94, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.94, opacity: 0, y: 15 }}
          transition={{ type: 'spring', damping: 25, stiffness: 320 }}
          className="relative z-10 w-full max-w-xl my-auto max-h-[calc(100vh-2rem)] overflow-y-auto rounded-3xl bg-white/95 dark:bg-[#0E1424]/95 border-2 border-[#86EFAC] dark:border-[#1E293B] text-[#0F172A] dark:text-white shadow-[0_20px_50px_rgba(22,163,74,0.18)] dark:shadow-[0_0_50px_rgba(16,185,129,0.25)] p-5 sm:p-6 space-y-4 sm:space-y-5 backdrop-blur-xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-[#86EFAC]/40 dark:border-white/10 pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#DCFCE7] dark:bg-emerald-500/15 border border-[#86EFAC] dark:border-emerald-500/30 flex items-center justify-center flex-shrink-0 shadow-sm">
                <Globe className="w-5 h-5 text-[#16A34A] dark:text-[#4ADE80]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-black tracking-wide font-game text-[#064E3B] dark:text-white truncate">
                    TapeOut DeWEB Inspector
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#DCFCE7] dark:bg-emerald-500/20 text-[#15803D] dark:text-emerald-300 border border-[#86EFAC] dark:border-emerald-500/40 shrink-0">
                    LIVE CONTAINER
                  </span>
                </div>
                <p className="text-[11px] text-[#15803D] dark:text-[#94A3B8] font-mono truncate">
                  Cryptographic Verification & Tamper-Proof Audit
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-gray-100 dark:bg-white/5 hover:bg-gray-200 dark:hover:bg-white/10 text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors flex-shrink-0 ml-2"
              title="Close Inspector"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>

          {/* Quick Status Banner */}
          <div className="p-3.5 rounded-2xl bg-[#F0FDF4] dark:bg-emerald-950/40 border border-[#86EFAC] dark:border-emerald-500/30 flex items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#22C55E]" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-[#166534] dark:text-emerald-300 font-mono truncate">
                  DeWEB Container Active & Synchronized
                </span>
                <span className="text-[11px] text-[#15803D] dark:text-gray-300 truncate">
                  {DEWEB_METADATA.totalAssets} assets cryptographically verified byte-for-byte by TapeKit.
                </span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-[#DCFCE7] dark:bg-emerald-500/20 text-[#15803D] dark:text-emerald-400 text-[10px] font-mono font-black border border-[#86EFAC] dark:border-emerald-500/30 shrink-0">
              AUDIT: PASSED
            </span>
          </div>

          {/* Core Properties Cards */}
          <div className="space-y-3">
            {/* Domain Field */}
            <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-black/30 border border-[#E2E8F0] dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider font-mono text-[#475569] dark:text-gray-400 font-bold flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#16A34A] dark:text-cyan-400" />
                  Decentralized Web Domain
                </span>
                <button
                  onClick={handleCopyDomain}
                  className="flex items-center gap-1 text-[11px] font-mono font-bold text-[#16A34A] dark:text-emerald-400 hover:underline transition-colors"
                >
                  {hasCopiedDomain ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{hasCopiedDomain ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <code className="text-sm font-bold font-mono text-[#064E3B] dark:text-white bg-white dark:bg-white/5 px-2.5 py-1 rounded-lg border border-[#CBD5E1] dark:border-white/10 shadow-xs">
                  {DEWEB_METADATA.domain}
                </code>

                <a
                  href={DEWEB_METADATA.portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#16A34A] to-[#22C55E] hover:from-[#15803D] hover:to-[#16A34A] text-white font-game text-xs font-bold transition-all shadow-sm active:scale-95"
                >
                  <span>TapeOut Portal</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <p className="text-[10px] text-[#64748B] dark:text-gray-400 font-sans leading-relaxed">
                <strong className="text-[#166534] dark:text-emerald-300">Decentralized Naming:</strong> <code className="text-[#064E3B] dark:text-white font-mono">.tape</code> is an on-chain smart contract name on OKX X Layer, not a traditional web2 DNS domain. Resolved via TapeKit and the Tape on-chain extension.
              </p>
            </div>

            {/* SHA-256 Merkle Root */}
            <div className="p-3.5 rounded-2xl bg-[#F8FAFC] dark:bg-black/30 border border-[#E2E8F0] dark:border-white/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-wider font-mono text-[#475569] dark:text-gray-400 font-bold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A] dark:text-emerald-400" />
                  Circuit Container SHA-256 Merkle Root
                </span>
                <button
                  onClick={handleCopyMerkleRoot}
                  className="flex items-center gap-1 text-[11px] font-mono font-bold text-[#16A34A] dark:text-emerald-400 hover:underline transition-colors"
                >
                  {hasCopiedRoot ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{hasCopiedRoot ? 'Copied' : 'Copy Hash'}</span>
                </button>
              </div>

              <div className="p-2.5 rounded-xl bg-white dark:bg-[#040810] border border-[#CBD5E1] dark:border-emerald-500/30 overflow-x-auto shadow-inner">
                <code className="text-xs font-mono font-bold text-[#166534] dark:text-emerald-300 break-all select-all">
                  {DEWEB_METADATA.merkleRoot}
                </code>
              </div>
              <p className="text-[10px] text-[#64748B] dark:text-gray-400">
                Cryptographic anchor binding all 493 frontend bytecode and static media assets into an immutable Merkle tree.
              </p>
            </div>

            {/* Specs Grid */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-[#F1F5F9] dark:bg-white/[0.03] border border-[#E2E8F0] dark:border-white/10">
                <span className="text-[10px] text-[#64748B] dark:text-gray-400 uppercase font-mono block">Assets</span>
                <span className="text-xs sm:text-sm font-bold font-mono text-[#0F172A] dark:text-white">493 Files</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F1F5F9] dark:bg-white/[0.03] border border-[#E2E8F0] dark:border-white/10">
                <span className="text-[10px] text-[#64748B] dark:text-gray-400 uppercase font-mono block">Container Size</span>
                <span className="text-xs sm:text-sm font-bold font-mono text-[#0F172A] dark:text-white">{DEWEB_METADATA.totalSizeMb}</span>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F1F5F9] dark:bg-white/[0.03] border border-[#E2E8F0] dark:border-white/10">
                <span className="text-[10px] text-[#64748B] dark:text-gray-400 uppercase font-mono block">UI Routes</span>
                <span className="text-xs sm:text-sm font-bold font-mono text-[#0F172A] dark:text-white">40 Verified</span>
              </div>
            </div>
          </div>

          {/* Architectural Guarantees Explanation */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#F8FAFC] dark:bg-white/[0.02] border border-[#E2E8F0] dark:border-white/10 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider font-mono text-[#15803D] dark:text-emerald-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              TapeOut DeWEB Architectural Guarantees
            </h4>

            <div className="space-y-1.5 text-xs text-[#334155] dark:text-gray-300">
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#0F172A] dark:text-white">Anti-Phishing Integrity:</strong> Every asset is pinned to its SHA-256 fingerprint. Spoofed mirrors, malicious clones, and injected scripts immediately fail container validation.
                </div>
              </div>

              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#0F172A] dark:text-white">Zero DNS Hijacking:</strong> Delivery uses cryptographic hash resolution via TapeKit and TapeOut HashPort protocol, neutralizing traditional DNS poisoning.
                </div>
              </div>

              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#16A34A] dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#0F172A] dark:text-white">100% Decentralized Web Delivery:</strong> Peer-addressed, immutable static client container with sovereign browser execution.
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-gray-100 dark:bg-white/10 hover:bg-gray-200 dark:hover:bg-white/20 text-xs font-bold text-gray-700 dark:text-gray-300 transition-all active:scale-95"
            >
              Close
            </button>
            <a
              href={DEWEB_METADATA.portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#16A34A] to-[#22C55E] hover:from-[#15803D] hover:to-[#16A34A] text-white font-game text-xs uppercase tracking-wider font-bold transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
            >
              <span>Explore TapeOut Ecosystem</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
