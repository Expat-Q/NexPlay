import { ethers } from "ethers";
import { config } from "dotenv";
import fs from "fs";
import path from "path";

// Load environment variables
config({ path: path.resolve(__dirname, "../.env") });

async function deployToMainnet() {
  // Get private key from environment variables
  const privateKey = process.env.PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("PRIVATE_KEY not found in environment variables");
  }

  // Connect to Base Mainnet
  const provider = new ethers.JsonRpcProvider("https://mainnet.base.org");
  const wallet = new ethers.Wallet(privateKey, provider);

  console.log("Deploying to Base Mainnet...");
  console.log("Wallet address:", await wallet.getAddress());
  console.log("Balance:", ethers.formatEther(await provider.getBalance(wallet.address)), "ETH");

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
  if (envContent.includes("NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_MAINNET=")) {
    envContent = envContent.replace(
      /NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_MAINNET=.*/,
      `NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_MAINNET=${squadNFTAddress}`
    );
  } else {
    envContent += `\nNEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_MAINNET=${squadNFTAddress}`;
  }
  
  // Update or add the BaseSquadPayment contract address
  const paymentEnvVar = "NEXT_PUBLIC_BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_MAINNET";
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
  console.log(`npx hardhat verify --network base ${squadNFTAddress}`);
  console.log("\nTo verify the BaseSquadPayment contract on BaseScan, run:");
  console.log(`npx hardhat verify --network base ${paymentAddress}`);
}

// Run deployment
deployToMainnet().catch((error) => {
  console.error("Deployment failed:", error);
  process.exit(1);
});