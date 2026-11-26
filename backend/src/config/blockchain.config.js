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
    // 🟧 OKX X Layer Testnet (Chain ID 1952 / 195)
    1952: {
      name: 'OKX X Layer Testnet',
      rpcUrl: process.env.XLAYER_TESTNET_RPC || 'https://testrpc.xlayer.tech',
      blockExplorer: 'https://www.okx.com/web3/explorer/xlayer-test',
      contracts: {
        tournamentPrizeEscrow: process.env.XLAYER_TESTNET_ESCROW_ADDRESS || '0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3',
        circuitRefereeVerifier: process.env.XLAYER_TESTNET_VERIFIER_ADDRESS || '0x4A591bD5f4bf04f68B84475189Efe4753aC67962',
        genesisRelic: process.env.XLAYER_TESTNET_RELIC_ADDRESS || '0xbf70Ef596048Cab9d51dC8AF0501E304fFD973D4',
      },
    },
    195: {
      name: 'OKX X Layer Testnet',
      rpcUrl: process.env.XLAYER_TESTNET_RPC || 'https://testrpc.xlayer.tech',
      blockExplorer: 'https://www.okx.com/web3/explorer/xlayer-test',
      contracts: {
        tournamentPrizeEscrow: process.env.XLAYER_TESTNET_ESCROW_ADDRESS || '0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3',
        circuitRefereeVerifier: process.env.XLAYER_TESTNET_VERIFIER_ADDRESS || '0x4A591bD5f4bf04f68B84475189Efe4753aC67962',
        genesisRelic: process.env.XLAYER_TESTNET_RELIC_ADDRESS || '0xbf70Ef596048Cab9d51dC8AF0501E304fFD973D4',
      },
    },
    // 🟧 OKX X Layer Mainnet
    196: {
      name: 'OKX X Layer Mainnet',
      rpcUrl: process.env.XLAYER_MAINNET_RPC || 'https://xlayerrpc.okx.com',
      blockExplorer: 'https://www.okx.com/web3/explorer/xlayer',
      contracts: {
        tournamentPrizeEscrow: process.env.XLAYER_MAINNET_ESCROW_ADDRESS || '0x0000000000000000000000000000000000000000',
        relicNft: process.env.XLAYER_MAINNET_RELIC_ADDRESS || '0x0000000000000000000000000000000000000000',
      },
    },
    // 🟠 OKX X Layer Testnet (Chain ID 195)
    195: {
      name: 'OKX X Layer Testnet',
      rpcUrl: process.env.XLAYER_TESTNET_RPC || 'https://testrpc.xlayer.tech',
      blockExplorer: 'https://www.okx.com/web3/explorer/xlayer-test',
      contracts: {
        tournamentPrizeEscrow: process.env.XLAYER_TESTNET_ESCROW_ADDRESS || '0x977228EF2918835B6529775bF19a50082dC35073',
        circuitRefereeVerifier: process.env.XLAYER_TESTNET_VERIFIER_ADDRESS || '0xF920c353b1aD4C7F18880a5878012981FFe6DdF3',
        genesisRelic: process.env.XLAYER_TESTNET_RELIC_ADDRESS || '0x2ab6C977B312F06B1dFB48316Bd4b41ca88fCEa7',
      },
    },
    // 🟠 OKX X Layer Mainnet (Chain ID 196)
    196: {
      name: 'OKX X Layer Mainnet',
      rpcUrl: process.env.XLAYER_MAINNET_RPC || 'https://xlayerrpc.okx.com',
      blockExplorer: 'https://www.okx.com/web3/explorer/xlayer',
      contracts: {
        tournamentPrizeEscrow: process.env.XLAYER_MAINNET_ESCROW_ADDRESS || '0x0000000000000000000000000000000000000000',
        circuitRefereeVerifier: process.env.XLAYER_MAINNET_VERIFIER_ADDRESS || '0x0000000000000000000000000000000000000000',
        genesisRelic: process.env.XLAYER_MAINNET_RELIC_ADDRESS || '0x0000000000000000000000000000000000000000',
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
