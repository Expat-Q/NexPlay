const { ethers } = require('ethers');

/**
 * Universal Match Certificate & Circuit Referee Engine
 * 
 * Implements the cross-game verification circuit specification from
 * NEXPLAY_VERIFIED_ARENA_MASTER_BLUEPRINT.md (Sections 10, 12, 13, 18).
 * 
 * Guarantees:
 * 1. Strict Modularity & Isolation: Zero side-effects on existing Base socket/DB models.
 * 2. Multi-Game Support: Unifies Chess, Checkers, and Ludo into a single canonical certificate schema.
 * 3. Anti-Collusion Rules: Enforces real game rules: minimum 1 move played (game actually started),
 *    non-self-play, legitimate completion reasons, and certified seated participants.
 *    Arbitrary move minimums are removed: fast legitimate checkmates (e.g. 2-move Fool's Mate,
 *    4-move Scholar's Mate) are 100% valid.
 * 4. Halal / Islamic Compliance: Purely skill-based certificate generation. Zero wagering, betting, or rake logic.
 * 5. EVM & zkEVM Hardened Signatures: Formats voucher and certificate hashes exactly as required by
 *    `CircuitRefereeVerifier.sol` and `NexPlayGenesisRelic.sol` on OKX X Layer (Chains 195/196).
 */

// Canonical Game Type Definitions
const GAME_TYPES = {
  CHESS: { code: 1, name: 'chess', minMoves: 1 },
  CHECKERS: { code: 2, name: 'checkers', minMoves: 1 },
  LUDO: { code: 3, name: 'ludo', minMoves: 1 },
};

// Deterministic fallback private key for local test/dev environments
const LOCAL_TEST_REFEREE_PRIVATE_KEY =
  '0x4f3edf983ac636a65a842ce7c78d9aa706d3b113bce9c46f30d7d21715b23b1d';

/**
 * Resolves the authoritative Circuit Referee private key from environment variables
 */
function getRefereePrivateKey() {
  const envKey =
    process.env.CIRCUIT_REFEREE_PRIVATE_KEY ||
    process.env.REFEREE_ORACLE_PRIVATE_KEY ||
    process.env.DEPLOYER_PRIVATE_KEY;

  if (envKey && envKey.trim().length > 0) {
    const trimmed = envKey.trim();
    return trimmed.startsWith('0x') ? trimmed : `0x${trimmed}`;
  }

  // Fallback for local development and offline unit testing
  return LOCAL_TEST_REFEREE_PRIVATE_KEY;
}

/**
 * Retrieves the Circuit Referee wallet instance
 */
function getRefereeWallet() {
  return new ethers.Wallet(getRefereePrivateKey());
}

/**
 * Retrieves the Circuit Referee public EVM address
 */
function getRefereeAddress() {
  return getRefereeWallet().address;
}

/**
 * Normalizes game type into canonical { code, name, minMoves }
 */
function normalizeGameType(gameType) {
  if (typeof gameType === 'number') {
    if (gameType === 1) return GAME_TYPES.CHESS;
    if (gameType === 2) return GAME_TYPES.CHECKERS;
    if (gameType === 3) return GAME_TYPES.LUDO;
  }

  if (typeof gameType === 'string') {
    const upper = gameType.trim().toUpperCase();
    if (upper === 'CHESS' || upper === '1') return GAME_TYPES.CHESS;
    if (upper === 'CHECKERS' || upper === 'DRAUGHTS' || upper === '2') return GAME_TYPES.CHECKERS;
    if (upper === 'LUDO' || upper === '3') return GAME_TYPES.LUDO;
  }

  return null;
}

/**
 * Deterministically formats any identifier (UUID, string, ObjectId, bytes32 hex) into a valid bytes32
 */
function toBytes32(id) {
  if (!id) return ethers.ZeroHash;
  if (typeof id === 'string') {
    const trimmed = id.trim();
    if (trimmed.startsWith('0x') && trimmed.length === 66 && /^0x[a-fA-F0-9]{64}$/.test(trimmed)) {
      return trimmed.toLowerCase();
    }
    return ethers.keccak256(ethers.toUtf8Bytes(trimmed));
  }
  return ethers.keccak256(ethers.toUtf8Bytes(String(id)));
}

/**
 * Normalizes an address to checksummed 20-byte EVM format.
 * If a Web2 username or arbitrary userId is provided, derives a deterministic pseudonymous address.
 */
function normalizeAddress(addr) {
  if (!addr) return ethers.ZeroAddress;
  if (typeof addr === 'string') {
    const trimmed = addr.trim();
    if (ethers.isAddress(trimmed)) {
      return ethers.getAddress(trimmed);
    }
    if (/^0x[a-fA-F0-9]{40}$/.test(trimmed)) {
      return ethers.getAddress(trimmed);
    }
    // Web2 deterministic pseudonym derivation
    const hash = ethers.keccak256(ethers.toUtf8Bytes(trimmed));
    return ethers.getAddress('0x' + hash.slice(26));
  }
  return ethers.ZeroAddress;
}

/**
 * Computes deterministic terminal board state hash across Chess, Checkers, and Ludo
 */
function computeBoardFinalHash(gameTypeInput, terminalState) {
  if (!terminalState) {
    return ethers.keccak256(ethers.toUtf8Bytes('TERMINAL_STATE_EMPTY'));
  }

  // If already a valid 32-byte hex hash, preserve it
  if (typeof terminalState === 'string' && terminalState.startsWith('0x') && terminalState.length === 66) {
    return terminalState.toLowerCase();
  }

  const spec = normalizeGameType(gameTypeInput);
  const gameName = spec ? spec.name : 'unknown';

  if (gameName === 'chess') {
    // Chess: FEN string holds exact canonical board, turn, castling rights, and en passant
    const fen = typeof terminalState === 'string' ? terminalState : terminalState.fen || JSON.stringify(terminalState);
    return ethers.keccak256(ethers.toUtf8Bytes(`CHESS_FINAL_FEN:${fen}`));
  }

  if (gameName === 'checkers') {
    // Checkers: 8x8 board matrix, remaining pieces, and final turn
    let serialized;
    if (typeof terminalState === 'string') {
      serialized = terminalState;
    } else {
      serialized = JSON.stringify({
        board: terminalState.board || terminalState,
        turn: terminalState.turn || 'DARK',
        lightPieces: terminalState.lightPiecesRemaining ?? terminalState.lightPieces,
        darkPieces: terminalState.darkPiecesRemaining ?? terminalState.darkPieces,
      });
    }
    return ethers.keccak256(ethers.toUtf8Bytes(`CHECKERS_FINAL_STATE:${serialized}`));
  }

  if (gameName === 'ludo') {
    // Ludo: token coordinates and quadrant completion status
    let serialized;
    if (typeof terminalState === 'string') {
      serialized = terminalState;
    } else {
      serialized = JSON.stringify({
        players: terminalState.players || terminalState,
        turn: terminalState.turn || 'RED',
        finishedCounts: terminalState.finishedCounts,
      });
    }
    return ethers.keccak256(ethers.toUtf8Bytes(`LUDO_FINAL_STATE:${serialized}`));
  }

  return ethers.keccak256(ethers.toUtf8Bytes(JSON.stringify(terminalState)));
}

/**
 * Anti-Collusion Validation Engine
 * 
 * Enforces real game rules:
 * 1. Minimum 1 move played (game actually started, defeating 0-move forfeit farming)
 *    Fast legitimate checkmates (e.g. 2-move Fool's Mate or 4-move Scholar's Mate) are 100% VALID.
 * 2. Self-play win-trading prevention (playerWhite !== playerBlack)
 * 3. Registered participant winner authenticity (winner must be seated in match)
 * 4. Legitimate match completion reason (CHECKMATE, RESIGNATION, TIMEOUT, etc.)
 * 5. Minimum duration anti-bot validation (<5 seconds)
 */
function validateAntiCollusion({
  gameType,
  moveCount,
  playerWhite,
  playerBlack,
  winner,
  endReason,
  durationSecs,
  participants,
}) {
  const spec = normalizeGameType(gameType);
  if (!spec) {
    return {
      isValid: false,
      code: 'ERROR_INVALID_GAME_TYPE',
      message: `Unsupported game type: ${gameType}. Must be Chess, Checkers, or Ludo.`,
    };
  }

  // 1. Move count threshold check: Game actually started (minimum 1 move played)
  // Arbitrary minimum move count thresholds (15 moves for chess, 10 for checkers, 20 for ludo) are removed.
  // Fast legitimate checkmates (e.g. 2-move Fool's Mate or 4-move Scholar's Mate) are 100% VALID.
  const numericMoves = Number(moveCount) || 0;
  if (numericMoves < spec.minMoves) {
    return {
      isValid: false,
      code: 'ERROR_INSUFFICIENT_MOVES',
      message: `${spec.name.toUpperCase()} match total moves (${numericMoves}) is below anti-collusion minimum threshold of ${spec.minMoves} move. Match has not started.`,
      details: {
        gameType: spec.name,
        actualMoves: numericMoves,
        requiredMinMoves: spec.minMoves,
      },
    };
  }

  // 2. Self-Play Farming Prevention
  const normWhite = String(playerWhite || '').trim().toLowerCase();
  const normBlack = String(playerBlack || '').trim().toLowerCase();
  if (normWhite && normBlack && normWhite === normBlack) {
    return {
      isValid: false,
      code: 'ERROR_SELF_PLAY_DETECTED',
      message: 'Self-play win-trading detected: player cannot compete against themselves.',
    };
  }

  // 3. Winner Legitimacy Check
  const normWinner = normalizeAddress(winner);
  const normWhiteAddr = normalizeAddress(playerWhite);
  const normBlackAddr = normalizeAddress(playerBlack);

  const participantList = Array.isArray(participants) && participants.length > 0
    ? participants.map(normalizeAddress)
    : [normWhiteAddr, normBlackAddr].filter((a) => a !== ethers.ZeroAddress);

  if (normWinner !== ethers.ZeroAddress) {
    const isWinnerParticipant = participantList.includes(normWinner);
    if (!isWinnerParticipant) {
      return {
        isValid: false,
        code: 'ERROR_INVALID_WINNER',
        message: 'Winner is not a certified participant in this match.',
        details: {
          winner: normWinner,
          participants: participantList,
        },
      };
    }
  } else if (endReason !== 'DRAW' && endReason !== 'STALEMATE' && endReason !== 'DRAW_ACCEPTED') {
    return {
      isValid: false,
      code: 'ERROR_MISSING_WINNER',
      message: 'A decisive win result requires a valid non-zero winner address.',
    };
  }

  // 4. Legitimate Match Completion Reason Check
  const validReasons = [
    'CHECKMATE',
    'RESIGNATION',
    'TIMEOUT',
    'DISCONNECT_TIMEOUT',
    'ALL_PIECES_CAPTURED',
    'ELIMINATION',
    'BLOCKADE',
    'STALEMATE_BLOCKED',
    '40_MOVE_RULE_DRAW',
    'TOKENS_HOME',
    'ALL_TOKENS_HOME',
    'POINTS',
    'DRAW_ACCEPTED',
    'STALEMATE',
    'INSUFFICIENT_MATERIAL',
    'FIFTY_MOVE_RULE',
    'THREEFOLD_REPETITION',
    'ABANDONMENT',
    'FORFEIT',
    'WIN',
    'COMPLETED',
  ];

  const upperReason = String(endReason || '').trim().toUpperCase();
  if (!upperReason || !validReasons.includes(upperReason)) {
    return {
      isValid: false,
      code: 'ERROR_INVALID_MATCH_COMPLETION',
      message: `Invalid or uncertified match completion reason: ${endReason}.`,
      details: {
        validReasons,
      },
    };
  }

  // 5. Bot Speed Run Check: Match must not conclude suspiciously fast (<5 seconds)
  if (durationSecs !== undefined && durationSecs !== null && Number(durationSecs) < 5) {
    return {
      isValid: false,
      code: 'ERROR_SUSPICIOUS_MATCH_DURATION',
      message: `Match concluded suspiciously fast (${durationSecs} seconds). Anti-bot check rejected.`,
    };
  }

  return {
    isValid: true,
    code: 'VALID',
    gameSpec: spec,
  };
}

/**
 * Generates and signs the Universal Match Certificate for CircuitRefereeVerifier.sol
 * and the Genesis Relic mint voucher for NexPlayGenesisRelic.sol.
 */
async function generateUniversalMatchCertificate({
  matchId,
  tournamentId = null,
  gameType,
  playerWhite,
  playerBlack,
  winner,
  loser = null,
  moveCount,
  boardFinalHash = null,
  terminalState = null,
  timestamp = null,
  endReason = 'CHECKMATE',
  moveNotation = 'DECISIVE_MOVE',
  moveTrajectory = null,
  durationSecs = 60,
  participants = null,
  chainId = 195,
}) {
  // 1. Anti-Collusion Validation
  const validation = validateAntiCollusion({
    gameType,
    moveCount,
    playerWhite,
    playerBlack,
    winner,
    endReason,
    durationSecs,
    participants,
  });

  if (!validation.isValid) {
    const error = new Error(validation.message);
    error.code = validation.code;
    error.details = validation.details;
    throw error;
  }

  const spec = validation.gameSpec;
  const wallet = getRefereeWallet();
  const refereeAddress = wallet.address;

  // 2. Canonical Field Normalization
  const matchIdBytes32 = toBytes32(matchId);
  const tournamentIdBytes32 = toBytes32(tournamentId);
  const normWinner = normalizeAddress(winner);
  const normWhite = normalizeAddress(playerWhite);
  const normBlack = normalizeAddress(playerBlack);
  const normLoser = loser ? normalizeAddress(loser) : (normWinner === normWhite ? normBlack : normWhite);
  const normTimestamp = timestamp ? Math.floor(Number(timestamp)) : Math.floor(Date.now() / 1000);
  const totalMoves = Number(moveCount);
  const effectiveChainId = Number(chainId) || 195;

  const participantAddresses = Array.isArray(participants) && participants.length > 0
    ? participants.map(normalizeAddress)
    : [normWhite, normBlack].filter((a) => a !== ethers.ZeroAddress);

  // 3. Board Hash Computation
  const computedBoardHash = boardFinalHash
    ? toBytes32(boardFinalHash)
    : computeBoardFinalHash(spec.name, terminalState);

  // 4. Circuit Referee Canonical Certificate Hash
  // Schema strictly matches CircuitRefereeVerifier.sol (lines 88-99):
  // keccak256(abi.encodePacked(cert.tournamentId, cert.matchId, cert.gameType, cert.winner, cert.totalMoves, cert.terminalStateHash, cert.timestamp, block.chainid))
  const certificateHash = ethers.solidityPackedKeccak256(
    ['bytes32', 'bytes32', 'uint8', 'address', 'uint16', 'bytes32', 'uint256', 'uint256'],
    [
      tournamentIdBytes32,
      matchIdBytes32,
      spec.code,
      normWinner,
      totalMoves,
      computedBoardHash,
      normTimestamp,
      effectiveChainId,
    ]
  );

  // 5. Sign Certificate Hash (EIP-191 Personal Sign + Raw ECDSA)
  const serverSignature = await wallet.signMessage(ethers.getBytes(certificateHash));
  const rawSignature = wallet.signingKey.sign(certificateHash).serialized;
  const certSigComponents = ethers.Signature.from(serverSignature);

  // 6. Genesis Relic Voucher Generation
  // Schema strictly conforms to NexPlayGenesisRelic.sol (lines 105-113):
  // keccak256(abi.encodePacked(msg.sender, _matchId, _gameType, _winningMove, block.chainid))
  let cleanNotation = String(moveNotation || '').trim();
  if ((!cleanNotation || cleanNotation === 'DECISIVE_MOVE') && Array.isArray(moveTrajectory) && moveTrajectory.length > 0) {
    const lastItem = moveTrajectory[moveTrajectory.length - 1];
    if (typeof lastItem === 'string' && lastItem.trim()) {
      cleanNotation = lastItem.trim();
    } else if (lastItem && typeof lastItem === 'object') {
      cleanNotation = String(lastItem.san || lastItem.notation || lastItem.move || `${lastItem.from}-${lastItem.to}` || 'VICTORY');
    }
  }
  if (!cleanNotation) {
    cleanNotation = 'VICTORY';
  }

  const relicVoucherHash = ethers.solidityPackedKeccak256(
    ['address', 'bytes32', 'uint8', 'string', 'uint256'],
    [normWinner, matchIdBytes32, spec.code, cleanNotation, effectiveChainId]
  );

  const relicVoucherSig = await wallet.signMessage(ethers.getBytes(relicVoucherHash));
  const rawRelicVoucherSig = wallet.signingKey.sign(relicVoucherHash).serialized;
  const relicSigComponents = ethers.Signature.from(relicVoucherSig);

  const relicVoucher = {
    recipient: normWinner,
    winnerAddress: normWinner,
    matchId: String(matchId),
    matchIdBytes32,
    gameType: spec.name,
    gameTypeCode: spec.code,
    moveNotation: cleanNotation,
    winningMove: cleanNotation, // Contract alias
    moveTrajectory: moveTrajectory || null,
    chainId: effectiveChainId,
    voucherHash: relicVoucherHash,
    voucherSignature: relicVoucherSig,
    rawVoucherSignature: rawRelicVoucherSig,
    v: relicSigComponents.v,
    r: relicSigComponents.r,
    s: relicSigComponents.s,
    signerAddress: refereeAddress,
  };

  // 7. Universal Match Certificate Payload
  const certificate = {
    matchId: String(matchId),
    matchIdBytes32,
    tournamentId: tournamentId ? String(tournamentId) : null,
    tournamentIdBytes32,
    gameType: spec.name,
    gameTypeCode: spec.code,
    playerWhite: normWhite,
    playerBlack: normBlack,
    participants: participantAddresses,
    winner: normWinner,
    loser: normLoser,
    moveCount: totalMoves,
    totalMoves: totalMoves, // uint16 in contract
    boardFinalHash: computedBoardHash,
    terminalStateHash: computedBoardHash, // Contract field name
    timestamp: normTimestamp,
    chainId: effectiveChainId,
    endReason: String(endReason).toUpperCase(),
    moveNotation: cleanNotation,
    moveTrajectory: moveTrajectory || null,
    durationSecs: Number(durationSecs) || 0,
    certificateHash,
    serverSignature,
    signature: serverSignature, // Contract field name
    rawSignature,
    v: certSigComponents.v,
    r: certSigComponents.r,
    s: certSigComponents.s,
    signerAddress: refereeAddress,
    relicVoucher,
    certifiedAt: new Date().toISOString(),
  };

  return certificate;
}

/**
 * Verifies the authenticity and cryptographic signature of a Universal Match Certificate
 */
function verifyUniversalMatchCertificate(certificate) {
  try {
    if (!certificate || !certificate.certificateHash || !certificate.serverSignature) {
      return { isValid: false, reason: 'MISSING_CERTIFICATE_FIELDS' };
    }

    // Hash with chainId (CircuitRefereeVerifier.sol lines 88-99)
    const expectedHashWithChain = ethers.solidityPackedKeccak256(
      ['bytes32', 'bytes32', 'uint8', 'address', 'uint16', 'bytes32', 'uint256', 'uint256'],
      [
        certificate.tournamentIdBytes32 || ethers.ZeroHash,
        certificate.matchIdBytes32,
        certificate.gameTypeCode,
        normalizeAddress(certificate.winner),
        certificate.moveCount,
        certificate.boardFinalHash,
        certificate.timestamp,
        certificate.chainId || 195,
      ]
    );

    // Hash without chainId (legacy fallback)
    const expectedHashLegacy = ethers.solidityPackedKeccak256(
      ['bytes32', 'bytes32', 'uint8', 'address', 'uint256', 'bytes32', 'uint256'],
      [
        certificate.tournamentIdBytes32 || ethers.ZeroHash,
        certificate.matchIdBytes32,
        certificate.gameTypeCode,
        normalizeAddress(certificate.winner),
        certificate.moveCount,
        certificate.boardFinalHash,
        certificate.timestamp,
      ]
    );

    const matchesHash =
      expectedHashWithChain.toLowerCase() === certificate.certificateHash.toLowerCase() ||
      expectedHashLegacy.toLowerCase() === certificate.certificateHash.toLowerCase();

    if (!matchesHash) {
      return { isValid: false, reason: 'HASH_MISMATCH' };
    }

    // Attempt EIP-191 message recovery
    let recoveredAddress;
    try {
      recoveredAddress = ethers.verifyMessage(
        ethers.getBytes(certificate.certificateHash),
        certificate.serverSignature
      );
    } catch {
      // Fallback to raw hash recovery
      recoveredAddress = ethers.recoverAddress(
        certificate.certificateHash,
        certificate.rawSignature || certificate.serverSignature
      );
    }

    const currentReferee = getRefereeAddress();
    const isRefereeMatch =
      recoveredAddress.toLowerCase() === currentReferee.toLowerCase() ||
      (certificate.signerAddress && recoveredAddress.toLowerCase() === certificate.signerAddress.toLowerCase());

    return {
      isValid: isRefereeMatch,
      recoveredSigner: recoveredAddress,
      refereeAddress: currentReferee,
      matchesReferee: isRefereeMatch,
    };
  } catch (err) {
    return {
      isValid: false,
      reason: err.message,
    };
  }
}

/**
 * Verifies a Genesis Relic Win Voucher
 */
function verifyGenesisRelicVoucher(voucher) {
  try {
    if (!voucher || !voucher.voucherHash || !voucher.voucherSignature) {
      return { isValid: false, reason: 'MISSING_VOUCHER_FIELDS' };
    }

    // Hash with chainId (NexPlayGenesisRelic.sol lines 105-113)
    const expectedHashWithChain = ethers.solidityPackedKeccak256(
      ['address', 'bytes32', 'uint8', 'string', 'uint256'],
      [
        normalizeAddress(voucher.recipient || voucher.winnerAddress),
        voucher.matchIdBytes32,
        voucher.gameTypeCode,
        voucher.moveNotation || voucher.winningMove,
        voucher.chainId || 195,
      ]
    );

    // Hash without chainId (legacy fallback)
    const expectedHashLegacy = ethers.solidityPackedKeccak256(
      ['address', 'bytes32', 'uint8', 'string'],
      [
        normalizeAddress(voucher.recipient || voucher.winnerAddress),
        voucher.matchIdBytes32,
        voucher.gameTypeCode,
        voucher.moveNotation || voucher.winningMove,
      ]
    );

    const matchesHash =
      expectedHashWithChain.toLowerCase() === voucher.voucherHash.toLowerCase() ||
      expectedHashLegacy.toLowerCase() === voucher.voucherHash.toLowerCase();

    if (!matchesHash) {
      return { isValid: false, reason: 'HASH_MISMATCH' };
    }

    let recovered;
    try {
      recovered = ethers.verifyMessage(
        ethers.getBytes(voucher.voucherHash),
        voucher.voucherSignature
      );
    } catch {
      recovered = ethers.recoverAddress(
        voucher.voucherHash,
        voucher.rawVoucherSignature || voucher.voucherSignature
      );
    }

    const currentReferee = getRefereeAddress();
    const isReferee = recovered.toLowerCase() === currentReferee.toLowerCase();

    return {
      isValid: isReferee,
      recoveredSigner: recovered,
      refereeAddress: currentReferee,
      matchesReferee: isReferee,
    };
  } catch (err) {
    return {
      isValid: false,
      reason: err.message,
    };
  }
}

module.exports = {
  GAME_TYPES,
  normalizeGameType,
  toBytes32,
  normalizeAddress,
  computeBoardFinalHash,
  validateAntiCollusion,
  generateUniversalMatchCertificate,
  verifyUniversalMatchCertificate,
  verifyGenesisRelicVoucher,
  getRefereePrivateKey,
  getRefereeWallet,
  getRefereeAddress,
  LOCAL_TEST_REFEREE_PRIVATE_KEY,
};
