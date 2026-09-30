import { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  WalletNFTItem, 
  DiscoveryStats, 
  fetchMultiChainWalletNFTs, 
  SUPPORTED_CHAINS_INDEX,
  CURATED_STARTER_ITEMS
} from '@/lib/nftDiscovery';
import { filterSafeNFTs } from '@/lib/nftSecurity';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';

export interface UseMultiChainNFTsOptions {
  autoFetch?: boolean;
  initialChain?: string;
  liveUser?: any;
}

export function useMultiChainNFTs(options: UseMultiChainNFTsOptions = {}) {
  const { autoFetch = true, initialChain = 'all', liveUser } = options;
  const { address: wagmiAddress } = useAccount();
  const { user: privyUser } = useUser();

  const [nfts, setNfts] = useState<WalletNFTItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedChain, setSelectedChain] = useState<string>(initialChain);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedAuraFilter, setSelectedAuraFilter] = useState<string>('all');
  const [stats, setStats] = useState<DiscoveryStats>({
    executionTimeMs: 0,
    totalFound: 0,
    onchainCount: 0,
    curatedCount: 0,
    spamFilteredCount: 0,
    chainsScanned: SUPPORTED_CHAINS_INDEX.length,
    chainsSucceeded: 0,
    chainsFailed: 0,
    chainBreakdown: {},
  });

  const effectiveAddress = useMemo(() => {
    return resolveEffectiveWalletAddress({
      address: wagmiAddress,
      privyUser,
      liveUser,
    });
  }, [wagmiAddress, privyUser, liveUser]);

  const loadNFTs = useCallback(
    async (isManualRefresh: boolean = false) => {
      if (!effectiveAddress) return;

      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const result = await fetchMultiChainWalletNFTs(effectiveAddress, {
          refresh: isManualRefresh,
          chain: selectedChain !== 'all' ? selectedChain : undefined,
        });

        const { safeNFTs, quarantinedCount } = filterSafeNFTs(result.nfts);
        const finalList = safeNFTs.length > 0 ? safeNFTs : CURATED_STARTER_ITEMS;
        setNfts(finalList);
        setStats({
          ...result.stats,
          totalFound: finalList.length,
          curatedCount: safeNFTs.length === 0 ? CURATED_STARTER_ITEMS.length : (result.stats.curatedCount || 0),
          spamFilteredCount: (result.stats.spamFilteredCount || 0) + quarantinedCount,
        });
      } catch (err: any) {
        console.warn('Multi-Chain NFT Discovery error:', err);
        setError(err.message || 'Failed to scan multi-chain NFTs');
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    },
    [effectiveAddress, selectedChain]
  );

  useEffect(() => {
    if (autoFetch && effectiveAddress) {
      loadNFTs(false);
    }
  }, [autoFetch, effectiveAddress, loadNFTs]);

  // Filtered list based on selected chain, search query, and aura filter
  const filteredNFTs = useMemo(() => {
    let result = nfts;

    if (selectedChain !== 'all') {
      result = result.filter(
        (n) => n.chain.toLowerCase() === selectedChain.toLowerCase() || n.chainId === Number(selectedChain)
      );
    }

    if (selectedAuraFilter !== 'all') {
      result = result.filter((n) => n.auraTier === selectedAuraFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (n) =>
          n.name.toLowerCase().includes(q) ||
          n.collection.toLowerCase().includes(q) ||
          n.contract.toLowerCase().includes(q) ||
          n.chain.toLowerCase().includes(q)
      );
    }

    return result;
  }, [nfts, selectedChain, selectedAuraFilter, searchQuery]);

  return {
    nfts: filteredNFTs,
    allNfts: nfts,
    isLoading,
    isRefreshing,
    error,
    stats,
    effectiveAddress,
    selectedChain,
    setSelectedChain,
    searchQuery,
    setSearchQuery,
    selectedAuraFilter,
    setSelectedAuraFilter,
    refresh: () => loadNFTs(true),
  };
}
