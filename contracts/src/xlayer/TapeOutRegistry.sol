// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import "./IERC6551Registry.sol";
import "./TapeOutContainer.sol";

/**
 * @title TapeOutRegistry (OKX X Layer)
 * @notice Canonical ERC-6551 Registry deploying TapeOutContainer accounts.
 */
contract TapeOutRegistry is IERC6551Registry {
    mapping(bytes32 => address) private _accounts;

    /**
     * @notice Computes or retrieves deterministic address for a Token Bound Account.
     */
    function account(
        address implementation,
        uint256 chainId,
        address tokenContract,
        uint256 tokenId,
        uint256 salt
    ) public view override returns (address) {
        bytes32 key = keccak256(abi.encodePacked(implementation, chainId, tokenContract, tokenId, salt));
        address existing = _accounts[key];
        if (existing != address(0)) {
            return existing;
        }

        bytes32 hash = keccak256(
            abi.encodePacked(
                bytes1(0xff),
                address(this),
                bytes32(salt),
                keccak256(
                    abi.encodePacked(
                        type(TapeOutContainer).creationCode,
                        abi.encode(chainId, tokenContract, tokenId, address(0))
                    )
                )
            )
        );
        return address(uint160(uint256(hash)));
    }

    /**
     * @notice Deploys a new TapeOutContainer TBA bound to the specified NFT.
     */
    function createAccount(
        address implementation,
        uint256 chainId,
        address tokenContract,
        uint256 tokenId,
        uint256 salt,
        bytes calldata initData
    ) external override returns (address) {
        bytes32 key = keccak256(abi.encodePacked(implementation, chainId, tokenContract, tokenId, salt));
        address existing = _accounts[key];
        if (existing != address(0)) {
            return existing;
        }

        TapeOutContainer newContainer = new TapeOutContainer{salt: bytes32(salt)}(
            chainId,
            tokenContract,
            tokenId,
            address(0)
        );
        address accountAddress = address(newContainer);
        _accounts[key] = accountAddress;

        if (initData.length > 0) {
            (bool success, ) = accountAddress.call(initData);
            require(success, "TapeOutRegistry: initData failed");
        }

        emit AccountCreated(accountAddress, implementation, chainId, tokenContract, tokenId, salt);
        return accountAddress;
    }
}
