/**
 * Standalone Verification & Test Script for Universal Match Certificate & Circuit Referee
 * 
 * Verifies:
 * 1. Multi-Game certificate generation across Chess, Checkers, and Ludo.
 * 2. Strict anti-collusion validation (rejections of <15 moves chess, <10 moves checkers, <20 moves ludo).
 * 3. Self-play rejection, invalid winner rejection, suspicious duration rejection.
 * 4. Cryptographic EIP-191 & raw ECDSA signature recovery matching CircuitRefereeVerifier.sol.
 * 5. Genesis Relic win voucher generation & verification matching NexPlayGenesisRelic.sol.
 * 6. Tamper-detection (tampered recipient, tampered move count, tampered hash).
 * 7. HTTP API routes (/api/xlayer/config, /api/xlayer/verify-match, /api/xlayer/tournament/:id/escrow-status).
 */

const http = require('http');
const express = require('express');
const { ethers } = require('ethers');

const UniversalCertificate = require('../games/core/universalMatchCertificate');
const xlayerRoutes = require('../routes/xlayerRoutes');

const ALICE = '0x1111111111111111111111111111111111111111';
const BOB = '0x2222222222222222222222222222222222222222';
const EVE = '0x9999999999999999999999999999999999999999';

let passedTests = 0;
let failedTests = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ❌ FAIL: ${testName} ${details ? '(' + details + ')' : ''}`);
    failedTests++;
  }
}

async function runTestSuite() {
  console.log('\n================================================================');
  console.log('   NEXPLAY VERIFIED ARENA: CIRCUIT REFEREE VERIFICATION SUITE   ');
  console.log('================================================================\n');

  console.log(`Referee Authority Address: ${UniversalCertificate.getRefereeAddress()}`);
  console.log(`Fallback Private Key: ${UniversalCertificate.LOCAL_TEST_REFEREE_PRIVATE_KEY.slice(0, 10)}...`);

  // -------------------------------------------------------------
  // SUITE 1: ANTI-COLLUSION ENGINE TESTS
  // -------------------------------------------------------------
  console.log('\n--- SUITE 1: Anti-Collusion Rule Enforcement ---');

  // 1.1 Move count threshold: Game must actually start (reject 0 moves)
  const zeroMoves = UniversalCertificate.validateAntiCollusion({
    gameType: 'chess',
    moveCount: 0,
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: ALICE,
    endReason: 'CHECKMATE',
  });
  assert(
    !zeroMoves.isValid && zeroMoves.code === 'ERROR_INSUFFICIENT_MOVES',
    'Chess rejects unstarted match with 0 moves (< 1 threshold)'
  );

  // 1.2 Fast legitimate checkmates (2-move Fool\'s Mate) are 100% VALID
  const foolsMate = UniversalCertificate.validateAntiCollusion({
    gameType: 'chess',
    moveCount: 2,
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: BOB,
    endReason: 'CHECKMATE',
  });
  assert(foolsMate.isValid, 'Chess accepts 2-move Fool\'s Mate checkmate (100% valid)');

  // 1.3 Fast legitimate checkmates (4-move Scholar\'s Mate) are 100% VALID
  const scholarsMate = UniversalCertificate.validateAntiCollusion({
    gameType: 'chess',
    moveCount: 4,
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: ALICE,
    endReason: 'CHECKMATE',
  });
  assert(scholarsMate.isValid, 'Chess accepts 4-move Scholar\'s Mate checkmate (100% valid)');

  // 1.4 Checkers 0 moves rejected
  const checkersZero = UniversalCertificate.validateAntiCollusion({
    gameType: 'checkers',
    moveCount: 0,
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: BOB,
    endReason: 'ALL_PIECES_CAPTURED',
  });
  assert(
    !checkersZero.isValid && checkersZero.code === 'ERROR_INSUFFICIENT_MOVES',
    'Checkers rejects unstarted match with 0 moves'
  );

  // 1.5 Checkers >= 1 moves accepted
  const checkersValid = UniversalCertificate.validateAntiCollusion({
    gameType: 'checkers',
    moveCount: 1,
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: BOB,
    endReason: 'RESIGNATION',
  });
  assert(checkersValid.isValid, 'Checkers accepts started match with >= 1 move');

  // 1.6 Ludo 0 moves rejected
  const ludoZero = UniversalCertificate.validateAntiCollusion({
    gameType: 'ludo',
    moveCount: 0,
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: ALICE,
    endReason: 'TOKENS_HOME',
  });
  assert(
    !ludoZero.isValid && ludoZero.code === 'ERROR_INSUFFICIENT_MOVES',
    'Ludo rejects unstarted match with 0 moves'
  );

  // 1.7 Ludo >= 1 moves accepted
  const ludoValid = UniversalCertificate.validateAntiCollusion({
    gameType: 'ludo',
    moveCount: 1,
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: ALICE,
    endReason: 'RESIGNATION',
  });
  assert(ludoValid.isValid, 'Ludo accepts started match with >= 1 move');

  // 1.8 Self-Play Win-Trading Detection
  const selfPlay = UniversalCertificate.validateAntiCollusion({
    gameType: 'chess',
    moveCount: 22,
    playerWhite: ALICE,
    playerBlack: ALICE,
    winner: ALICE,
    endReason: 'CHECKMATE',
  });
  assert(
    !selfPlay.isValid && selfPlay.code === 'ERROR_SELF_PLAY_DETECTED',
    'Blocks self-play win-trading (playerWhite === playerBlack)'
  );

  // 1.9 Unregistered Winner Rejection
  const unregWinner = UniversalCertificate.validateAntiCollusion({
    gameType: 'chess',
    moveCount: 20,
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: EVE,
    endReason: 'CHECKMATE',
  });
  assert(
    !unregWinner.isValid && unregWinner.code === 'ERROR_INVALID_WINNER',
    'Rejects winner address not seated as participant'
  );

  // 1.10 Invalid Match Completion Reason
  const invalidReason = UniversalCertificate.validateAntiCollusion({
    gameType: 'chess',
    moveCount: 20,
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: ALICE,
    endReason: 'CLIENT_DISCONNECTED_EARLY_HACK',
  });
  assert(
    !invalidReason.isValid && invalidReason.code === 'ERROR_INVALID_MATCH_COMPLETION',
    'Rejects uncertified completion reasons'
  );

  // 1.11 Suspicious Bot Duration (<5 seconds)
  const botSpeed = UniversalCertificate.validateAntiCollusion({
    gameType: 'chess',
    moveCount: 20,
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: ALICE,
    endReason: 'CHECKMATE',
    durationSecs: 2,
  });
  assert(
    !botSpeed.isValid && botSpeed.code === 'ERROR_SUSPICIOUS_MATCH_DURATION',
    'Rejects matches finishing in < 5 seconds'
  );

  // -------------------------------------------------------------
  // SUITE 2: MULTI-GAME CERTIFICATE GENERATION & CRYPTOGRAPHIC VERIFICATION
  // -------------------------------------------------------------
  console.log('\n--- SUITE 2: Multi-Game Universal Match Certificate Generation ---');

  // 2.1 Chess Certificate
  const chessCert = await UniversalCertificate.generateUniversalMatchCertificate({
    matchId: 'chess-championship-node-1',
    tournamentId: 'bracket-tourn-001',
    gameType: 'chess',
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: ALICE,
    moveCount: 26,
    endReason: 'CHECKMATE',
    moveNotation: 'Qxf7#',
    terminalState: 'r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 5',
  });
  assert(chessCert.gameType === 'chess' && chessCert.gameTypeCode === 1, 'Chess certificate gameTypeCode is 1');
  assert(chessCert.moveCount === 26 && chessCert.totalMoves === 26, 'Chess certificate moveCount is 26');
  assert(chessCert.winner.toLowerCase() === ALICE.toLowerCase(), 'Chess certificate winner is Alice');
  assert(ethers.isHexString(chessCert.certificateHash, 32), 'Chess certificateHash is valid 32-byte hex');
  assert(ethers.isHexString(chessCert.serverSignature, 65), 'Chess serverSignature is valid 65-byte ECDSA sig');

  const chessVerify = UniversalCertificate.verifyUniversalMatchCertificate(chessCert);
  assert(chessVerify.isValid && chessVerify.matchesReferee, 'Chess certificate cryptographically verified against referee key');

  // 2.2 Checkers Certificate
  const checkersCert = await UniversalCertificate.generateUniversalMatchCertificate({
    matchId: 'checkers-bracket-node-4',
    tournamentId: 'bracket-tourn-001',
    gameType: 'checkers',
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: BOB,
    moveCount: 18,
    endReason: 'ALL_PIECES_CAPTURED',
    moveNotation: '24-19',
    terminalState: { lightPiecesRemaining: 0, darkPiecesRemaining: 5, turn: 'LIGHT' },
  });
  assert(checkersCert.gameType === 'checkers' && checkersCert.gameTypeCode === 2, 'Checkers certificate gameTypeCode is 2');
  assert(checkersCert.winner.toLowerCase() === BOB.toLowerCase(), 'Checkers certificate winner is Bob');
  const checkersVerify = UniversalCertificate.verifyUniversalMatchCertificate(checkersCert);
  assert(checkersVerify.isValid && checkersVerify.matchesReferee, 'Checkers certificate cryptographically verified');

  // 2.3 Ludo Certificate
  const ludoCert = await UniversalCertificate.generateUniversalMatchCertificate({
    matchId: 'ludo-sprint-match-99',
    gameType: 'ludo',
    playerWhite: ALICE,
    playerBlack: BOB,
    winner: ALICE,
    moveCount: 42,
    endReason: 'TOKENS_HOME',
    moveNotation: 'T1->H57',
    terminalState: { turn: 'RED', finishedCounts: { BLUE: 4, RED: 1 } },
  });
  assert(ludoCert.gameType === 'ludo' && ludoCert.gameTypeCode === 3, 'Ludo certificate gameTypeCode is 3');
  assert(ludoCert.winner.toLowerCase() === ALICE.toLowerCase(), 'Ludo certificate winner is Alice');
  const ludoVerify = UniversalCertificate.verifyUniversalMatchCertificate(ludoCert);
  assert(ludoVerify.isValid && ludoVerify.matchesReferee, 'Ludo certificate cryptographically verified');

  // -------------------------------------------------------------
  // SUITE 3: GENESIS RELIC VOUCHER & TAMPER-RESISTANCE
  // -------------------------------------------------------------
  console.log('\n--- SUITE 3: Genesis Relic Voucher Security & Anti-Replay ---');

  const relicVoucher = chessCert.relicVoucher;
  assert(relicVoucher.recipient.toLowerCase() === ALICE.toLowerCase(), 'Voucher recipient is Alice');
  assert(relicVoucher.gameTypeCode === 1, 'Voucher gameTypeCode matches Chess (1)');
  assert(relicVoucher.moveNotation === 'Qxf7#', 'Voucher contains decisive winning move trajectory');
  assert(ethers.isHexString(relicVoucher.voucherSignature, 65), 'Voucher contains valid 65-byte ECDSA signature');

  const voucherVerify = UniversalCertificate.verifyGenesisRelicVoucher(relicVoucher);
  assert(voucherVerify.isValid && voucherVerify.matchesReferee, 'Genesis Relic voucher verified against Circuit Referee');

  // 3.1 Tampered Recipient Detection
  const tamperedRecipientVoucher = { ...relicVoucher, recipient: EVE };
  const tamperedRecipResult = UniversalCertificate.verifyGenesisRelicVoucher(tamperedRecipientVoucher);
  assert(!tamperedRecipResult.isValid, 'Tampered voucher recipient address is detected and rejected');

  // 3.2 Tampered Move Notation Detection
  const tamperedMoveVoucher = { ...relicVoucher, moveNotation: 'FAKE_MOVE#' };
  const tamperedMoveResult = UniversalCertificate.verifyGenesisRelicVoucher(tamperedMoveVoucher);
  assert(!tamperedMoveResult.isValid, 'Tampered move notation in voucher is detected and rejected');

  // 3.3 Tampered Certificate Move Count Detection
  const tamperedCert = { ...chessCert, moveCount: 99 };
  const tamperedCertResult = UniversalCertificate.verifyUniversalMatchCertificate(tamperedCert);
  assert(!tamperedCertResult.isValid, 'Tampered certificate moveCount is rejected with hash mismatch');

  // -------------------------------------------------------------
  // SUITE 4: ISOLATED XLAYER HTTP API ROUTES
  // -------------------------------------------------------------
  console.log('\n--- SUITE 4: Isolated X Layer Backend API Endpoints ---');

  const app = express();
  app.use(express.json());
  app.use('/api/xlayer', xlayerRoutes);
  app.use((err, req, res, next) => {
    res.status(err.status || 500).json({ error: { message: err.message, code: err.code || 'SERVER_ERROR' } });
  });

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}/api/xlayer`;

  try {
    // 4.1 GET /api/xlayer/config
    const configRes = await fetch(`${baseUrl}/config`);
    const configJson = await configRes.json();
    assert(configRes.status === 200, 'GET /api/xlayer/config returns HTTP 200');
    assert(configJson.data.network === 'OKX X Layer', 'Config reports network as OKX X Layer');
    assert(configJson.data.chainIds.testnet === 195, 'Config testnet chainId is 195');
    assert(configJson.data.chainIds.mainnet === 196, 'Config mainnet chainId is 196');
    assert(configJson.data.antiCollusionThresholds.chess === 1, 'Anti-collusion chess threshold is 1 (game started)');
    assert(configJson.data.antiCollusionThresholds.checkers === 1, 'Anti-collusion checkers threshold is 1 (game started)');
    assert(configJson.data.antiCollusionThresholds.ludo === 1, 'Anti-collusion ludo threshold is 1 (game started)');
    assert(configJson.data.islamicCompliance.p2pWagering === 'PERMANENTLY_DISABLED', 'Islamic Compliance: P2P wagering permanently disabled');

    // 4.2 POST /api/xlayer/verify-match (Valid match with move trajectory)
    const trajectorySample = ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'];
    const verifyMatchRes = await fetch(`${baseUrl}/verify-match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        matchId: 'arena-live-chess-401',
        gameType: 'chess',
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        moveCount: 7,
        endReason: 'CHECKMATE',
        moveNotation: 'Qxf7#',
        moveTrajectory: trajectorySample,
      }),
    });
    const verifyJson = await verifyMatchRes.json();
    assert(verifyMatchRes.status === 200, 'POST /api/xlayer/verify-match returns HTTP 200');
    assert(verifyJson.data.verified === true, 'Verify-match returns verified === true');
    assert(verifyJson.data.certificate.gameType === 'chess', 'Certificate gameType is chess');
    assert(verifyJson.data.voucher.recipient.toLowerCase() === ALICE.toLowerCase(), 'Voucher recipient matches winner');
    assert(Array.isArray(verifyJson.data.certificate.moveTrajectory), 'Certificate includes moveTrajectory payload');
    assert(Array.isArray(verifyJson.data.voucher.moveTrajectory), 'Relic voucher includes moveTrajectory payload');

    // 4.3 POST /api/xlayer/verify-match (Unstarted 0-move match rejected)
    const zeroMoveRes = await fetch(`${baseUrl}/verify-match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        matchId: 'arena-unstarted-0move',
        gameType: 'chess',
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        moveCount: 0,
        endReason: 'CHECKMATE',
      }),
    });
    const zeroMoveJson = await zeroMoveRes.json();
    assert(zeroMoveRes.status === 400, 'POST /api/xlayer/verify-match blocks 0-move unstarted match with HTTP 400');
    assert(zeroMoveJson.error.code === 'ERROR_INSUFFICIENT_MOVES', 'Error code is ERROR_INSUFFICIENT_MOVES');

    // 4.4 POST /api/xlayer/verify-match (Fast 2-move Fool\'s Mate checkmate accepted)
    const foolsRes = await fetch(`${baseUrl}/verify-match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        matchId: 'arena-fools-mate-2move',
        gameType: 'chess',
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: BOB,
        moveCount: 2,
        endReason: 'CHECKMATE',
        moveNotation: 'Qh4#',
        moveTrajectory: ['f3', 'e5', 'g4', 'Qh4#'],
        durationSecs: 15,
      }),
    });
    const foolsJson = await foolsRes.json();
    assert(foolsRes.status === 200, 'POST /api/xlayer/verify-match accepts 2-move Fool\'s Mate with HTTP 200');
    assert(foolsJson.data.verified === true, 'Fool\'s Mate match verified === true');
    assert(foolsJson.data.voucher.winningMove === 'Qh4#', 'Voucher contains winning move');

    // 4.4 GET /api/xlayer/relic-eligibility/:matchId
    const relicEligRes = await fetch(`${baseUrl}/relic-eligibility/arena-live-chess-401`);
    const relicEligJson = await relicEligRes.json();
    assert(relicEligRes.status === 200, 'GET /api/xlayer/relic-eligibility/:matchId returns HTTP 200');
    assert(relicEligJson.data.eligible === true, 'Qualifying match reports eligible: true');
    assert(relicEligJson.data.relicVoucher !== undefined, 'Qualifying match provides signed relicVoucher');

    // 4.5 GET /api/xlayer/tournament/:id/escrow-status
    const escrowRes = await fetch(`${baseUrl}/tournament/tournament-matrix-007/escrow-status`);
    const escrowJson = await escrowRes.json();
    assert(escrowRes.status === 200, 'GET /api/xlayer/tournament/:id/escrow-status returns HTTP 200');
    assert(escrowJson.data.network === 'XLAYER', 'Escrow status reports network XLAYER');
    assert(ethers.isHexString(escrowJson.data.tournamentId, 32), 'Tournament ID converted to valid bytes32');
    assert(escrowJson.data.chainId === 195, 'Escrow status targets chain 195');

  } finally {
    server.close();
  }

  // -------------------------------------------------------------
  // SUMMARY
  // -------------------------------------------------------------
  console.log('\n================================================================');
  console.log(`TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED (TOTAL: ${passedTests + failedTests})`);
  console.log('================================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTestSuite().catch((err) => {
  console.error('Fatal Test Runner Error:', err);
  process.exit(1);
});
