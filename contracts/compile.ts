import { exec } from "child_process";
import { promisify } from "util";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// Get __dirname equivalent for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const execPromise = promisify(exec);

async function compileContracts() {
  console.log("Compiling Solidity contracts...");
  
  try {
    // Compile contracts using hardhat
    const { stdout, stderr } = await execPromise(
      "npx hardhat compile",
      { cwd: path.resolve(__dirname, "..") }
    );
    
    if (stderr) {
      console.error("Compilation errors:", stderr);
      return;
    }
    
    console.log("Compilation successful!");
    console.log(stdout);
    
    // Check if artifacts were created
    const contractArtifactsPath = path.resolve(__dirname, "../artifacts/contracts/src/SquadNFT.sol");
    if (fs.existsSync(contractArtifactsPath)) {
      console.log("Contract artifacts generated at:", contractArtifactsPath);
    } else {
      console.log("Warning: Contract artifacts directory not found");
    }
  } catch (error: any) {
    console.error("Compilation failed:", error.message);
  }
}

// Run compilation
compileContracts();