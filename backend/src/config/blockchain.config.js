require('dotenv').config();

module.exports = {
  chains: {
    // 🔵 Base Mainnet
    8453: {
      name: 'Base Mainnet',
      rpcUrl: process.env.BASE_MAINNET_RPC || 'https://mainnet.base.org',
      blockExplorer: 'https://basescan.org',
      contracts: {
        tournamentPrizeEscrow: process.env.BASE_ESCROW_ADDRESS || '0x0000000000000000000000000000000000000000',
        squadNft: process.env.BASE_SQUAD_NFT_ADDRESS || '0x0000000000000000000000000000000000000000',
      },
    },
    // 🔵 Base Sepolia Testnet (LIVE DEPLOYED)
    84532: {
      name: 'Base Sepolia Testnet',
      rpcUrl: process.env.BASE_SEPOLIA_RPC || 'https://sepolia.base.org',
      blockExplorer: 'https://sepolia.basescan.org',
      contracts: {
        tournamentPrizeEscrow: process.env.SEPOLIA_ESCROW_ADDRESS || '0x4A591bD5f4bf04f68B84475189Efe4753aC67962',
        squadNft: process.env.SEPOLIA_SQUAD_NFT_ADDRESS || '0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3',
      },
    },
    // 🏹 Robinhood Chain Testnet
    46630: {
      name: 'Robinhood Chain Testnet',
      rpcUrl: process.env.ROBINHOOD_TESTNET_RPC || 'https://rpc.testnet.chain.robinhood.com',
      blockExplorer: 'https://explorer.testnet.chain.robinhood.com',
      contracts: {
        tournamentPrizeEscrow: process.env.ROBINHOOD_TESTNET_ESCROW_ADDRESS || '0x0000000000000000000000000000000000000000',
        squadNft: process.env.ROBINHOOD_TESTNET_NFT_ADDRESS || '0x0000000000000000000000000000000000000000',
      },
    },
    // 🏹 Robinhood Chain Mainnet
    4663: {
      name: 'Robinhood Chain Mainnet',
      rpcUrl: process.env.ROBINHOOD_MAINNET_RPC || 'https://rpc.mainnet.chain.robinhood.com',
      blockExplorer: 'https://robinhoodchain.blockscout.com',
      contracts: {
        tournamentPrizeEscrow: process.env.ROBINHOOD_MAINNET_ESCROW_ADDRESS || '0x0000000000000000000000000000000000000000',
        squadNft: process.env.ROBINHOOD_MAINNET_NFT_ADDRESS || '0x0000000000000000000000000000000000000000',
      },
    },
  },
  // Base mainnet by default: OpenSea has no testnet API, so the marketplace
  // and any real-value flow require 8453.
  defaultChainId: parseInt(process.env.DEFAULT_CHAIN_ID, 10) || 8453,

  // TournamentPrizeEscrow and SquadNFT are only deployed on Base Sepolia, so
  // escrow settlement, its cron job, and its explorer links stay on 84532 even
  // though the app itself now runs on mainnet. Point this at 8453 once the
  // mainnet contracts are deployed and BASE_ESCROW_ADDRESS is set.
  escrowChainId: parseInt(process.env.ESCROW_CHAIN_ID, 10) || 84532,
};
