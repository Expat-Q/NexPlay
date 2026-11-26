import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Briefcase,
  X,
  Coins,
  ArrowUpRight,
  ShieldCheck,
  Sparkles,
  Copy,
  ExternalLink,
  PlusCircle,
} from 'lucide-react';
import { useAccount, useSendTransaction, usePublicClient } from 'wagmi';
import { parseEther } from 'viem';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import {
  computeTbaAddress,
  getTbaBalances,
  encodeCreateTba,
  XLAYER_REGISTRY_ADDRESS,
} from '@/lib/tbaClient';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  tokenId?: number | string;
  tapeName?: string | null;
}

export default function TokenBoundInventoryModal({
  isOpen,
  onClose,
  tokenId = 1,
  tapeName,
}: Props) {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { sendTransactionAsync } = useSendTransaction();

  const [tbaAddress, setTbaAddress] = useState<string>('');
  const [balance, setBalance] = useState<string>('0.00');
  const [isDeployed, setIsDeployed] = useState<boolean>(false);
  const [depositAmount, setDepositAmount] = useState<string>('0.01');
  const [isDepositing, setIsDepositing] = useState<boolean>(false);
  const [isDeploying, setIsDeploying] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    if (!isOpen) return;

    computeTbaAddress(tokenId, publicClient).then((addr) => {
      if (!isMounted) return;
      setTbaAddress(addr);
      getTbaBalances(addr, publicClient).then((res) => {
        if (!isMounted) return;
        setBalance(res.okb);
        setIsDeployed(res.hasAccount);
      });
    });

    return () => {
      isMounted = false;
    };
  }, [isOpen, tokenId, publicClient]);

  const copyAddress = () => {
    playSound('button');
    if (tbaAddress && navigator?.clipboard) {
      navigator.clipboard.writeText(tbaAddress);
      toast.success('Backpack TBA address copied!');
    }
  };

  const handleDeposit = async () => {
    if (!tbaAddress) return;
    if (!sendTransactionAsync) {
      toast.error('Wallet transaction provider not ready');
      return;
    }

    try {
      setIsDepositing(true);
      playSound('button');
      toast.loading(`Depositing ${depositAmount} OKB into Inventory Backpack...`, { id: 'deposit-tba' });

      const tx = await sendTransactionAsync({
        to: tbaAddress as `0x${string}`,
        value: parseEther(depositAmount as `${number}`),
      } as any);

      const hash = typeof tx === 'string' ? tx : (tx as any)?.hash;
      if (hash && publicClient) {
        await publicClient.waitForTransactionReceipt({ hash });
      }

      toast.success('Funds successfully deposited into Backpack!', { id: 'deposit-tba' });
      playSound('win');
      // Refresh balance
      const refreshed = await getTbaBalances(tbaAddress, publicClient);
      setBalance(refreshed.okb);
    } catch (err: any) {
      console.error('[Deposit TBA] Error:', err);
      toast.error(err?.shortMessage || err?.message || 'Deposit failed', { id: 'deposit-tba' });
    } finally {
      setIsDepositing(false);
    }
  };

  const handleDeployAccount = async () => {
    if (!sendTransactionAsync) return;

    try {
      setIsDeploying(true);
      playSound('button');
      toast.loading('Deploying ERC-6551 Backpack Container...', { id: 'deploy-tba' });

      const txData = encodeCreateTba(tokenId);
      const tx = await sendTransactionAsync({
        to: XLAYER_REGISTRY_ADDRESS,
        data: txData,
      } as any);

      const hash = typeof tx === 'string' ? tx : (tx as any)?.hash;
      if (hash && publicClient) {
        await publicClient.waitForTransactionReceipt({ hash });
      }

      toast.success('Backpack Container deployed on OKX X Layer!', { id: 'deploy-tba' });
      playSound('win');
      setIsDeployed(true);
    } catch (err: any) {
      console.error('[Deploy TBA] Error:', err);
      toast.error(err?.shortMessage || err?.message || 'Deployment failed', { id: 'deploy-tba' });
    } finally {
      setIsDeploying(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="relative w-full max-w-md rounded-3xl bg-gradient-to-b from-[#0F1E36] via-[#091122] to-[#040810] border-2 border-cyan-500/40 p-6 text-white shadow-2xl space-y-4"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center">
                <Briefcase className="w-5 h-5 text-cyan-400" />
              </div>
              <div>
                <h3 className="font-game text-sm uppercase tracking-wide">
                  On-Chain Inventory Backpack
                </h3>
                <p className="text-[11px] text-gray-400 font-mono">
                  ERC-6551 Token Bound Account • Relic #{tokenId}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* TBA Address Card */}
          <div className="p-3.5 rounded-2xl bg-black/40 border border-cyan-500/20 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-400 uppercase font-mono text-[10px] tracking-wider">
                Backpack Address
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                isDeployed
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}>
                {isDeployed ? '✓ Deployed' : '⚡ Counterfactual (Active)'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-mono text-cyan-300 font-bold truncate">
                {tbaAddress || 'Calculating...'}
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={copyAddress}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-300 transition"
                  title="Copy Address"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <a
                  href={`https://www.okx.com/web3/explorer/xlayer-test/address/${tbaAddress}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 transition"
                  title="View on OKX X Layer Explorer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
            {tapeName && (
              <p className="text-[10px] font-mono text-emerald-400">
                Bound to: <strong>{tapeName}</strong>
              </p>
            )}
          </div>

          {/* Inventory Asset Balance */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-cyan-950/40 to-blue-950/40 border border-cyan-500/30 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 flex items-center justify-center">
                <Coins className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase text-gray-400 block">
                  Backpack OKB Balance
                </span>
                <span className="text-xl font-black font-game text-white tracking-wide">
                  {balance} OKB
                </span>
              </div>
            </div>
            <span className="text-xs font-mono text-cyan-400 font-bold bg-cyan-500/10 px-2.5 py-1 rounded-xl border border-cyan-500/30">
              OKX X Layer
            </span>
          </div>

          {/* Quick Deposit Section */}
          <div className="space-y-2 pt-1">
            <label className="text-xs font-game uppercase text-gray-300 block">
              Deposit Native OKB into Backpack
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.01"
                min="0.001"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                placeholder="0.01"
                className="flex-1 py-2.5 px-3.5 rounded-2xl bg-black/60 border border-white/10 text-white font-mono text-xs focus:outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={handleDeposit}
                disabled={isDepositing || !address}
                className="py-2.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-game text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-md hover:brightness-105 active:scale-95 disabled:opacity-50"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>{isDepositing ? 'Depositing...' : 'Deposit'}</span>
              </button>
            </div>
          </div>

          {/* Deploy Container button if counterfactual */}
          {!isDeployed && (
            <button
              type="button"
              onClick={handleDeployAccount}
              disabled={isDeploying || !address}
              className="w-full py-2.5 rounded-2xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 font-game text-xs uppercase flex items-center justify-center gap-1.5 transition active:scale-98 disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isDeploying ? 'Deploying...' : 'Deploy Container On-Chain (Optional)'}</span>
            </button>
          )}

          {/* Footer Note */}
          <p className="text-[10px] text-gray-400 text-center font-mono pt-1">
            Backpack assets move seamlessly with the Relic NFT upon transfer.
          </p>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
