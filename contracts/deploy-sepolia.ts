import { ethers } from "ethers";
import { config } from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Get __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables
config({ path: path.resolve(__dirname, "../.env") });

async function deployToSepolia() {
  // Get private key from environment variables
  const privateKey = process.env.PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("PRIVATE_KEY not found in environment variables");
  }

  // Connect to Base Sepolia
  const provider = new ethers.JsonRpcProvider("https://sepolia.base.org");
  const wallet = new ethers.Wallet(privateKey, provider);

  console.log("Deploying to Base Sepolia...");
  console.log("Wallet address:", await wallet.getAddress());

  // Deploy SquadNFT contract
  console.log("Deploying SquadNFT contract...");
  const squadNFTPath = path.resolve(__dirname, "../artifacts/contracts/src/SquadNFT.sol/SquadNFT.json");

  if (!fs.existsSync(squadNFTPath)) {
    throw new Error("SquadNFT contract artifacts not found. Please compile the contract first.");
  }

  const squadNFTArtifact = JSON.parse(fs.readFileSync(squadNFTPath, "utf8"));
  const squadNFTFactory = new ethers.ContractFactory(squadNFTArtifact.abi, squadNFTArtifact.bytecode, wallet);
  const squadNFTContract = await squadNFTFactory.deploy();

  console.log("SquadNFT transaction hash:", squadNFTContract.deploymentTransaction()?.hash);

  // Wait for deployment
  await squadNFTContract.waitForDeployment();

  const squadNFTAddress = await squadNFTContract.getAddress();
  console.log("SquadNFT contract deployed to:", squadNFTAddress);

  // Configure USDC for Base Sepolia
  // Base Sepolia USDC: 0x036CbD53842c5426634e7929541eC2318f3dCF7e
  console.log("Configuring USDC address...");
  const tx = await (squadNFTContract as any).setUSDCAddress("0x036CbD53842c5426634e7929541eC2318f3dCF7e");
  await tx.wait();
  console.log("USDC address configured");

  // Deploy BaseSquadPayment contract
  console.log("Deploying BaseSquadPayment contract...");
  const paymentPath = path.resolve(__dirname, "../artifacts/contracts/src/BaseSquadPayment.sol/BaseSquadPayment.json");

  if (!fs.existsSync(paymentPath)) {
    throw new Error("BaseSquadPayment contract artifacts not found. Please compile the contract first.");
  }

  const paymentArtifact = JSON.parse(fs.readFileSync(paymentPath, "utf8"));
  const paymentFactory = new ethers.ContractFactory(paymentArtifact.abi, paymentArtifact.bytecode, wallet);
  const paymentContract = await paymentFactory.deploy();

  console.log("BaseSquadPayment transaction hash:", paymentContract.deploymentTransaction()?.hash);

  // Wait for deployment
  await paymentContract.waitForDeployment();

  const paymentAddress = await paymentContract.getAddress();
  console.log("BaseSquadPayment contract deployed to:", paymentAddress);

  // Save contract addresses to .env file
  const envPath = path.resolve(__dirname, "../.env");
  let envContent = fs.readFileSync(envPath, "utf8");

  // Update or add the SquadNFT contract address
  if (envContent.includes("NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA=")) {
    envContent = envContent.replace(
      /NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA=.*/,
      `NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA=${squadNFTAddress}`
    );
  } else {
    envContent += `\nNEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA=${squadNFTAddress}`;
  }

  // Update or add the BaseSquadPayment contract address
  const paymentEnvVar = "NEXT_PUBLIC_BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_SEPOLIA";
  if (envContent.includes(`${paymentEnvVar}=`)) {
    envContent = envContent.replace(
      new RegExp(`${paymentEnvVar}=.*`),
      `${paymentEnvVar}=${paymentAddress}`
    );
  } else {
    envContent += `\n${paymentEnvVar}=${paymentAddress}`;
  }

  fs.writeFileSync(envPath, envContent);
  console.log("Contract addresses saved to .env file");

  // Verify contracts (optional - requires API key)
  console.log("\nTo verify the SquadNFT contract on BaseScan, run:");
  console.log(`npx hardhat verify --network baseSepolia ${squadNFTAddress}`);
  console.log("\nTo verify the BaseSquadPayment contract on BaseScan, run:");
  console.log(`npx hardhat verify --network baseSepolia ${paymentAddress}`);
}

// Run deployment
deployToSepolia().catch((error) => {
  console.error("Deployment failed:", error);
  process.exit(1);
});