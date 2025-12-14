async function main() {
  // This script is designed to be run with Hardhat
  // The ethers object is injected globally by Hardhat
  // @ts-ignore - Hardhat globals
  const SquadNFT = await ethers.getContractFactory("SquadNFT");
  // @ts-ignore - Hardhat globals
  const squadNFT = await SquadNFT.deploy();

  // @ts-ignore - Hardhat globals
  await squadNFT.waitForDeployment();
  
  // @ts-ignore - Hardhat globals
  const contractAddress = await squadNFT.getAddress();
  console.log("SquadNFT deployed to:", contractAddress);
}

// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});