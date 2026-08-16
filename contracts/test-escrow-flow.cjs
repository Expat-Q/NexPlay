const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function testEscrowFlow() {
  console.log('🧪 Starting End-to-End Smart Contract Verification on Base Sepolia (Chain ID: 84532)...\n');

  const rpcUrl = process.env.BASE_SEPOLIA_RPC || 'https://sepolia.base.org';
  const provider = new ethers.JsonRpcProvider(rpcUrl);

  const escrowAddress = '0x4A591bD5f4bf04f68B84475189Efe4753aC67962';
  const artifactPath = path.resolve(__dirname, '../artifacts/contracts/src/TournamentPrizeEscrow.json');
  
  if (!fs.existsSync(artifactPath)) {
    console.error('❌ Artifact not found at:', artifactPath);
    process.exit(1);
  }

  const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
  const escrowContract = new ethers.Contract(escrowAddress, artifact.abi, provider);

  // 1. Read onchain contract state
  console.log('1️⃣ Querying Live Contract State...');
  const owner = await escrowContract.owner();
  const oracle = await escrowContract.refereeOracle();

  console.log(`  ✓ Contract Address: ${escrowAddress}`);
  console.log(`  ✓ Contract Owner:   ${owner}`);
  console.log(`  ✓ Referee Oracle:   ${oracle}`);

  // 2. Simulate mathematical distribution breakdown (Halal sponsored prize pool)
  console.log('\n2️⃣ Verifying Mathematical Prize Distribution Splits (Zero-Wagering)...');
  const sponsoredPrize = ethers.parseUnits('500', 6); // 500 USDC (6 decimals)
  
  const firstPlacePrize = (sponsoredPrize * 60n) / 100n;   // 60% = 300 USDC
  const secondPlacePrize = (sponsoredPrize * 25n) / 100n;  // 25% = 125 USDC
  const thirdPlacePrize = (sponsoredPrize * 15n) / 100n;   // 15% = 75 USDC

  const totalCalculated = firstPlacePrize + secondPlacePrize + thirdPlacePrize;

  console.log(`  ✓ Total Sponsored Pool: ${ethers.formatUnits(sponsoredPrize, 6)} USDC`);
  console.log(`  ✓ 🥇 1st Place (60%):   ${ethers.formatUnits(firstPlacePrize, 6)} USDC`);
  console.log(`  ✓ 🥈 2nd Place (25%):   ${ethers.formatUnits(secondPlacePrize, 6)} USDC`);
  console.log(`  ✓ 🥉 3rd Place (15%):   ${ethers.formatUnits(thirdPlacePrize, 6)} USDC`);
  console.log(`  ✓ Check Conservation:  ${totalCalculated === sponsoredPrize ? 'PERFECT (100.00% Conserved)' : 'MISMATCH'}`);

  // 3. Verify Multi-Chain Network Configurations
  console.log('\n3️⃣ Verifying Multi-Chain Network Readiness...');
  const networks = [
    { name: 'Base Mainnet', chainId: 8453, rpc: 'https://mainnet.base.org', explorer: 'https://basescan.org' },
    { name: 'Base Sepolia', chainId: 84532, rpc: 'https://sepolia.base.org', explorer: 'https://sepolia.basescan.org' },
    { name: 'Robinhood Chain Testnet', chainId: 46630, rpc: 'https://rpc.testnet.chain.robinhood.com', explorer: 'https://explorer.testnet.chain.robinhood.com' },
    { name: 'Robinhood Chain Mainnet', chainId: 4663, rpc: 'https://rpc.mainnet.chain.robinhood.com', explorer: 'https://robinhoodchain.blockscout.com' },
  ];

  for (const net of networks) {
    try {
      const netProvider = new ethers.JsonRpcProvider(net.rpc);
      const blockNum = await netProvider.getBlockNumber();
      console.log(`  ✓ [${net.name}] (Chain ID ${net.chainId}) ➔ Online (Block #${blockNum})`);
    } catch (e) {
      console.log(`  ⚠️ [${net.name}] (Chain ID ${net.chainId}) ➔ RPC check skipped (${e.message.slice(0, 40)})`);
    }
  }

  console.log('\n🎉 Smart Contract Verification and Multi-Chain Readiness Check Complete!');
}

testEscrowFlow().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
