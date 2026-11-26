const express = require('express');
const router = express.Router();
const xlayerController = require('../controllers/xlayerController');
const { optionalAuth } = require('../middleware/authMiddleware');

/**
 * OKX X Layer Circuit Referee & Settlement Routing
 * 
 * Complies with NEXPLAY_VERIFIED_ARENA_MASTER_BLUEPRINT.md
 * - Pillar 3: Circuit Referee Match Verification
 * - Pillar 4: Proof-of-Checkmate Genesis Relics
 * - Pillar 2: Verifiable Tournament Escrow
 */

// POST /api/xlayer/verify-match - Authoritative verification and voucher generation
router.post('/verify-match', optionalAuth, (req, res, next) => {
  xlayerController.verifyMatch(req, res, next);
});

// GET /api/xlayer/relic-eligibility/:matchId - Check Genesis Relic qualification & voucher
router.get('/relic-eligibility/:matchId', (req, res, next) => {
  xlayerController.getRelicEligibility(req, res, next);
});

// GET /api/xlayer/tournament/:id/escrow-status - Query on-chain escrow state
router.get('/tournament/:id/escrow-status', (req, res, next) => {
  xlayerController.getTournamentEscrowStatus(req, res, next);
});

// GET /api/xlayer/config - Query X Layer network configuration & anti-collusion limits
router.get('/config', (req, res) => {
  xlayerController.getConfig(req, res);
});

// GET /api/xlayer/certificate/:matchId - Retrieve existing certificate
router.get('/certificate/:matchId', (req, res, next) => {
  xlayerController.getCertificate(req, res, next);
});

// POST /api/xlayer/mark-relic-claimed - Administrative/indexer relic claim callback
router.post('/mark-relic-claimed', (req, res, next) => {
  xlayerController.markRelicClaimed(req, res, next);
});

module.exports = router;
