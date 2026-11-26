export interface UserOnchainActivity {
  id: string;
  type: 'TOURNAMENT_ESCROW_DEPOSIT' | 'PRIZE_CLAIM' | 'ESCROW_REFUND' | 'TOURNAMENT_CREATE' | 'WAGER_DEPOSIT';
  title: string;
  description: string;
  txHash: string;
  chainId: number;
  walletAddress: string;
  amount?: string;
  tokenSymbol?: string;
  timestamp: number;
  explorerUrl: string;
  status: 'CONFIRMED' | 'PENDING' | 'FAILED';
}

const STORAGE_KEY = 'nexplay_user_onchain_activities';

export function getExplorerUrlForChain(txHash: string, chainId?: number): string {
  if (!txHash || !txHash.startsWith('0x')) return '#';
  if (chainId === 195 || chainId === 1952) {
    return `https://www.okx.com/web3/explorer/xlayer-test/tx/${txHash}`;
  }
  if (chainId === 196) {
    return `https://www.okx.com/web3/explorer/xlayer/tx/${txHash}`;
  }
  if (chainId === 11155420 || chainId === 10) {
    return `https://sepolia-optimism.etherscan.io/tx/${txHash}`;
  }
  if (chainId === 11155111 || chainId === 1) {
    return `https://sepolia.etherscan.io/tx/${txHash}`;
  }
  if (chainId === 84532) {
    return `https://sepolia.basescan.org/tx/${txHash}`;
  }
  if (chainId === 8453) {
    return `https://basescan.org/tx/${txHash}`;
  }
  return `https://sepolia.basescan.org/tx/${txHash}`;
}

export function logUserOnchainActivity(activity: Omit<UserOnchainActivity, 'id' | 'timestamp' | 'explorerUrl'> & { timestamp?: number }): UserOnchainActivity {
  const cleanWallet = (activity.walletAddress || '').toLowerCase();
  const explorerUrl = getExplorerUrlForChain(activity.txHash, activity.chainId);
  const newRecord: UserOnchainActivity = {
    ...activity,
    id: `act_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    timestamp: activity.timestamp || Date.now(),
    explorerUrl,
    walletAddress: cleanWallet,
  };

  try {
    if (typeof window !== 'undefined') {
      const existingRaw = localStorage.getItem(STORAGE_KEY);
      const existing: UserOnchainActivity[] = existingRaw ? JSON.parse(existingRaw) : [];
      // Deduplicate by txHash
      const filtered = existing.filter(a => a.txHash.toLowerCase() !== activity.txHash.toLowerCase());
      const updated = [newRecord, ...filtered].slice(0, 50); // Keep latest 50
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));

      // Dispatch global event for live UI reactivity
      window.dispatchEvent(new CustomEvent('nexplay:activity_updated', { detail: newRecord }));
    }
  } catch (err) {
    console.warn('[UserActivity] Failed to persist activity:', err);
  }

  return newRecord;
}

export function getUserOnchainActivities(walletAddress?: string): UserOnchainActivity[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: UserOnchainActivity[] = JSON.parse(raw);
    if (!walletAddress) return parsed;
    const target = walletAddress.toLowerCase();
    return parsed.filter(a => a.walletAddress === target || !a.walletAddress);
  } catch {
    return [];
  }
}
