// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title SquadNFT
 * @dev NFT contract for minting sports squads as NFTs
 */
contract SquadNFT is ERC721, Ownable {
    using Counters for Counters.Counter;
    
    Counters.Counter private _tokenIdCounter;
    
    // Structure to hold squad information
    struct Squad {
        string name;
        string sport;
        string formation;
        string playerNames; // Comma-separated player names
        string squadDataURI; // IPFS URI for detailed squad data
        uint256 voteCount;
        uint256 createdAt;
    }
    
    // Mapping from token ID to squad data
    mapping(uint256 => Squad) public squads;
    
    // Mapping from squad owner to token IDs
    mapping(address => uint256[]) public ownerSquads;
    
    // Base price for minting (0.00015 ETH)
    uint256 public constant MINT_PRICE = 0.00015 ether;
    
    // USDC Token Address
    IERC20 public usdcToken;
    // USDC Prices (assuming 6 decimals for USDC)
    uint256 public constant USDC_MINT_PRICE = 0.5 * 10**6; // 0.50 USDC
    uint256 public constant USDC_VOTE_PRICE = 1 * 10**6;   // 1.00 USDC

    // Event emitted when a new squad is minted
    event SquadMinted(
        uint256 indexed tokenId,
        address indexed owner,
        string name,
        string sport,
        string formation
    );
    
    // Event emitted when a squad receives a vote
    event SquadVoted(
        uint256 indexed tokenId,
        address indexed voter,
        uint256 amount
    );
    
    constructor() ERC721("SportsSquad", "SQUAD") {}

    function setUSDCAddress(address _usdcAddress) public onlyOwner {
        usdcToken = IERC20(_usdcAddress);
    }
    
    /**
     * @dev Mint a new squad NFT
     * @param name The name of the squad
     * @param sport The sport of the squad
     * @param formation The formation of the squad
     * @param playerNames Comma-separated list of player names
     * @param squadDataURI IPFS URI for detailed squad data
     */
    function mintSquad(
        string memory name,
        string memory sport,
        string memory formation,
        string memory playerNames,
        string memory squadDataURI
    ) public payable returns (uint256) {
        require(msg.value >= MINT_PRICE, "Insufficient ETH sent for minting");
        return _mintSquadInternal(name, sport, formation, playerNames, squadDataURI);
    }

    function mintSquadUSDC(
        string memory name,
        string memory sport,
        string memory formation,
        string memory playerNames,
        string memory squadDataURI
    ) public returns (uint256) {
        require(address(usdcToken) != address(0), "USDC not configured");
        require(usdcToken.transferFrom(msg.sender, owner(), USDC_MINT_PRICE), "USDC transfer failed");
        return _mintSquadInternal(name, sport, formation, playerNames, squadDataURI);
    }

    function _mintSquadInternal(
        string memory name,
        string memory sport,
        string memory formation,
        string memory playerNames,
        string memory squadDataURI
    ) internal returns (uint256) {
        uint256 tokenId = _tokenIdCounter.current();
        _tokenIdCounter.increment();
        
        _safeMint(msg.sender, tokenId);
        
        squads[tokenId] = Squad({
            name: name,
            sport: sport,
            formation: formation,
            playerNames: playerNames,
            squadDataURI: squadDataURI,
            voteCount: 0,
            createdAt: block.timestamp
        });
        
        ownerSquads[msg.sender].push(tokenId);
        
        emit SquadMinted(tokenId, msg.sender, name, sport, formation);
        
        return tokenId;
    }
    
    /**
     * @dev Vote for a squad by sending ETH
     * @param tokenId The ID of the squad NFT to vote for
     */
    function voteForSquad(uint256 tokenId) public payable {
        require(squads[tokenId].createdAt > 0, "Squad does not exist"); // Cheaper check? No, _exists used internal index check
        // require(_exists(tokenId), "Squad does not exist"); // Removed in newer OZ? Use ownerOf != 0
        require(msg.value > 0, "Must send ETH to vote");
        
        // Increment vote count
        squads[tokenId].voteCount += 1;
        
        // Transfer ETH to contract owner (platform)
        payable(owner()).transfer(msg.value);
        
        emit SquadVoted(tokenId, msg.sender, msg.value);
    }

    function voteForSquadUSDC(uint256 tokenId) public {
        // require(_exists(tokenId), "Squad does not exist");
        require(squads[tokenId].createdAt > 0, "Squad does not exist");
        require(address(usdcToken) != address(0), "USDC not configured");
        
        require(usdcToken.transferFrom(msg.sender, owner(), USDC_VOTE_PRICE), "USDC transfer failed");

        // Increment vote count
        squads[tokenId].voteCount += 1;
        
        emit SquadVoted(tokenId, msg.sender, USDC_VOTE_PRICE);
    }

    // Accept ETH directly
    receive() external payable {}
    
    /**
     * @dev Get squad details by token ID
     * @param tokenId The ID of the squad NFT
     * @return Squad struct with squad details
     */
    function getSquad(uint256 tokenId) public view returns (Squad memory) {
        return squads[tokenId];
    }
    
    /**
     * @dev Get all squads owned by an address
     * @param owner The address of the squad owner
     * @return Array of token IDs owned by the address
     */
    function getOwnerSquads(address owner) public view returns (uint256[] memory) {
        return ownerSquads[owner];
    }
    
    /**
     * @dev Get total supply of squads
     * @return Total number of squads minted
     */
    function totalSupply() public view returns (uint256) {
        return _tokenIdCounter.current();
    }
    
    /**
     * @dev Withdraw contract balance to owner
     */
    function withdraw() public onlyOwner {
        payable(owner()).transfer(address(this).balance);
    }
    
    /**
     * @dev Required override for ERC721 _baseURI
     * @return Base URI for token metadata
     */
    function _baseURI() internal pure override returns (string memory) {
        return "ipfs://";
    }
}