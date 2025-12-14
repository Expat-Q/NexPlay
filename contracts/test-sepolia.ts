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

async function testContractsOnSepolia() {
  // Get private key from environment variables
  const privateKey = process.env.PRIVATE_KEY;
  if (!privateKey) {
    throw new Error("PRIVATE_KEY not found in environment variables");
  }

  // Connect to Base Sepolia
  const provider = new ethers.JsonRpcProvider("https://sepolia.base.org");
  const wallet = new ethers.Wallet(privateKey, provider);

  console.log("Testing contracts on Base Sepolia...");
  console.log("Wallet address:", await wallet.getAddress());
  const balance = await provider.getBalance(wallet.address);
  console.log("Balance:", ethers.formatEther(balance), "ETH");
  
  // Check if we have enough funds for testing
  const requiredBalance = ethers.parseEther("0.1"); // Require at least 0.1 ETH for testing
  if (balance < requiredBalance) {
    console.log("Warning: Low balance. Some tests may fail due to insufficient funds.");
  }

  // Get contract addresses from environment variables
  const squadNFTAddress = process.env.NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA;
  const paymentAddress = process.env.NEXT_PUBLIC_BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_SEPOLIA;

  if (!squadNFTAddress || !paymentAddress) {
    throw new Error("Contract addresses not found in environment variables");
  }

  console.log("SquadNFT contract address:", squadNFTAddress);
  console.log("BaseSquadPayment contract address:", paymentAddress);

  // Get contract ABIs
  const squadNFTPath = path.resolve(__dirname, "../artifacts/contracts/src/SquadNFT.sol/SquadNFT.json");
  const paymentPath = path.resolve(__dirname, "../artifacts/contracts/src/BaseSquadPayment.sol/BaseSquadPayment.json");

  if (!fs.existsSync(squadNFTPath)) {
    throw new Error("SquadNFT contract artifacts not found.");
  }

  if (!fs.existsSync(paymentPath)) {
    throw new Error("BaseSquadPayment contract artifacts not found.");
  }

  const squadNFTArtifact = JSON.parse(fs.readFileSync(squadNFTPath, "utf8"));
  const paymentArtifact = JSON.parse(fs.readFileSync(paymentPath, "utf8"));

  // Create contract instances
  const squadNFTContract = new ethers.Contract(squadNFTAddress, squadNFTArtifact.abi, wallet);
  const paymentContract = new ethers.Contract(paymentAddress, paymentArtifact.abi, wallet);

  try {
    // Test SquadNFT contract
    console.log("\n--- Testing SquadNFT Contract ---");
    
    // Test minting a squad
    console.log("Minting a test squad...");
    const mintTx = await squadNFTContract.mintSquad(
      "Test Squad",
      "Football",
      "4-4-2",
      "Player1,Player2,Player3",
      "ipfs://test-uri",
      {
        value: ethers.parseEther("0.00015") // Mint price
      }
    );
    
    console.log("Mint transaction hash:", mintTx.hash);
    const mintReceipt = await mintTx.wait();
    console.log("Mint transaction confirmed in block:", mintReceipt.blockNumber);
    
    // Get the token ID of the newly minted squad
    // Parse the event logs to get the tokenId
    let tokenId;
    for (const log of mintReceipt.logs) {
      try {
        const parsedLog = squadNFTContract.interface.parseLog(log);
        if (parsedLog && parsedLog.name === "SquadMinted") {
          tokenId = parsedLog.args.tokenId;
          break;
        }
      } catch (e) {
        // Ignore parsing errors
      }
    }
    
    if (!tokenId) {
      throw new Error("Could not find SquadMinted event in transaction logs");
    }
    
    console.log("Minted squad token ID:", tokenId.toString());
    
    // Test getting squad details
    console.log("Getting squad details...");
    const squadDetails = await squadNFTContract.getSquad(tokenId);
    console.log("Squad details:", {
      name: squadDetails.name,
      sport: squadDetails.sport,
      formation: squadDetails.formation,
      voteCount: squadDetails.voteCount.toString()
    });
    
    // Test voting for the squad
    console.log("Voting for the squad...");
    const voteTx = await squadNFTContract.voteForSquad(tokenId, {
      value: ethers.parseEther("0.00015") // Use same value as mint price for testing
    });
    
    console.log("Vote transaction hash:", voteTx.hash);
    const voteReceipt = await voteTx.wait();
    console.log("Vote transaction confirmed in block:", voteReceipt.blockNumber);
    
    // Check updated squad details
    console.log("Getting updated squad details...");
    const updatedSquadDetails = await squadNFTContract.getSquad(tokenId);
    console.log("Updated squad vote count:", updatedSquadDetails.voteCount.toString());
    
  } catch (error) {
    console.error("Error testing SquadNFT contract:", error);
  }

  try {
    // Test BaseSquadPayment contract
    console.log("\n--- Testing BaseSquadPayment Contract ---");
    
    // Test creating a squad payment
    console.log("Creating squad payment...");
    const createTx = await paymentContract.createSquad({
      value: ethers.parseEther("0.00015") // Creation fee
    });
    
    console.log("Create squad transaction hash:", createTx.hash);
    const createReceipt = await createTx.wait();
    console.log("Create squad transaction confirmed in block:", createReceipt.blockNumber);
    
    // Test voting payment
    console.log("Making vote payment...");
    const voteTx = await paymentContract.voteForSquad({
      value: ethers.parseEther("0.05") // Vote fee (0.05 ETH as defined in contract)
    });
    
    console.log("Vote transaction hash:", voteTx.hash);
    const voteReceipt = await voteTx.wait();
    console.log("Vote transaction confirmed in block:", voteReceipt.blockNumber);
    
    // Check payment records
    console.log("Checking payment records...");
    const creationPayments = await paymentContract.getSquadCreationPayments(wallet.address);
    const votePayments = await paymentContract.getVotePayments(wallet.address);
    
    console.log("Total squad creation payments:", ethers.formatEther(creationPayments), "ETH");
    console.log("Total vote payments:", ethers.formatEther(votePayments), "ETH");
    
  } catch (error) {
    console.error("Error testing BaseSquadPayment contract:", error);
  }

  console.log("\n--- Contract testing completed ---");
}

// Run tests
testContractsOnSepolia().catch((error) => {
  console.error("Test failed:", error);
  process.exit(1);
});