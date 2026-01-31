// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title LeagueManager
 * @dev Manages Squad Creation fees, Influencer payments, and Season Prize Pools.
 *      Splits incoming payments between the "Season Prize Pool" and "Treasury" (Influencer costs + Rev).
 */
contract LeagueManager is Ownable {
    
    // --- State Variables ---

    // Base fee to create a squad (goes to Prize Pool)
    uint256 public squadBaseFee;

    // Mapping of Season ID => Prize Pool Balance
    mapping(uint256 => uint256) public seasonPrizePools;

    // Treasury Balance (Accumulated Influencer fees and other revenue)
    uint256 public treasuryBalance;

    // --- Events ---

    event SquadCreated(
        address indexed user,
        uint256 indexed seasonId,
        uint256 baseFee,
        uint256 influencerCost,
        uint256 timestamp
    );

    event SeasonPrizeDeposited(
        uint256 indexed seasonId,
        uint256 amount,
        address indexed depositor
    );

    event TreasuryWithdrawn(
        address indexed to,
        uint256 amount
    );

    event FeeUpdated(
        uint256 newBaseFee
    );

    // --- Constructor ---

    constructor(uint256 _initialBaseFee) {
        squadBaseFee = _initialBaseFee;
    }

    // --- Core Functions ---

    /**
     * @notice Pay to create a squad.
     * @param seasonId The season this squad belongs to.
     * @param influencerCost The calculated cost of influencers (verified by payment amount).
     * @dev msg.value must equal squadBaseFee + influencerCost.
     */
    function createSquad(uint256 seasonId, uint256 influencerCost) external payable {
        uint256 totalRequired = squadBaseFee + influencerCost;
        require(msg.value >= totalRequired, "Insufficient payment");

        // Split Base Fee: 30% to Owner (Treasury), 70% to Prize Pool
        uint256 feeToTreasury = (squadBaseFee * 30) / 100;
        uint256 feeToPrize = squadBaseFee - feeToTreasury;

        seasonPrizePools[seasonId] += feeToPrize;

        // Treasury gets: 30% of Base Fee + 100% of Influencer Cost (remainder)
        uint256 remainder = msg.value - squadBaseFee; // This represents influencer cost + any extra tip
        treasuryBalance += feeToTreasury + remainder;

        emit SquadCreated(_msgSender(), seasonId, squadBaseFee, influencerCost, block.timestamp);
    }

    /**
     * @notice Manually deposit funds into a specific Season's Prize Pool.
     * @param seasonId The season to boost.
     */
    function depositSeasonReward(uint256 seasonId) external payable {
        require(msg.value > 0, "Must send ETH");
        seasonPrizePools[seasonId] += msg.value;
        emit SeasonPrizeDeposited(seasonId, msg.value, _msgSender());
    }

    /**
     * @notice Distribute prizes to winners for a specific season.
     * @dev Deducts from the season's prize pool.
     */
    function distributePrizes(uint256 seasonId, address[] calldata winners, uint256[] calldata amounts) external onlyOwner {
        require(winners.length == amounts.length, "Arrays mismatch");
        
        uint256 totalPayout = 0;
        for(uint i=0; i<amounts.length; i++) {
            totalPayout += amounts[i];
        }

        require(seasonPrizePools[seasonId] >= totalPayout, "Insufficient prize pool");
        seasonPrizePools[seasonId] -= totalPayout;

        for(uint i=0; i<winners.length; i++) {
            (bool sent, ) = winners[i].call{value: amounts[i]}("");
            require(sent, "Failed to send prize");
        }
    }

    // --- Admin Functions ---

    /**
     * @notice Withdraw funds from the Treasury.
     * @dev Only affects the 'treasuryBalance', NOT the 'seasonPrizePools'.
     */
    function withdrawTreasury(address payable to, uint256 amount) external onlyOwner {
        require(amount <= treasuryBalance, "Insufficient treasury balance");
        treasuryBalance -= amount;
        (bool sent, ) = to.call{value: amount}("");
        require(sent, "Failed to send Ether");
        emit TreasuryWithdrawn(to, amount);
    }

    /**
     * @notice Emergency Withdraw: In case of critical bug, owner can drain everything.
     * @dev Should ideally be behind a timelock or removed for full trustlessness later.
     */
    function emergencyWithdrawAll(address payable to) external onlyOwner {
        uint256 balance = address(this).balance;
        (bool sent, ) = to.call{value: balance}("");
        require(sent, "Failed to send Ether");
        // Reset accounting
        treasuryBalance = 0;
        // Note: This zeroes out prize pools effectively in ETH terms, 
        // managing state after this would be manual.
        emit TreasuryWithdrawn(to, balance);
    }

    /**
     * @notice Update the base fee for squad creation.
     */
    function setSquadBaseFee(uint256 _newFee) external onlyOwner {
        squadBaseFee = _newFee;
        emit FeeUpdated(_newFee);
    }

    /**
     * @notice Get the ETH balance of the contract.
     */
    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }
}
