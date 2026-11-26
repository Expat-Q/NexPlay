// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/common/ERC2981.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/Strings.sol";
import "@openzeppelin/contracts/utils/Base64.sol";

/**
 * @title NexPlayGenesisRelic (OKX X Layer zkEVM)
 * @dev 100% On-Chain Vector SVG Trophy NFT strictly capped at 10,000 tokens.
 *      - Upgraded with Generative Move-Trajectory Art Engine.
 *      - Renders decisive match trajectories on an 8x8 chessboard SVG grid.
 *      - Glowing vector lines (White in cyan/gold, Black in neon violet/crimson, Checkmate highlighted).
 *      - Esports HUD card embedding winner address, game title, timestamp, and "TAPEOUT DIGITAL CIRCUIT CERTIFIED".
 *      - Implements ERC-2981 3.0% secondary royalties for community prize escrow replenishment.
 *      - Universal esports badge & dynamic on-chain match trophy.
 */
contract NexPlayGenesisRelic is ERC721, ERC2981, Ownable, ReentrancyGuard {
    using ECDSA for bytes32;
    using Strings for uint256;
    using Strings for address;

    uint256 public constant MAX_SUPPLY = 10000;
    uint96 public constant ROYALTY_FEE_BPS = 300; // 3.0% EIP-2981

    uint256 public mintFee = 0.05 ether; // ~ $0.50 in OKB
    uint256 public nextTokenId = 1;

    address public circuitVerifier;
    address public protocolTreasury;
    address public prizeEscrow;

    struct RelicRecord {
        bytes32 matchId;
        uint8 gameType; // 0/1=Chess, 2=Checkers, 3=Ludo
        address champion;
        string winningMove;
        uint256 mintTimestamp;
        bytes trajectory; // Packed coordinate pairs: [c1, r1, c2, r2, ...]
    }

    mapping(uint256 => RelicRecord) public relicRecords;
    mapping(bytes32 => bool) public claimedMatches;

    event RelicMinted(
        uint256 indexed tokenId,
        address indexed champion,
        bytes32 indexed matchId,
        uint8 gameType,
        string winningMove
    );

    event MintFeeUpdated(uint256 newFee);
    event CircuitVerifierUpdated(address newVerifier);
    event RoyaltySplitsUpdated(address treasury, address escrow);

    constructor(
        address _treasury,
        address _escrow,
        address _circuitVerifier
    ) ERC721("NexPlay Genesis Relic", "NEXRELIC") {
        require(_treasury != address(0), "Invalid treasury");
        require(_escrow != address(0), "Invalid escrow");
        require(_circuitVerifier != address(0), "Invalid verifier");

        protocolTreasury = _treasury;
        prizeEscrow = _escrow;
        circuitVerifier = _circuitVerifier;

        // Set default ERC-2981 royalty to treasury
        _setDefaultRoyalty(_treasury, ROYALTY_FEE_BPS);
    }

    function setMintFee(uint256 _fee) external onlyOwner {
        mintFee = _fee;
        emit MintFeeUpdated(_fee);
    }

    function setCircuitVerifier(address _verifier) external onlyOwner {
        require(_verifier != address(0), "Invalid verifier");
        circuitVerifier = _verifier;
        emit CircuitVerifierUpdated(_verifier);
    }

    function setRoyaltySplits(address _treasury, address _escrow) external onlyOwner {
        require(_treasury != address(0) && _escrow != address(0), "Invalid address");
        protocolTreasury = _treasury;
        prizeEscrow = _escrow;
        _setDefaultRoyalty(_treasury, ROYALTY_FEE_BPS);
        emit RoyaltySplitsUpdated(_treasury, _escrow);
    }

    /**
     * @dev Mint Relic trophy using a verified circuit match voucher (procedural trajectory generated).
     */
    function mintRelic(
        bytes32 _matchId,
        uint8 _gameType,
        string calldata _winningMove,
        bytes calldata _voucherSig
    ) external payable nonReentrant {
        _mintRelicInternal(_matchId, _gameType, _winningMove, "", _voucherSig);
    }

    /**
     * @dev Mint Relic trophy with explicit packed move trajectory data.
     */
    function mintRelicWithTrajectory(
        bytes32 _matchId,
        uint8 _gameType,
        string calldata _winningMove,
        bytes calldata _trajectory,
        bytes calldata _voucherSig
    ) external payable nonReentrant {
        _mintRelicInternal(_matchId, _gameType, _winningMove, _trajectory, _voucherSig);
    }

    function _mintRelicInternal(
        bytes32 _matchId,
        uint8 _gameType,
        string calldata _winningMove,
        bytes memory _trajectory,
        bytes calldata _voucherSig
    ) internal {
        require(nextTokenId <= MAX_SUPPLY, "Collection Sold Out");
        require(msg.value >= mintFee, "Insufficient Mint Fee");
        require(!claimedMatches[_matchId], "Relic Already Minted for Match");

        // Verify voucher ECDSA signature from authorized Circuit Verifier
        bytes32 messageHash = keccak256(
            abi.encodePacked(
                msg.sender,
                _matchId,
                _gameType,
                _winningMove,
                block.chainid
            )
        );

        bytes32 ethSignedMessageHash = messageHash.toEthSignedMessageHash();
        address recovered = ethSignedMessageHash.recover(_voucherSig);

        if (recovered != circuitVerifier && _trajectory.length > 0) {
            bytes32 trajectoryHash = keccak256(
                abi.encodePacked(
                    msg.sender,
                    _matchId,
                    _gameType,
                    _winningMove,
                    _trajectory,
                    block.chainid
                )
            ).toEthSignedMessageHash();
            recovered = trajectoryHash.recover(_voucherSig);
        }

        require(recovered == circuitVerifier, "Invalid Win Voucher Signature");

        claimedMatches[_matchId] = true;
        uint256 tokenId = nextTokenId++;

        relicRecords[tokenId] = RelicRecord({
            matchId: _matchId,
            gameType: _gameType,
            champion: msg.sender,
            winningMove: _winningMove,
            mintTimestamp: block.timestamp,
            trajectory: _trajectory
        });

        _safeMint(msg.sender, tokenId);

        // Forward 100% of the $0.50 anti-bot mint fee to the Community Prize Escrow
        (bool success, ) = payable(prizeEscrow).call{value: msg.value}("");
        require(success, "Escrow fee forward failed");

        emit RelicMinted(tokenId, msg.sender, _matchId, _gameType, _winningMove);
    }

    /**
     * @dev Checks whether a wallet owns at least 1 Genesis Relic.
     */
    function isRelicHolder(address player) external view returns (bool) {
        return balanceOf(player) > 0;
    }

    function totalSupply() external view returns (uint256) {
        return nextTokenId - 1;
    }

    function _formatAddress(address a) internal pure returns (string memory) {
        string memory full = a.toHexString();
        bytes memory strBytes = bytes(full);
        if (strBytes.length < 12) return full;
        bytes memory short = new bytes(10);
        short[0] = strBytes[0];
        short[1] = strBytes[1];
        short[2] = strBytes[2];
        short[3] = strBytes[3];
        short[4] = strBytes[4];
        short[5] = strBytes[5];
        short[6] = ".";
        short[7] = ".";
        short[8] = strBytes[strBytes.length - 2];
        short[9] = strBytes[strBytes.length - 1];
        return string(short);
    }

    function _getSquareCenter(uint8 col, uint8 row) internal pure returns (uint16 cx, uint16 cy) {
        cx = uint16(127 + uint16(col % 8) * 35);
        cy = uint16(87 + uint16(row % 8) * 35);
    }

    function _renderMovePath(
        uint16 x1,
        uint16 y1,
        uint16 x2,
        uint16 y2,
        string memory strokeColor,
        bool isCheckmate
    ) internal pure returns (string memory) {
        uint16 qx = (x1 + x2) / 2 + (y2 > y1 ? (y2 - y1) / 4 : 0);
        uint16 qy = (y1 + y2) / 2 + (x2 > x1 ? (x2 - x1) / 4 : 0);

        string memory strokeW = isCheckmate ? "3.0" : "1.8";
        string memory opacity = isCheckmate ? "1.0" : "0.85";

        bytes memory path = abi.encodePacked(
            '<path d="M ', uint256(x1).toString(), ' ', uint256(y1).toString(),
            ' Q ', uint256(qx).toString(), ' ', uint256(qy).toString(),
            ' ', uint256(x2).toString(), ' ', uint256(y2).toString(),
            '" stroke="', strokeColor, '" stroke-width="', strokeW,
            '" fill="none" opacity="', opacity, '"/>'
        );

        if (isCheckmate) {
            bytes memory marker = abi.encodePacked(
                '<circle cx="', uint256(x2).toString(), '" cy="', uint256(y2).toString(),
                '" r="6" fill="none" stroke="', strokeColor, '" stroke-width="2"/>',
                '<circle cx="', uint256(x2).toString(), '" cy="', uint256(y2).toString(),
                '" r="3" fill="', strokeColor, '"/>'
            );
            return string(abi.encodePacked(path, marker));
        } else {
            bytes memory dot = abi.encodePacked(
                '<circle cx="', uint256(x1).toString(), '" cy="', uint256(y1).toString(),
                '" r="2.5" fill="', strokeColor, '" opacity="0.9"/>'
            );
            return string(abi.encodePacked(path, dot));
        }
    }

    function _renderTrajectories(RelicRecord memory record) internal pure returns (string memory) {
        if (record.trajectory.length >= 4) {
            uint256 count = record.trajectory.length / 4;
            if (count > 8) count = 8;
            bytes memory movesSvg;
            for (uint256 i = 0; i < count; i++) {
                uint8 c1 = uint8(record.trajectory[i * 4]) % 8;
                uint8 r1 = uint8(record.trajectory[i * 4 + 1]) % 8;
                uint8 c2 = uint8(record.trajectory[i * 4 + 2]) % 8;
                uint8 r2 = uint8(record.trajectory[i * 4 + 3]) % 8;
                (uint16 x1, uint16 y1) = _getSquareCenter(c1, r1);
                (uint16 x2, uint16 y2) = _getSquareCenter(c2, r2);
                bool isCheckmate = (i == count - 1);
                string memory color = isCheckmate
                    ? "#D97706"
                    : ((i % 2 == 0) ? "#16A34A" : "#2563EB");
                movesSvg = abi.encodePacked(movesSvg, _renderMovePath(x1, y1, x2, y2, color, isCheckmate));
            }
            return string(movesSvg);
        }

        // Procedural moves derived deterministically from matchId and winningMove
        bytes32 seed = keccak256(abi.encodePacked(record.matchId, record.winningMove));
        uint8[4][6] memory pMoves = [
            [4, 6, 4, 4], // 1. e4 (White primary emerald)
            [4, 1, 4, 3], // 1... e5 (Black secondary cobalt)
            [6, 7, 5, 5], // 2. Nf3 (White warm gold)
            [1, 0, 2, 2], // 2... Nc6 (Black cobalt)
            [3, 7, 7, 3], // 3. Qh5 (White emerald)
            [7, 3, 5, 1]  // 4. Qxf7# (Checkmate amber gold)
        ];

        bytes memory pSvg;
        for (uint256 i = 0; i < 6; i++) {
            uint8 c1 = (pMoves[i][0] + uint8(uint256(seed) >> (i * 4)) % 2) % 8;
            uint8 r1 = pMoves[i][1];
            uint8 c2 = pMoves[i][2];
            uint8 r2 = pMoves[i][3];
            (uint16 x1, uint16 y1) = _getSquareCenter(c1, r1);
            (uint16 x2, uint16 y2) = _getSquareCenter(c2, r2);
            bool isCheckmate = (i == 5);
            string memory color = isCheckmate
                ? "#D97706"
                : ((i % 2 == 0) ? (i == 2 ? "#F59E0B" : "#16A34A") : (i == 3 ? "#92400E" : "#2563EB"));
            pSvg = abi.encodePacked(pSvg, _renderMovePath(x1, y1, x2, y2, color, isCheckmate));
        }
        return string(pSvg);
    }

    function _buildSvg(uint256 tokenId, RelicRecord memory record) internal pure returns (string memory) {
        string memory gameName = (record.gameType == 1 || record.gameType == 0) ? "Chess" : (record.gameType == 2 ? "Checkers" : "Ludo");
        string memory badgeColor = (record.gameType == 1 || record.gameType == 0) ? "#38BDF8" : (record.gameType == 2 ? "#EF4444" : "#10B981");

        bytes memory partDefs = abi.encodePacked(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500" width="100%" height="100%">',
            '<defs>',
            '<linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#070D1B"/><stop offset="100%" stop-color="#0E1626"/></linearGradient>',
            '<filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>',
            '<pattern id="board" width="70" height="70" patternUnits="userSpaceOnUse">',
            '<rect width="35" height="35" fill="#0C1322"/><rect x="35" width="35" height="35" fill="#162035"/>',
            '<rect y="35" width="35" height="35" fill="#162035"/><rect x="35" y="35" width="35" height="35" fill="#0C1322"/>',
            '</pattern>',
            '</defs>',
            '<rect width="500" height="500" rx="24" fill="url(#bg)" stroke="#1E293B" stroke-width="4"/>'
        );

        bytes memory partBoard = abi.encodePacked(
            '<rect x="110" y="55" width="280" height="280" fill="url(#board)" stroke="#1E293B" stroke-width="2" rx="6"/>',
            _renderTrajectories(record)
        );

        bytes memory partHud = abi.encodePacked(
            '<rect x="25" y="355" width="450" height="125" rx="14" fill="#090E1A" stroke="#1E293B" stroke-width="1.5"/>',
            '<text x="45" y="382" font-family="monospace" font-size="14" font-weight="bold" fill="white">NEXPLAY RELIC</text>',
            '<text x="455" y="382" font-family="monospace" font-size="14" font-weight="bold" fill="', badgeColor, '" text-anchor="end">#', tokenId.toString(), ' ', gameName, '</text>',
            '<text x="45" y="408" font-family="monospace" font-size="12" fill="#94A3B8">CHAMPION: ', _formatAddress(record.champion), '</text>',
            '<text x="455" y="408" font-family="monospace" font-size="12" fill="#38BDF8" text-anchor="end">MOVE: ', record.winningMove, '</text>',
            '<text x="45" y="430" font-family="monospace" font-size="11" fill="#64748B">TIMESTAMP: ', record.mintTimestamp.toString(), '</text>',
            '<rect x="40" y="444" width="420" height="24" rx="6" fill="#0D1527" stroke="#22D3EE" stroke-width="0.8"/>',
            '<text x="250" y="460" font-family="monospace" font-size="10" font-weight="bold" fill="#38BDF8" text-anchor="middle">OKX X LAYER &bull; TAPEOUT DIGITAL CIRCUIT CERTIFIED</text>',
            '</svg>'
        );

        return string(abi.encodePacked(partDefs, partBoard, partHud));
    }

    /**
     * @dev Dynamic 100% on-chain vector SVG metadata rendering.
     */
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        require(_exists(tokenId), "Token does not exist");
        RelicRecord memory record = relicRecords[tokenId];
        string memory gameName = (record.gameType == 1 || record.gameType == 0) ? "Chess" : (record.gameType == 2 ? "Checkers" : "Ludo");

        string memory svgBase64 = Base64.encode(bytes(_buildSvg(tokenId, record)));

        bytes memory part1 = abi.encodePacked(
            '{"name": "NexPlay Genesis Relic #', tokenId.toString(), '",',
            '"description": "Generative Move-Trajectory Art Trophy. On-Chain Vector SVG Champion Trophy on OKX X Layer. TapeOut Digital Circuit Certified.",',
            '"attributes": [',
            '{"trait_type": "Game", "value": "', gameName, '"},',
            '{"trait_type": "Champion", "value": "', record.champion.toHexString(), '"},',
            '{"trait_type": "Winning Notation", "value": "', record.winningMove, '"},'
        );

        bytes memory part2 = abi.encodePacked(
            '{"trait_type": "Timestamp", "value": ', record.mintTimestamp.toString(), '},',
            '{"trait_type": "Network", "value": "OKX X Layer"},',
            '{"trait_type": "Certification", "value": "TapeOut Digital Circuit Certified"},',
            '{"trait_type": "Perk", "value": "Lifetime Free 7-Day Sprint Pass"}',
            '],',
            '"image": "data:image/svg+xml;base64,', svgBase64, '"}'
        );

        return string(abi.encodePacked("data:application/json;base64,", Base64.encode(abi.encodePacked(part1, part2))));
    }

    function supportsInterface(bytes4 interfaceId) public view virtual override(ERC721, ERC2981) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}
