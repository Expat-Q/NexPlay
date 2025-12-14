import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Get __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Check if .env file exists, if not create it with default values
const envPath = path.resolve(__dirname, "../.env");
const envExamplePath = path.resolve(__dirname, "../.env.example");

// Default environment variables
const defaultEnvVars = `
# WalletConnect Project ID (get from https://cloud.walletconnect.com/)
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your_walletconnect_project_id_here

# Unavatar API (if needed)
NEXT_PUBLIC_UNAVATAR_API_KEY=

# Contract Addresses (filled after deployment)
NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA=
NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_MAINNET=

# Network Configuration
NEXT_PUBLIC_NETWORK_CHAIN_ID=84532
NEXT_PUBLIC_NETWORK_NAME=Base Sepolia

# Private key for contract deployment (KEEP THIS SECRET!)
PRIVATE_KEY=
`;

// Check if .env file exists
if (!fs.existsSync(envPath)) {
  console.log("Creating .env file...");
  
  // Check if .env.example exists
  if (fs.existsSync(envExamplePath)) {
    // Copy .env.example to .env
    fs.copyFileSync(envExamplePath, envPath);
    console.log(".env file created from .env.example");
  } else {
    // Create .env with default values
    fs.writeFileSync(envPath, defaultEnvVars.trim());
    console.log(".env file created with default values");
  }
  
  console.log("\nPlease update the .env file with your actual values:");
  console.log("- NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID: Get from https://cloud.walletconnect.com/");
  console.log("- PRIVATE_KEY: Your wallet private key (keep secret!)");
} else {
  console.log(".env file already exists");
  
  // Read current .env content
  const envContent = fs.readFileSync(envPath, "utf8");
  
  // Check if contract addresses are present
  if (!envContent.includes("NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA=")) {
    fs.appendFileSync(envPath, "\nNEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA=");
  }
  
  if (!envContent.includes("NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_MAINNET=")) {
    fs.appendFileSync(envPath, "\nNEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_MAINNET=");
  }
  
  if (!envContent.includes("PRIVATE_KEY=")) {
    fs.appendFileSync(envPath, "\n\n# Private key for contract deployment (KEEP THIS SECRET!)\nPRIVATE_KEY=");
  }
  
  console.log("Updated .env file with contract address placeholders");
}

console.log("\nSetup complete! Please:");
console.log("1. Visit https://cloud.walletconnect.com/ to get your WalletConnect Project ID");
console.log("2. Add your WalletConnect Project ID to the .env file");
console.log("3. Add your private key to deploy contracts (KEEP THIS SECRET!)");