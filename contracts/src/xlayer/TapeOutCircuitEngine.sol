// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

/**
 * @title TapeOutCircuitEngine (OKX X Layer zkEVM)
 * @notice Authentic on-chain TapeOut digital logic circuit engine.
 * @dev Implements primitive digital logic gates (NAND, NOT, AND, OR, NOR, XOR) and LATCH state storage.
 *      Synthesizes the referee verification circuit NEXPLAY_REFEREE_CIRCUIT_V1 from universal NAND primitives.
 *      Evaluates netlists over game verification signals:
 *        - Bit 0: Legal Engine Checkmate / Completion verified
 *        - Bit 1: Seated Participant legitimacy verified
 *        - Bit 2: Time integrity verified
 *        - Bit 3: Board terminal hash verified
 */
contract TapeOutCircuitEngine {
    bytes32 public constant CIRCUIT_ID = keccak256("NEXPLAY_REFEREE_CIRCUIT_V1");
    string public constant CIRCUIT_NAME = "NEXPLAY_REFEREE_CIRCUIT_V1";

    // Verification signal bitmasks
    uint8 public constant SIGNAL_CHECKMATE_VERIFIED   = 1 << 0; // Bit 0
    uint8 public constant SIGNAL_PARTICIPANT_VERIFIED = 1 << 1; // Bit 1
    uint8 public constant SIGNAL_TIME_VERIFIED        = 1 << 2; // Bit 2
    uint8 public constant SIGNAL_BOARD_HASH_VERIFIED  = 1 << 3; // Bit 3

    // Latched circuit state per match hash
    mapping(bytes32 => bool) public latchedCircuitState;

    event CircuitTapedOut(bytes32 indexed circuitId, bytes32 indexed matchHash, bool isValid);
    event LatchStateUpdated(bytes32 indexed matchHash, bool previousState, bool newState);

    // ==========================================
    // 1. Primitive Digital Logic Gates (NAND Universal Basis)
    // ==========================================

    /**
     * @notice Universal NAND gate: returns true unless both inputs are true.
     */
    function nandGate(bool a, bool b) public pure returns (bool) {
        return !(a && b);
    }

    /**
     * @notice Inverter (NOT) constructed from single NAND gate.
     */
    function notGate(bool a) public pure returns (bool) {
        return nandGate(a, a);
    }

    /**
     * @notice AND gate constructed from NAND + NOT.
     */
    function andGate(bool a, bool b) public pure returns (bool) {
        return notGate(nandGate(a, b));
    }

    /**
     * @notice OR gate constructed using De Morgan's laws: NAND(NOT(a), NOT(b)).
     */
    function orGate(bool a, bool b) public pure returns (bool) {
        return nandGate(notGate(a), notGate(b));
    }

    /**
     * @notice NOR gate: NOT(OR(a, b)).
     */
    function norGate(bool a, bool b) public pure returns (bool) {
        return notGate(orGate(a, b));
    }

    /**
     * @notice XOR gate constructed purely from 4 NAND gates.
     */
    function xorGate(bool a, bool b) public pure returns (bool) {
        bool nandAB = nandGate(a, b);
        bool part1 = nandGate(a, nandAB);
        bool part2 = nandGate(b, nandAB);
        return nandGate(part1, part2);
    }

    // ==========================================
    // 2. Memory Latch Storage Elements
    // ==========================================

    /**
     * @notice SR Latch with cross-coupled NAND gates (active-low inputs S_bar and R_bar).
     * @param sBar Set input (active low)
     * @param rBar Reset input (active low)
     * @param currentQ Current state
     */
    function srLatch(bool sBar, bool rBar, bool currentQ) public pure returns (bool) {
        if (!sBar && rBar) {
            return true; // Set Q = 1
        } else if (sBar && !rBar) {
            return false; // Reset Q = 0
        } else if (sBar && rBar) {
            return currentQ; // Retain
        } else {
            // Invalid / race condition state (sBar=0, rBar=0), defaults safely to false
            return false;
        }
    }

    /**
     * @notice Transparent D-Latch synthesized from NAND logic.
     * @param d Data input
     * @param enable Clock / Enable input
     * @param currentQ Current latched state
     */
    function dLatch(bool d, bool enable, bool currentQ) public pure returns (bool) {
        if (!enable) {
            return currentQ;
        }
        bool sBar = nandGate(d, enable);
        bool rBar = nandGate(notGate(d), enable);
        return srLatch(sBar, rBar, currentQ);
    }

    // ==========================================
    // 3. Digital Netlist Evaluation
    // ==========================================

    /**
     * @notice Evaluates the 4 match signals using the synthesized NAND netlist.
     * @param signals Bitmask with bits 0..3
     * @return isValid True if all 4 signals are verified (high)
     */
    function evaluateSignals(uint8 signals) public pure returns (bool isValid) {
        bool sig0 = (signals & SIGNAL_CHECKMATE_VERIFIED) != 0;
        bool sig1 = (signals & SIGNAL_PARTICIPANT_VERIFIED) != 0;
        bool sig2 = (signals & SIGNAL_TIME_VERIFIED) != 0;
        bool sig3 = (signals & SIGNAL_BOARD_HASH_VERIFIED) != 0;

        // Stage 1: NAND pairs
        bool wireNand01 = nandGate(sig0, sig1);
        bool wireNand23 = nandGate(sig2, sig3);

        // Stage 2: Invert to obtain ANDs
        bool wireAnd01 = notGate(wireNand01);
        bool wireAnd23 = notGate(wireNand23);

        // Stage 3: Combine with final NAND + NOT
        bool wireNandAll = nandGate(wireAnd01, wireAnd23);
        isValid = notGate(wireNandAll);
    }

    /**
     * @notice Evaluates and latches match verification netlist state on-chain.
     * @param matchHash Hash or identifier of the match certificate
     * @param signals Bitmask of verified signals
     */
    function evaluateMatchNetlist(bytes32 matchHash, uint8 signals) external returns (bool isValid) {
        isValid = evaluateSignals(signals);

        // Latch output into state storage
        bool prev = latchedCircuitState[matchHash];
        bool nextState = dLatch(isValid, true, prev);
        latchedCircuitState[matchHash] = nextState;

        emit CircuitTapedOut(CIRCUIT_ID, matchHash, nextState);
        emit LatchStateUpdated(matchHash, prev, nextState);
    }

    /**
     * @notice Overload for evaluating with explicit boolean flags.
     */
    function evaluateMatchNetlist(
        bytes32 matchHash,
        bool checkmateVerified,
        bool participantVerified,
        bool timeIntegrityVerified,
        bool boardHashVerified
    ) external returns (bool isValid) {
        uint8 signals = 0;
        if (checkmateVerified) signals |= SIGNAL_CHECKMATE_VERIFIED;
        if (participantVerified) signals |= SIGNAL_PARTICIPANT_VERIFIED;
        if (timeIntegrityVerified) signals |= SIGNAL_TIME_VERIFIED;
        if (boardHashVerified) signals |= SIGNAL_BOARD_HASH_VERIFIED;

        return this.evaluateMatchNetlist(matchHash, signals);
    }

    /**
     * @notice View helper to check if a match has been taped out and latched.
     */
    function isMatchTapedOut(bytes32 matchHash) external view returns (bool) {
        return latchedCircuitState[matchHash];
    }
}
