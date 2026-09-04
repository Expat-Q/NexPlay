/**
 * Real-money feature flags — server-side enforcement.
 *
 * v1 ships with wagers and onchain prize escrow OFF. These flags are enforced
 * here, in the API layer, and NOT only in the client, because every /api/v1
 * route other than /admin and /auth/social/link is currently unauthenticated:
 * a caller can POST directly and bypass any UI gate.
 *
 * Why they are off (see docs/AUDIT.md Part V):
 *   - Wagers are stored on the battle document and never collected. There is no
 *     escrow holding the stake, so a "wager battle" cannot pay out.
 *   - The tournament escrow deposit generates its bytes32 tournament key
 *     client-side from Math.random() and never persists it, while the settlement
 *     cron derives a different key from the tournament id. Deposited funds
 *     cannot be settled.
 *   - Nothing verifies an escrowTxHash onchain before storing it, and
 *     utils/paymentVerifier.verifyTransaction — which would do exactly that —
 *     has zero callers.
 *
 * Turning these on is a deliberate act: set the env var AND fix the findings.
 * Set WAGERS_ENABLED=true / ONCHAIN_PRIZES_ENABLED=true to re-enable.
 */

const WAGERS_ENABLED = process.env.WAGERS_ENABLED === 'true';
const ONCHAIN_PRIZES_ENABLED = process.env.ONCHAIN_PRIZES_ENABLED !== 'false';

const REAL_MONEY_DISABLED_MESSAGE =
  'Real-money prizes are coming soon — smart contract escrow is under audit.';

module.exports = {
  WAGERS_ENABLED,
  ONCHAIN_PRIZES_ENABLED,
  REAL_MONEY_DISABLED_MESSAGE,
};
