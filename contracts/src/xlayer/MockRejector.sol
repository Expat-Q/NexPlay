// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

/**
 * @title MockRejector
 * @dev Mock contract that deliberately reverts on receiving native OKB/ETH to test pull-payment fallback.
 */
contract MockRejector {
    // Deliberately no receive() or fallback() function, or revert on transfer
    receive() external payable {
        revert("Reject native transfers for DoS test");
    }
}
