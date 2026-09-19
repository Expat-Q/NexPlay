const { ethers } = require('ethers');
const blockchainConfig = require('../config/blockchain.config');

class BlockchainService {
  /**
   * Verify an EIP-191 / personal_sign wallet signature challenge
   */
  async verifySignature(address, message, signature) {
    try {
      const recoveredAddress = ethers.verifyMessage(message, signature);
      return recoveredAddress.toLowerCase() === address.toLowerCase();
    } catch (err) {
      console.error('[Blockchain] Signature verification failed:', err.message);
      return false;
    }
  }

  /**
   * Get an RPC provider for a given chainId (Base, Base Sepolia, Robinhood)
   */
  getProvider(chainId = blockchainConfig.defaultChainId) {
    const config = blockchainConfig.chains[chainId] || blockchainConfig.chains[blockchainConfig.defaultChainId];
    return new ethers.JsonRpcProvider(config.rpcUrl);
  }

  /**
   * Query ERC-721 / ERC-1155 token balance of a wallet
   */
  async getNFTBalance(chainId, contractAddress, walletAddress) {
    if (!contractAddress || !walletAddress) return 0;

    const rpcUrls = [
      'https://mainnet.base.org',
      'https://cloudflare-eth.com',
      'https://rpc.ankr.com/eth',
      'https://ethereum-rpc.publicnode.com',
      'https://sepolia.base.org'
    ];

    const minErc721Abi = ['function balanceOf(address owner) view returns (uint256)'];

    for (const rpc of rpcUrls) {
      try {
        const provider = new ethers.JsonRpcProvider(rpc);
        const contract = new ethers.Contract(contractAddress, minErc721Abi, provider);
        const balance = await contract.balanceOf(walletAddress);
        const count = Number(balance);
        if (count > 0) return count;
      } catch (err) {
        // continue to next RPC
      }
    }
    return 0;
  }
}

module.exports = new BlockchainService();
