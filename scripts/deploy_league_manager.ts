import { ethers } from "hardhat";

async function main() {
    const currentTimestampInSeconds = Math.round(Date.now() / 1000);
    const unlockTime = currentTimestampInSeconds + 60;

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

// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
