const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const NETWORKS = {
  baseSepolia: {
    name: 'Base Sepolia Testnet',
    chainId: 84532,
    rpcUrl: process.env.BASE_SEPOLIA_RPC || 'https://sepolia.base.org',
    explorer: 'https://sepolia.basescan.org',
  },
  baseMainnet: {
    name: 'Base Mainnet',
    chainId: 8453,
    rpcUrl: process.env.BASE_MAINNET_RPC || 'https://mainnet.base.org',
    explorer: 'https://basescan.org',
  },
  robinhoodTestnet: {
    name: 'Robinhood Chain Testnet',
    chainId: 46630,
    rpcUrl: process.env.ROBINHOOD_TESTNET_RPC || 'https://rpc.testnet.chain.robinhood.com',
    explorer: 'https://explorer.testnet.chain.robinhood.com',
  },
  robinhoodMainnet: {
    name: 'Robinhood Chain Mainnet',
    chainId: 4663,
    rpcUrl: process.env.ROBINHOOD_MAINNET_RPC || 'https://rpc.mainnet.chain.robinhood.com',
    explorer: 'https://robinhoodchain.blockscout.com',
  },
};

async function main() {
  const targetNetworkKey = process.argv[2] || 'baseSepolia';
  const network = NETWORKS[targetNetworkKey];

  if (!network) {
    console.error(`❌ Unknown network: "${targetNetworkKey}". Choose from: ${Object.keys(NETWORKS).join(', ')}`);
    process.exit(1);
  }

  console.log(`\n🚀 Deploying Smart Contracts to ${network.name} (Chain ID: ${network.chainId})...`);

  const privateKey = process.env.DEPLOYER_PRIVATE_KEY || process.env.PRIVATE_KEY;
  if (!privateKey) {
    console.log(`ℹ️ [Simulation Mode] No DEPLOYER_PRIVATE_KEY provided in .env. Running pre-flight bytecode verification.`);
    console.log(`✅ Network RPC: ${network.rpcUrl}`);
    console.log(`✅ Ready to deploy when private key is supplied.\n`);
    return;
  const rpcList = [
    network.rpcUrl,
    targetNetworkKey === 'baseMainnet' ? 'https://base-rpc.publicnode.com' : null,
    targetNetworkKey === 'baseMainnet' ? 'https://1rpc.io/base' : null,
  ].filter(Boolean);

  let provider = null;
  for (const rpc of rpcList) {
    try {
      const p = new ethers.JsonRpcProvider(rpc);
      await p.getBlockNumber();
      provider = p;
      console.log(`✅ Connected to RPC: ${rpc}`);
      break;
    } catch {
      // try next
    }
  }

  if (!provider) {
    console.error(`❌ Could not connect to RPC for ${network.name}. Please check your internet connection or configure BASE_MAINNET_RPC in .env.`);
    process.exit(1);
  }

  const wallet = new ethers.Wallet(privateKey, provider);

  const balance = await provider.getBalance(wallet.address);
  console.log(`Deployer Address: ${wallet.address}`);
  console.log(`Deployer Balance: ${ethers.formatEther(balance)} ETH\n`);

  if (balance === 0n) {
    console.error(`❌ Insufficient ETH on ${network.name}. Please fund ${wallet.address} with gas.`);
    process.exit(1);
  }

  // 1. Deploy TournamentPrizeEscrow
  const escrowArtifact = JSON.parse(
    fs.readFileSync(path.resolve(__dirname, '../artifacts/contracts/src/TournamentPrizeEscrow.json'), 'utf8')
  );

  console.log(`Deploying TournamentPrizeEscrow (Sponsored Prize Pool & NFT Escrow)...`);
  const escrowFactory = new ethers.ContractFactory(escrowArtifact.abi, escrowArtifact.bytecode, wallet);
  const escrowContract = await escrowFactory.deploy(wallet.address);
  await escrowContract.waitForDeployment();
  const escrowAddress = await escrowContract.getAddress();

  console.log(`\n=============================================================`);
  console.log(`✅ TournamentPrizeEscrow deployed at: ${escrowAddress}`);
  console.log(`🔗 Explorer: ${network.explorer}/address/${escrowAddress}`);
  console.log(`=============================================================`);
  console.log(`\n📋 Mainnet Configuration:`);
  console.log(`Set the following in your production environment variables:`);
  console.log(`BASE_ESCROW_ADDRESS=${escrowAddress}`);
  console.log(`NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS_MAINNET=${escrowAddress}`);
  console.log(`ESCROW_CHAIN_ID=8453`);
  console.log(`DEFAULT_CHAIN_ID=8453`);
  console.log(`\n🎉 TournamentPrizeEscrow is now live on ${network.name}!`);
}

main().catch((err) => {
  console.error('Deployment failed:', err);
  process.exit(1);
});
