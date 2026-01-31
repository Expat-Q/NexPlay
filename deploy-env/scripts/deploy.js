const { ethers } = require("hardhat");

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("Deploying contracts with the account:", deployer.address);

    // 0.001 ETH Base Fee
    const initialBaseFee = ethers.parseEther("0.001");

    console.log("Deploying LeagueManager with base fee:", initialBaseFee.toString());

    const LeagueManager = await ethers.getContractFactory("LeagueManager");
    const leagueManager = await LeagueManager.deploy(initialBaseFee);

    await leagueManager.waitForDeployment();

    console.log(
        `LeagueManager deployed to ${leagueManager.target}`
    );
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
