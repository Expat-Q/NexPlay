const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database.config');

const { defaultChainId: DEFAULT_CHAIN_ID } = require('../config/blockchain.config');

class NFTService {
  /**
   * Register a new NFT project realm (GaaS)
   */
  async createProject(data) {
    const db = getDatabase();
    const projectId = data.id || uuidv4();
    const slug = (data.slug || data.name.toLowerCase().replace(/\s+/g, '-'));

    const projectDoc = {
      id: projectId,
      name: data.name,
      slug,
      description: data.description || '',
      logoUrl: data.logoUrl || '/images/gold_trophy.jpg',
      bannerUrl: data.bannerUrl || '/images/arcade_3d.jpg',
      websiteUrl: data.websiteUrl || '',
      xUrl: data.xUrl || '',
      farcasterUrl: data.farcasterUrl || '',
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await db.collection('nft_projects').insertOne(projectDoc);
    return projectDoc;
  }

  /**
   * Add a collection to a project
   */
  async addCollection(projectId, data) {
    const db = getDatabase();
    const collectionId = data.id || uuidv4();

    const collectionDoc = {
      id: collectionId,
      projectId,
      chainId: data.chainId || DEFAULT_CHAIN_ID,
      contractAddress: (data.contractAddress || '').toLowerCase(),
      name: data.name,
      symbol: data.symbol || 'NFT',
      standard: data.standard || 'ERC721',
      totalSupply: data.totalSupply || 10000,
      verified: true,
      createdAt: new Date(),
    };

    await db.collection('nft_collections').insertOne(collectionDoc);
    return collectionDoc;
  }

  /**
   * Equip a custom game skin asset (Board, Pieces, Dice)
   */
  async equipAsset(userId, gameType, assetType, assetId, assetUrl) {
    const db = getDatabase();

    const loadoutDoc = {
      userId,
      gameType: gameType.toUpperCase(),
      assetType: assetType.toUpperCase(), // 'BOARD' | 'PIECES' | 'DICE' | 'AVATAR'
      assetId,
      assetUrl,
      equippedAt: new Date(),
    };

    await db.collection('user_equipped_assets').updateOne(
      { userId, gameType: gameType.toUpperCase(), assetType: assetType.toUpperCase() },
      { $set: loadoutDoc },
      { upsert: true }
    );

    return loadoutDoc;
  }

  /**
   * Get all equipped assets for a user
   */
  async getUserLoadout(userId) {
    const db = getDatabase();
    return db.collection('user_equipped_assets').find({ userId }).toArray();
  }
}

module.exports = new NFTService();
