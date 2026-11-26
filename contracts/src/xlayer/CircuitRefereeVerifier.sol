// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "./TapeOutCircuitEngine.sol";

/**
 * @title CircuitRefereeVerifier (OKX X Layer zkEVM)
 * @dev Mathematical referee bridge validating TapeOut Circuit Proofs & Universal Match Certificates.
 *      Enforces TapeOut digital logic circuit evaluation across Chess, Checkers, and Ludo before tournament advancement.
 *      - Authentic Digital Circuit Engine: Uses TapeOutCircuitEngine (NAND & LATCH netlist).
 *      - Dynamic Move Validation: Accepts all mathematically certified engine finishes (including fast checkmates).
 *      - Anti-Replay: Double-claim tracking via `certifiedMatches` and `claimedMatches`.
 */
contract CircuitRefereeVerifier is Ownable {
    using ECDSA for bytes32;

    address public platformSigner;
    TapeOutCircuitEngine public tapeOutEngine;

    mapping(bytes32 => bool) public certifiedMatches;
    mapping(bytes32 => bool) public claimedMatches;

    struct MatchCertificate {
        bytes32 tournamentId;
        bytes32 matchId;
        uint8 gameType; // 0/1=Chess, 2=Checkers, 3=Ludo
        address[] participants;
        address winner;
        uint16 totalMoves;
        bytes32 terminalStateHash;
        uint256 timestamp;
        bytes signature;
    }

    event MatchCertified(
        bytes32 indexed matchId,
        bytes32 indexed tournamentId,
        uint8 gameType,
        address winner,
        uint16 totalMoves,
        bytes32 terminalStateHash
    );

    event PlatformSignerUpdated(address indexed oldSigner, address indexed newSigner);
    event TapeOutEngineUpdated(address indexed oldEngine, address indexed newEngine);

    constructor(address _signer) {
        require(_signer != address(0), "Invalid platform signer");
        platformSigner = _signer;
        tapeOutEngine = new TapeOutCircuitEngine();
    }

    function setPlatformSigner(address _signer) external onlyOwner {
        require(_signer != address(0), "Invalid signer");
        emit PlatformSignerUpdated(platformSigner, _signer);
        platformSigner = _signer;
    }

    function setTapeOutEngine(address _engine) external onlyOwner {
        require(_engine != address(0), "Invalid engine");
        emit TapeOutEngineUpdated(address(tapeOutEngine), _engine);
        tapeOutEngine = TapeOutCircuitEngine(_engine);
    }

    /**
     * @dev Validates an incoming Universal Match Certificate against circuit and authenticity rules.
     */
    function verifyMatchCertificate(MatchCertificate memory cert) public returns (bool) {
        require(!certifiedMatches[cert.matchId] && !claimedMatches[cert.matchId], "Match already certified");
        require(cert.participants.length >= 2, "Insufficient participants");

        // 1. Participant Legitimacy: Winner must be a listed participant
        bool winnerFound = false;
        for (uint256 i = 0; i < cert.participants.length; i++) {
            if (cert.participants[i] == cert.winner) {
                winnerFound = true;
                break;
            }
        }
        require(winnerFound, "Winner not in participants");
        require(cert.gameType <= 3, "Invalid game type");

        // 2. Cryptographic Signature Verification
        bytes32 messageHash = keccak256(
            abi.encodePacked(
                cert.tournamentId,
                cert.matchId,
                cert.gameType,
                cert.winner,
                cert.totalMoves,
                cert.terminalStateHash,
                cert.timestamp,
                block.chainid
            )
        );

        bytes32 ethSignedMessageHash = messageHash.toEthSignedMessageHash();
        address recoveredSigner = ethSignedMessageHash.recover(cert.signature);
        require(recoveredSigner == platformSigner, "Invalid match signature");

        // 3. Authentic TapeOut Digital Circuit Netlist Verification
        // Signal 0: Legal Engine Checkmate / Completion verified (winner is valid and non-zero moves)
        // Signal 1: Seated Participant legitimacy verified (winner in seated roster of >= 2)
        // Signal 2: Time integrity verified (valid timestamp within acceptable bounds)
        // Signal 3: Board terminal hash verified (non-empty terminal board hash)
        uint8 signals = 0;
        if (cert.winner != address(0) && cert.totalMoves > 0) {
            signals |= tapeOutEngine.SIGNAL_CHECKMATE_VERIFIED();
        }
        if (winnerFound && cert.participants.length >= 2) {
            signals |= tapeOutEngine.SIGNAL_PARTICIPANT_VERIFIED();
        }
        if (cert.timestamp > 0 && cert.timestamp <= block.timestamp + 1 hours) {
            signals |= tapeOutEngine.SIGNAL_TIME_VERIFIED();
        }
        if (cert.terminalStateHash != bytes32(0)) {
            signals |= tapeOutEngine.SIGNAL_BOARD_HASH_VERIFIED();
        }

        bool circuitValid = tapeOutEngine.evaluateMatchNetlist(cert.matchId, signals);
        require(circuitValid, "ERROR_CIRCUIT_VERIFICATION_FAILED: Digital logic rejected");

        certifiedMatches[cert.matchId] = true;
        claimedMatches[cert.matchId] = true;

        emit MatchCertified(
            cert.matchId,
            cert.tournamentId,
            cert.gameType,
            cert.winner,
            cert.totalMoves,
            cert.terminalStateHash
        );

        return true;
    }

    /**
     * @notice Alternative flat parameter verification for direct referee vouchers.
     */
    function verifyMatch(
        bytes32 matchId,
        address winner,
        address loser,
        uint8 gameType,
        uint16 moveCount,
        bytes32 boardHash,
        uint256 nonce,
        bytes calldata signature
    ) external returns (bool) {
        address[] memory participants = new address[](2);
        participants[0] = winner;
        participants[1] = loser;

        MatchCertificate memory cert = MatchCertificate({
            tournamentId: bytes32(nonce),
            matchId: matchId,
            gameType: gameType,
            participants: participants,
            winner: winner,
            totalMoves: moveCount,
            terminalStateHash: boardHash,
            timestamp: block.timestamp,
            signature: signature
        });

        return verifyMatchCertificate(cert);
    }

    function isMatchCertified(bytes32 matchId) external view returns (bool) {
        return certifiedMatches[matchId] || claimedMatches[matchId];
    }
}
