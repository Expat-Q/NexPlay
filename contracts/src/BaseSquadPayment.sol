// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title BaseSquadPayment
 * @dev Simple contract for accepting ETH payments for squad creation and voting
 */
contract BaseSquadPayment is Ownable {
    // Payment amounts
    uint256 public constant SQUAD_CREATION_FEE = 0.00015 ether; // 0.00015 ETH
    uint256 public constant VOTE_FEE = 0.05 ether; // 0.05 ETH
    
    // Track payments
    mapping(address => uint256) public squadCreationPayments;
    mapping(address => uint256) public votePayments;
    
    // Events
    event SquadCreated(address indexed creator, uint256 amount);
    event SquadVoted(address indexed voter, uint256 amount);
    
    constructor() {}
    
    /**
     * @dev Pay fee to create a squad
     */
    function createSquad() public payable {
        require(msg.value >= SQUAD_CREATION_FEE, "Insufficient ETH for squad creation");
        
        squadCreationPayments[msg.sender] += msg.value;
        
        emit SquadCreated(msg.sender, msg.value);
    }
    
    /**
     * @dev Pay fee to vote for a squad
     */
    function voteForSquad() public payable {
        require(msg.value >= VOTE_FEE, "Insufficient ETH for voting");
        
        votePayments[msg.sender] += msg.value;
        
        emit SquadVoted(msg.sender, msg.value);
    }
    
    /**
     * @dev Withdraw contract balance to owner
     */
    function withdraw() public onlyOwner {
        payable(owner()).transfer(address(this).balance);
    }
    
    /**
     * @dev Get total payments received for squad creation from an address
     */
    function getSquadCreationPayments(address user) public view returns (uint256) {
        return squadCreationPayments[user];
    }
    
    /**
     * @dev Get total payments received for voting from an address
     */
    function getVotePayments(address user) public view returns (uint256) {
        return votePayments[user];
    }
}