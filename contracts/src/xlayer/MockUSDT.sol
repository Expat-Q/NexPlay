// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title MockUSDT
 * @dev Mock ERC-20 token for testing OKX X Layer sponsored tournament escrows.
 */
contract MockUSDT is ERC20 {
    uint8 private _decimals;

    constructor() ERC20("Tether USD (Mock X Layer)", "USDT") {
        _decimals = 6;
        _mint(msg.sender, 1_000_000 * 10**6);
    }

    function decimals() public view virtual override returns (uint8) {
        return _decimals;
    }

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
