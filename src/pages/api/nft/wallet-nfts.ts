import type { NextApiRequest, NextApiResponse } from 'next';
import { 
  SUPPORTED_CHAINS_INDEX, 
  deriveNFTColor, 
  deriveNFTAura, 
  WalletNFTItem, 
  resolveNftImageUrl, 
  NFT_PLACEHOLDER_IMAGE,
  evaluateNftTrust
} from '../../../lib/nftDiscovery';
import { inspectNFTForScam } from '../../../lib/nftSecurity';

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
        onchainCount: entry.data.nfts.length,
        curatedCount: 0,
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

          const resolved = rawImage ? resolveNftImageUrl(rawImage) : NFT_PLACEHOLDER_IMAGE;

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

          // Run Multi-Layered NFT Trust & Phishing Shield
          const trustAssessment = evaluateNftTrust({
            ...candidateNFT,
            isSpamProviderFlag: item.is_spam || item.possible_spam || false
          });

          if (trustAssessment.trustStatus === 'suspicious' || trustAssessment.trustStatus === 'blocked') {
            localSpamCount++;
            if (!allowSpam) {
              // Hide scam/spam tokens from default wallet display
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
            animationUrl: item.animation_url || item.metadata?.animation_url ? resolveNftImageUrl(item.animation_url || item.metadata?.animation_url) : undefined,
            contract: contractAddr,
            isOnchain: true,
            isCurated: false,
            isSpam: trustAssessment.trustStatus === 'suspicious' || trustAssessment.trustStatus === 'blocked',
            spamReason: trustAssessment.reasons.join('; '),
            trustStatus: trustAssessment.trustStatus,
            displayStatus: trustAssessment.displayStatus,
            ownershipStatus: trustAssessment.ownershipStatus,
            isAvatarEligible: trustAssessment.isAvatarEligible,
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

    const executionTimeMs = Date.now() - startTime;

    const payload = {
      nfts: realOnchainNfts,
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
      totalCount: realOnchainNfts.length,
      onchainCount: realOnchainNfts.length,
      curatedCount: 0,
      ...payload,
    });
  } catch (error: any) {
    console.error('Multi-Chain Discovery Engine Error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to scan on-chain NFTs',
      owner: cleanAddr,
      totalCount: 0,
      onchainCount: 0,
      curatedCount: 0,
      nfts: [],
      executionTimeMs: Date.now() - startTime,
      chainsScanned: SUPPORTED_CHAINS_INDEX.length,
      chainsSucceeded: 0,
      chainsFailed: SUPPORTED_CHAINS_INDEX.length,
      spamFilteredCount: 0,
      chainBreakdown: {},
    });
  }
}
