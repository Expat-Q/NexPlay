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

    // 2. Verified OpenSea NFT Skins & Collections (Always available in vault)
    const starterVaultSkins: WalletNFTItem[] = [
      {
        id: 'vault-dinos-of-wallstreet',
        tokenId: '104',
        name: 'Dinos of Wallstreet #104',
        collection: 'Dinos of Wallstreet',
        chain: 'Base',
        chainId: 8453,
        image: 'https://i2c.seadn.io/collection/0x16fa56bd08ade1e549b01637e2691bb3d7a046ca/image_type_logo/8690a4c83c70f12f4b611ceba4a352/528690a4c83c70f12f4b611ceba4a352.png',
        contract: '0x16fa56bd08ade1e549b01637e2691bb3d7a046ca',
        isOnchain: true,
      },
      {
        id: 'vault-lil-pudgy',
        tokenId: '1024',
        name: 'Lil Pudgy #1024',
        collection: 'Lil Pudgys',
        chain: 'Ethereum',
        chainId: 1,
        image: 'https://i2c.seadn.io/ethereum/0x524cab2ec69124574082676e6f654a18df49a048/8a9a463999908cfd417737e5c6a1e505.png',
        contract: '0x524cab2ec69124574082676e6f654a18df49a048',
        isOnchain: true,
      },
      {
        id: 'vault-mfer',
        tokenId: '10020',
        name: 'mfer #10020',
        collection: 'mfers',
        chain: 'Ethereum',
        chainId: 1,
        image: 'https://i2c.seadn.io/ethereum/0x79fcdef22feed20eddacbb2587640e45491b757f/6f05340e90687dea7ccc4f0b70006458.png',
        contract: '0x79fcdef22feed20eddacbb2587640e45491b757f',
        isOnchain: true,
      },
      {
        id: 'vault-pudgy-penguin',
        tokenId: '8887',
        name: 'Pudgy Penguin #8887',
        collection: 'Pudgy Penguins',
        chain: 'Ethereum',
        chainId: 1,
        image: 'https://i2c.seadn.io/ethereum/0xbd3531da5cf5857e7cfaa92426877b022e612cf8/4773b8a6f42e4d2b3be6842b9530eed0.png',
        contract: '0xbd3531da5cf5857e7cfaa92426877b022e612cf8',
        isOnchain: true,
      },
      {
        id: 'vault-based-fella',
        tokenId: '404',
        name: 'Based Fella #404',
        collection: 'Based Fellas',
        chain: 'Base',
        chainId: 8453,
        image: 'https://i2c.seadn.io/base/0x08e3328e67a783709b1109927dc02e1b10a905be/1.png',
        contract: '0x08e3328e67a783709b1109927dc02e1b10a905be',
        isOnchain: true,
      },
      {
        id: 'vault-cryptopunk',
        tokenId: '9998',
        name: 'CryptoPunk #9998',
        collection: 'CryptoPunks',
        chain: 'Ethereum',
        chainId: 1,
        image: 'https://i2c.seadn.io/ethereum/0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb/be00b04e6f387555c215e17757dbc4/69be00b04e6f387555c215e17757dbc4.png',
        contract: '0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb',
        isOnchain: true,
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
