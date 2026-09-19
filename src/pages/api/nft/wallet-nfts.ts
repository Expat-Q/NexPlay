import type { NextApiRequest, NextApiResponse } from 'next';

export interface WalletNFTItem {
  id: string;
  tokenId: string;
  name: string;
  collection: string;
  chain: string;
  chainId: number;
  image: string;
  contract: string;
  isOnchain?: boolean;
  tokenType?: string;
}

// Multi-chain Blockscout & Explorer Endpoints
const CHAIN_INDEXERS = [
  { name: 'Base', chainId: 8453, url: 'https://base.blockscout.com/api/v2' },
  { name: 'Ethereum', chainId: 1, url: 'https://eth.blockscout.com/api/v2' },
  { name: 'Polygon', chainId: 137, url: 'https://polygon.blockscout.com/api/v2' },
  { name: 'Arbitrum', chainId: 42161, url: 'https://arbitrum.blockscout.com/api/v2' },
  { name: 'Optimism', chainId: 10, url: 'https://optimism.blockscout.com/api/v2' },
  { name: 'Zora', chainId: 7777777, url: 'https://explorer.zora.energy/api/v2' },
];

function resolveImageUrl(rawUrl?: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('/images/')) {
    return trimmed;
  }
  if (trimmed.startsWith('ipfs://') || trimmed.startsWith('ar://') || trimmed.includes('/ipfs/')) {
    return `/api/image-proxy?url=${encodeURIComponent(trimmed)}`;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { address } = req.query;

  if (!address || typeof address !== 'string' || !address.startsWith('0x')) {
    return res.status(400).json({ error: 'Valid EVM wallet address is required' });
  }

  const cleanAddr = address.toLowerCase();

  try {
    const realOnchainNfts: WalletNFTItem[] = [];
    const seenIds = new Set<string>();

    // 1. Query all supported chains in parallel via Blockscout v2 API
    const fetchPromises = CHAIN_INDEXERS.map(async (chainObj) => {
      try {
        const endpoint = `${chainObj.url}/addresses/${cleanAddr}/nft?type=ERC-721%2CERC-1155`;
        const resp = await fetch(endpoint, {
          headers: { accept: 'application/json' },
          signal: AbortSignal.timeout(5000),
        });

        if (!resp.ok) return [];

        const data = await resp.json();
        const items = data.items || [];
        const chainNFTs: WalletNFTItem[] = [];

        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const rawImage =
            item.image_url ||
            item.metadata?.image ||
            item.metadata?.image_url ||
            item.metadata?.image_data ||
            item.animation_url ||
            item.metadata?.animation_url;

          const resolved = resolveImageUrl(rawImage);
          if (!resolved) continue;

          const tokenName =
            item.metadata?.name ||
            `${item.token?.name || 'NFT'} #${item.id || i + 1}`;
          const collectionName = item.token?.name || chainObj.name;
          const contractAddr = item.token?.address || '';
          const tokenId = item.id ? String(item.id) : `${i + 1}`;
          const uniqueId = `onchain-${chainObj.name.toLowerCase()}-${contractAddr}-${tokenId}-${i}`;

          chainNFTs.push({
            id: uniqueId,
            tokenId,
            name: tokenName,
            collection: collectionName,
            chain: chainObj.name,
            chainId: chainObj.chainId,
            image: resolved,
            contract: contractAddr,
            isOnchain: true,
            tokenType: item.token?.type || 'ERC-721',
          });
        }

        return chainNFTs;
      } catch (e) {
        return [];
      }
    });

    const results = await Promise.allSettled(fetchPromises);

    for (const resItem of results) {
      if (resItem.status === 'fulfilled' && Array.isArray(resItem.value)) {
        for (const nft of resItem.value) {
          if (!seenIds.has(nft.id)) {
            seenIds.add(nft.id);
            realOnchainNfts.push(nft);
          }
        }
      }
    }

    return res.status(200).json({
      success: true,
      owner: cleanAddr,
      onchainCount: realOnchainNfts.length,
      totalCount: realOnchainNfts.length,
      nfts: realOnchainNfts,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to fetch wallet NFTs' });
  }
}
