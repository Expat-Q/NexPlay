const hre = require("hardhat");
const { ethers } = hre;

async function main() {
  const [deployer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();

  console.log("==================================================");
  console.log("🚀 Deploying NexPlay Verified Arena Suite on OKX X Layer");
  console.log(`   Network: ${network.name} (Chain ID: ${network.chainId})`);
  console.log(`   Deployer: ${deployer.address}`);
  console.log(`   Balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} OKB`);
  console.log("==================================================\n");

  const treasuryAddress = process.env.XLAYER_TREASURY_ADDRESS || deployer.address;
  const refereeAddress = process.env.CIRCUIT_REFEREE_SIGNER || deployer.address;

  // 1. Deploy CircuitRefereeVerifier
  console.log("1. Deploying CircuitRefereeVerifier...");
  const CircuitRefereeVerifier = await ethers.getContractFactory("CircuitRefereeVerifier");
  const circuitRefereeVerifier = await CircuitRefereeVerifier.deploy(refereeAddress);
  await circuitRefereeVerifier.waitForDeployment();
  const verifierAddress = await circuitRefereeVerifier.getAddress();
  const engineAddress = await circuitRefereeVerifier.tapeOutEngine();
  console.log(`   ✅ CircuitRefereeVerifier deployed at: ${verifierAddress}`);
  console.log(`   ⚡ TapeOutCircuitEngine linked at: ${engineAddress}`);

  // 2. Deploy TournamentPrizeEscrow
  console.log("\n2. Deploying TournamentPrizeEscrow...");
  const TournamentPrizeEscrow = await ethers.getContractFactory(
    "contracts/src/xlayer/TournamentPrizeEscrow.sol:TournamentPrizeEscrow"
  );
  const escrow = await TournamentPrizeEscrow.deploy(treasuryAddress, refereeAddress);
  await escrow.waitForDeployment();
  const escrowAddress = await escrow.getAddress();
  console.log(`   ✅ TournamentPrizeEscrow deployed at: ${escrowAddress}`);

  // Link CircuitRefereeVerifier to Escrow
  console.log("   🔗 Linking CircuitRefereeVerifier in TournamentPrizeEscrow...");
  const linkTx = await escrow.setCircuitVerifier(verifierAddress);
  await linkTx.wait();

  // 3. Deploy NexPlayGenesisRelic
  console.log("\n3. Deploying NexPlayGenesisRelic (10,000 Cap, EIP-2981, Generative Move-Trajectory SVG)...");
  const NexPlayGenesisRelic = await ethers.getContractFactory("NexPlayGenesisRelic");
  const relic = await NexPlayGenesisRelic.deploy(treasuryAddress, escrowAddress, refereeAddress);
  await relic.waitForDeployment();
  const relicAddress = await relic.getAddress();
  console.log(`   ✅ NexPlayGenesisRelic deployed at: ${relicAddress}`);

  // 4. Deploy TapeOutRegistry (ERC-6551 TBA)
  console.log("\n4. Deploying TapeOutRegistry (ERC-6551 Account Registry)...");
  const TapeOutRegistry = await ethers.getContractFactory("TapeOutRegistry");
  const registry = await TapeOutRegistry.deploy();
  await registry.waitForDeployment();
  const registryAddress = await registry.getAddress();
  console.log(`   ✅ TapeOutRegistry deployed at: ${registryAddress}`);

  // 5. Deploy TapeNameResolver (.tape usernames)
  console.log("\n5. Deploying TapeNameResolver (.tape on-chain aliases)...");
  const TapeNameResolver = await ethers.getContractFactory("TapeNameResolver");
  const nameResolver = await TapeNameResolver.deploy();
  await nameResolver.waitForDeployment();
  const resolverAddress = await nameResolver.getAddress();
  console.log(`   ✅ TapeNameResolver deployed at: ${resolverAddress}`);

  console.log("\n==================================================");
  console.log("🎉 OKX X LAYER CONTRACT SUITE DEPLOYMENT COMPLETE!");
  console.log("==================================================");
  console.log(`XLAYER_ESCROW_ADDRESS=${escrowAddress}`);
  console.log(`XLAYER_VERIFIER_ADDRESS=${verifierAddress}`);
  console.log(`XLAYER_CIRCUIT_ENGINE_ADDRESS=${engineAddress}`);
  console.log(`XLAYER_RELIC_ADDRESS=${relicAddress}`);
  console.log(`XLAYER_REGISTRY_ADDRESS=${registryAddress}`);
  console.log(`XLAYER_NAME_RESOLVER_ADDRESS=${resolverAddress}`);
  console.log("==================================================\n");

  // Save deployment artifact
  const fs = require("fs");
  const path = require("path");
  const deploymentData = {
    network: network.name,
    chainId: Number(network.chainId),
    deployer: deployer.address,
    treasury: treasuryAddress,
    referee: refereeAddress,
    contracts: {
      circuitRefereeVerifier: verifierAddress,
      tapeOutCircuitEngine: engineAddress,
      tournamentPrizeEscrow: escrowAddress,
      nexPlayGenesisRelic: relicAddress,
      tapeOutRegistry: registryAddress,
      tapeNameResolver: resolverAddress
    },
    deployedAt: new Date().toISOString()
  };

  const outFile = path.join(__dirname, "..", `deployments-xlayer-${network.chainId}.json`);
  fs.writeFileSync(outFile, JSON.stringify(deploymentData, null, 2));
  console.log(`📁 Deployment record saved to: ${outFile}`);
}

main().catch((error) => {
  console.error("❌ Deployment failed:", error);
  process.exitCode = 1;
});
