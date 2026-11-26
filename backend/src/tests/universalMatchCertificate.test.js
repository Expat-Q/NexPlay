const http = require('http');
const express = require('express');
const { ethers } = require('ethers');

const UniversalCertificate = require('../games/core/universalMatchCertificate');
const xlayerRoutes = require('../routes/xlayerRoutes');

describe('================ UNIVERSAL MATCH CERTIFICATE & CIRCUIT REFEREE ================', () => {
  const ALICE = '0x1111111111111111111111111111111111111111';
  const BOB = '0x2222222222222222222222222222222222222222';
  const EVE = '0x9999999999999999999999999999999999999999';

  let server;
  let baseUrl;

  beforeAll((done) => {
    const app = express();
    app.use(express.json());
    app.use('/api/xlayer', xlayerRoutes);
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}/api/xlayer`;
      done();
    });
  });

  afterAll((done) => {
    if (server) {
      server.close(done);
    } else {
      done();
    }
  });

  describe('1. Anti-Collusion Threshold Enforcement', () => {
    test('1.1 Rejects unstarted match with 0 moves', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'chess',
        moveCount: 0,
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        endReason: 'CHECKMATE',
      });
      expect(result.isValid).toBe(false);
      expect(result.code).toBe('ERROR_INSUFFICIENT_MOVES');
    });

    test('1.2 Accepts 2-move Fool\'s Mate checkmate (100% valid)', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'chess',
        moveCount: 2,
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: BOB,
        endReason: 'CHECKMATE',
      });
      expect(result.isValid).toBe(true);
    });

    test('1.3 Accepts 4-move Scholar\'s Mate checkmate (100% valid)', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'chess',
        moveCount: 4,
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        endReason: 'CHECKMATE',
      });
      expect(result.isValid).toBe(true);
    });

    test('1.4 Rejects Checkers match with 0 moves', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'checkers',
        moveCount: 0,
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: BOB,
        endReason: 'ALL_PIECES_CAPTURED',
      });
      expect(result.isValid).toBe(false);
      expect(result.code).toBe('ERROR_INSUFFICIENT_MOVES');
    });

    test('1.5 Accepts Checkers match with >= 1 move', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'checkers',
        moveCount: 1,
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: BOB,
        endReason: 'RESIGNATION',
      });
      expect(result.isValid).toBe(true);
    });

    test('1.6 Rejects Ludo match with 0 moves', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'ludo',
        moveCount: 0,
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        endReason: 'TOKENS_HOME',
      });
      expect(result.isValid).toBe(false);
      expect(result.code).toBe('ERROR_INSUFFICIENT_MOVES');
    });

    test('1.7 Accepts Ludo match with >= 1 move', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'ludo',
        moveCount: 1,
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        endReason: 'RESIGNATION',
      });
      expect(result.isValid).toBe(true);
    });

    test('1.7 Rejects Self-Play Win-Trading (playerWhite === playerBlack)', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'chess',
        moveCount: 20,
        playerWhite: ALICE,
        playerBlack: ALICE,
        winner: ALICE,
        endReason: 'CHECKMATE',
      });
      expect(result.isValid).toBe(false);
      expect(result.code).toBe('ERROR_SELF_PLAY_DETECTED');
    });

    test('1.8 Rejects winner who is not a registered participant', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'chess',
        moveCount: 20,
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: EVE,
        endReason: 'CHECKMATE',
      });
      expect(result.isValid).toBe(false);
      expect(result.code).toBe('ERROR_INVALID_WINNER');
    });

    test('1.9 Rejects uncertified / invalid match completion reason', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'chess',
        moveCount: 20,
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        endReason: 'ARBITRARY_FORFEIT_HACK',
      });
      expect(result.isValid).toBe(false);
      expect(result.code).toBe('ERROR_INVALID_MATCH_COMPLETION');
    });

    test('1.10 Rejects suspiciously fast matches (< 5 seconds duration)', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'chess',
        moveCount: 20,
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        endReason: 'CHECKMATE',
        durationSecs: 3,
      });
      expect(result.isValid).toBe(false);
      expect(result.code).toBe('ERROR_SUSPICIOUS_MATCH_DURATION');
    });

    test('1.11 Rejects unknown / unsupported game type', async () => {
      const result = UniversalCertificate.validateAntiCollusion({
        gameType: 'poker',
        moveCount: 50,
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        endReason: 'POINTS',
      });
      expect(result.isValid).toBe(false);
      expect(result.code).toBe('ERROR_INVALID_GAME_TYPE');
    });
  });

  describe('2. Universal Match Certificate Generation across All 3 Titles', () => {
    test('2.1 Generates certified Chess certificate with cryptographic signature', async () => {
      const cert = await UniversalCertificate.generateUniversalMatchCertificate({
        matchId: 'chess-session-9874',
        tournamentId: 'tourn-xlayer-001',
        gameType: 'chess',
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        moveCount: 24,
        endReason: 'CHECKMATE',
        moveNotation: 'Qxf7#',
        terminalState: 'r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 5',
      });

      expect(cert.gameType).toBe('chess');
      expect(cert.gameTypeCode).toBe(1);
      expect(cert.moveCount).toBe(24);
      expect(cert.totalMoves).toBe(24);
      expect(cert.winner.toLowerCase()).toBe(ALICE.toLowerCase());
      expect(cert.certificateHash).toMatch(/^0x[a-fA-F0-9]{64}$/);
      expect(cert.serverSignature).toMatch(/^0x[a-fA-F0-9]{130}$/);

      const verifyRes = UniversalCertificate.verifyUniversalMatchCertificate(cert);
      expect(verifyRes.isValid).toBe(true);
      expect(verifyRes.matchesReferee).toBe(true);
    });

    test('2.2 Generates certified Checkers certificate', async () => {
      const cert = await UniversalCertificate.generateUniversalMatchCertificate({
        matchId: 'checkers-session-4412',
        gameType: 'checkers',
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: BOB,
        moveCount: 16,
        endReason: 'ALL_PIECES_CAPTURED',
        moveNotation: '24-19',
        terminalState: { lightPiecesRemaining: 0, darkPiecesRemaining: 4, turn: 'LIGHT' },
      });

      expect(cert.gameType).toBe('checkers');
      expect(cert.gameTypeCode).toBe(2);
      expect(cert.winner.toLowerCase()).toBe(BOB.toLowerCase());

      const verifyRes = UniversalCertificate.verifyUniversalMatchCertificate(cert);
      expect(verifyRes.isValid).toBe(true);
    });

    test('2.3 Generates certified Ludo certificate', async () => {
      const cert = await UniversalCertificate.generateUniversalMatchCertificate({
        matchId: 'ludo-session-8831',
        gameType: 'ludo',
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        moveCount: 35,
        endReason: 'TOKENS_HOME',
        moveNotation: 'T4->H57',
        terminalState: { turn: 'RED', finishedCounts: { BLUE: 4, RED: 2 } },
      });

      expect(cert.gameType).toBe('ludo');
      expect(cert.gameTypeCode).toBe(3);
      expect(cert.winner.toLowerCase()).toBe(ALICE.toLowerCase());

      const verifyRes = UniversalCertificate.verifyUniversalMatchCertificate(cert);
      expect(verifyRes.isValid).toBe(true);
    });
  });

  describe('3. Genesis Relic Voucher Security & Verification', () => {
    test('3.1 Generates signed voucher matching NexPlayGenesisRelic.sol specification', async () => {
      const cert = await UniversalCertificate.generateUniversalMatchCertificate({
        matchId: 'championship-final-001',
        gameType: 'chess',
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        moveCount: 30,
        endReason: 'CHECKMATE',
        moveNotation: 'Rxf8#',
      });

      const voucher = cert.relicVoucher;
      expect(voucher).toBeDefined();
      expect(voucher.recipient.toLowerCase()).toBe(ALICE.toLowerCase());
      expect(voucher.gameTypeCode).toBe(1);
      expect(voucher.moveNotation).toBe('Rxf8#');
      expect(voucher.voucherSignature).toMatch(/^0x[a-fA-F0-9]{130}$/);

      const voucherRes = UniversalCertificate.verifyGenesisRelicVoucher(voucher);
      expect(voucherRes.isValid).toBe(true);
      expect(voucherRes.matchesReferee).toBe(true);
    });

    test('3.2 Detects and rejects tampered voucher payload', async () => {
      const cert = await UniversalCertificate.generateUniversalMatchCertificate({
        matchId: 'championship-final-002',
        gameType: 'chess',
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        moveCount: 22,
        endReason: 'CHECKMATE',
        moveNotation: 'Qh5#',
      });

      const tamperedVoucher = {
        ...cert.relicVoucher,
        recipient: EVE,
        winnerAddress: EVE,
      };

      const result = UniversalCertificate.verifyGenesisRelicVoucher(tamperedVoucher);
      expect(result.isValid).toBe(false);
    });

    test('3.3 Detects and rejects tampered certificate payload', async () => {
      const cert = await UniversalCertificate.generateUniversalMatchCertificate({
        matchId: 'championship-final-003',
        gameType: 'chess',
        playerWhite: ALICE,
        playerBlack: BOB,
        winner: ALICE,
        moveCount: 22,
        endReason: 'CHECKMATE',
      });

      const tamperedCert = {
        ...cert,
        moveCount: 99,
      };

      const result = UniversalCertificate.verifyUniversalMatchCertificate(tamperedCert);
      expect(result.isValid).toBe(false);
      expect(result.reason).toBe('HASH_MISMATCH');
    });
  });

  describe('4. Isolated X Layer API Routing', () => {
    test('4.1 GET /api/xlayer/config returns network specs and thresholds', async () => {
      const response = await fetch(`${baseUrl}/config`);
      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.success).toBe(true);
      expect(json.data.network).toBe('OKX X Layer');
      expect(json.data.chainIds.testnet).toBe(195);
      expect(json.data.chainIds.mainnet).toBe(196);
      expect(json.data.antiCollusionThresholds.chess).toBe(1);
      expect(json.data.antiCollusionThresholds.checkers).toBe(1);
      expect(json.data.antiCollusionThresholds.ludo).toBe(1);
      expect(json.data.islamicCompliance.p2pWagering).toBe('PERMANENTLY_DISABLED');
    });

    test('4.2 POST /api/xlayer/verify-match verifies legitimate match result with trajectory', async () => {
      const trajectory = ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'];
      const response = await fetch(`${baseUrl}/verify-match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matchId: 'live-chess-test-101',
          gameType: 'chess',
          playerWhite: ALICE,
          playerBlack: BOB,
          winner: ALICE,
          moveCount: 7,
          endReason: 'CHECKMATE',
          moveNotation: 'Qxf7#',
          moveTrajectory: trajectory,
        }),
      });

      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.success).toBe(true);
      expect(json.data.verified).toBe(true);
      expect(json.data.certificate.gameType).toBe('chess');
      expect(json.data.voucher.recipient.toLowerCase()).toBe(ALICE.toLowerCase());
      expect(json.data.certificate.moveTrajectory).toEqual(trajectory);
      expect(json.data.voucher.moveTrajectory).toEqual(trajectory);
    });

    test('4.3 POST /api/xlayer/verify-match blocks 0-move unstarted match', async () => {
      const response = await fetch(`${baseUrl}/verify-match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matchId: 'unstarted-0move-102',
          gameType: 'chess',
          playerWhite: ALICE,
          playerBlack: BOB,
          winner: ALICE,
          moveCount: 0,
          endReason: 'CHECKMATE',
        }),
      });

      expect(response.status).toBe(400);
      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('ERROR_INSUFFICIENT_MOVES');
    });

    test('4.4 POST /api/xlayer/verify-match accepts fast 2-move Fool\'s Mate checkmate', async () => {
      const response = await fetch(`${baseUrl}/verify-match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          matchId: 'fools-mate-103',
          gameType: 'chess',
          playerWhite: ALICE,
          playerBlack: BOB,
          winner: BOB,
          moveCount: 2,
          endReason: 'CHECKMATE',
          moveNotation: 'Qh4#',
          moveTrajectory: ['f3', 'e5', 'g4', 'Qh4#'],
          durationSecs: 20,
        }),
      });

      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.success).toBe(true);
      expect(json.data.verified).toBe(true);
      expect(json.data.voucher.winningMove).toBe('Qh4#');
    });

    test('4.4 GET /api/xlayer/tournament/:id/escrow-status returns formatted status', async () => {
      const response = await fetch(`${baseUrl}/tournament/test-tourn-001/escrow-status`);
      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.success).toBe(true);
      expect(json.data.network).toBe('XLAYER');
      expect(json.data.tournamentId).toMatch(/^0x[a-fA-F0-9]{64}$/);
      expect(json.data.chainId).toBe(195);
    });
  });
});
