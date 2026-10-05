import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, Trophy, ArrowRight, ExternalLink, X, Loader2, Coins, AlertCircle } from 'lucide-react';
import { useTheme } from '@/providers/ThemeProvider';

export interface TxConfirmDetails {
  actionTitle: string;
  tournamentTitle: string;
  gameFormat?: string;
  maxPlayers?: number;
  tokenSymbol: string;
  amount: string | number;
  chainId: number;
  chainName: string;
  contractAddress: string;
  splits?: { place: string; percent: number; amount: string }[];
  isApprovalStep?: boolean;
}

interface TransactionConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isLoading: boolean;
  loadingMessage?: string;
  details: TxConfirmDetails | null;
}

export default function TransactionConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  isLoading,
  loadingMessage,
  details,
}: TransactionConfirmModalProps) {
  const { isLush } = useTheme();

  if (!isOpen || !details) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
        <motion.div
          initial={{ scale: 0.95, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.95, opacity: 0, y: 15 }}
          className={`w-full max-w-md rounded-3xl border shadow-2xl overflow-hidden ${
            isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1424] border-[#1E293B] text-white'
          }`}
        >
          {/* Header */}
          <div className={`px-5 py-4 border-b flex items-center justify-between ${
            isLush ? 'bg-[#F0FDF4] border-[#E2E8F0]' : 'bg-[#080C14] border-[#1E293B]'
          }`}>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-black shadow-md">
                <Trophy className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-game font-bold uppercase tracking-wider">
                  {details.actionTitle}
                </h3>
                <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-gray-400'}`}>
                  Review plain-English transaction details
                </p>
              </div>
            </div>

            {!isLoading && (
              <button
                onClick={onClose}
                className={`p-1.5 rounded-lg border transition ${
                  isLush ? 'border-gray-200 text-gray-400 hover:text-black' : 'border-gray-800 text-gray-500 hover:text-white'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Body */}
          <div className="p-5 space-y-4 text-left">
            {/* Tournament Overview */}
            <div className={`p-3.5 rounded-2xl border space-y-1 ${
              isLush ? 'bg-[#F8FAFC] border-[#E2E8F0]' : 'bg-[#060910] border-[#1E293B]'
            }`}>
              <span className={`text-[10px] uppercase tracking-wider font-mono font-bold ${
                isLush ? 'text-[#166534]' : 'text-[#38BDF8]'
              }`}>
                Tournament Summary
              </span>
              <h4 className={`text-sm font-bold truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                {details.tournamentTitle}
              </h4>
              <div className={`flex items-center gap-3 text-xs pt-0.5 font-mono ${
                isLush ? 'text-[#475569]' : 'text-gray-400'
              }`}>
                {details.gameFormat && (
                  <span>
                    Game: <strong className={isLush ? 'text-[#0F172A]' : 'text-white'}>{details.gameFormat}</strong>
                  </span>
                )}
                {details.maxPlayers && (
                  <span>
                    Bracket: <strong className={isLush ? 'text-[#0F172A]' : 'text-white'}>{details.maxPlayers} Players</strong>
                  </span>
                )}
              </div>
            </div>

            {/* Financial Details */}
            <div className={`p-4 rounded-2xl border space-y-3 ${
              isLush ? 'bg-[#DCFCE7]/60 border-[#86EFAC]' : 'bg-[#07131F] border-[#1E3A8A]/50'
            }`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold flex items-center gap-1.5 ${
                  isLush ? 'text-[#166534]' : 'text-gray-400'
                }`}>
                  <Coins className="w-4 h-4 text-amber-500" />
                  Prize Pool Deposit
                </span>
                <span className={`text-base font-mono font-black ${
                  isLush ? 'text-[#B45309]' : 'text-yellow-400'
                }`}>
                  {details.amount} {details.tokenSymbol}
                </span>
              </div>

              {/* Prize Splits */}
              {details.splits && details.splits.length > 0 && (
                <div className={`pt-2 border-t space-y-1.5 ${
                  isLush ? 'border-[#BBF7D0]' : 'border-white/10'
                }`}>
                  <span className={`text-[10px] uppercase tracking-wider font-mono ${
                    isLush ? 'text-[#166534]' : 'text-gray-400'
                  }`}>
                    Automated Prize Distribution
                  </span>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    {details.splits.map((s, idx) => (
                      <div 
                        key={idx} 
                        className={`flex items-center justify-between p-2 rounded-xl border ${
                          isLush 
                            ? 'bg-white border-[#BBF7D0]' 
                            : 'bg-black/20 border-white/5'
                        }`}
                      >
                        <span className={isLush ? 'text-[#475569]' : 'text-gray-300'}>{s.place}:</span>
                        <strong className={isLush ? 'text-[#15803D]' : 'text-emerald-400'}>
                          {s.amount} ({s.percent}%)
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Smart Contract & Network Info */}
            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className={isLush ? 'text-[#475569]' : 'text-gray-400'}>Blockchain Network:</span>
                <span className={`font-bold flex items-center gap-1.5 ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                  {details.chainName}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className={isLush ? 'text-[#475569]' : 'text-gray-400'}>Escrow Smart Contract:</span>
                <span className={`font-mono text-[11px] truncate max-w-[180px] ${
                  isLush ? 'text-[#1D4ED8]' : 'text-[#38BDF8]'
                }`}>
                  {details.contractAddress.slice(0, 8)}...{details.contractAddress.slice(-6)}
                </span>
              </div>
            </div>

            {/* Plain English Confirmation Notice */}
            <div className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
              isLush ? 'bg-[#FEFCE8] border-[#FEF08A] text-[#854D0E]' : 'bg-[#181B26] border-[#2A334E] text-gray-300'
            }`}>
              <ShieldCheck className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
              <p>
                {details.isApprovalStep ? (
                  <span>
                    Step 1 of 2: Authorize <strong className={isLush ? 'text-[#854D0E]' : 'text-white'}>{details.amount} {details.tokenSymbol}</strong> token approval for the non-custodial Escrow contract.
                  </span>
                ) : (
                  <span>
                    Non-custodial smart contract: Funds are held in escrow and distributed trustlessly upon Grand Finals conclusion.
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Footer Actions */}
          <div className={`p-4 border-t flex items-center gap-3 ${
            isLush ? 'bg-[#F8FAFC] border-gray-200' : 'bg-[#080C14] border-[#1E293B]'
          }`}>
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className={`w-1/3 py-3 rounded-xl font-bold text-xs uppercase tracking-wider border transition ${
                isLush ? 'border-gray-300 text-gray-700 hover:bg-gray-100' : 'border-[#1E293B] text-gray-400 hover:text-white hover:bg-white/5'
              } disabled:opacity-50`}
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={onConfirm}
              disabled={isLoading}
              className="flex-1 py-3 rounded-xl font-game font-bold text-xs uppercase tracking-wider bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{loadingMessage || 'Confirming in Wallet...'}</span>
                </>
              ) : (
                <>
                  <span>Confirm in Wallet</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
