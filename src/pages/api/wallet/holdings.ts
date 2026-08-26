import { NextApiRequest, NextApiResponse } from 'next';

const CHAINS = [
  { name: 'Base Sepolia', chainId: 84532, rpc: 'https://sepolia.base.org', base: 'https://base-sepolia.blockscout.com/api/v2' },
  { name: 'Ink Sepolia', chainId: 763373, rpc: 'https://rpc-gel-sepolia.inkonchain.com', base: 'https://explorer-sepolia.inkonchain.com/api/v2' },
  { name: 'Sepolia', chainId: 11155111, rpc: 'https://rpc.sepolia.org', base: 'https://eth-sepolia.blockscout.com/api/v2' },
  { name: 'Arbitrum Sepolia', chainId: 421614, rpc: 'https://sepolia-rollup.arbitrum.io/rpc', base: 'https://arbitrum-sepolia.blockscout.com/api/v2' },
  { name: 'Base', chainId: 8453, rpc: 'https://mainnet.base.org', base: 'https://base.blockscout.com/api/v2' },
  { name: 'Ink', chainId: 57073, rpc: 'https://rpc-gel.inkonchain.com', base: 'https://explorer.inkonchain.com/api/v2' },
  { name: 'Arbitrum', chainId: 42161, rpc: 'https://arb1.arbitrum.io/rpc', base: 'https://arbitrum.blockscout.com/api/v2' },
];

function normalizeImageUrl(url: string | null | undefined): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  if (
    trimmed.startsWith('ipfs://') ||
    trimmed.startsWith('ar://') ||
    trimmed.includes('/ipfs/') ||
    trimmed.includes('.ipfs.') ||
    trimmed.includes('dweb.link') ||
    trimmed.includes('pinata.cloud') ||
    trimmed.includes('arweave.net') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return `/api/image-proxy?url=${encodeURIComponent(trimmed)}`;
  }

  return trimmed;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Force no-cache
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  try {
    const { address, chain = 'Base' } = req.query;
    const userAddress = String(address || '').trim().toLowerCase();

    if (!userAddress || !/^0x[a-fA-F0-9]{40}$/.test(userAddress)) {
      return res.status(400).json({ error: 'Valid wallet address required' });
    }

    const tokensMap = new Map<string, {
      symbol: string;
      name: string;
      balance: string;
      contractAddress?: string;
      decimals: number;
      icon: string;
      chain: string;
      chainId: number;
    }>();

    // 1. Fetch Native Gas Token Balances across supported networks
    await Promise.all(
      CHAINS.map(async (c) => {
        try {
          const balanceRes = await fetch(c.rpc, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              method: 'eth_getBalance',
              params: [userAddress, 'latest'],
            }),
          });
          const balanceData = await balanceRes.json();
          if (balanceData?.result) {
            const wei = BigInt(balanceData.result);
            if (wei > BigInt(0)) {
              const formatted = (Number(wei) / 1e18).toFixed(4);
              tokensMap.set(`ETH_${c.chainId}`, {
                symbol: 'ETH',
                name: `${c.name} Native`,
                balance: formatted,
                decimals: 18,
                icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
                chain: c.name,
                chainId: c.chainId,
              });
            }
          }
        } catch (err) {
          // ignore RPC query failure
        }
      })
    );

    // Fallback if no native balance found
    if (tokensMap.size === 0) {
      tokensMap.set('ETH_84532', {
        symbol: 'ETH',
        name: 'Base Sepolia Native',
        balance: '0.0000',
        decimals: 18,
        icon: 'https://assets.coingecko.com/coins/images/279/small/ethereum.png',
        chain: 'Base Sepolia',
        chainId: 84532,
      });
    }

    // 2. Fetch User ERC-20 Token Balances across chain indexers
    await Promise.all(
      CHAINS.map(async (c) => {
        try {
          const tokenRes = await fetch(`${c.base}/addresses/${userAddress}/token-balances`, {
            headers: { Accept: 'application/json' },
          });

          if (tokenRes.ok) {
            const data = await tokenRes.json();
            const items = Array.isArray(data) ? data : data.items || [];

            for (const item of items) {
              const token = item.token || item;
              const decimals = Number(token.decimals || 18);
              const rawVal = BigInt(item.value || '0');
              const formatted = (Number(rawVal) / Math.pow(10, decimals)).toFixed(decimals <= 6 ? 2 : 4);
              const sym = token.symbol || 'ERC20';
              const contractAddr = token.address_hash || token.address || '';
              const key = `${sym}_${c.chainId}_${contractAddr.toLowerCase()}`;

              if (rawVal > BigInt(0)) {
                tokensMap.set(key, {
                  symbol: sym,
                  name: token.name || sym,
                  balance: formatted,
                  contractAddress: contractAddr,
                  decimals,
                  icon: normalizeImageUrl(token.icon_url) || 'https://assets.coingecko.com/coins/images/6319/small/usdc.png',
                  chain: c.name,
                  chainId: c.chainId,
                });
              }
            }
          }
        } catch (e) {
          // ignore indexer failure
        }
      })
    );

    // 3. Fetch User NFT Holdings across chain indexers
    const nfts: Array<{
      contractAddress: string;
      tokenId: string;
      name: string;
      collectionName: string;
      image: string;
      chain: string;
      chainId: number;
    }> = [];

    await Promise.all(
      CHAINS.map(async (c) => {
        try {
          const nftRes = await fetch(`${c.base}/addresses/${userAddress}/nft?type=ERC-721`, {
            headers: { Accept: 'application/json' },
          });

          if (nftRes.ok) {
            const data = await nftRes.json();
            const items = Array.isArray(data) ? data : data.items || [];

            for (const item of items) {
              const token = item.token || item;
              const metadata = item.metadata || token.metadata || {};
              const img = normalizeImageUrl(item.image_url || metadata.image || token.icon_url);
              
              nfts.push({
                contractAddress: token.address_hash || token.address || item.token_address || '',
                tokenId: String(item.id || item.token_id || '1'),
                name: item.name || metadata.name || `${token.name || 'NFT'} #${item.id || '1'}`,
                collectionName: token.name || 'NFT Collection',
                image: img || '/images/chess_3d.jpg',
                chain: c.name,
                chainId: c.chainId,
              });
            }
          }
        } catch (e) {
          // ignore
        }
      })
    );

    return res.status(200).json({
      success: true,
      address: userAddress,
      chain,
      tokens: Array.from(tokensMap.values()),
      nfts,
    });
  } catch (error: any) {
    console.error('Error scanning wallet holdings:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Internal server error',
      tokens: [],
      nfts: [],
    });
  }
}
