/**
 * MASTER FULL VERIFICATION RUNNER
 * Runs all unit, integration, and regression suites across:
 * 1. Chain-Agnostic Balance Engine Architecture (Rule 5)
 * 2. Multi-chain Balance Reconciliation & Pricing Engine (Phase 4)
 * 3. NFT Image & Metadata Resolution Pipeline (Phase 2)
 * 4. NFT On-Chain vs Curated Starter Skin Separation (Phase 1)
 * 5. Master Ludo Engine & Multiplayer Lifecycle Verification
 * 6. NFT Trust, Scam Filtering & Avatar Reliability
 * 7. Wallet Actions, DEX Swap Engine & Multichain Avatar
 * 8. Bridge & Swap Dedicated Inline Asset Selector & Routing
 * 9. Bot V2 Core Architecture & View Models
 * 10. Bot Regression Baseline & Multi-Platform Security
 * 11. Bot V2 Design System & Platform Rendering Primitives
 * 12. Bot V2 Interaction Sessions, State Machine & Concurrency
 */

const { execSync } = require('child_process');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '../..');

const SUITES = [
  {
    name: '1. Chain-Agnostic Architecture Proof Suite',
    cmd: 'node backend/tests/test_chain_agnostic_architecture.js'
  },
  {
    name: '2. Multi-Chain Balance & Resilient Pricing Engine Suite',
    cmd: 'node backend/tests/test_wallet_balance_reconciliation.js'
  },
  {
    name: '3. NFT Metadata & Image Resolution Suite',
    cmd: 'node backend/tests/test_nft_image_resolution.js'
  },
  {
    name: '4. NFT Curated vs On-Chain Separation Suite',
    cmd: 'npx tsx backend/tests/test_nft_curated_separation.js'
  },
  {
    name: '5. Master Ludo Gameplay & Multiplayer Lifecycle Suite',
    cmd: 'node backend/tests/test_ludo_master_reverification.js'
  },
  {
    name: '6. NFT Trust, Scam Filtering & Avatar Reliability Suite',
    cmd: 'npx tsx backend/tests/test_nft_trust_and_reliability.ts'
  },
  {
    name: '7. Wallet Actions, DEX Swap Engine & Multichain Avatar Suite',
    cmd: 'npx tsx backend/tests/test_wallet_actions_and_multichain_avatar.ts'
  },
  {
    name: '8. Bridge & Swap Dedicated Inline Asset Selector & Routing Suite',
    cmd: 'npx tsx backend/tests/test_bridge_swap_asset_selector.ts'
  },
  {
    name: '9. Bot V2 Core Architecture & View Models Suite',
    cmd: 'node backend/tests/test_bot_v2_core.js'
  },
  {
    name: '10. Bot Regression Baseline & Multi-Platform Security Suite',
    cmd: 'node backend/tests/test_bot_regression_baseline.js'
  },
  {
    name: '11. Bot V2 Design System & Platform Rendering Primitives Suite',
    cmd: 'node backend/tests/test_bot_v2_rendering.js'
  },
  {
    name: '12. Bot V2 Interaction Sessions, State Machine & Concurrency Suite',
    cmd: 'node backend/tests/test_bot_v2_sessions.js'
  },
  {
    name: '13. Bot V2 Interaction Routing, Event Normalization & Flow Dispatch Suite',
    cmd: 'node backend/tests/test_bot_v2_routing.js'
  },
  {
    name: '14. Bot V2 NexPlay Home & Universal Navigation Suite',
    cmd: 'node backend/tests/test_bot_home_v2.js'
  },
  {
    name: '15. Bot V2 Challenge & Core Flows Migration Suite',
    cmd: 'node backend/tests/test_bot_challenge_v2.js'
  },
  {
    name: '16. Bot V2 Live Matchmaking V2 Suite',
    cmd: 'node backend/tests/test_bot_matchmaking_v2.js'
  },
  {
    name: '17. Bot V2 Telegram Native Experience Suite',
    cmd: 'node backend/tests/test_bot_telegram_v2.js'
  },
  {
    name: '18. Bot V2 Tournament V2 Suite',
    cmd: 'node backend/tests/test_bot_tournament_v2.js'
  },
  {
    name: '19. Bot V2 Unified Notifications Suite',
    cmd: 'node backend/tests/test_bot_notifications_v2.js'
  },
  {
    name: '20. Bot V2 NFT & Community Gating Suite',
    cmd: 'node backend/tests/test_bot_nft_gating_v2.js'
  },
  {
    name: '21. Bot V2 Analytics & Product Telemetry Suite',
    cmd: 'node backend/tests/test_bot_analytics_v2.js'
  },
  {
    name: '22. Bot V2 Architecture Boundaries & Decomposition Suite',
    cmd: 'node backend/tests/test_bot_architecture_boundaries.js'
  }
];

async function main() {
  console.log('================================================================');
  console.log('🚀 STARTING FULL MASTER VERIFICATION RUNNER');
  console.log('================================================================\n');

  let passedSuites = 0;
  let totalSuites = SUITES.length;

  for (const suite of SUITES) {
    console.log(`\n----------------------------------------------------------------`);
    console.log(`RUNNING: ${suite.name}`);
    console.log(`COMMAND: ${suite.cmd}`);
    console.log(`----------------------------------------------------------------`);

    try {
      const output = execSync(suite.cmd, {
        cwd: ROOT_DIR,
        encoding: 'utf8',
        stdio: 'pipe'
      });
      console.log(output);
      console.log(`[PASS] ${suite.name}`);
      passedSuites++;
    } catch (err) {
      console.error(`[FAIL] ${suite.name}`);
      console.error(err.stdout || err.message);
      if (err.stderr) console.error(err.stderr);
    }
  }

  console.log('\n================================================================');
  console.log(`🏁 FULL MASTER VERIFICATION SUMMARY: ${passedSuites}/${totalSuites} SUITES PASSED (${Math.round((passedSuites/totalSuites)*100)}%)`);
  console.log('================================================================');

  if (passedSuites !== totalSuites) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal Master Verification Error:', err);
  process.exit(1);
});
