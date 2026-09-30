const { ethers } = require('ethers');
const databaseConfig = require('../config/database.config');
const blockchainConfig = require('../config/blockchain.config');

/**
 * Standard supported EVM chain configurations with redundant public RPC endpoints
 */
const SUPPORTED_CHAINS = {
  // Base Mainnet
  8453: {
    name: 'Base Mainnet',
    chainId: 8453,
    aliases: ['8453', 'base', 'base-mainnet'],
    rpcUrls: [
      process.env.BASE_MAINNET_RPC,
      'https://mainnet.base.org',
      'https://base.publicnode.com',
      'https://base.meowrpc.com',
    ].filter(Boolean),
  },
  // Base Sepolia Testnet
  84532: {
    name: 'Base Sepolia Testnet',
    chainId: 84532,
    aliases: ['84532', 'base-sepolia', 'sepolia'],
    rpcUrls: [
      process.env.BASE_SEPOLIA_RPC,
      'https://sepolia.base.org',
      'https://base-sepolia-rpc.publicnode.com',
    ].filter(Boolean),
  },
  // Ethereum Mainnet
  1: {
    name: 'Ethereum Mainnet',
    chainId: 1,
    aliases: ['1', 'eth', 'ethereum', 'mainnet'],
    rpcUrls: [
      process.env.ETH_MAINNET_RPC,
      'https://cloudflare-eth.com',
      'https://rpc.ankr.com/eth',
      'https://ethereum-rpc.publicnode.com',
    ].filter(Boolean),
  },
  // Arbitrum One
  42161: {
    name: 'Arbitrum One',
    chainId: 42161,
    aliases: ['42161', 'arbitrum', 'arb1'],
    rpcUrls: [
      process.env.ARBITRUM_RPC,
      'https://arb1.arbitrum.io/rpc',
      'https://arbitrum-one-rpc.publicnode.com',
    ].filter(Boolean),
  },
  // Optimism
  10: {
    name: 'OP Mainnet',
    chainId: 10,
    aliases: ['10', 'optimism', 'op'],
    rpcUrls: [
      process.env.OPTIMISM_RPC,
      'https://mainnet.optimism.io',
      'https://optimism-rpc.publicnode.com',
    ].filter(Boolean),
  },
  // Polygon PoS
  137: {
    name: 'Polygon Mainnet',
    chainId: 137,
    aliases: ['137', 'polygon', 'matic'],
    rpcUrls: [
      process.env.POLYGON_RPC,
      'https://polygon-rpc.com',
      'https://polygon-bor-rpc.publicnode.com',
    ].filter(Boolean),
  },
  // Robinhood Testnet
  46630: {
    name: 'Robinhood Chain Testnet',
    chainId: 46630,
    aliases: ['46630', 'robinhood-testnet'],
    rpcUrls: [
      process.env.ROBINHOOD_TESTNET_RPC || 'https://rpc.testnet.chain.robinhood.com',
    ].filter(Boolean),
  },
  // Robinhood Mainnet
  4663: {
    name: 'Robinhood Chain Mainnet',
    chainId: 4663,
    aliases: ['4663', 'robinhood-mainnet'],
    rpcUrls: [
      process.env.ROBINHOOD_MAINNET_RPC || 'https://rpc.mainnet.chain.robinhood.com',
    ].filter(Boolean),
  },
};

const ERC721_ABI = ['function balanceOf(address owner) view returns (uint256)'];
const ERC1155_ABI = ['function balanceOf(address account, uint256 id) view returns (uint256)'];

function isValidEvmAddress(addr) {
  if (!addr || typeof addr !== 'string') return false;
  return ethers.isAddress(addr.trim().toLowerCase());
}

function normalizeEvmAddress(addr) {
  return ethers.getAddress(String(addr).trim().toLowerCase());
}

class NFTEligibilityService {
  constructor({ customProviders = null, userService = null } = {}) {
    this.customProviders = customProviders;
    this.userService = userService;
  }

  /**
   * Normalize input chain identifier to numeric chainId
   */
  normalizeChainId(chainIdInput) {
    if (!chainIdInput) return 8453; // default to Base
    if (typeof chainIdInput === 'number') return chainIdInput;

    const str = String(chainIdInput).trim().toLowerCase();
    const parsed = parseInt(str, 10);
    if (!isNaN(parsed) && SUPPORTED_CHAINS[parsed]) {
      return parsed;
    }

    for (const [id, config] of Object.entries(SUPPORTED_CHAINS)) {
      if (config.aliases.includes(str)) {
        return Number(id);
      }
    }

    return parsed || 8453;
  }

  /**
   * Check if chain is supported
   */
  isChainSupported(chainId) {
    const normalized = this.normalizeChainId(chainId);
    return Boolean(SUPPORTED_CHAINS[normalized]);
  }

  /**
   * Get supported chains list
   */
  getSupportedChains() {
    return Object.values(SUPPORTED_CHAINS).map((c) => ({
      chainId: c.chainId,
      name: c.name,
      aliases: c.aliases,
    }));
  }

  /**
   * Resolve canonical wallets for a user
   */
  async resolveUserWallets(userOrId) {
    if (!userOrId) return [];

    let user = null;
    if (typeof userOrId === 'object') {
      user = userOrId;
    } else {
      const UserService = this.userService || require('./UserService');
      user = await UserService.findById(userOrId);
      if (!user) {
        const db = databaseConfig.getDatabase ? databaseConfig.getDatabase() : null;
        if (db) {
          user = await db.collection('users').findOne({
            $or: [{ id: String(userOrId) }, { _id: String(userOrId) }, { username: String(userOrId) }],
          });
        }
      }
    }

    if (!user) return [];

    const wallets = new Set();

    if (user.wallet && isValidEvmAddress(user.wallet)) {
      wallets.add(normalizeEvmAddress(user.wallet));
    }
    if (user.address && isValidEvmAddress(user.address)) {
      wallets.add(normalizeEvmAddress(user.address));
    }
    if (user.walletAddress && isValidEvmAddress(user.walletAddress)) {
      wallets.add(normalizeEvmAddress(user.walletAddress));
    }
    if (Array.isArray(user.wallets)) {
      user.wallets.forEach((w) => {
        const addr = typeof w === 'string' ? w : w?.address || w?.wallet;
        if (addr && isValidEvmAddress(addr)) {
          wallets.add(normalizeEvmAddress(addr));
        }
      });
    }

    return Array.from(wallets);
  }

  /**
   * Core Platform-Neutral NFT Eligibility Verification
   *
   * @param {Object} options
   * @param {Object|string} [options.user] - User object or userId
   * @param {string} [options.userId] - User ID
   * @param {string|string[]} [options.wallets] - Direct wallet address(es)
   * @param {string} [options.walletAddress] - Single wallet address
   * @param {number|string} [options.chainId=8453] - EVM Chain ID
   * @param {string} options.contractAddress - NFT Contract Address
   * @param {'ERC721'|'ERC1155'} [options.standard='ERC721'] - Token Standard
   * @param {string|number} [options.tokenId] - Token ID for ERC-1155
   * @param {number} [options.minBalance=1] - Minimum balance required for eligibility
   * @returns {Promise<{
   *   eligible: boolean,
   *   status: 'verified'|'not_eligible'|'unavailable'|'unsupported'|'invalid_configuration',
   *   chainId: number,
   *   contractAddress: string,
   *   standard: 'ERC721'|'ERC1155',
   *   balance: number,
   *   minBalance: number,
   *   walletsChecked: string[],
   *   reason: string|null
   * }>}
   */
  async checkEligibility({
    user = null,
    userId = null,
    wallets = null,
    walletAddress = null,
    chainId = 8453,
    contractAddress = null,
    standard = 'ERC721',
    tokenId = null,
    minBalance = 1,
  } = {}) {
    const normalizedChainId = this.normalizeChainId(chainId);
    const requiredMin = Number(minBalance) > 0 ? Number(minBalance) : 1;
    const resolvedStandard = String(standard).toUpperCase().includes('1155') ? 'ERC1155' : 'ERC721';

    // 1. Contract Address Validation
    if (!contractAddress || contractAddress === 'none') {
      return {
        eligible: true,
        status: 'verified',
        chainId: normalizedChainId,
        contractAddress: contractAddress || '',
        standard: resolvedStandard,
        balance: 1,
        minBalance: requiredMin,
        walletsChecked: [],
        reason: null,
      };
    }

    if (!isValidEvmAddress(contractAddress)) {
      return {
        eligible: false,
        status: 'invalid_configuration',
        chainId: normalizedChainId,
        contractAddress: String(contractAddress),
        standard: resolvedStandard,
        balance: 0,
        minBalance: requiredMin,
        walletsChecked: [],
        reason: `Invalid NFT contract address format: ${contractAddress}`,
      };
    }

    const checksumContract = normalizeEvmAddress(contractAddress);

    // 2. Chain Support Validation
    if (!this.isChainSupported(normalizedChainId)) {
      return {
        eligible: false,
        status: 'unsupported',
        chainId: normalizedChainId,
        contractAddress: checksumContract,
        standard: resolvedStandard,
        balance: 0,
        minBalance: requiredMin,
        walletsChecked: [],
        reason: `Unsupported blockchain chainId: ${normalizedChainId}`,
      };
    }

    // 3. Resolve Wallets to Check
    const walletsToCheck = new Set();

    if (walletAddress && isValidEvmAddress(walletAddress)) {
      walletsToCheck.add(normalizeEvmAddress(walletAddress));
    }

    if (Array.isArray(wallets)) {
      wallets.forEach((w) => {
        const addr = typeof w === 'string' ? w : w?.address || w?.wallet;
        if (addr && isValidEvmAddress(addr)) {
          walletsToCheck.add(normalizeEvmAddress(addr));
        }
      });
    } else if (typeof wallets === 'string' && isValidEvmAddress(wallets)) {
      walletsToCheck.add(normalizeEvmAddress(wallets));
    }

    if (user || userId) {
      const resolved = await this.resolveUserWallets(user || userId);
      resolved.forEach((w) => walletsToCheck.add(w));
    }

    const checkedWalletsList = Array.from(walletsToCheck);

    if (checkedWalletsList.length === 0) {
      return {
        eligible: false,
        status: 'not_eligible',
        chainId: normalizedChainId,
        contractAddress: checksumContract,
        standard: resolvedStandard,
        balance: 0,
        minBalance: requiredMin,
        walletsChecked: [],
        reason: 'No connected Web3 wallet found for user.',
      };
    }

    // 4. Query Blockchain RPCs
    const chainConfig = SUPPORTED_CHAINS[normalizedChainId];
    const rpcUrls = chainConfig?.rpcUrls || [];

    let totalBalance = 0;
    let querySuccess = false;
    let lastError = null;

    for (const wallet of checkedWalletsList) {
      let walletBalance = 0;
      let walletSuccess = false;

      // Try custom providers if injected (e.g. for testing)
      if (this.customProviders && this.customProviders[normalizedChainId]) {
        try {
          const provider = this.customProviders[normalizedChainId];
          walletBalance = await this._queryContractBalance(
            provider,
            checksumContract,
            resolvedStandard,
            wallet,
            tokenId
          );
          walletSuccess = true;
        } catch (err) {
          lastError = err;
        }
      } else {
        // Multi-RPC failover loop
        for (const rpcUrl of rpcUrls) {
          try {
            const provider = new ethers.JsonRpcProvider(rpcUrl);
            walletBalance = await this._queryContractBalance(
              provider,
              checksumContract,
              resolvedStandard,
              wallet,
              tokenId
            );
            walletSuccess = true;
            break; // RPC succeeded
          } catch (rpcErr) {
            lastError = rpcErr;
            // Proceed to next fallback RPC
          }
        }
      }

      if (walletSuccess) {
        querySuccess = true;
        totalBalance += walletBalance;
        if (totalBalance >= requiredMin) {
          break; // Requirement met, early exit
        }
      }
    }

    // 5. Build Final Response Contract
    if (!querySuccess) {
      return {
        eligible: false,
        status: 'unavailable',
        chainId: normalizedChainId,
        contractAddress: checksumContract,
        standard: resolvedStandard,
        balance: 0,
        minBalance: requiredMin,
        walletsChecked: checkedWalletsList,
        reason: `RPC network unavailable or query timeout: ${lastError?.message || 'Failed to connect to RPC node'}`,
      };
    }

    const isEligible = totalBalance >= requiredMin;

    return {
      eligible: isEligible,
      status: isEligible ? 'verified' : 'not_eligible',
      chainId: normalizedChainId,
      contractAddress: checksumContract,
      standard: resolvedStandard,
      balance: totalBalance,
      minBalance: requiredMin,
      walletsChecked: checkedWalletsList,
      reason: isEligible
        ? null
        : `Insufficient NFT balance. Required: ${requiredMin}, Found: ${totalBalance} across ${checkedWalletsList.length} wallet(s).`,
    };
  }

  /**
   * Internal RPC Contract Balance Reader
   */
  async _queryContractBalance(provider, contractAddress, standard, walletAddress, tokenId = null) {
    if (standard === 'ERC1155') {
      const targetTokenId = tokenId !== null && tokenId !== undefined ? BigInt(tokenId) : 0n;
      const contract = new ethers.Contract(contractAddress, ERC1155_ABI, provider);
      const balance = await contract.balanceOf(walletAddress, targetTokenId);
      return Number(balance);
    }

    // Default ERC721
    try {
      const contract = new ethers.Contract(contractAddress, ERC721_ABI, provider);
      const balance = await contract.balanceOf(walletAddress);
      return Number(balance);
    } catch (erc721Err) {
      // Fallback probe for ERC1155 if tokenId wasn't specified but contract might be ERC1155
      if (tokenId !== null && tokenId !== undefined) {
        const contract1155 = new ethers.Contract(contractAddress, ERC1155_ABI, provider);
        const balance1155 = await contract1155.balanceOf(walletAddress, BigInt(tokenId));
        return Number(balance1155);
      }
      throw erc721Err;
    }
  }
}

const defaultInstance = new NFTEligibilityService();

module.exports = defaultInstance;
module.exports.NFTEligibilityService = NFTEligibilityService;
module.exports.SUPPORTED_CHAINS = SUPPORTED_CHAINS;
