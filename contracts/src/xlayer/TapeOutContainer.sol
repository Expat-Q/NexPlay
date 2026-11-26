// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import "./IERC6551Registry.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import "@openzeppelin/contracts/utils/introspection/IERC165.sol";

/**
 * @title TapeOutContainer (OKX X Layer)
 * @notice Standard ERC-6551 Token Bound Account (TBA) conforming to TapeOut's container architecture (TapeOutProtocol/TapeKit).
 * @dev Holds native OKB, ERC-20 prize tokens, and NFTs for a tournament or Genesis Relic.
 *      Provides executeCall restricted to the token owner or designated referee for payout release.
 */
contract TapeOutContainer is IERC6551Account, IERC165, IERC721Receiver {
    uint256 private _state;
    bool private _initialized;

    uint256 public boundChainId;
    address public boundTokenContract;
    uint256 public boundTokenId;
    address public designatedReferee;

    event CallExecuted(address indexed target, uint256 value, bytes data);
    event RefereeUpdated(address indexed oldReferee, address indexed newReferee);
    event ContainerInitialized(uint256 chainId, address indexed tokenContract, uint256 indexed tokenId, address referee);

    /**
     * @param _chainId Chain ID of the underlying bound NFT
     * @param _tokenContract Address of the ERC-721 token contract
     * @param _tokenId Token ID of the bound NFT
     * @param _referee Optional designated tournament referee permitted to execute prize releases
     */
    constructor(
        uint256 _chainId,
        address _tokenContract,
        uint256 _tokenId,
        address _referee
    ) {
        if (_tokenContract != address(0)) {
            _initializeContainer(_chainId, _tokenContract, _tokenId, _referee);
        }
    }

    /**
     * @notice Proxy initialization function for minimal proxy deployments.
     */
    function initialize(
        uint256 _chainId,
        address _tokenContract,
        uint256 _tokenId,
        address _referee
    ) external {
        require(!_initialized, "TapeOutContainer: already initialized");
        _initializeContainer(_chainId, _tokenContract, _tokenId, _referee);
    }

    function _initializeContainer(
        uint256 _chainId,
        address _tokenContract,
        uint256 _tokenId,
        address _referee
    ) internal {
        require(!_initialized, "TapeOutContainer: already initialized");
        boundChainId = _chainId;
        boundTokenContract = _tokenContract;
        boundTokenId = _tokenId;
        designatedReferee = _referee;
        _initialized = true;

        emit ContainerInitialized(_chainId, _tokenContract, _tokenId, _referee);
    }

    receive() external payable {}
    fallback() external payable {}

    /**
     * @notice Returns the token this account is bound to.
     */
    function token()
        external
        view
        override
        returns (
            uint256 chainId,
            address tokenContract,
            uint256 tokenId
        )
    {
        return (boundChainId, boundTokenContract, boundTokenId);
    }

    /**
     * @notice Returns the execution state counter.
     */
    function state() external view override returns (uint256) {
        return _state;
    }

    /**
     * @notice Resolves the current owner of the bound ERC-721 token.
     */
    function owner() public view returns (address) {
        if (boundChainId != block.chainid || boundTokenContract == address(0)) {
            return address(0);
        }
        return IERC721(boundTokenContract).ownerOf(boundTokenId);
    }

    /**
     * @notice ERC-6551 signer check. Returns 0x523e3260 if valid, otherwise 0xffffffff.
     */
    function isValidSigner(address signer, bytes calldata /* context */)
        external
        view
        override
        returns (bytes4 magicValue)
    {
        if (signer == owner() || (designatedReferee != address(0) && signer == designatedReferee)) {
            return IERC6551Account.isValidSigner.selector; // 0x523e3260
        }
        return 0xffffffff;
    }

    /**
     * @notice Executes an arbitrary call from this container.
     *         Restricted to the bound token owner or designated referee for tournament payout release.
     * @param to Target address
     * @param value Native OKB value to send
     * @param data Calldata
     */
    function executeCall(
        address to,
        uint256 value,
        bytes calldata data
    ) external payable returns (bytes memory) {
        address currentOwner = owner();
        require(
            msg.sender == currentOwner || (designatedReferee != address(0) && msg.sender == designatedReferee),
            "TapeOutContainer: unauthorized"
        );
        require(to != address(0), "TapeOutContainer: invalid target");

        _state++;
        (bool success, bytes memory result) = to.call{value: value}(data);
        require(success, "TapeOutContainer: call failed");

        emit CallExecuted(to, value, data);
        return result;
    }

    /**
     * @notice Standard ERC-6551 execute implementation.
     */
    function execute(
        address to,
        uint256 value,
        bytes calldata data,
        uint8 operation
    ) external payable returns (bytes memory) {
        require(operation == 0, "TapeOutContainer: only call operation supported");
        return this.executeCall(to, value, data);
    }

    /**
     * @notice Allows token owner to update the designated referee.
     */
    function setDesignatedReferee(address _referee) external {
        require(msg.sender == owner(), "TapeOutContainer: only owner");
        emit RefereeUpdated(designatedReferee, _referee);
        designatedReferee = _referee;
    }

    /**
     * @notice ERC-721 token receiver hook.
     */
    function onERC721Received(
        address /* operator */,
        address /* from */,
        uint256 /* tokenId */,
        bytes calldata /* data */
    ) external pure override returns (bytes4) {
        return IERC721Receiver.onERC721Received.selector;
    }

    /**
     * @notice ERC-165 interface detection.
     */
    function supportsInterface(bytes4 interfaceId) external pure override returns (bool) {
        return
            interfaceId == type(IERC165).interfaceId ||
            interfaceId == type(IERC6551Account).interfaceId ||
            interfaceId == 0x6fbfc850 ||
            interfaceId == type(IERC721Receiver).interfaceId;
    }
}
