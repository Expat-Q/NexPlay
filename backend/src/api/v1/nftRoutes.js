const express = require('express');
const router = express.Router();
const NFTService = require('../../services/NFTService');
const { getDatabase } = require('../../config/database.config');
const { successResponse, errorResponse } = require('../../common/responseDto');

/**
 * GET /api/v1/nft/projects
 * List all verified NFT project realms
 */
router.get('/projects', async (req, res, next) => {
  try {
    const db = getDatabase();
    const projects = await db.collection('nft_projects').find({ status: 'ACTIVE' }).toArray();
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
router.post('/assets/equip', async (req, res, next) => {
  try {
    const { userId, gameType, assetType, assetId, assetUrl } = req.body;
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

/**
 * GET /api/v1/nft/user/:address/nfts
 * Query onchain NFTs owned by address via OpenSea
 */
router.get('/user/:address/nfts', async (req, res, next) => {
  try {
    const { address } = req.params;
    const { chain = 'base' } = req.query;
    const nfts = await OpenSeaService.getUserNFTs(address, chain);
    return res.json(successResponse({ nfts, count: nfts.length }));
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/v1/nft/collection/:slug
 * Query collection metadata by slug (Used in Founder GaaS Studio)
 */
router.get('/collection/:slug', async (req, res, next) => {
  try {
    const { slug } = req.params;
    const metadata = await OpenSeaService.getCollectionMetadata(slug);
    if (!metadata) return res.status(404).json(errorResponse('NOT_FOUND', 'Collection not found', 404));
    return res.json(successResponse({ collection: metadata }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/nft/verify-holder
 * Cryptographically verify if player holds partner NFT for token gating
 */
router.post('/verify-holder', async (req, res, next) => {
  try {
    const { address, contractAddress, chain = 'base' } = req.body;
    const isHolder = await OpenSeaService.verifyHolderAccess(address, contractAddress, chain);
    return res.json(successResponse({ isHolder, address, contractAddress }));
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/v1/nft/studio/realm
 * Provision a new community realm from Founder Studio
 */
router.post('/studio/realm', async (req, res, next) => {
  try {
    const { name, slug, description, logoUrl, bannerUrl, contractAddress, chainId, perks } = req.body;
    if (!name) return res.status(400).json(errorResponse('INVALID_INPUT', 'Realm name is required', 400));

    const project = await NFTService.createProject({ name, slug, description, logoUrl, bannerUrl });
    if (contractAddress) {
      await NFTService.addCollection(project.id, { contractAddress, chainId: chainId || 84532, name });
    }

    return res.json(successResponse({ message: 'Community Realm provisioned successfully!', project }));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
