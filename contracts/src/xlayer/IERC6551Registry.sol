// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

/**
 * @title IERC6551Registry
 * @dev Standard ERC-6551 Registry Interface for Token Bound Accounts (TBA).
 */
interface IERC6551Registry {
    event AccountCreated(
        address account,
        address indexed implementation,
        uint256 chainId,
        address indexed tokenContract,
        uint256 indexed tokenId,
        uint256 salt
    );

    function createAccount(
        address implementation,
        uint256 chainId,
        address tokenContract,
        uint256 tokenId,
        uint256 salt,
        bytes calldata initData
    ) external returns (address account);

    function account(
        address implementation,
        uint256 chainId,
        address tokenContract,
        uint256 tokenId,
        uint256 salt
    ) external view returns (address account);
}

/**
 * @title IERC6551Account
 * @dev Standard ERC-6551 Account Interface.
 */
interface IERC6551Account {
    receive() external payable;

    function token()
        external
        view
        returns (
            uint256 chainId,
            address tokenContract,
            uint256 tokenId
        );

    function state() external view returns (uint256);

    function isValidSigner(address signer, bytes calldata context)
        external
        view
        returns (bytes4 magicValue);
}
