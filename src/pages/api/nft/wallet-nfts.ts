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
  if (trimmed.startsWith('ipfs://') || trimmed.startsWith('ar://') || trimmed.includes('/ipfs/') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return `/api/image-proxy?url=${encodeURIComponent(trimmed)}`;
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

    // 2. Starter Arcade Skins (Always available in vault)
    const starterVaultSkins: WalletNFTItem[] = [
      {
        id: 'vault-cyber-knight',
        tokenId: '001',
        name: 'Cyber Knight Matrix',
        collection: 'Arcade Starter Vault',
        chain: 'Base',
        chainId: 8453,
        image: '/images/chess_3d.jpg',
        contract: '0x8453...0001',
        isOnchain: false,
      },
      {
        id: 'vault-cosmic-tactician',
        tokenId: '002',
        name: 'Neon Battleground',
        collection: 'Arcade Starter Vault',
        chain: 'Ethereum',
        chainId: 1,
        image: '/images/arcade_3d.jpg',
        contract: '0x1111...0002',
        isOnchain: false,
      },
      {
        id: 'vault-ape-grandmaster',
        tokenId: '003',
        name: 'Grandmaster Ludo Board',
        collection: 'Arcade Starter Vault',
        chain: 'Polygon',
        chainId: 137,
        image: '/images/ludo_3d.jpg',
        contract: '0x0137...0003',
        isOnchain: false,
      },
      {
        id: 'vault-arb-valkyrie',
        tokenId: '004',
        name: 'Valkyrie Checkers Grid',
        collection: 'Arcade Starter Vault',
        chain: 'Arbitrum',
        chainId: 42161,
        image: '/images/checkers_3d.jpg',
        contract: '0x4216...0004',
        isOnchain: false,
      },
      {
        id: 'vault-opt-sentinel',
        tokenId: '005',
        name: 'Snooker Green Velvet',
        collection: 'Arcade Starter Vault',
        chain: 'Optimism',
        chainId: 10,
        image: '/images/snooker_3d.jpg',
        contract: '0x0010...0005',
        isOnchain: false,
      },
      {
        id: 'vault-champion-trophy',
        tokenId: '006',
        name: 'Gold Championship Trophy',
        collection: 'Arcade Starter Vault',
        chain: 'Base',
        chainId: 8453,
        image: '/images/gold_trophy.jpg',
        contract: '0x8453...0006',
        isOnchain: false,
      },
    ];

    // Combine onchain NFTs first, followed by starter vault skins
    const combined = [...realOnchainNfts, ...starterVaultSkins];

    return res.status(200).json({
      success: true,
      owner: cleanAddr,
      onchainCount: realOnchainNfts.length,
      totalCount: combined.length,
      nfts: combined,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to fetch wallet NFTs' });
  }
}
