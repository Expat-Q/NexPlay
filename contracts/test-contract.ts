import { ethers } from "ethers";
import { config } from "dotenv";
import fs from "fs";
import path from "path";

// Load environment variables
config({ path: path.resolve(__dirname, "../.env") });

async function testContract() {
  // Get contract address from environment variables
  const contractAddress = process.env.NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA;
  
  if (!contractAddress) {
    console.log("Contract not deployed yet. Please deploy the contract first.");
    return;
  }

  // Connect to Base Sepolia
  const provider = new ethers.JsonRpcProvider("https://sepolia.base.org");
  
  console.log("Testing contract at:", contractAddress);
  
  // Get contract ABI
  const contractPath = path.resolve(__dirname, "../artifacts/contracts/src/SquadNFT.sol/SquadNFT.json");
  
  if (!fs.existsSync(contractPath)) {
    console.log("Contract artifacts not found. Please compile the contract first.");
    return;
  }

  const contractArtifact = JSON.parse(fs.readFileSync(contractPath, "utf8"));
  const abi = contractArtifact.abi;
  
  // Create contract instance
  const contract = new ethers.Contract(contractAddress, abi, provider);
  
  try {
    // Test reading total supply
    const totalSupply = await contract.totalSupply();
    console.log("Total Supply:", totalSupply.toString());
    
    // Test reading mint price
    const mintPrice = await contract.MINT_PRICE();
    console.log("Mint Price:", ethers.formatEther(mintPrice), "ETH");
    
    console.log("Contract integration test passed!");
  } catch (error) {
    console.error("Contract test failed:", error);
  }
}

// Run test
testContract().catch((error) => {
  console.error("Test failed:", error);
});