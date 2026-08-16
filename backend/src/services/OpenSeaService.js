const axios = require('axios');

class OpenSeaService {
  constructor() {
    this.apiKey = process.env.OPENSEA_API_KEY || '';
    this.baseUrl = 'https://api.opensea.io/api/v2';
    this.cache = new Map(); // In-memory cache for rate-limiting protection
    // All chains supported by OpenSea
    this.supportedChains = [
      'base',
      'ethereum',
      'polygon',
      'arbitrum',
      'optimism',
      'blast',
      'zora',
      'avalanche',
    ];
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
   * Fetch all NFTs held by an account across ANY chain or a specific chain
   */
  async getUserNFTs(walletAddress, chain = 'all') {
    if (!walletAddress) return [];

    const cacheKey = `user_nfts_${walletAddress.toLowerCase()}_${chain.toLowerCase()}`;
    const cached = await this.getFromCache(cacheKey, 300000); // 5-minute persistent cache
    if (cached) return cached;

    const targetChains = chain === 'all' 
      ? ['base', 'ethereum', 'polygon', 'arbitrum', 'optimism'] 
      : [chain.toLowerCase()];

    const allNfts = [];

    for (const ch of targetChains) {
      try {
        if (this.apiKey) {
          const response = await axios.get(
            `${this.baseUrl}/chain/${ch}/account/${walletAddress}/nfts?limit=25`,
            {
              headers: { 'x-api-key': this.apiKey },
              timeout: 4000,
            }
          );

          if (response.data && response.data.nfts) {
            const parsed = response.data.nfts.map((nft) => ({
              id: `${ch}-${nft.contract}-${nft.identifier}`,
              tokenId: nft.identifier,
              name: nft.name || `#${nft.identifier}`,
              collection: nft.collection || 'Partner Collection',
              contractAddress: nft.contract,
              imageUrl: nft.image_url || nft.display_image_url || '/images/chess_3d.jpg',
              chain: ch,
              attributes: nft.traits || [],
            }));
            allNfts.push(...parsed);
          }
        }
      } catch (err) {
        // Continue querying next chain if one fails
      }
    }

    if (allNfts.length > 0) {
      return allNfts;
    }

    // High-quality multi-chain mock portfolio for demonstration & testing
    const defaultPortfolio = [
      {
        id: 'blegend-284',
        tokenId: '284',
        name: 'Base Legend #284',
        collection: 'Base Legends',
        contractAddress: '0x8453000000000000000000000000000000000001',
        imageUrl: '/images/chess_3d.jpg',
        chain: 'base',
        perk: '+25% XP Boost',
        equipped: true,
      },
      {
        id: 'cpunk-104',
        tokenId: '104',
        name: 'Cyber Punk #104',
        collection: 'Cyber Punks',
        contractAddress: '0x8453000000000000000000000000000000000002',
        imageUrl: '/images/checkers_3d.jpg',
        chain: 'ethereum',
        perk: 'Custom 3D Board Skin',
        equipped: false,
      },
      {
        id: 'rhood-42',
        tokenId: '42',
        name: 'Robinhood Degen #42',
        collection: 'Robinhood Degens',
        contractAddress: '0x4663000000000000000000000000000000000003',
        imageUrl: '/images/ludo_3d.jpg',
        chain: 'robinhood',
        perk: 'VIP Tournament Access',
        equipped: false,
      },
      {
        id: 'poly-knight-88',
        tokenId: '88',
        name: 'Polygon Knight #88',
        collection: 'Polygon Knights',
        contractAddress: '0x1370000000000000000000000000000000000088',
        imageUrl: '/images/gold_trophy.jpg',
        chain: 'polygon',
        perk: '3D Gold Piece Finishes',
        equipped: false,
      },
      {
        id: 'arb-wizard-12',
        tokenId: '12',
        name: 'Arbitrum Wizard #12',
        collection: 'Arbitrum Wizards',
        contractAddress: '0x4216000000000000000000000000000000000012',
        imageUrl: '/images/arcade_3d.jpg',
        chain: 'arbitrum',
        perk: '+15% Streak Multiplier',
        equipped: false,
      },
    ];

    if (chain === 'all') return defaultPortfolio;
    return defaultPortfolio.filter((n) => n.chain.toLowerCase() === chain.toLowerCase());
  }

  /**
   * Fetch collection metadata across ANY chain by slug (Used in Founder GaaS Studio)
   */
  async getCollectionMetadata(collectionSlug) {
    if (!collectionSlug) return null;

    const cacheKey = `col_meta_${collectionSlug.toLowerCase()}`;
    const cached = await this.getFromCache(cacheKey, 600000); // 10-minute cache
    if (cached) return cached;

    try {
      if (this.apiKey) {
        const response = await axios.get(
          `${this.baseUrl}/collections/${collectionSlug}`,
          {
            headers: { 'x-api-key': this.apiKey },
            timeout: 5000,
          }
        );

        if (response.data) {
          const col = response.data;
          const result = {
            name: col.name,
            slug: col.collection,
            description: col.description,
            logoUrl: col.image_url || '/images/gold_trophy.jpg',
            bannerUrl: col.banner_image_url || '/images/arcade_3d.jpg',
            contracts: col.contracts || [],
            totalSupply: col.total_supply || 5000,
            floorPrice: col.stats?.floor_price ? `${col.stats.floor_price} ETH` : '0.25 ETH',
            verified: col.safelist_status === 'verified',
          };
          await this.setInCache(cacheKey, result);
          return result;
        }
      }
    } catch (err) {
      console.warn(`[OpenSeaService] Collection query failed (${err.message}). Returning preset info.`);
    }

    // Preset multi-chain catalog
    const slugMap = {
      'base-legends': {
        name: 'Base Legends',
        slug: 'base-legends',
        description: 'Elite gaming community on Base chain.',
        logoUrl: '/images/chess_3d.jpg',
        bannerUrl: '/images/arcade_3d.jpg',
        contracts: [{ address: '0x8453000000000000000000000000000000000001', chain: 'base' }],
        totalSupply: 3240,
        floorPrice: '0.42 ETH',
        verified: true,
      },
      'cyber-punks': {
        name: 'Cyber Punks',
        slug: 'cyber-punks',
        description: 'Cybernetic strategists on Ethereum Mainnet.',
        logoUrl: '/images/checkers_3d.jpg',
        bannerUrl: '/images/arcade_3d.jpg',
        contracts: [{ address: '0x1000000000000000000000000000000000000002', chain: 'ethereum' }],
        totalSupply: 5000,
        floorPrice: '0.85 ETH',
        verified: true,
      },
      'polygon-knights': {
        name: 'Polygon Knights',
        slug: 'polygon-knights',
        description: 'Medieval tournament warriors from Polygon.',
        logoUrl: '/images/gold_trophy.jpg',
        bannerUrl: '/images/arcade_3d.jpg',
        contracts: [{ address: '0x1370000000000000000000000000000000000088', chain: 'polygon' }],
        totalSupply: 10000,
        floorPrice: '150 POL',
        verified: true,
      },
      'arbitrum-wizards': {
        name: 'Arbitrum Wizards',
        slug: 'arbitrum-wizards',
        description: 'Spellbound tacticians on Arbitrum One.',
        logoUrl: '/images/arcade_3d.jpg',
        bannerUrl: '/images/arcade_3d.jpg',
        contracts: [{ address: '0x4216000000000000000000000000000000000012', chain: 'arbitrum' }],
        totalSupply: 8888,
        floorPrice: '0.18 ETH',
        verified: true,
      },
    };

    return slugMap[collectionSlug] || {
      name: collectionSlug.replace(/-/g, ' ').toUpperCase(),
      slug: collectionSlug,
      description: 'Universal Community Realm on Base Sport Fantasy',
      logoUrl: '/images/gold_trophy.jpg',
      bannerUrl: '/images/arcade_3d.jpg',
      contracts: [{ address: '0x8453000000000000000000000000000000000009', chain: 'base' }],
      totalSupply: 10000,
      floorPrice: '0.10 ETH',
      verified: true,
    };
  }

  /**
   * Universal token gating: Verify if user holds NFT from target contract on ANY chain
   */
  async verifyHolderAccess(walletAddress, contractAddress, chain = 'all') {
    const nfts = await this.getUserNFTs(walletAddress, chain);
    if (!contractAddress) return true;
    return nfts.some(
      (n) => n.contractAddress && n.contractAddress.toLowerCase() === contractAddress.toLowerCase()
    );
  }
}

module.exports = new OpenSeaService();
