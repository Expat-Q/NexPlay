import type { NextApiRequest, NextApiResponse } from 'next';
import { SUPPORTED_CHAINS_INDEX, deriveNFTColor, deriveNFTAura, WalletNFTItem } from '@/lib/nftDiscovery';
import { inspectNFTForScam } from '@/lib/nftSecurity';
import { OPENSEA_CHARACTERS } from '@/utils/user';

// Simple High-Speed In-Memory Cache (60-second TTL)
interface CacheEntry {
  timestamp: number;
  data: {
    nfts: WalletNFTItem[];
    executionTimeMs: number;
    chainsScanned: number;
    chainsSucceeded: number;
    chainsFailed: number;
    spamFilteredCount: number;
    chainBreakdown: Record<string, number>;
  };
}

const DISCOVERY_CACHE = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60 * 1000; // 60 seconds

// Multi-Gateway IPFS and Decentralized Storage Normalizer
function resolveDecentralizedMedia(rawUrl?: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();

  // 1. Data URLs & Local Assets
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('data:application/json') || trimmed.startsWith('/images/')) {
    return trimmed;
  }

  // 2. IPFS URI Schemes
  if (trimmed.startsWith('ipfs://')) {
    const cleanCid = trimmed.replace('ipfs://', '').replace(/^ipfs\//, '');
    return `https://ipfs.io/ipfs/${cleanCid}`;
  }

  // 3. Arweave URI Schemes
  if (trimmed.startsWith('ar://')) {
    const arId = trimmed.replace('ar://', '');
    return `https://arweave.net/${arId}`;
  }

  // 4. Embedded /ipfs/ paths
  if (trimmed.includes('/ipfs/')) {
    return trimmed;
  }

  // 5. Standard HTTP / HTTPS URLs
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  return null;
}

// Convert Curated Starter Characters to standard WalletNFTItem format
const CURATED_STARTER_ITEMS: WalletNFTItem[] = OPENSEA_CHARACTERS.map((char, index) => {
  const color = deriveNFTColor(char.name + char.collection);
  return {
    id: `curated-${char.id}`,
    tokenId: `${index + 100}`,
    name: char.name,
    collection: char.collection,
    chain: char.chain || 'Base',
    chainId: char.chain === 'Ethereum' ? 1 : 8453,
    image: char.image,
    contract: char.contractAddress || '0x0000000000000000000000000000000000000000',
    isOnchain: true,
    isCurated: true,
    isSpam: false,
    tokenType: 'ERC-721',
    description: `Official ${char.collection} curated playable character skin.`,
    auraTier: deriveNFTAura({ name: char.name, collection: char.collection, isOnchain: true }),
    signatureColor: color,
    pieceStyleSuggestion: index % 2 === 0 ? 'cyber_mecha' : 'obsidian_gold',
    arenaSuggestion: index % 3 === 0 ? 'cyber_rooftop' : 'casino_penthouse',
    trailVfxSuggestion: index % 2 === 0 ? 'blue_lightning' : 'fire_ember',
  };
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const startTime = Date.now();
  const { address, refresh, chain, includeSpam } = req.query;

  if (!address || typeof address !== 'string' || !address.startsWith('0x')) {
    return res.status(400).json({ error: 'Valid EVM wallet address is required' });
  }

  const cleanAddr = address.toLowerCase();
  const allowSpam = includeSpam === 'true';
  const cacheKey = `${cleanAddr}:${chain || 'all'}:${allowSpam ? 'with_spam' : 'safe_only'}`;

  // Check In-Memory Cache unless ?refresh=true is explicitly provided
  if (refresh !== 'true' && DISCOVERY_CACHE.has(cacheKey)) {
    const entry = DISCOVERY_CACHE.get(cacheKey)!;
    if (Date.now() - entry.timestamp < CACHE_TTL_MS) {
      return res.status(200).json({
        success: true,
        cached: true,
        owner: cleanAddr,
        ...entry.data,
        totalCount: entry.data.nfts.length,
        onchainCount: entry.data.nfts.filter(n => !n.isCurated).length,
        curatedCount: entry.data.nfts.filter(n => n.isCurated).length,
      });
    }
  }

  try {
    const realOnchainNfts: WalletNFTItem[] = [];
    const seenIds = new Set<string>();
    const chainBreakdown: Record<string, number> = {};
    let chainsSucceeded = 0;
    let chainsFailed = 0;
    let spamFilteredCount = 0;

    // Filter indexers if specific chain was queried
    const targetIndexers = chain
      ? SUPPORTED_CHAINS_INDEX.filter(c => c.slug.toLowerCase() === String(chain).toLowerCase() || c.name.toLowerCase() === String(chain).toLowerCase())
      : SUPPORTED_CHAINS_INDEX;

    // Execute parallel non-blocking queries across all 16+ EVM indexers with a 4-second timeout limit
    const fetchPromises = targetIndexers.map(async (chainObj) => {
      try {
        const endpoint = `${chainObj.url}/addresses/${cleanAddr}/nft?type=ERC-721%2CERC-1155`;
        const resp = await fetch(endpoint, {
          headers: { 
            accept: 'application/json',
            'User-Agent': 'NexPlay-MultiChain-Engine/2.0'
          },
          signal: AbortSignal.timeout(4000),
        });

        if (!resp.ok) {
          chainsFailed++;
          return { items: [], spamCount: 0, chainName: chainObj.name };
        }

        const data = await resp.json();
        const items = data.items || [];
        const chainNFTs: WalletNFTItem[] = [];
        let localSpamCount = 0;

        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const rawImage =
            item.image_url ||
            item.metadata?.image ||
            item.metadata?.image_url ||
            item.metadata?.image_data ||
            item.animation_url ||
            item.metadata?.animation_url;

          const resolved = resolveDecentralizedMedia(rawImage);
          if (!resolved) continue;

          const tokenName =
            item.metadata?.name ||
            `${item.token?.name || 'NFT'} #${item.id || i + 1}`;
          const collectionName = item.token?.name || chainObj.name;
          const contractAddr = item.token?.address || '';
          const tokenId = item.id ? String(item.id) : `${i + 1}`;
          const uniqueId = `onchain-${chainObj.slug}-${contractAddr}-${tokenId}`;

          const candidateNFT: Partial<WalletNFTItem> = {
            id: uniqueId,
            tokenId,
            name: tokenName,
            collection: collectionName,
            chain: chainObj.name,
            chainId: chainObj.chainId,
            image: resolved,
            contract: contractAddr,
            description: item.metadata?.description || undefined,
            attributes: item.metadata?.attributes || undefined,
          };

          // Run Anti-Scam & Phishing Inspection Shield
          const securityCheck = inspectNFTForScam(candidateNFT);

          if (securityCheck.isSpam) {
            localSpamCount++;
            if (!allowSpam) {
              // Exclude scam token from production output
              continue;
            }
          }

          const sigColor = deriveNFTColor(tokenName + contractAddr);
          const aura = deriveNFTAura({ name: tokenName, collection: collectionName, isOnchain: true });

          chainNFTs.push({
            id: uniqueId,
            tokenId,
            name: tokenName,
            collection: collectionName,
            chain: chainObj.name,
            chainId: chainObj.chainId,
            image: resolved,
            animationUrl: resolveDecentralizedMedia(item.animation_url || item.metadata?.animation_url) || undefined,
            contract: contractAddr,
            isOnchain: true,
            isCurated: false,
            isSpam: securityCheck.isSpam,
            spamReason: securityCheck.reason,
            tokenType: item.token?.type || 'ERC-721',
            description: item.metadata?.description || undefined,
            attributes: item.metadata?.attributes || undefined,
            auraTier: aura,
            signatureColor: sigColor,
            pieceStyleSuggestion: 'cyber_mecha',
            arenaSuggestion: 'cyber_rooftop',
            trailVfxSuggestion: 'blue_lightning',
          });
        }

        chainsSucceeded++;
        return { items: chainNFTs, spamCount: localSpamCount, chainName: chainObj.name };
      } catch (e) {
        chainsFailed++;
        return { items: [], spamCount: 0, chainName: chainObj.name };
      }
    });

    const results = await Promise.allSettled(fetchPromises);

    for (const resItem of results) {
      if (resItem.status === 'fulfilled' && resItem.value) {
        const { items, spamCount, chainName } = resItem.value;
        spamFilteredCount += spamCount;
        chainBreakdown[chainName] = items.length;

        for (const nft of items) {
          if (!seenIds.has(nft.id)) {
            seenIds.add(nft.id);
            realOnchainNfts.push(nft);
          }
        }
      }
    }

    // Merge clean onchain NFTs with curated starter items for instant usability
    const finalNFTList = [...realOnchainNfts, ...CURATED_STARTER_ITEMS];
    const executionTimeMs = Date.now() - startTime;

    const payload = {
      nfts: finalNFTList,
      executionTimeMs,
      chainsScanned: targetIndexers.length,
      chainsSucceeded,
      chainsFailed,
      spamFilteredCount,
      chainBreakdown,
    };

    // Store in LRU cache
    DISCOVERY_CACHE.set(cacheKey, {
      timestamp: Date.now(),
      data: payload,
    });

    return res.status(200).json({
      success: true,
      cached: false,
      owner: cleanAddr,
      totalCount: finalNFTList.length,
      onchainCount: realOnchainNfts.length,
      curatedCount: CURATED_STARTER_ITEMS.length,
      ...payload,
    });
  } catch (error: any) {
    console.error('Multi-Chain Discovery Engine Error:', error);
    // Graceful fallback to curated starter items
    return res.status(200).json({
      success: true,
      fallback: true,
      owner: cleanAddr,
      totalCount: CURATED_STARTER_ITEMS.length,
      onchainCount: 0,
      curatedCount: CURATED_STARTER_ITEMS.length,
      nfts: CURATED_STARTER_ITEMS,
      executionTimeMs: Date.now() - startTime,
      chainsScanned: SUPPORTED_CHAINS_INDEX.length,
      chainsSucceeded: 0,
      chainsFailed: SUPPORTED_CHAINS_INDEX.length,
      spamFilteredCount: 0,
      chainBreakdown: {},
    });
  }
}
