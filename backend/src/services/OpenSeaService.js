const axios = require('axios');

/**
 * OpenSea API v2 client.
 *
 * Design rules for this service:
 *  - Never invent market data. If a call fails, say so via `source: 'unavailable'`
 *    and let the UI render an error state. A fabricated floor price is worse than
 *    a blank one because the user may act on it.
 *  - Every marketplace response carries `source: 'live' | 'cache' | 'unavailable'`
 *    so callers can tell fresh data from stale.
 *  - OpenSea's API is mainnet-only. There is no base_sepolia identifier, so the
 *    marketplace features require the app to run against Base mainnet (8453).
 */

/** OpenSea chain slug -> numeric EVM chain id. */
const CHAIN_IDS = {
  base: 8453,
  ethereum: 1,
  polygon: 137,
  arbitrum: 42161,
  optimism: 10,
  zora: 7777777,
  blast: 81457,
  avalanche: 43114,
};

/** Chains we sweep when the caller asks for "all". Kept short to bound fan-out. */
const DEFAULT_CHAINS = ['base', 'ethereum', 'polygon', 'arbitrum', 'optimism'];

const VALID_TIMEFRAMES = ['one_hour', 'one_day', 'seven_days', 'thirty_days', 'all_time'];

/** Maps our timeframe values onto the `interval` strings OpenSea returns in /stats. */
const TIMEFRAME_TO_INTERVAL = {
  one_hour: 'one_day', // stats has no hourly bucket; one_day is the closest truth
  one_day: 'one_day',
  seven_days: 'seven_day',
  thirty_days: 'thirty_day',
  all_time: null, // use `total` instead
};

/** Runs `fn` over `items` with at most `limit` in flight. Preserves input order. */
async function mapWithConcurrency(items, limit, fn) {
  const results = new Array(items.length);
  let cursor = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      try {
        results[index] = await fn(items[index], index);
      } catch (err) {
        results[index] = null;
      }
    }
  });

  await Promise.all(workers);
  return results;
}

class OpenSeaService {
  constructor() {
    this.apiKey = process.env.OPENSEA_API_KEY || '';
    this.baseUrl = 'https://api.opensea.io/api/v2';
    this.cache = new Map(); // In-memory cache for rate-limiting protection
    this.supportedChains = Object.keys(CHAIN_IDS);
  }

  get isConfigured() {
    return Boolean(this.apiKey);
  }

  chainIdFor(chainSlug) {
    return CHAIN_IDS[String(chainSlug || '').toLowerCase()] ?? null;
  }

  /**
   * Single entry point for every OpenSea call so the API key, timeout and error
   * shape stay consistent. Throws a tagged Error the callers can report on.
   */
  async request(path, { params, method = 'GET', data, timeout = 8000, retryCount = 0 } = {}) {
    if (!this.isConfigured) {
      const err = new Error('OPENSEA_API_KEY is not configured');
      err.code = 'NOT_CONFIGURED';
      throw err;
    }

    try {
      const response = await axios({
        method,
        url: `${this.baseUrl}${path}`,
        params,
        data,
        headers: {
          'x-api-key': this.apiKey,
          accept: 'application/json',
          ...(data ? { 'content-type': 'application/json' } : {}),
        },
        timeout,
      });
      return response.data;
    } catch (err) {
      const status = err.response?.status;
      if (status === 429 && retryCount < 1) {
        // Back off 1200ms on rate limits and retry once
        await new Promise((resolve) => setTimeout(resolve, 1200));
        return this.request(path, { params, method, data, timeout, retryCount: retryCount + 1 });
      }
      const detail = err.response?.data?.detail || err.response?.data?.message || err.message;
      const wrapped = new Error(`OpenSea ${method} ${path} failed${status ? ` (${status})` : ''}: ${detail}`);
      wrapped.code = status === 429 ? 'RATE_LIMITED' : status === 404 ? 'NOT_FOUND' : 'UPSTREAM_ERROR';
      wrapped.status = status;
      throw wrapped;
    }
  }

  /**
   * Helper to retrieve or set multi-tier cache (In-Memory + MongoDB)
   */
  async getFromCache(key, maxAgeMs = 180000) {
    // 1. Check in-memory RAM cache first
    const memoryEntry = this.cache.get(key);
    if (memoryEntry && Date.now() - memoryEntry.timestamp < maxAgeMs) {
      return memoryEntry.data;
    }

    // 2. Check persistent MongoDB cache
    try {
      const { getDatabase } = require('../config/database.config');
      const db = getDatabase();
      const doc = await db.collection('nft_cache').findOne({ key });
      if (doc && Date.now() - new Date(doc.updatedAt).getTime() < maxAgeMs) {
        this.cache.set(key, { data: doc.data, timestamp: new Date(doc.updatedAt).getTime() });
        return doc.data;
      }
    } catch (e) {
      // Non-blocking fallback
    }

    return null;
  }

  async setInCache(key, data) {
    // 1. Set in RAM
    this.cache.set(key, { data, timestamp: Date.now() });

    // 2. Persist in MongoDB
    try {
      const { getDatabase } = require('../config/database.config');
      const db = getDatabase();
      await db.collection('nft_cache').updateOne(
        { key },
        { $set: { key, data, updatedAt: new Date() } },
        { upsert: true }
      );
    } catch (e) {
      // Non-blocking fallback
    }
  }

  /**
   * Returns a cached payload of any age, used to degrade gracefully when the
   * upstream call fails. Callers must mark the result as `source: 'cache'`.
   */
  async getStaleCache(key) {
    const memoryEntry = this.cache.get(key);
    if (memoryEntry) return memoryEntry.data;

    try {
      const { getDatabase } = require('../config/database.config');
      const db = getDatabase();
      const doc = await db.collection('nft_cache').findOne({ key });
      if (doc) return doc.data;
    } catch (e) {
      // Non-blocking fallback
    }
    return null;
  }

  /**
   * Curated high-resolution OpenSea / Base on-chain NFT avatars for Step 2 of onboarding
   */
  async getOnboardingNFTAvatars() {
    const cacheKey = 'onboarding_nft_avatars_v2';
    const cached = await this.getFromCache(cacheKey, 3600000);
    if (cached && cached.length > 0) return cached;

    const curatedCollections = [
      { slug: 'pudgypenguins', badge: 'LEGENDARY • 1500 Elo', specialty: 'Ludo Momentum & Fast Track Rusher', glow: 'border-cyan-400 shadow-[0_0_25px_rgba(0,229,255,0.6)]', color: 'from-cyan-500/30 via-blue-500/10 to-transparent' },
      { slug: 'cryptopunks', badge: 'OG PUNKER • 1480 Elo', specialty: 'Tactical Chess Defense & Checkmate Master', glow: 'border-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.6)]', color: 'from-amber-500/30 via-orange-500/10 to-transparent' },
      { slug: 'mfers', badge: 'DEGEN • 1400 Elo', specialty: 'Checkers King Crowner & Multi-jump Sweeper', glow: 'border-purple-400 shadow-[0_0_25px_rgba(168,85,247,0.6)]', color: 'from-purple-500/30 via-pink-500/10 to-transparent' },
      { slug: 'boredapeyachtclub', badge: 'VIP APE • 1550 Elo', specialty: 'High-stakes Tournament Leader & Strategist', glow: 'border-emerald-400 shadow-[0_0_25px_rgba(34,197,94,0.6)]', color: 'from-emerald-500/30 via-teal-500/10 to-transparent' }
    ];

    const collectionNames = {
      boredapeyachtclub: 'Bored Ape Yacht Club',
      pudgypenguins: 'Pudgy Penguins',
      cryptopunks: 'CryptoPunks',
      mfers: 'mfers',
    };

    const fetched = await mapWithConcurrency(curatedCollections, 4, async (col) => {
      const data = await this.request(`/collection/${col.slug}/nfts`, { params: { limit: 1 }, timeout: 4000 });
      const nft = data?.nfts?.[0];
      if (!nft) return null;

      return {
        id: `${col.slug}-${nft.identifier}`,
        name: nft.name || `${col.slug} #${nft.identifier}`,
        collection: collectionNames[col.slug] || col.slug,
        chain: 'Base / Ethereum',
        rarity: 'On-Chain Verified',
        image: nft.image_url || nft.display_image_url,
        fallbackImage: '/images/chess_3d.jpg',
        badge: col.badge,
        specialty: col.specialty,
        borderGlow: col.glow,
        color: col.color,
      };
    });

    const results = fetched.filter((n) => n && n.image);

    if (results.length >= 3) {
      await this.setInCache(cacheKey, results);
      return results;
    }

    // Curated fallback: real tokens on OpenSea's CDN, used only as an avatar
    // picker. No prices are attached, so nothing here can mislead a purchase.
    const verifiedOnchainNFTs = [
      {
        id: 'pudgy-8887',
        name: 'Pudgy Penguin #8887',
        collection: 'Pudgy Penguins',
        chain: 'Base / Ethereum',
        rarity: 'On-Chain Verified',
        image: 'https://i2c.seadn.io/ethereum/0xbd3531da5cf5857e7cfaa92426877b022e612cf8/4773b8a6f42e4d2b3be6842b9530eed0.png',
        fallbackImage: '/images/chess_3d.jpg',
        badge: 'LEGENDARY • 1500 Elo',
        specialty: 'Ludo Momentum & Fast Track Rusher',
        borderGlow: 'border-cyan-400 shadow-[0_0_25px_rgba(0,229,255,0.6)]',
        color: 'from-cyan-500/30 via-blue-500/10 to-transparent'
      },
      {
        id: 'punk-9998',
        name: 'CryptoPunk #9998',
        collection: 'CryptoPunks',
        chain: 'Base / Ethereum',
        rarity: 'On-Chain Verified',
        image: 'https://i2c.seadn.io/ethereum/0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb/be00b04e6f387555c215e17757dbc4/69be00b04e6f387555c215e17757dbc4.png',
        fallbackImage: '/images/checkers_3d.jpg',
        badge: 'OG PUNKER • 1480 Elo',
        specialty: 'Tactical Chess Defense & Checkmate Master',
        borderGlow: 'border-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.6)]',
        color: 'from-amber-500/30 via-orange-500/10 to-transparent'
      },
      {
        id: 'mfer-10020',
        name: 'mfer #10020',
        collection: 'mfers',
        chain: 'Base / Ethereum',
        rarity: 'On-Chain Verified',
        image: 'https://i2c.seadn.io/ethereum/0x79fcdef22feed20eddacbb2587640e45491b757f/6f05340e90687dea7ccc4f0b70006458.png',
        fallbackImage: '/images/ludo_3d.jpg',
        badge: 'DEGEN • 1400 Elo',
        specialty: 'Checkers King Crowner & Multi-jump Sweeper',
        borderGlow: 'border-purple-400 shadow-[0_0_25px_rgba(168,85,247,0.6)]',
        color: 'from-purple-500/30 via-pink-500/10 to-transparent'
      },
      {
        id: 'bayc-9999',
        name: 'Bored Ape #9999',
        collection: 'Bored Ape Yacht Club',
        chain: 'Base / Ethereum',
        rarity: 'On-Chain Verified',
        image: 'https://i2c.seadn.io/base/0x7e72abdf47bd21bf0ed6ea8cb8dad60579f3fb50/38a4a67da722f825e3911cb1f35701/0d38a4a67da722f825e3911cb1f35701.png',
        fallbackImage: '/images/arcade_3d.jpg',
        badge: 'VIP APE • 1550 Elo',
        specialty: 'High-stakes Tournament Leader & Strategist',
        borderGlow: 'border-emerald-400 shadow-[0_0_25px_rgba(34,197,94,0.6)]',
        color: 'from-emerald-500/30 via-teal-500/10 to-transparent'
      }
    ];

    return verifiedOnchainNFTs;
  }

  /**
   * Curated animated background real on-chain NFT collection arts for onboarding background
   */
  async getAnimatedNFTBackgrounds() {
    return [
      { id: 'bg1', name: 'CryptoPunks', url: 'https://i2c.seadn.io/ethereum/0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb/be00b04e6f387555c215e17757dbc4/69be00b04e6f387555c215e17757dbc4.png' },
      { id: 'bg2', name: 'Pudgy Penguins', url: 'https://i2c.seadn.io/ethereum/0xbd3531da5cf5857e7cfaa92426877b022e612cf8/4773b8a6f42e4d2b3be6842b9530eed0.png' },
      { id: 'bg3', name: 'mfers', url: 'https://i2c.seadn.io/ethereum/0x79fcdef22feed20eddacbb2587640e45491b757f/6f05340e90687dea7ccc4f0b70006458.png' },
      { id: 'bg4', name: 'Bored Ape Yacht Club', url: 'https://i2c.seadn.io/base/0x7e72abdf47bd21bf0ed6ea8cb8dad60579f3fb50/38a4a67da722f825e3911cb1f35701/0d38a4a67da722f825e3911cb1f35701.png' },
      { id: 'bg5', name: 'Doodles', url: 'https://i2c.seadn.io/ethereum/0x8a90cab2b38dba80c64b7734e58ee1db38b8992e/c12f0a3d6b913c7f3bb8a77b9179ae73.png' },
      { id: 'bg6', name: 'Azuki', url: 'https://i2c.seadn.io/base/0x6c7726dcbee2ba4aa240f880ac28dd3230b6cb76/db5016f520771b5bf8e4adafe7dbdf/8adb5016f520771b5bf8e4adafe7dbdf.png' }
    ];
  }

  // ---------------------------------------------------------------------------
  // Portfolio
  // ---------------------------------------------------------------------------

  /**
   * Fetch NFTs held by an account on one chain or across DEFAULT_CHAINS.
   * Returns `{ source, nfts, errors }` — an empty `nfts` array with
   * `source: 'live'` means the wallet genuinely holds nothing.
   */
  async getUserNFTs(walletAddress, chain = 'all') {
    if (!walletAddress) return { source: 'unavailable', nfts: [], errors: ['walletAddress is required'] };

    const normalized = walletAddress.toLowerCase();
    const chainKey = String(chain || 'all').toLowerCase();
    const cacheKey = `user_nfts_v2_${normalized}_${chainKey}`;

    const cached = await this.getFromCache(cacheKey, 300000); // 5-minute cache
    if (cached) return { source: 'cache', nfts: cached, errors: [] };

    const targetChains = chainKey === 'all' ? DEFAULT_CHAINS : [chainKey];
    const errors = [];

    const perChain = await mapWithConcurrency(targetChains, 5, async (ch) => {
      try {
        const data = await this.request(`/chain/${ch}/account/${walletAddress}/nfts`, {
          params: { limit: 50 },
          timeout: 6000,
        });

        return (data?.nfts || []).map((nft) => ({
          id: `${ch}-${nft.contract}-${nft.identifier}`,
          tokenId: nft.identifier,
          name: nft.name || `#${nft.identifier}`,
          collection: nft.collection || 'Unknown Collection',
          collectionSlug: nft.collection || null,
          contractAddress: nft.contract,
          imageUrl: nft.display_image_url || nft.image_url || null,
          chain: ch,
          chainId: this.chainIdFor(ch),
          tokenStandard: nft.token_standard || 'erc721',
          isSuspicious: Boolean(nft.is_suspicious),
        }));
      } catch (err) {
        errors.push(`${ch}: ${err.message}`);
        return null;
      }
    });

    const succeeded = perChain.filter(Boolean);
    const allNfts = succeeded.flat().filter((n) => !n.isSuspicious);

    // Every chain failed — surface that instead of implying an empty wallet.
    if (succeeded.length === 0) {
      const stale = await this.getStaleCache(cacheKey);
      if (stale) return { source: 'cache', nfts: stale, errors };
      return { source: 'unavailable', nfts: [], errors };
    }

    await this.setInCache(cacheKey, allNfts);
    return { source: 'live', nfts: allNfts, errors };
  }

  // ---------------------------------------------------------------------------
  // Collections
  // ---------------------------------------------------------------------------

  /**
   * Normalizes a raw OpenSea collection into our MarketCollection shape.
   * Floor/volume are left null here and filled in by `enrichWithStats`.
   * `total_supply` is available in the raw trending/top/metadata payloads,
   * so we grab it here to avoid an extra round-trip later.
   */
  normalizeCollection(col) {
    const contract = col.contracts?.[0] || null;
    const chainSlug = contract?.chain || 'base';

    return {
      slug: col.collection,
      name: col.name || col.collection,
      chain: chainSlug,
      chainId: this.chainIdFor(chainSlug),
      contract: contract?.address || null,
      imageUrl: col.image_url || null,
      bannerUrl: col.banner_image_url || null,
      description: col.description || null,
      verified: col.safelist_status === 'verified',
      openSeaUrl: col.opensea_url || `https://opensea.io/collection/${col.collection}`,
      floorPrice: null,
      volume: null,
      sales: null,
      volumeChangePct: null,
      owners: null,
      totalSupply: col.total_supply ?? null,
    };
  }

  /**
   * Fetches the collection metadata to get `total_supply`, which only
   * the `/collections/{slug}` endpoint returns (not stats, not trending/top).
   * Cached for 1 hour since supply rarely changes.
   */
  async getCollectionSupply(slug) {
    const cacheKey = `col_supply_${slug.toLowerCase()}`;
    const cached = await this.getFromCache(cacheKey, 3600000); // 1 hour
    if (cached !== null) return cached;

    try {
      const raw = await this.request(`/collections/${slug}`, { timeout: 5000 });
      const supply = raw?.total_supply ?? null;
      await this.setInCache(cacheKey, supply);
      return supply;
    } catch {
      return this.getStaleCache(cacheKey);
    }
  }

  /**
   * Fetches the best (highest) active offer for a collection.
   * Returns a TokenPrice-like object or null. Cached 5 minutes.
   */
  async getCollectionTopOffer(slug) {
    const cacheKey = `col_top_offer_${slug.toLowerCase()}`;
    const cached = await this.getFromCache(cacheKey, 300000);
    if (cached !== null && cached !== undefined) return cached;

    try {
      const data = await this.request(`/offers/collection/${slug}/all`, {
        params: { limit: 1 },
        timeout: 5000,
      });
      const best = data?.offers?.[0];
      if (!best?.price?.value) {
        await this.setInCache(cacheKey, null);
        return null;
      }

      const decimals = best.price.decimals ?? 18;
      const raw = BigInt(best.price.value);
      const base = BigInt(10) ** BigInt(decimals);
      const whole = Number(raw / base);
      const remainder = Number(raw % base) / Number(base);
      const formatted = (whole + remainder).toFixed(decimals > 4 ? 4 : decimals);

      const offer = {
        value: String(best.price.value),
        decimals,
        currency: best.price.currency || 'WETH',
        formatted,
        usd: null, // filled in by attachUsdPrices in the route
      };
      await this.setInCache(cacheKey, offer);
      return offer;
    } catch {
      return this.getStaleCache(cacheKey);
    }
  }

  /**
   * /collections/trending and /collections/top return no floor price or volume,
   * so each collection needs its own /stats call. Fan-out is capped at 6 and
   * every result is cached for 5 minutes.
   *
   * OpenSea's /stats endpoint does NOT include `total_supply` or `top_offer`,
   * so we fetch those from the collection-metadata and offers endpoints
   * respectively.
   */
  async enrichWithStats(collections, timeframe = 'one_day') {
    const interval = TIMEFRAME_TO_INTERVAL[timeframe] ?? 'one_day';

    return mapWithConcurrency(collections, 6, async (col) => {
      // Fan-out: stats + supply + topOffer in parallel
      const [stats, supply, topOffer] = await Promise.all([
        this.getCollectionStats(col.slug).catch(() => null),
        col.totalSupply != null
          ? Promise.resolve(col.totalSupply)
          : this.getCollectionSupply(col.slug).catch(() => null),
        this.getCollectionTopOffer(col.slug).catch(() => null),
      ]);

      if (!stats) return { ...col, totalSupply: supply, topOffer };

      const bucket = interval
        ? (stats.intervals || []).find((i) => i.interval === interval)
        : null;

      const volume = interval ? bucket?.volume ?? null : stats.total?.volume ?? null;
      const sales = interval ? bucket?.sales ?? null : stats.total?.sales ?? null;
      const floor = stats.total?.floor_price;

      return {
        ...col,
        floorPrice:
          typeof floor === 'number' && floor > 0
            ? {
                // /stats reports a decimal, not an integer string. Convert to wei
                // so the shape matches listing prices, which are integer strings.
                value: this.toSmallestUnit(floor, 18),
                decimals: 18,
                currency: stats.total?.floor_price_symbol || 'ETH',
                formatted: String(floor),
                usd: null, // filled in by the route once the ETH rate is known
              }
            : null,
        volume,
        totalVolume: stats.total?.volume ?? null,
        sales: (interval ? bucket?.sales : stats.total?.sales) ?? null,
        volumeChangePct: bucket?.volume_change ? Number((bucket.volume_change * 100).toFixed(2)) : (await this.getVolumeChangePct(col.slug, volume)),
        owners: stats.total?.num_owners ?? col.owners ?? null,
        totalSupply: supply ?? col.totalSupply ?? null,
        topOffer: topOffer ?? null,
      };
    });
  }

  /** Converts a decimal token amount to an integer string in smallest units. */
  toSmallestUnit(amount, decimals) {
    const [whole = '0', fraction = ''] = String(amount).split('.');
    const paddedFraction = fraction.padEnd(decimals, '0').slice(0, decimals);
    return (BigInt(whole) * BigInt(10) ** BigInt(decimals) + BigInt(paddedFraction || '0')).toString();
  }

  /**
   * OpenSea's stats endpoint has no percent-change field, so we derive it by
   * comparing today's volume against our own snapshot from ~24h ago. Returns
   * null until at least two snapshots exist — never a fabricated 0%.
   */
  async getVolumeChangePct(slug, currentVolume) {
    if (typeof currentVolume !== 'number') return null;

    try {
      const { getDatabase } = require('../config/database.config');
      const db = getDatabase();
      const snapshots = db.collection('nft_stats_snapshots');
      const now = Date.now();

      const previous = await snapshots
        .find({ slug, ts: { $lte: new Date(now - 20 * 60 * 60 * 1000) } })
        .sort({ ts: -1 })
        .limit(1)
        .next();

      // Snapshot at most hourly so this stays cheap under repeated page loads.
      const latest = await snapshots.find({ slug }).sort({ ts: -1 }).limit(1).next();
      if (!latest || now - new Date(latest.ts).getTime() > 60 * 60 * 1000) {
        await snapshots.insertOne({ slug, volume: currentVolume, ts: new Date(now) });
      }

      if (!previous || typeof previous.volume !== 'number' || previous.volume === 0) return null;

      return Number((((currentVolume - previous.volume) / previous.volume) * 100).toFixed(2));
    } catch (e) {
      return null;
    }
  }

  /**
   * Trending collections. `chains` is an array of OpenSea chain slugs.
   */
  async getTrendingCollections({ chains = ['base'], timeframe = 'one_day', limit = 20, cursor } = {}) {
    const safeTimeframe = VALID_TIMEFRAMES.includes(timeframe) ? timeframe : 'one_day';
    const chainList = (chains.length ? chains : ['base']).filter((c) => CHAIN_IDS[c]);
    const cacheKey = `trending_${chainList.join(',')}_${safeTimeframe}_${limit}_${cursor || ''}`;

    const cached = await this.getFromCache(cacheKey, 180000); // 3-minute cache
    if (cached) return { source: 'cache', ...cached };

    try {
      const data = await this.request('/collections/trending', {
        params: {
          chains: chainList.join(','),
          timeframe: safeTimeframe === 'all_time' ? 'thirty_days' : safeTimeframe,
          limit: Math.min(limit, 50),
          ...(cursor ? { cursor } : {}),
        },
      });

      const collections = await this.enrichWithStats(
        (data?.collections || []).map((c) => this.normalizeCollection(c)),
        safeTimeframe
      );

      const payload = { collections: collections.filter(Boolean), next: data?.next || null };
      await this.setInCache(cacheKey, payload);
      return { source: 'live', ...payload };
    } catch (err) {
      const stale = await this.getStaleCache(cacheKey);
      if (stale) return { source: 'cache', ...stale };
      return { source: 'unavailable', collections: [], next: null, message: err.message };
    }
  }

  /**
   * Top collections by volume over the given timeframe.
   */
  async getTopCollections({ chains = ['base'], timeframe = 'one_day', limit = 20, cursor } = {}) {
    const safeTimeframe = VALID_TIMEFRAMES.includes(timeframe) ? timeframe : 'one_day';
    const chainList = (chains.length ? chains : ['base']).filter((c) => CHAIN_IDS[c]);
    const cacheKey = `top_${chainList.join(',')}_${safeTimeframe}_${limit}_${cursor || ''}`;

    const cached = await this.getFromCache(cacheKey, 180000);
    if (cached) return { source: 'cache', ...cached };

    const sortBy = {
      one_hour: 'one_day_volume',
      one_day: 'one_day_volume',
      seven_days: 'seven_day_volume',
      thirty_days: 'thirty_day_volume',
      all_time: 'total_volume',
    }[safeTimeframe];

    try {
      const data = await this.request('/collections/top', {
        params: {
          sort_by: sortBy,
          chains: chainList.join(','),
          limit: Math.min(limit, 50),
          ...(cursor ? { cursor } : {}),
        },
      });

      const collections = await this.enrichWithStats(
        (data?.collections || []).map((c) => this.normalizeCollection(c)),
        safeTimeframe
      );

      const payload = { collections: collections.filter(Boolean), next: data?.next || null };
      await this.setInCache(cacheKey, payload);
      return { source: 'live', ...payload };
    } catch (err) {
      const stale = await this.getStaleCache(cacheKey);
      if (stale) return { source: 'cache', ...stale };
      return { source: 'unavailable', collections: [], next: null, message: err.message };
    }
  }

  /** Raw /collections/{slug}/stats payload, cached for 5 minutes. */
  async getCollectionStats(slug) {
    if (!slug) return null;

    const cacheKey = `col_stats_${slug.toLowerCase()}`;
    const cached = await this.getFromCache(cacheKey, 300000);
    if (cached) return cached;

    try {
      const stats = await this.request(`/collections/${slug}/stats`, { timeout: 6000 });
      if (stats) await this.setInCache(cacheKey, stats);
      return stats;
    } catch {
      return this.getStaleCache(cacheKey);
    }
  }

  /**
   * Collection metadata plus real stats. Returns `{ source, collection }`.
   * Unlike the previous implementation this never substitutes a preset floor
   * price — an unreachable API yields `source: 'unavailable'`.
   */
  async getCollectionMetadata(collectionSlug, { timeframe = 'one_day' } = {}) {
    if (!collectionSlug) return { source: 'unavailable', collection: null, message: 'slug is required' };

    const cacheKey = `col_meta_v2_${collectionSlug.toLowerCase()}_${timeframe}`;
    const cached = await this.getFromCache(cacheKey, 600000); // 10-minute cache
    if (cached) return { source: 'cache', collection: cached };

    try {
      const raw = await this.request(`/collections/${collectionSlug}`);
      if (!raw) throw new Error('empty collection response');

      const base = this.normalizeCollection(raw);
      const [enriched] = await this.enrichWithStats([base], timeframe);
      const collection = {
        ...(enriched || base),
        totalSupply: raw.total_supply ?? null,
        contracts: raw.contracts || [],
      };

      await this.setInCache(cacheKey, collection);
      return { source: 'live', collection };
    } catch (err) {
      const stale = await this.getStaleCache(cacheKey);
      if (stale) return { source: 'cache', collection: stale };
      return { source: 'unavailable', collection: null, message: err.message };
    }
  }

  // ---------------------------------------------------------------------------
  // Listings
  // ---------------------------------------------------------------------------

  /**
   * Cheapest live listings for a collection. OpenSea does not dedupe by token,
   * so we keep only the lowest-priced order per token id.
   */
  async getBestListings(slug, { limit = 20, next } = {}) {
    if (!slug) return { source: 'unavailable', listings: [], next: null, message: 'slug is required' };

    const cacheKey = `best_listings_${slug.toLowerCase()}_${limit}_${next || ''}`;
    const cached = await this.getFromCache(cacheKey, 60000); // 1-minute cache: prices move
    if (cached) return { source: 'cache', ...cached };

    try {
      const data = await this.request(`/listings/collection/${slug}/best`, {
        params: { limit: Math.min(limit, 100), ...(next ? { next } : {}) },
      });

      const byToken = new Map();

      for (const listing of data?.listings || []) {
        const offerItem = listing.protocol_data?.parameters?.offer?.[0];
        const contract = offerItem?.token;
        const tokenId = offerItem?.identifierOrCriteria;
        const current = listing.price?.current;

        if (!contract || !tokenId || !current?.value) continue;

        const chainSlug = listing.chain || 'base';
        const normalized = {
          id: `${chainSlug}-${contract}-${tokenId}-${listing.order_hash}`,
          orderHash: listing.order_hash,
          protocolAddress: listing.protocol_address,
          chain: chainSlug,
          chainId: this.chainIdFor(chainSlug),
          contract,
          tokenId: String(tokenId),
          collectionSlug: slug,
          price: {
            value: String(current.value),
            decimals: current.decimals ?? 18,
            currency: current.currency || 'ETH',
          },
          openSeaUrl: `https://opensea.io/assets/${chainSlug}/${contract}/${tokenId}`,
        };

        const existing = byToken.get(`${contract}-${tokenId}`);
        if (!existing || BigInt(normalized.price.value) < BigInt(existing.price.value)) {
          byToken.set(`${contract}-${tokenId}`, normalized);
        }
      }

      const listings = Array.from(byToken.values()).sort((a, b) =>
        BigInt(a.price.value) < BigInt(b.price.value) ? -1 : 1
      );

      const payload = { listings: await this.enrichListingsWithMetadata(listings), next: data?.next || null };
      await this.setInCache(cacheKey, payload);
      return { source: 'live', ...payload };
    } catch (err) {
      const stale = await this.getStaleCache(cacheKey);
      if (stale) return { source: 'cache', ...stale };
      return { source: 'unavailable', listings: [], next: null, message: err.message };
    }
  }

  /**
   * The best-listings endpoint returns orders, not token metadata, so a grid
   * built from it alone has no names or images. Each token needs a separate
   * lookup; fan-out is capped at 6 and each token is cached for an hour since
   * NFT metadata rarely changes.
   */
  async enrichListingsWithMetadata(listings) {
    return mapWithConcurrency(listings, 6, async (listing) => {
      const fallback = {
        ...listing,
        name: `#${listing.tokenId}`,
        collectionName: listing.collectionSlug,
        imageUrl: null,
      };

      const cacheKey = `nft_meta_${listing.chain}_${listing.contract.toLowerCase()}_${listing.tokenId}`;
      const cached = await this.getFromCache(cacheKey, 3600000);
      if (cached) return { ...listing, ...cached };

      try {
        const data = await this.request(
          `/chain/${listing.chain}/contract/${listing.contract}/nfts/${listing.tokenId}`,
          { timeout: 5000 }
        );

        const nft = data?.nft;
        if (!nft) return fallback;

        const meta = {
          name: nft.name || `#${listing.tokenId}`,
          collectionName: nft.collection || listing.collectionSlug,
          imageUrl: nft.display_image_url || nft.image_url || null,
        };

        await this.setInCache(cacheKey, meta);
        return { ...listing, ...meta };
      } catch (err) {
        // A missing image is a cosmetic problem; a dropped listing is not.
        return fallback;
      }
    }).then((results) => results.filter(Boolean));
  }

  /**
   * Builds the onchain transaction that fulfills a listing. The returned
   * `transaction` must be signed and submitted by the buyer's wallet — this
   * service never holds keys and never claims a purchase succeeded.
   */
  async getFulfillmentData({ chain, orderHash, protocolAddress, fulfillerAddress }) {
    if (!chain || !orderHash || !protocolAddress || !fulfillerAddress) {
      const err = new Error('chain, orderHash, protocolAddress and fulfillerAddress are all required');
      err.code = 'INVALID_INPUT';
      throw err;
    }

    const data = await this.request('/listings/fulfillment_data', {
      method: 'POST',
      timeout: 12000,
      data: {
        listing: { chain, hash: orderHash, protocol_address: protocolAddress },
        fulfiller: { address: fulfillerAddress },
      },
    });

    const tx = data?.fulfillment_data?.transaction;
    if (!tx) {
      const err = new Error('OpenSea returned no fulfillment transaction for this listing');
      err.code = 'UPSTREAM_ERROR';
      throw err;
    }

    return {
      to: tx.to,
      // Seaport calldata arrives as `input_data`; some responses also carry a
      // prebuilt hex `calldata`. Prefer whichever the client can submit as-is.
      calldata: tx.calldata || null,
      inputData: tx.input_data || null,
      functionSignature: tx.function || null,
      value: tx.value != null ? String(tx.value) : '0',
      chain: tx.chain || chain,
    };
  }

  /**
   * Submits a seller-signed Seaport order to OpenSea's orderbook.
   * The order parameters and signature must be produced client-side; the
   * backend only relays them, so no private key ever reaches the server.
   */
  async createListing({ chain, protocol = 'seaport', parameters, signature, protocolAddress }) {
    if (!chain || !parameters || !signature) {
      const err = new Error('chain, parameters and signature are required');
      err.code = 'INVALID_INPUT';
      throw err;
    }

    const data = await this.request(`/orders/${chain}/${protocol}/listings`, {
      method: 'POST',
      timeout: 12000,
      data: {
        parameters,
        signature,
        ...(protocolAddress ? { protocol_address: protocolAddress } : {}),
      },
    });

    const order = data?.order;
    if (!order?.order_hash) {
      const err = new Error('OpenSea accepted the request but returned no order hash');
      err.code = 'UPSTREAM_ERROR';
      throw err;
    }

    return {
      orderHash: order.order_hash,
      chain: order.chain || chain,
      protocolAddress: order.protocol_address || protocolAddress || null,
      expirationTime: order.expiration_time ?? null,
      currentPrice: order.current_price ?? null,
    };
  }

  // ---------------------------------------------------------------------------
  // Token gating
  // ---------------------------------------------------------------------------

  /**
   * Verify a wallet holds a token from `contractAddress`. Returns
   * `{ isHolder, source }` — callers must treat `source: 'unavailable'` as
   * "could not verify" rather than "not a holder", since gating on an API
   * outage would silently lock out legitimate holders.
   */
  async verifyHolderAccess(walletAddress, contractAddress, chain = 'base') {
    const { source, nfts } = await this.getUserNFTs(walletAddress, chain);

    if (source === 'unavailable') return { isHolder: false, source, verified: false };
    if (!contractAddress) return { isHolder: true, source, verified: true };

    const isHolder = nfts.some(
      (n) => n.contractAddress && n.contractAddress.toLowerCase() === contractAddress.toLowerCase()
    );

    return { isHolder, source, verified: true };
  }
}

module.exports = new OpenSeaService();
module.exports.CHAIN_IDS = CHAIN_IDS;
module.exports.DEFAULT_CHAINS = DEFAULT_CHAINS;
module.exports.mapWithConcurrency = mapWithConcurrency;
