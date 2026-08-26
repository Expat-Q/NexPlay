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
    try {
      const provider = this.getProvider(chainId);
      const minErc721Abi = ['function balanceOf(address owner) view returns (uint256)'];
      const contract = new ethers.Contract(contractAddress, minErc721Abi, provider);
      const balance = await contract.balanceOf(walletAddress);
      return Number(balance);
    } catch (err) {
      console.warn(`[Blockchain] Note on NFT balance check for ${walletAddress}:`, err.message);
      return 0; // Fallback to 0 if mock / testnet
    }
  }
}

module.exports = new BlockchainService();
