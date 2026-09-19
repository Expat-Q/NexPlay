import { NextApiRequest, NextApiResponse } from 'next';

// Universal Multi-Chain EVM Indexers & RPCs
const EVM_INDEXERS = [
  { chain: 'HyperEVM', chainId: 998, base: 'https://hyperliquid.cloud.blockscout.com/api/v2', rpc: 'https://rpc.hyperliquid.xyz/evm' },
  { chain: 'Ink', chainId: 57073, base: 'https://explorer.inkonchain.com/api/v2', rpc: 'https://rpc-gel.inkonchain.com' },
  { chain: 'Base', chainId: 8453, base: 'https://base.blockscout.com/api/v2', rpc: 'https://mainnet.base.org' },
  { chain: 'Ethereum', chainId: 1, base: 'https://eth.blockscout.com/api/v2', rpc: 'https://cloudflare-eth.com' },
  { chain: 'Arbitrum One', chainId: 42161, base: 'https://arbitrum.blockscout.com/api/v2', rpc: 'https://arb1.arbitrum.io/rpc' },
  { chain: 'Polygon', chainId: 137, base: 'https://polygon.blockscout.com/api/v2', rpc: 'https://polygon-rpc.com' },
  { chain: 'Optimism', chainId: 10, base: 'https://optimism.blockscout.com/api/v2', rpc: 'https://mainnet.optimism.io' },
  { chain: 'Blast', chainId: 81457, base: 'https://blast.blockscout.com/api/v2', rpc: 'https://rpc.blast.io' },
  { chain: 'Zora', chainId: 7777777, base: 'https://zora.blockscout.com/api/v2', rpc: 'https://rpc.zora.energy' },
  { chain: 'ApeChain', chainId: 33139, base: 'https://apescan.io/api/v2', rpc: 'https://rpc.apechain.com' },
  { chain: 'Robinhood Chain', chainId: 4663, base: 'https://robinhoodchain.blockscout.com/api/v2', rpc: 'https://rpc.mainnet.chain.robinhood.com' },
  { chain: 'Base Sepolia', chainId: 84532, base: 'https://base-sepolia.blockscout.com/api/v2', rpc: 'https://sepolia.base.org' },
  { chain: 'Ink Sepolia', chainId: 763373, base: 'https://explorer-sepolia.inkonchain.com/api/v2', rpc: 'https://rpc-gel-sepolia.inkonchain.com' },
];

// In-memory collection response cache (60s TTL) to prevent rate limit exhaustion
const collectionCache = new Map<string, { data: any; expiry: number }>();
const CACHE_TTL_MS = 60 * 1000;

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

function decodeAbiString(hexResult: string): string {
  if (!hexResult || hexResult === '0x') return '';
  const clean = hexResult.startsWith('0x') ? hexResult.slice(2) : hexResult;
  if (clean.length < 128) {
    return Buffer.from(clean, 'hex').toString('utf8').replace(/\0/g, '').trim();
  }
  try {
    const lengthHex = clean.slice(64, 128);
    const length = parseInt(lengthHex, 16);
    if (!isNaN(length) && length > 0 && length < 10000) {
      const dataHex = clean.slice(128, 128 + length * 2);
      return Buffer.from(dataHex, 'hex').toString('utf8').replace(/\0/g, '').trim();
    }
  } catch (e) {
    // fallback
  }
  return Buffer.from(clean.slice(128), 'hex').toString('utf8').replace(/\0/g, '').trim();
}
async function fetchOnchainMetadata(rawUri: string): Promise<{ image: string; name: string; description: string }> {
  try {
    let fetchUrls: string[] = [];
    const trimmed = rawUri.trim();
    if (trimmed.startsWith('ipfs://')) {
      const cidPath = trimmed.replace('ipfs://', '');
      fetchUrls = [
        `https://gateway.pinata.cloud/ipfs/${cidPath}`,
        `https://ipfs.io/ipfs/${cidPath}`,
        `https://4everland.io/ipfs/${cidPath}`,
      ];
    } else if (trimmed.startsWith('ar://')) {
      fetchUrls = [`https://arweave.net/${trimmed.replace('ar://', '')}`];
    } else if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      fetchUrls = [trimmed];
    }

    for (const url of fetchUrls) {
      try {
        const res = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' },
          signal: AbortSignal.timeout(5000),
        });
        if (res.ok) {
          const meta = await res.json();
          return {
            image: meta.image || meta.image_url || '',
            name: meta.name || '',
            description: meta.description || '',
          };
        }
      } catch (e) {
        // try next
      }
    }
  } catch (e) {
    // Ignore metadata fetch error
  }
  return { image: '', name: '', description: '' };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Force no-cache
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  try {
    const { query, address, slug } = req.query;
    const rawInput = String(query || address || slug || '').trim();

    if (!rawInput) {
      return res.status(400).json({ success: false, error: 'Contract address or slug is required' });
    }

    let cleanAddress = rawInput.toLowerCase();
    let detectedSlug = '';

    // 1. Detect OpenSea URL
    if (rawInput.includes('opensea.io/collection/')) {
      detectedSlug = rawInput.split('opensea.io/collection/')[1]?.split('/')[0]?.split('?')[0]?.toLowerCase() || '';
    } else if (rawInput.includes('opensea.io/assets/')) {
      const parts = rawInput.split('opensea.io/assets/')[1]?.split('/');
      if (parts && parts.length >= 2) {
        cleanAddress = parts[1].toLowerCase();
      }
    }

    const isEvmAddress = /^0x[a-fA-F0-9]{40}$/i.test(cleanAddress);

    // 2. Parallel Multi-Chain EVM Indexer Query (Fast 4s Timeout)
    if (isEvmAddress) {
      const promises = EVM_INDEXERS.map(async (indexer) => {
        try {
          const tokenRes = await fetch(`${indexer.base}/tokens/${cleanAddress}`, {
            headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0' },
            signal: AbortSignal.timeout(3500),
          });

          if (tokenRes.ok) {
            const token = await tokenRes.json();
            if (token && (token.name || token.symbol)) {
              let img = normalizeImageUrl(token.icon_url);
              let desc = '';
              let extUrl = '';

              // Query instances for first NFT artwork & metadata
              try {
                const instRes = await fetch(`${indexer.base}/tokens/${cleanAddress}/instances`, {
                  headers: { 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0' },
                  signal: AbortSignal.timeout(3500),
                });
                if (instRes.ok) {
                  const instData = await instRes.json();
                  const firstItem = instData.items?.[0];
                  if (firstItem) {
                    img = normalizeImageUrl(firstItem.image_url || firstItem.metadata?.image || img);
                    desc = firstItem.metadata?.description || '';
                    extUrl = firstItem.external_app_url || firstItem.metadata?.external_url || '';
                  }
                }
              } catch (instErr) {
                // Ignore instance timeout
              }

              let twitter = '';
              let discord = '';
              let telegram = '';
              let website = '';

              if (extUrl) {
                if (extUrl.includes('x.com') || extUrl.includes('twitter.com')) {
                  twitter = extUrl;
                } else if (extUrl.includes('discord.gg') || extUrl.includes('discord.com')) {
                  discord = extUrl;
                } else if (extUrl.includes('t.me') || extUrl.includes('telegram.me')) {
                  telegram = extUrl;
                } else {
                  website = extUrl;
                }
              }

              return {
                name: token.name || 'NFT Collection',
                slug: (token.name || cleanAddress.slice(0, 10)).toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                symbol: token.symbol || 'NFT',
                chain: indexer.chain,
                chainId: indexer.chainId,
                contractAddress: token.address_hash || cleanAddress,
                totalSupply: Number(token.total_supply) || 0,
                holders: String(token.holders_count || '0'),
                avatar: img || '',
                banner: img || '',
                twitter,
                discord,
                telegram,
                website,
                description: desc || `${token.name} on ${indexer.chain}.`,
                verified: true,
              };
            }
          }
        } catch (chainErr) {
          // Continue probing
        }
        return null;
      });

      const results = await Promise.all(promises);
      const matched = results.find((r) => r !== null);

      if (matched) {
        return res.status(200).json({
          success: true,
          collection: matched,
        });
      }

      // 3. On-chain JSON-RPC eth_call probe for name(), symbol(), and tokenURI(1) across all chains (including HyperEVM)
      for (const indexer of EVM_INDEXERS) {
        try {
          const rpcRes = await fetch(indexer.rpc, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              jsonrpc: '2.0',
              id: 1,
              method: 'eth_call',
              params: [{ to: cleanAddress, data: '0x06fdde03' }, 'latest'], // name()
            }),
            signal: AbortSignal.timeout(3000),
          });
          const rpcData = await rpcRes.json();
          if (rpcData?.result && rpcData.result !== '0x') {
            const decodedName = decodeAbiString(rpcData.result);
            
            if (decodedName) {
              let onchainImage = '';
              let onchainDesc = '';

              // Probe tokenURI(1) on this chain
              try {
                const uriRes = await fetch(indexer.rpc, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    jsonrpc: '2.0',
                    id: 2,
                    method: 'eth_call',
                    params: [{ to: cleanAddress, data: '0xc87b56dd0000000000000000000000000000000000000000000000000000000000000001' }, 'latest'], // tokenURI(1)
                  }),
                  signal: AbortSignal.timeout(3000),
                });
                const uriData = await uriRes.json();
                if (uriData?.result && uriData.result !== '0x') {
                  const rawUri = decodeAbiString(uriData.result);
                  if (rawUri) {
                    const meta = await fetchOnchainMetadata(rawUri);
                    if (meta.image) {
                      onchainImage = normalizeImageUrl(meta.image);
                    }
                    if (meta.description) {
                      onchainDesc = meta.description;
                    }
                  }
                }
              } catch (uriErr) {
                // Ignore tokenURI error
              }

              return res.status(200).json({
                success: true,
                collection: {
                  name: decodedName,
                  slug: decodedName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                  chain: indexer.chain,
                  chainId: indexer.chainId,
                  contractAddress: cleanAddress,
                  avatar: onchainImage || '',
                  banner: onchainImage || '',
                  twitter: '',
                  discord: '',
                  telegram: '',
                  website: '',
                  floorPrice: '0 ETH',
                  totalSupply: 0,
                  verified: true,
                  description: onchainDesc || `${decodedName} on ${indexer.chain}.`,
                },
              });
            }
          }
        } catch (rpcErr) {
          // Continue probing
        }
      }
    }

    // 4. OpenSea API v2 Query
    const openseaApiKey = process.env.OPENSEA_API_KEY || '';
    const osHeaders: Record<string, string> = {
      'Accept': 'application/json',
      'User-Agent': 'Mozilla/5.0',
    };
    if (openseaApiKey && openseaApiKey !== 'your_opensea_api_key_here') {
      osHeaders['x-api-key'] = openseaApiKey;
    }

    if (detectedSlug || (!isEvmAddress && rawInput)) {
      const baseSlug = (detectedSlug || rawInput).trim();
      const cacheKey = baseSlug.toLowerCase();
      const cached = collectionCache.get(cacheKey);
      if (cached && cached.expiry > Date.now()) {
        return res.status(200).json({ success: true, collection: cached.data });
      }

      const slugCandidates = [
        baseSlug,
        baseSlug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
        baseSlug.toLowerCase().replace(/[^a-z0-9]/g, ''),
      ].filter((s, idx, arr) => s.length > 0 && arr.indexOf(s) === idx);

      // Helper to enrich collection with live OpenSea /stats
      const enrichWithOpenSeaStats = async (rawCol: any, targetSlug: string, chainName = 'Base', chainIdNum = 8453) => {
        let stats: any = null;
        try {
          const statsRes = await fetch(`https://api.opensea.io/api/v2/collections/${targetSlug}/stats`, {
            headers: osHeaders,
            signal: AbortSignal.timeout(2500),
          });
          if (statsRes.ok) {
            stats = await statsRes.json();
          }
        } catch {}

        const floor = stats?.total?.floor_price ?? rawCol.stats?.total?.floor_price ?? 0;
        const volume = stats?.intervals?.[0]?.volume ?? stats?.total?.volume ?? 0;
        const totalVolume = stats?.total?.volume ?? volume;
        const sales = stats?.intervals?.[0]?.sales ?? stats?.total?.sales ?? 0;
        const holders = stats?.total?.num_owners ?? rawCol.stats?.total?.num_owners ?? 0;
        const supply = rawCol.total_supply ?? rawCol.stats?.total?.total_supply ?? 0;
        const validContract = rawCol.contracts?.[0]?.address || (/^0x[a-fA-F0-9]{40}$/.test(cleanAddress) ? cleanAddress : '');

        return {
          name: rawCol.name || rawCol.collection,
          slug: rawCol.collection || targetSlug,
          chain: chainName,
          chainId: chainIdNum,
          contractAddress: validContract,
          avatar: normalizeImageUrl(rawCol.image_url) || '',
          banner: normalizeImageUrl(rawCol.banner_image_url) || '',
          twitter: rawCol.twitter_username ? `https://x.com/${rawCol.twitter_username}` : '',
          discord: rawCol.discord_url || '',
          telegram: rawCol.telegram_url || '',
          website: rawCol.project_url || '',
          floorPrice: floor ? `${floor} ETH` : '0 ETH',
          volume: Number(volume) || 0,
          totalVolume: Number(totalVolume) || 0,
          sales: Number(sales) || 0,
          holders: Number(holders) || 0,
          totalSupply: Number(supply) || 0,
          verified: Boolean(rawCol.safelist_status === 'verified'),
          description: rawCol.description || '',
        };
      };

      // Try exact slug candidates
      for (const slugToQuery of slugCandidates) {
        try {
          const osRes = await fetch(`https://api.opensea.io/api/v2/collections/${slugToQuery}`, {
            headers: osHeaders,
            signal: AbortSignal.timeout(3500),
          });
          if (osRes.ok) {
            const col = await osRes.json();
            if (col && (col.name || col.collection)) {
              const enriched = await enrichWithOpenSeaStats(
                col,
                col.collection || slugToQuery,
                col.contracts?.[0]?.chain || 'Base',
                8453
              );
              collectionCache.set(cacheKey, { data: enriched, expiry: Date.now() + CACHE_TTL_MS });
              return res.status(200).json({
                success: true,
                collection: enriched,
              });
            }
          }
        } catch (osErr) {
          // Timeout or fail
        }
      }

      // Try searching collections on OpenSea across chains (Base, Ethereum)
      try {
        const chainsToSearch = ['base', 'ethereum', 'polygon', 'arbitrum'];
        for (const c of chainsToSearch) {
          const searchUrl = `https://api.opensea.io/api/v2/collections?chain=${c}&limit=50`;
          const searchRes = await fetch(searchUrl, {
            headers: osHeaders,
            signal: AbortSignal.timeout(3000),
          });
          if (searchRes.ok) {
            const data = await searchRes.json();
            const cols = data.collections || [];
            const queryLower = baseSlug.toLowerCase();
            const matched = cols.find((cItem: any) => 
              (cItem.name && cItem.name.toLowerCase().includes(queryLower)) ||
              (cItem.collection && cItem.collection.toLowerCase().includes(queryLower))
            );
            if (matched) {
              const chainName = c.charAt(0).toUpperCase() + c.slice(1);
              const chainIdNum = c === 'base' ? 8453 : c === 'ethereum' ? 1 : c === 'polygon' ? 137 : 42161;
              const enriched = await enrichWithOpenSeaStats(
                matched,
                matched.collection,
                chainName,
                chainIdNum
              );
              collectionCache.set(cacheKey, { data: enriched, expiry: Date.now() + CACHE_TTL_MS });
              return res.status(200).json({
                success: true,
                collection: enriched,
              });
            }
          }
        }
      } catch (searchErr) {
        // Fallback
      }
    }

    // 5. Fail Fast with clear error message (NO FAKE PLACEHOLDERS)
    return res.status(404).json({
      success: false,
      error: 'Failed to fetch data. Please check the contract address or enter details manually.',
    });

  } catch (error: any) {
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch data. Request timed out or network error.',
    });
  }
}
