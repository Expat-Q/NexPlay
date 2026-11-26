import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { createPortal } from 'react-dom';
import { 
  Cpu, 
  ShieldCheck, 
  Zap, 
  ExternalLink, 
  Copy, 
  Check, 
  X, 
  Binary, 
  Lock, 
  CheckCircle2,
  Award,
  Terminal,
  Activity
} from 'lucide-react';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';

export const TAPEOUT_CIRCUIT_CONFIG = {
  circuitId: 'NEXPLAY_REFEREE_CIRCUIT_V1',
  circuitName: 'TapeOut Digital Logic Referee Engine',
  verifierAddress: '0x4A591bD5f4bf04f68B84475189Efe4753aC67962',
  escrowAddress: '0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3',
  relicAddress: '0xbf70Ef596048Cab9d51dC8AF0501E304fFD973D4',
  targetNetwork: 'OKX X Layer (zkEVM)',
  explorerBaseUrl: 'https://www.okx.com/web3/explorer/xlayer-test',
  primitiveBasis: 'Universal NAND Logic Gates & SR Latches',
};

export interface TapeOutCircuitSealProps {
  circuitId?: string;
  tournamentId?: string | string[];
  matchId?: string | string[];
  variant?: 'pill' | 'badge' | 'full' | 'compact' | 'podium';
  className?: string;
  terminalHash?: string;
}

export default function TapeOutCircuitSeal({
  circuitId = TAPEOUT_CIRCUIT_CONFIG.circuitId,
  tournamentId,
  matchId,
  variant = 'badge',
  className = '',
  terminalHash,
}: TapeOutCircuitSealProps) {
  const { isLush } = useTheme();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const cleanTournamentId = typeof tournamentId === 'string' ? tournamentId : Array.isArray(tournamentId) ? tournamentId[0] : undefined;
  const cleanMatchId = typeof matchId === 'string' ? matchId : Array.isArray(matchId) ? matchId[0] : undefined;

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      playSound('button');
    } catch {}
    setIsDrawerOpen(true);
  };

  return (
    <>
      {/* 1. COMPACT PILL VARIANT */}
      {variant === 'compact' && (
        <button
          onClick={handleClick}
          type="button"
          title="Certified by TapeOut Digital Logic Circuit (NEXPLAY_REFEREE_CIRCUIT_V1)"
          className={`group inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-mono font-bold transition-all shadow-sm active:scale-95 cursor-pointer ${
            isLush
              ? 'bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-300 text-emerald-800'
              : 'bg-[#0A1020]/90 hover:bg-[#0E172A] border border-cyan-500/40 text-cyan-300'
          } ${className}`}
        >
          <Cpu className={`w-3 h-3 group-hover:rotate-12 transition-transform ${isLush ? 'text-emerald-600' : 'text-cyan-400'}`} />
          <span>TapeOut Circuit Verified</span>
          <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${isLush ? 'bg-emerald-500' : 'bg-cyan-400'}`} />
        </button>
      )}

      {/* 2. STANDARD PILL VARIANT */}
      {variant === 'pill' && (
        <button
          onClick={handleClick}
          type="button"
          title="Certified by TapeOut Digital Logic Circuit"
          className={`group inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-mono font-bold transition-all active:scale-95 cursor-pointer ${
            isLush
              ? 'bg-white hover:bg-emerald-50/70 border-2 border-emerald-300 text-emerald-900 shadow-[0_2px_10px_rgba(16,185,129,0.15)]'
              : 'bg-gradient-to-r from-[#070F1E] via-[#0B1528] to-[#0A1222] border-2 border-cyan-400/40 text-cyan-300 hover:text-white shadow-[0_0_16px_rgba(6,182,212,0.2)]'
          } ${className}`}
        >
          <div className={`w-5 h-5 rounded-lg flex items-center justify-center ${isLush ? 'bg-emerald-100 border border-emerald-300' : 'bg-cyan-500/20 border border-cyan-400/40'}`}>
            <Cpu className={`w-3 h-3 group-hover:scale-110 transition-transform ${isLush ? 'text-emerald-700' : 'text-cyan-300'}`} />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-black tracking-tight">Certified by TapeOut Digital Logic Circuit</span>
            <span className={`text-[9px] px-1.5 py-0.2 rounded border font-mono ${
              isLush ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-cyan-950/80 text-cyan-400 border border-cyan-500/30'
            }`}>
              {circuitId}
            </span>
          </div>
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
        </button>
      )}

      {/* 3. ESPORTS BADGE VARIANT (Default) */}
      {variant === 'badge' && (
        <div
          onClick={handleClick}
          role="button"
          tabIndex={0}
          title="Click to inspect TapeOut Circuit Proof & On-Chain Netlist Verification"
          className={`group relative overflow-hidden rounded-2xl border p-3 sm:p-3.5 transition-all duration-300 cursor-pointer select-none active:scale-[0.99] shadow-sm ${
            isLush
              ? 'bg-white hover:bg-emerald-50/50 border-emerald-300/80 hover:border-emerald-400'
              : 'bg-[#080E1A]/95 hover:bg-[#0B1528] border-cyan-500/30 hover:border-cyan-400/60 shadow-[0_0_20px_rgba(6,182,212,0.12)]'
          } ${className}`}
        >
          {/* Subtle Circuit Trace Overlay Accent */}
          <div className={`absolute top-0 right-0 -mr-6 -mt-6 w-24 h-24 rounded-full blur-xl transition-all pointer-events-none ${
            isLush ? 'bg-emerald-400/15 group-hover:bg-emerald-400/25' : 'bg-cyan-500/10 group-hover:bg-cyan-500/20'
          }`} />

          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-xl p-0.5 shadow-sm flex-shrink-0 group-hover:scale-105 transition-transform ${
                isLush
                  ? 'bg-gradient-to-tr from-emerald-500 via-teal-400 to-lime-300'
                  : 'bg-gradient-to-tr from-cyan-600 via-teal-500 to-emerald-400'
              }`}>
                <div className={`w-full h-full rounded-[9px] flex items-center justify-center ${
                  isLush ? 'bg-white' : 'bg-[#070D18]'
                }`}>
                  <Cpu className={`w-4 h-4 sm:w-5 sm:h-5 group-hover:rotate-12 transition-transform ${
                    isLush ? 'text-emerald-700' : 'text-cyan-300'
                  }`} />
                </div>
                <div className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border-2 animate-pulse ${
                  isLush ? 'bg-emerald-500 border-white' : 'bg-emerald-400 border-[#070D18]'
                }`} />
              </div>

              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`text-xs sm:text-sm font-bold tracking-tight truncate ${
                    isLush ? 'text-gray-900 group-hover:text-emerald-700' : 'text-white group-hover:text-cyan-200'
                  }`}>
                    TapeOut Circuit Verified
                  </span>
                  <span className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold border ${
                    isLush 
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                      : 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30'
                  }`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    VERIFIED
                  </span>
                </div>
                <div className={`flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono truncate ${
                  isLush ? 'text-gray-600' : 'text-gray-400'
                }`}>
                  <span className={`font-semibold ${isLush ? 'text-emerald-700' : 'text-cyan-400'}`}>{circuitId}</span>
                  <span className="opacity-40">•</span>
                  <span>OKX X Layer zkEVM</span>
                </div>
              </div>
            </div>

            <div className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold transition-all flex-shrink-0 border shadow-sm ${
              isLush 
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800 group-hover:bg-emerald-100' 
                : 'bg-white/5 border-white/10 text-cyan-300 group-hover:text-white group-hover:bg-cyan-500/20'
            }`}>
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Inspect Proof</span>
              <span className="sm:hidden text-[11px]">Proof ↗</span>
            </div>
          </div>
        </div>
      )}

      {/* 4. PODIUM GOLD/CYAN CHAMPION VARIANT */}
      {variant === 'podium' && (
        <div
          onClick={handleClick}
          role="button"
          tabIndex={0}
          title="TapeOut Circuit Referee Match Certificate"
          className={`group relative overflow-hidden rounded-2xl border p-3 sm:p-4 transition-all duration-300 cursor-pointer select-none active:scale-[0.99] shadow-sm ${
            isLush
              ? 'bg-white hover:bg-emerald-50/50 border-emerald-300/80 hover:border-emerald-400'
              : 'bg-[#080E1A]/95 hover:bg-[#0B1528] border-cyan-500/30 hover:border-cyan-400/60 shadow-[0_0_20px_rgba(6,182,212,0.15)]'
          } ${className}`}
        >
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className={`relative w-8 h-8 sm:w-10 sm:h-10 rounded-xl p-0.5 shadow-sm flex-shrink-0 group-hover:scale-105 transition-transform ${
                isLush
                  ? 'bg-gradient-to-tr from-emerald-500 via-teal-400 to-lime-300'
                  : 'bg-gradient-to-tr from-amber-400 via-amber-200 to-cyan-400'
              }`}>
                <div className={`w-full h-full rounded-[9px] flex items-center justify-center ${
                  isLush ? 'bg-white' : 'bg-[#080E1A]'
                }`}>
                  <Award className={`w-4 h-4 sm:w-5 sm:h-5 ${
                    isLush ? 'text-emerald-700' : 'text-amber-300'
                  }`} />
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white dark:border-[#080E1A] animate-pulse" />
              </div>

              <div className="flex flex-col min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`text-xs sm:text-sm font-bold tracking-tight truncate ${
                    isLush ? 'text-gray-900 group-hover:text-emerald-700' : 'text-white group-hover:text-amber-200'
                  }`}>
                    TapeOut Circuit Verified
                  </span>
                  <span className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold border ${
                    isLush 
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  }`}>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    VERIFIED
                  </span>
                </div>
                <p className={`text-[10px] sm:text-[11px] font-mono truncate ${
                  isLush ? 'text-gray-600' : 'text-gray-400'
                }`}>
                  <span className={`font-semibold ${isLush ? 'text-emerald-700' : 'text-cyan-400'}`}>{circuitId}</span>
                  <span className="opacity-40 mx-1">•</span>
                  <span>OKX X Layer zkEVM</span>
                </p>
              </div>
            </div>

            <div className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold transition-all flex-shrink-0 border shadow-sm ${
              isLush
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800 group-hover:bg-emerald-100'
                : 'bg-amber-500/10 border-amber-400/30 text-amber-300 group-hover:bg-amber-500/20'
            }`}>
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span className="hidden sm:inline">Inspect Certificate</span>
              <span className="sm:hidden text-[11px]">Proof ↗</span>
            </div>
          </div>
        </div>
      )}

      {/* 5. FULL EMBED VARIANT */}
      {variant === 'full' && (
        <div
          onClick={handleClick}
          role="button"
          tabIndex={0}
          className={`group rounded-2xl bg-[#070D18] border-2 border-cyan-500/40 hover:border-cyan-400 p-4 space-y-3 cursor-pointer shadow-lg transition-all ${className}`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-game font-black uppercase text-white">
                Certified by TapeOut Digital Logic Circuit
              </span>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              LATCH: ACTIVE
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-black/40 border border-white/10 font-mono text-xs flex items-center justify-between">
            <span className="text-gray-400">Circuit ID:</span>
            <span className="text-cyan-300 font-bold">{circuitId}</span>
          </div>

          <p className="text-[11px] text-gray-300 font-sans">
            All tournament moves, clock timestamps, and terminal board states evaluated on-chain via TapeOut NAND gate netlist logic.
          </p>
        </div>
      )}

      {/* PROOF DETAIL DRAWER / MODAL */}
      <TapeOutCircuitProofDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        circuitId={circuitId}
        tournamentId={cleanTournamentId}
        matchId={cleanMatchId}
        terminalHash={terminalHash}
      />
    </>
  );
}

interface TapeOutCircuitProofDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  circuitId: string;
  tournamentId?: string;
  matchId?: string;
  terminalHash?: string;
}

function TapeOutCircuitProofDrawer({
  isOpen,
  onClose,
  circuitId,
  tournamentId,
  matchId,
  terminalHash,
}: TapeOutCircuitProofDrawerProps) {
  const { isLush } = useTheme();
  const [copiedField, setCopiedField] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleCopy = (text: string, label: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedField(label);
      toast.success(`${label} copied!`, { icon: '📋' });
      setTimeout(() => setCopiedField(null), 2500);
    } catch {
      toast.error('Failed to copy');
    }
  };

  const verifierUrl = `${TAPEOUT_CIRCUIT_CONFIG.explorerBaseUrl}/address/${TAPEOUT_CIRCUIT_CONFIG.verifierAddress}`;

  const drawerContent = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-4 select-none">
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
          initial={{ scale: 0.92, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.92, opacity: 0, y: 15 }}
          transition={{ type: 'spring', damping: 25, stiffness: 320 }}
          className={`relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border-2 p-5 sm:p-6 space-y-5 shadow-2xl ${
            isLush
              ? 'bg-[#F0FDF4] border-emerald-400 text-emerald-950 shadow-[0_10px_40px_rgba(16,185,129,0.25)]'
              : 'bg-[#060B14] border-cyan-500/50 text-white shadow-[0_0_50px_rgba(6,182,212,0.3)]'
          }`}
        >
          {/* Header */}
          <div className={`flex items-start justify-between border-b pb-4 ${
            isLush ? 'border-emerald-200' : 'border-cyan-500/20'
          }`}>
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-2xl p-0.5 shadow-md flex items-center justify-center flex-shrink-0 ${
                isLush
                  ? 'bg-gradient-to-tr from-emerald-500 via-teal-400 to-lime-300'
                  : 'bg-gradient-to-tr from-cyan-500 via-teal-400 to-emerald-400'
              }`}>
                <div className={`w-full h-full rounded-[14px] flex items-center justify-center ${
                  isLush ? 'bg-white' : 'bg-[#060B14]'
                }`}>
                  <Cpu className={`w-5 h-5 ${isLush ? 'text-emerald-700' : 'text-cyan-300'}`} />
                </div>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className={`text-base sm:text-lg font-black tracking-wide font-game ${
                    isLush ? 'text-emerald-950' : 'text-white'
                  }`}>
                    TapeOut Circuit Proof
                  </h3>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                    isLush
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                      : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                  }`}>
                    EVALUATED: TRUE
                  </span>
                </div>
                <p className={`text-xs font-mono ${isLush ? 'text-emerald-800/80' : 'text-gray-400'}`}>
                  Autonomous Digital Logic Referee & Match Certificate
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className={`p-2 rounded-xl transition-colors ${
                isLush ? 'bg-emerald-100/70 hover:bg-emerald-200 text-emerald-800' : 'bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white'
              }`}
              title="Close Drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Logic Status */}
          <div className={`p-3.5 rounded-2xl border flex items-center justify-between ${
            isLush
              ? 'bg-emerald-100/60 border-emerald-300 text-emerald-900'
              : 'bg-gradient-to-r from-cyan-950/60 via-teal-950/40 to-emerald-950/40 border-cyan-500/40 text-white'
          }`}>
            <div className="flex items-center gap-2.5">
              <div className={`w-3 h-3 rounded-full animate-ping ${isLush ? 'bg-emerald-600' : 'bg-cyan-400'}`} />
              <div className="flex flex-col">
                <span className={`text-xs font-bold font-mono ${isLush ? 'text-emerald-900' : 'text-cyan-300'}`}>
                  Digital Logic Netlist: NEXPLAY_REFEREE_CIRCUIT_V1
                </span>
                <span className={`text-[11px] ${isLush ? 'text-emerald-700' : 'text-gray-300'}`}>
                  Synthesized from Universal NAND Primitives on OKX X Layer zkEVM
                </span>
              </div>
            </div>
            <span className={`hidden sm:inline-flex px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border ${
              isLush ? 'bg-emerald-200 text-emerald-900 border-emerald-400' : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
            }`}>
              LATCH LOCKED ✓
            </span>
          </div>

          {/* Core Circuit Identifiers */}
          <div className="space-y-3">
            {/* Circuit ID */}
            <div className={`p-3.5 rounded-2xl border space-y-1.5 ${
              isLush ? 'bg-white border-emerald-200' : 'bg-black/40 border-white/10'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-[11px] uppercase tracking-wider font-mono font-bold flex items-center gap-1.5 ${
                  isLush ? 'text-emerald-800' : 'text-gray-400'
                }`}>
                  <Binary className={`w-3.5 h-3.5 ${isLush ? 'text-emerald-600' : 'text-cyan-400'}`} />
                  Official TapeOut Circuit ID
                </span>
                <button
                  onClick={() => handleCopy(circuitId, 'Circuit ID')}
                  className={`flex items-center gap-1 text-[11px] font-mono transition-colors ${
                    isLush ? 'text-emerald-700 hover:text-emerald-900' : 'text-cyan-400 hover:text-cyan-300'
                  }`}
                >
                  {copiedField === 'Circuit ID' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === 'Circuit ID' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className={`p-2.5 rounded-xl border ${
                isLush ? 'bg-emerald-50/70 border-emerald-200' : 'bg-[#040810] border-cyan-500/30'
              }`}>
                <code className={`text-xs sm:text-sm font-mono font-bold ${
                  isLush ? 'text-emerald-900' : 'text-cyan-300'
                }`}>
                  {circuitId}
                </code>
              </div>
            </div>

            {/* Verifier Contract */}
            <div className={`p-3.5 rounded-2xl border space-y-1.5 ${
              isLush ? 'bg-white border-emerald-200' : 'bg-black/40 border-white/10'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-[11px] uppercase tracking-wider font-mono font-bold flex items-center gap-1.5 ${
                  isLush ? 'text-emerald-800' : 'text-gray-400'
                }`}>
                  <Terminal className={`w-3.5 h-3.5 ${isLush ? 'text-emerald-600' : 'text-emerald-400'}`} />
                  CircuitRefereeVerifier Contract (X Layer Testnet)
                </span>
                <button
                  onClick={() => handleCopy(TAPEOUT_CIRCUIT_CONFIG.verifierAddress, 'Verifier Address')}
                  className={`flex items-center gap-1 text-[11px] font-mono transition-colors ${
                    isLush ? 'text-emerald-700 hover:text-emerald-900' : 'text-emerald-400 hover:text-emerald-300'
                  }`}
                >
                  {copiedField === 'Verifier Address' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedField === 'Verifier Address' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap">
                <code className={`text-xs font-mono px-2.5 py-1.5 rounded-lg border break-all select-all ${
                  isLush 
                    ? 'text-emerald-900 bg-emerald-50/70 border-emerald-200' 
                    : 'text-emerald-300 bg-[#040810] border-emerald-500/30'
                }`}>
                  {TAPEOUT_CIRCUIT_CONFIG.verifierAddress}
                </code>

                <a
                  href={verifierUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all border ${
                    isLush
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                      : 'bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-200 border-cyan-400/30'
                  }`}
                >
                  <span>OKX Explorer</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Context IDs (if provided) */}
            {(tournamentId || matchId || terminalHash) && (
              <div className={`p-3 rounded-2xl border grid grid-cols-2 gap-2 text-xs font-mono ${
                isLush ? 'bg-white border-emerald-200 text-emerald-950' : 'bg-white/[0.03] border-white/10 text-white'
              }`}>
                {tournamentId && (
                  <div>
                    <span className={`text-[10px] uppercase block ${isLush ? 'text-emerald-700' : 'text-gray-400'}`}>Tournament Context</span>
                    <span className="truncate block font-bold">{tournamentId}</span>
                  </div>
                )}
                {matchId && (
                  <div>
                    <span className={`text-[10px] uppercase block ${isLush ? 'text-emerald-700' : 'text-gray-400'}`}>Certified Match ID</span>
                    <span className="truncate block font-bold">{matchId}</span>
                  </div>
                )}
                {terminalHash && (
                  <div className="col-span-2">
                    <span className={`text-[10px] uppercase block ${isLush ? 'text-emerald-700' : 'text-gray-400'}`}>Terminal Board State Hash</span>
                    <span className={`truncate block text-[11px] font-mono ${isLush ? 'text-emerald-800' : 'text-emerald-300'}`}>{terminalHash}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Active Gate Signals Evaluation */}
          <div className={`p-4 rounded-2xl border space-y-3 ${
            isLush ? 'bg-white border-emerald-200' : 'bg-white/[0.02] border-white/10'
          }`}>
            <h4 className={`text-xs font-bold uppercase tracking-wider font-mono flex items-center gap-1.5 ${
              isLush ? 'text-emerald-900' : 'text-cyan-300'
            }`}>
              <Activity className="w-3.5 h-3.5" />
              Circuit Verification Signals (Bitmask Netlist Evaluation)
            </h4>

            <div className="space-y-2 text-xs">
              <div className={`p-2.5 rounded-xl border flex items-start gap-2.5 ${
                isLush ? 'bg-emerald-50/50 border-emerald-200' : 'bg-black/40 border-emerald-500/30'
              }`}>
                <CheckCircle2 className={`w-4 h-4 flex-shrink-0 mt-0.5 ${isLush ? 'text-emerald-600' : 'text-emerald-400'}`} />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className={`font-bold font-mono ${isLush ? 'text-emerald-950' : 'text-white'}`}>SIGNAL_CHECKMATE_VERIFIED (Bit 0)</span>
                    <span className={`text-[10px] font-mono font-bold ${isLush ? 'text-emerald-700' : 'text-emerald-400'}`}>1 &lt;&lt; 0 [PASS]</span>
                  </div>
                  <p className={`text-[11px] ${isLush ? 'text-emerald-800/80' : 'text-gray-400'}`}>
                    Terminal checkmate, king capture, or game completion confirmed by legal chess/checkers/ludo engine.
                  </p>
                </div>
              </div>

              <div className={`p-2.5 rounded-xl border flex items-start gap-2.5 ${
                isLush ? 'bg-emerald-50/50 border-emerald-200' : 'bg-black/40 border-emerald-500/30'
              }`}>
                <CheckCircle2 className={`w-4 h-4 flex-shrink-0 mt-0.5 ${isLush ? 'text-emerald-600' : 'text-emerald-400'}`} />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className={`font-bold font-mono ${isLush ? 'text-emerald-950' : 'text-white'}`}>SIGNAL_PARTICIPANT_VERIFIED (Bit 1)</span>
                    <span className={`text-[10px] font-mono font-bold ${isLush ? 'text-emerald-700' : 'text-emerald-400'}`}>1 &lt;&lt; 1 [PASS]</span>
                  </div>
                  <p className={`text-[11px] ${isLush ? 'text-emerald-800/80' : 'text-gray-400'}`}>
                    Winner verified on-chain as a seated player in the registered tournament bracket roster.
                  </p>
                </div>
              </div>

              <div className={`p-2.5 rounded-xl border flex items-start gap-2.5 ${
                isLush ? 'bg-emerald-50/50 border-emerald-200' : 'bg-black/40 border-emerald-500/30'
              }`}>
                <CheckCircle2 className={`w-4 h-4 flex-shrink-0 mt-0.5 ${isLush ? 'text-emerald-600' : 'text-emerald-400'}`} />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className={`font-bold font-mono ${isLush ? 'text-emerald-950' : 'text-white'}`}>SIGNAL_TIME_VERIFIED (Bit 2)</span>
                    <span className={`text-[10px] font-mono font-bold ${isLush ? 'text-emerald-700' : 'text-emerald-400'}`}>1 &lt;&lt; 2 [PASS]</span>
                  </div>
                  <p className={`text-[11px] ${isLush ? 'text-emerald-800/80' : 'text-gray-400'}`}>
                    Turn clock timestamps and match elapsed bounds verified within block tolerance.
                  </p>
                </div>
              </div>

              <div className={`p-2.5 rounded-xl border flex items-start gap-2.5 ${
                isLush ? 'bg-emerald-50/50 border-emerald-200' : 'bg-black/40 border-emerald-500/30'
              }`}>
                <CheckCircle2 className={`w-4 h-4 flex-shrink-0 mt-0.5 ${isLush ? 'text-emerald-600' : 'text-emerald-400'}`} />
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <span className={`font-bold font-mono ${isLush ? 'text-emerald-950' : 'text-white'}`}>SIGNAL_BOARD_HASH_VERIFIED (Bit 3)</span>
                    <span className={`text-[10px] font-mono font-bold ${isLush ? 'text-emerald-700' : 'text-emerald-400'}`}>1 &lt;&lt; 3 [PASS]</span>
                  </div>
                  <p className={`text-[11px] ${isLush ? 'text-emerald-800/80' : 'text-gray-400'}`}>
                    Non-empty terminal board FEN hash cryptographically certified byte-for-byte.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              onClick={onClose}
              className={`px-4 py-2 rounded-xl text-xs font-medium transition-all active:scale-95 ${
                isLush
                  ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900'
                  : 'bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white'
              }`}
            >
              Close Drawer
            </button>
            <a
              href={verifierUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`px-4 py-2 rounded-xl text-white font-game text-xs uppercase tracking-wider font-bold transition-all flex items-center gap-1.5 shadow-lg active:scale-95 ${
                isLush
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:brightness-105'
                  : 'bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-600 hover:brightness-110'
              }`}
            >
              <span>View on OKX Explorer</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );

  if (typeof document !== 'undefined') {
    return createPortal(drawerContent, document.body);
  }
  return drawerContent;
}
