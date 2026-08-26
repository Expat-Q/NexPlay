const express = require('express');
const router = express.Router();
const NFTService = require('../../services/NFTService');
const { getDatabase } = require('../../config/database.config');
const { successResponse, errorResponse } = require('../../common/responseDto');
const { defaultChainId: DEFAULT_CHAIN_ID } = require('../../config/blockchain.config');
const { verifyToken } = require('../../middleware/authMiddleware');

/**
 * GET /api/v1/nft/projects
 * List all verified NFT project realms
 */
router.get('/projects', async (req, res, next) => {
  try {
    const db = getDatabase();
    const projects = await db.collection('nft_projects').find({ status: 'ACTIVE' }).limit(100).toArray();
    return res.json(successResponse({ projects }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/nft/projects/:id
 * Retrieve specific project realm details
 */
router.get('/projects/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const db = getDatabase();

    const project = await db.collection('nft_projects').findOne({ id });
    if (!project) return res.status(404).json(errorResponse('NOT_FOUND', 'NFT Project not found', 404));

    const collections = await db.collection('nft_collections').find({ projectId: id }).toArray();
    const perks = await db.collection('nft_perks').find({ projectId: id }).toArray();

    return res.json(successResponse({ project, collections, perks }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/nft/assets/equip
 * Equip a skin / cosmetic for a game
 */
router.post('/assets/equip', verifyToken, async (req, res, next) => {
  try {
    const { gameType, assetType, assetId, assetUrl } = req.body;
    const userId = req.user.userId;
    if (!userId || !gameType || !assetType) {
      return res.status(400).json(errorResponse('INVALID_INPUT', 'userId, gameType, and assetType are required', 400));
    }

    const equipped = await NFTService.equipAsset(userId, gameType, assetType, assetId, assetUrl);
    return res.json(successResponse({ message: 'Asset equipped successfully', equipped }));
  } catch (err) {
    next(err);
  }
});

const OpenSeaService = require('../../services/OpenSeaService');
const PriceService = require('../../services/PriceService');

/** Maps a chain slug to the CoinGecko-backed USD rate for its native token. */
async function attachUsdPrices(collections) {
  const symbols = new Set();
  collections.forEach((c) => {
    if (c.floorPrice?.currency) symbols.add(c.floorPrice.currency);
    if (c.topOffer?.currency) symbols.add(c.topOffer.currency);
    symbols.add('ETH');
    symbols.add('WETH'); // top offers are typically in WETH
  });

  const rates = await PriceService.getRatesForSymbols(Array.from(symbols));
  const ethRate = rates['ETH'] || rates['WETH'] || 2500;
  // WETH = ETH for pricing purposes
  if (!rates['WETH'] && rates['ETH']) rates['WETH'] = rates['ETH'];
  if (!rates['ETH'] && rates['WETH']) rates['ETH'] = rates['WETH'];

  return collections.map((c) => {
    const floorRate = c.floorPrice?.currency ? (rates[String(c.floorPrice.currency).toUpperCase()] || ethRate) : ethRate;
    const floorUsd = c.floorPrice?.formatted ? Number((parseFloat(c.floorPrice.formatted) * floorRate).toFixed(2)) : null;

    let topOffer = c.topOffer;
    if (topOffer && typeof topOffer === 'number') {
      topOffer = {
        formatted: String(topOffer),
        currency: 'ETH',
        usd: Number((topOffer * ethRate).toFixed(2))
      };
    } else if (topOffer && typeof topOffer === 'object') {
      const topRate = topOffer.currency ? (rates[String(topOffer.currency).toUpperCase()] || ethRate) : ethRate;
      const usd = topOffer.formatted ? Number((parseFloat(topOffer.formatted) * topRate).toFixed(2)) : (topOffer.usd || null);
      topOffer = { ...topOffer, usd };
    }

    const volumeUsd = typeof c.volume === 'number' ? Number((c.volume * ethRate).toFixed(2)) : null;
    const totalVolumeUsd = typeof c.totalVolume === 'number' ? Number((c.totalVolume * ethRate).toFixed(2)) : null;

    return {
      ...c,
      floorPrice: c.floorPrice ? { ...c.floorPrice, usd: floorUsd } : null,
      topOffer,
      volumeUsd,
      totalVolumeUsd,
    };
  });
}

/** Parses a comma-separated `chains` query param into an array of slugs. */
function parseChains(raw) {
  if (!raw || raw === 'all') return OpenSeaService.DEFAULT_CHAINS || ['base'];
  return String(raw)
    .split(',')
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * GET /api/v1/nft/onboarding-avatars
 * Curated OpenSea / Base NFT avatars for Step 2 of onboarding
 */
router.get('/onboarding-avatars', async (req, res, next) => {
  try {
    const avatars = await OpenSeaService.getOnboardingNFTAvatars();
    return res.json(successResponse({ avatars }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/nft/animated-backgrounds
 * Curated animated background NFT collection arts for onboarding background
 */
router.get('/animated-backgrounds', async (req, res, next) => {
  try {
    const backgrounds = await OpenSeaService.getAnimatedNFTBackgrounds();
    return res.json(successResponse({ backgrounds }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/nft/user/:address/nfts
 * Query onchain NFTs owned by address via OpenSea.
 * `source` tells the client whether this is live, cached, or unavailable —
 * an empty list with source 'unavailable' does NOT mean an empty wallet.
 */
router.get('/user/:address/nfts', async (req, res, next) => {
  try {
    const { address } = req.params;
    const { chain = 'base' } = req.query;
    const { source, nfts, errors } = await OpenSeaService.getUserNFTs(address, chain);

    if (source === 'unavailable') {
      return res
        .status(503)
        .json(errorResponse('UPSTREAM_UNAVAILABLE', 'Could not reach OpenSea to read this wallet', 503, { errors }));
    }

    return res.json(successResponse({ nfts, count: nfts.length, source }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/nft/collection/:slug
 * Real collection metadata plus live floor price and volume.
 */
router.get('/collection/:slug', async (req, res, next) => {
  try {
    const { slug } = req.params;
    const { timeframe = 'one_day' } = req.query;
    const { source, collection, message } = await OpenSeaService.getCollectionMetadata(slug, { timeframe });

    if (!collection) {
      const code = source === 'unavailable' ? 'UPSTREAM_UNAVAILABLE' : 'NOT_FOUND';
      const status = source === 'unavailable' ? 503 : 404;
      return res.status(status).json(errorResponse(code, message || 'Collection not found', status));
    }

    const [withUsd] = await attachUsdPrices([collection]);
    return res.json(successResponse({ collection: withUsd, source }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/nft/verify-holder
 * Verify a player holds a partner NFT for token gating.
 * Returns `verified: false` when OpenSea was unreachable, so callers can
 * distinguish "not a holder" from "could not check".
 */
router.post('/verify-holder', async (req, res, next) => {
  try {
    const { address, contractAddress, chain = 'base' } = req.body;
    if (!address) return res.status(400).json(errorResponse('INVALID_INPUT', 'address is required', 400));

    const { isHolder, source, verified } = await OpenSeaService.verifyHolderAccess(address, contractAddress, chain);
    return res.json(successResponse({ isHolder, verified, source, address, contractAddress }));
  } catch (err) {
    next(err);
  }
});

// ---------------------------------------------------------------------------
// Marketplace (OpenSea v2)
// ---------------------------------------------------------------------------

/**
 * GET /api/v1/nft/marketplace/collections
 * Query: tab=trending|top, chains=base,ethereum (or 'all'), timeframe, limit, cursor
 */
router.get('/marketplace/collections', async (req, res, next) => {
  try {
    const { tab = 'trending', chains, timeframe = 'one_day', limit = '20', cursor } = req.query;
    const options = {
      chains: parseChains(chains),
      timeframe,
      limit: Math.min(parseInt(limit, 10) || 20, 50),
      cursor,
    };

    const result =
      tab === 'top'
        ? await OpenSeaService.getTopCollections(options)
        : await OpenSeaService.getTrendingCollections(options);

    if (result.source === 'unavailable') {
      return res.status(503).json(
        errorResponse('UPSTREAM_UNAVAILABLE', result.message || 'OpenSea is unreachable', 503)
      );
    }

    const collections = await attachUsdPrices(result.collections);
    return res.json(successResponse({ collections, next: result.next, source: result.source }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/nft/marketplace/collections/:slug/listings
 * Cheapest live listings for a collection, deduped to one order per token.
 */
router.get('/marketplace/collections/:slug/listings', async (req, res, next) => {
  try {
    const { slug } = req.params;
    const { limit = '20', next: cursor } = req.query;

    const result = await OpenSeaService.getBestListings(slug, {
      limit: Math.min(parseInt(limit, 10) || 20, 100),
      next: cursor,
    });

    if (result.source === 'unavailable') {
      return res.status(503).json(
        errorResponse('UPSTREAM_UNAVAILABLE', result.message || 'OpenSea is unreachable', 503)
      );
    }

    // Attach USD alongside the native amount so the client renders both honestly.
    const rates = await PriceService.getRatesForSymbols(result.listings.map((l) => l.price.currency));
    const listings = result.listings.map((l) => {
      const formatted = formatSmallestUnit(l.price.value, l.price.decimals);
      const rate = rates[String(l.price.currency).toUpperCase()];
      return {
        ...l,
        price: {
          ...l.price,
          formatted,
          usd: typeof rate === 'number' ? Number((parseFloat(formatted) * rate).toFixed(2)) : null,
        },
      };
    });

    return res.json(successResponse({ listings, next: result.next, source: result.source }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/nft/marketplace/fulfillment
 * Returns the unsigned Seaport transaction that buys a listing. The client
 * submits it from the buyer's wallet — the server never holds keys and never
 * reports a purchase as complete.
 */
router.post('/marketplace/fulfillment', async (req, res, next) => {
  try {
    const { chain, orderHash, protocolAddress, fulfillerAddress } = req.body;

    if (!chain || !orderHash || !protocolAddress || !fulfillerAddress) {
      return res.status(400).json(
        errorResponse(
          'INVALID_INPUT',
          'chain, orderHash, protocolAddress and fulfillerAddress are required',
          400
        )
      );
    }

    const transaction = await OpenSeaService.getFulfillmentData({
      chain,
      orderHash,
      protocolAddress,
      fulfillerAddress,
    });

    return res.json(successResponse({ transaction }));
  } catch (err) {
    if (err.code === 'INVALID_INPUT') {
      return res.status(400).json(errorResponse('INVALID_INPUT', err.message, 400));
    }
    if (err.code === 'NOT_FOUND') {
      return res.status(404).json(errorResponse('LISTING_GONE', 'This listing is no longer available', 404));
    }
    return res
      .status(502)
      .json(errorResponse('UPSTREAM_ERROR', err.message || 'Could not build the purchase transaction', 502));
  }
});

/**
 * POST /api/v1/nft/marketplace/listings
 * Relays a seller-signed Seaport order to OpenSea's orderbook.
 * `parameters` and `signature` must be produced by the seller's wallet.
 */
router.post('/marketplace/listings', async (req, res, next) => {
  try {
    const { chain, protocol = 'seaport', parameters, signature, protocolAddress } = req.body;

    if (!chain || !parameters || !signature) {
      return res
        .status(400)
        .json(errorResponse('INVALID_INPUT', 'chain, parameters and signature are required', 400));
    }

    const order = await OpenSeaService.createListing({
      chain,
      protocol,
      parameters,
      signature,
      protocolAddress,
    });

    return res.json(successResponse({ order }));
  } catch (err) {
    if (err.code === 'INVALID_INPUT') {
      return res.status(400).json(errorResponse('INVALID_INPUT', err.message, 400));
    }
    return res
      .status(502)
      .json(errorResponse('UPSTREAM_ERROR', err.message || 'OpenSea rejected the listing', 502));
  }
});

/**
 * GET /api/v1/nft/marketplace/prices?symbols=ETH,USDC
 * USD rates for the wallet's portfolio total. A null rate means "unknown" —
 * the client must render a dash rather than $0.00.
 */
router.get('/marketplace/prices', async (req, res, next) => {
  try {
    const symbols = String(req.query.symbols || 'ETH')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const rates = await PriceService.getRatesForSymbols(symbols);
    return res.json(successResponse({ rates }));
  } catch (err) {
    next(err);
  }
});

/** Formats an integer string in smallest units into a short decimal string. */
function formatSmallestUnit(value, decimals, maxFractionDigits = 6) {
  try {
    const raw = BigInt(value);
    const base = BigInt(10) ** BigInt(decimals);
    const whole = raw / base;
    const remainder = raw % base;
    if (remainder === BigInt(0)) return whole.toString();

    const fraction = remainder
      .toString()
      .padStart(decimals, '0')
      .slice(0, maxFractionDigits)
      .replace(/0+$/, '');

    return fraction ? `${whole}.${fraction}` : whole.toString();
  } catch (e) {
    return '0';
  }
}

/**
 * POST /api/v1/nft/studio/realm
 * Provision a new community realm from Founder Studio
 */
router.post('/studio/realm', verifyToken, async (req, res, next) => {
  try {
    const { name, slug, description, logoUrl, bannerUrl, contractAddress, chainId, perks } = req.body;
    if (!name) return res.status(400).json(errorResponse('INVALID_INPUT', 'Realm name is required', 400));

    const project = await NFTService.createProject({ name, slug, description, logoUrl, bannerUrl });
    if (contractAddress) {
      await NFTService.addCollection(project.id, { contractAddress, chainId: chainId || DEFAULT_CHAIN_ID, name });
    }

    return res.json(successResponse({ message: 'Community Realm provisioned successfully!', project }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
