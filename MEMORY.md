# 🧠 Project Memory & Master System State

## 1. System Architecture & Database Norms
- **Primary Database**: `baseminiappv2` (Configured across `.env`, `.env.local`, and backend initialization).
- **Core Collections**:
  - `users`: Canonical account records (`id`, `username`, `wallet_address`, `role`, `createdAt`, `updatedAt`).
  - `profiles`: Gameplay profiles & stats (`userId`, `level`, `xp`, `elo`, `gamesPlayed`, `wins`, `losses`, `draws`, `winStreak`).
  - `wallets`: Linked addresses (`chainId`, `address`, `userId`, `isPrimary`).
  - `game_sessions`: Live & finished matches with `$setOnInsert` upserts.
  - `game_ratings`: Per-game Elo tracking for Chess, Checkers, and Ludo.
  - `tournaments` & `battles`: Structured tournament brackets & 1v1 challenges.

- **Server-Authoritative Match Settlement & Practice Routing**:
  - **`matchFinalizer.js`**: `game:settled` emits per-player `outcome` ('win'/'loss'/'draw') along with authoritative `oldElo`, `newElo`, `eloDelta`, `xpGained`, `currentStreak`, and `isLevelUp`.
  - **`play.tsx`**: Listens for `game:settled` to drive navigation to `/result` with authentic numbers. Local board `onGameEnd` callbacks only trigger `handlePracticeGameEnd` in practice mode, leaving live ranked match settlement strictly to the authoritative server events.
  - **`api.games.settlePractice`**: Routes practice mode through capped `/api/v1/games/matches/practice-settle`.
  - **`result.tsx`**: Eliminated all fabricated default reward values (rating='16', xp='100', newElo='1216'); missing values cleanly render `—`. Rematch correctly routes through matchmaking.
  - TypeScript build passes cleanly (`npx tsc --noEmit` returns exit code 0).

## 2. Authentication & Security Invariants
- **SIWE & Signature Verification**: All wallet authentication (`POST /api/v1/auth/wallet/verify`) strictly verifies `address`, `signature`, and `message` using Ethers `verifyMessage`. Nonces are checked against `nonceStore` and immediately invalidated to prevent replay attacks (`C1`, `C2`).
- **Non-Interactive Background Navigation (Eliminating Annoying Popups)**:
  - `api.auth.verifyWallet` defaults to non-interactive mode (`interactive: false`) for all background page loads and route changes.
  - If a verified JWT session is present, it quietly syncs profile data via `POST /api/v1/auth/session/sync` (0 wallet popups).
  - If no session is present, it reads user stats via public `GET /api/v1/users/:address` (0 wallet popups).
  - Interactive wallet signature prompts (`interactive: true`) with concurrency mutex protection are triggered ONLY on explicit user actions (e.g. clicking "Connect & Sign").
- **RBAC & Admin Guarding**:
  - Admin endpoints require either valid verified JWT with database role `'admin'` or `x-admin-key: 213478` (`C3`, `C4`).
  - Next.js serverless routes verify `ADMIN_SECRET_KEY` (`213478`) using `verifyAdminAuth`.
- **Match Settlement**:
  - Direct client settlement (`/matches/settle`) is blocked behind internal admin secret.
  - Sockets handle match results authoritatively via `SessionManager.concludeMatch`.

## 3. Real-Time Multiplayer Invariants
- **Single Socket Gateway**: All real-time games pass through `gameGateway.js`. Competing handlers (`battleHandler.js`) have been removed (`C7`, `H1`).
- **Matchmaking Queue & Side-by-Side Window Testing**:
  - `findOpponent` in [`backend/src/sockets/matchmakingQueue.js`](file:///c:/Users/HomePC/Downloads/base-miniapp%20v2/backend/src/sockets/matchmakingQueue.js) permits distinct sockets to match in development/testing mode even when sharing the same test account / browser instance.
  - Sockets without explicit SIWE tokens are granted a safe fallback identity (`authMiddleware.js`) so matchmaking and live gameplay never stall indefinitely.
  - Emits both `matchmaking:matched` and `match_found` events to ensure complete backward and forward compatibility.
  - `SocketProvider.tsx` prevents premature navigation races when `matchmaking.tsx` is actively handling the match found card and 5s countdown.
- **Turn & Side Protection**:
  - `room.state.turn === player.side` strictly verified before applying moves (`C8`).
  - Resignation, draws, text chat, and WebRTC voice signaling require verified participant socket registration (`C9`, `H17`).
- **Reconnection & Forfeit Clocks**:
  - Disconnected players have 45s grace period before forfeit.
  - Reconnecting with matching `userId` immediately cancels the forfeit timer and updates active socket bindings (`C12`).
- **Ludo Engine**: Defaults to 4 quadrants (`['BLUE', 'RED', 'GREEN', 'YELLOW']`) to support 2 to 4 concurrent players (`H14`).

## 4. UI & Dual Theme System (100% Comprehensive Rollout)
- **Dual Themes**:
  - ☀️ **Lush Nature Arcade** (`theme-lush`): Default theme with lush lime green hill gradients, soft cream/forest cards, 3D glossy tactile buttons, stage map grid, and cartoon UI green/blue/gold sprites.
  - 🌙 **Cyber Midnight** (`theme-dark`): Classic dark arcade with neon blue glows and deep space navy cards.
- **Theme Provider**: Managed via `src/providers/ThemeProvider.tsx` with `localStorage` key `bsf_theme` and interactive `ThemeToggle.tsx` component embedded in headers across all pages.
- **Full Alignment on All Pages**:
  - **Profile Pages** ([`src/pages/profile/index.tsx`](file:///c:/Users/HomePC/Downloads/base-miniapp%20v2/src/pages/profile/index.tsx), [`src/pages/profile/badges.tsx`](file:///c:/Users/HomePC/Downloads/base-miniapp%20v2/src/pages/profile/badges.tsx), [`src/pages/profile/rewards.tsx`](file:///c:/Users/HomePC/Downloads/base-miniapp%20v2/src/pages/profile/rewards.tsx)): Migrated to full dual-theme support (`isLush` ? White/mint 3D cards with emerald borders, `#0F172A` high-contrast typography, `#166534` badges, green gradient XP progress, and themed settings modal : classic dark cyber midnight).
  - **Onboarding Flow** ([`src/components/onboarding/OnboardingFlow.tsx`](file:///c:/Users/HomePC/Downloads/base-miniapp%20v2/src/components/onboarding/OnboardingFlow.tsx)): Replaced flat bright background with a luxury deep emerald forest canvas (`#091D13` to `#07160E`). Features a full-viewport 4-tier cinematic onchain NFT video trailer mosaic running dynamically underneath all screens with alternating continuous panning, radial vignette, high-contrast typography, and 3D cartoon action buttons.
  - **Wallet Page** ([`src/pages/wallet/index.tsx`](file:///c:/Users/HomePC/Downloads/base-miniapp%20v2/src/pages/wallet/index.tsx)): Header with `ThemeToggle`, 3D White/Mint Portfolio card, emerald Send/Receive/Swap action discs, theme-adaptive Tokens/NFT/Activity tabs, and white/mint token holding rows.
  - **NFT Marketplace & Inventory** ([`src/pages/nft/index.tsx`](file:///c:/Users/HomePC/Downloads/base-miniapp%20v2/src/pages/nft/index.tsx)): White/mint switcher, dynamic OpenSea ranking table with emerald sticky column and high-contrast typography, and theme-adaptive category chips.
  - **Tournament Center** ([`src/pages/tournaments/index.tsx`](file:///c:/Users/HomePC/Downloads/base-miniapp%20v2/src/pages/tournaments/index.tsx)): Header `ThemeToggle`, 3D game selector buttons, white/mint cup cards with emerald borders, and 3D Join pills.
  - **Arena Leaderboard** ([`src/pages/leaderboard.tsx`](file:///c:/Users/HomePC/Downloads/base-miniapp%20v2/src/pages/leaderboard.tsx)): Header `ThemeToggle`, timeframe selector tabs, white/mint player ranking rows with uniform rank badges and gold star scores.

## 5. Smart Contracts
- **Escrow**: [`contracts/src/TournamentPrizeEscrow.sol`](file:///c:/Users/HomePC/Downloads/base-miniapp%20v2/contracts/src/TournamentPrizeEscrow.sol)
  - Features pull-payment prize withdrawals (`pendingWithdrawalsETH`) to prevent DoS reverts (`SC-1`).
  - Cancellation time-lock prevents front-running organizer cancellations during matches (`SC-2`).
  - Surplus dust refunds automatically on settlement (`SC-3`).
- **SquadNFT**: [`contracts/src/SquadNFT.sol`](file:///c:/Users/HomePC/Downloads/base-miniapp%20v2/contracts/src/SquadNFT.sol) uses `SafeERC20`.

## 6. Verification
- `npx tsc --noEmit` verified with **0 errors**.

## 7. Comprehensive Bug Audit & Mass Fix (Aug 26, 2026)
- **60 bugs identified** across 4 layers (Backend API, Game Engines & Sockets, Frontend, Database).
- **All CRITICAL and HIGH bugs fixed** (33 total), plus most MEDIUM and LOW bugs.

### Game Sockets & Room Manager Fixes
- **C1**: Disconnect grace period timer now runs BEFORE `activePlayerCount < 2` guard — matches no longer freeze when a player disconnects.
- **C3**: Completed rooms evicted from `activeRooms` — memory leak eliminated.
- **C4**: `pendingCreations` promise cache prevents async race conditions in `getOrCreateRoom()`.
- **C2**: `'40_MOVE_RULE_DRAW'` added to gateway draw reason list — checkers draws no longer settle as wins.
- **C5**: `createInitialState()` now receives only active player sides — 2-player Ludo no longer stalls on GREEN/YELLOW turns.
- **H7**: Multi-jump bypass blocked — checkers enforces `isJump` during active multi-jump sequences.
- **H9**: `pendingDrawFrom` cleared on every `game:move` — stale draw offers no longer exploitable.
- **H10**: Ludo dice rolls persisted to MongoDB via `SessionManager.updateState()`.
- **M12**: 4-player Ludo resignation marks player as eliminated instead of ending match for all.
- **M13**: `addPlayer()` no longer demotes `LIVE` sessions back to `READY`.

### Backend API & Security Fixes
- **C6**: `verifyToken` middleware added to `POST /assets/equip` — uses `req.user.userId`.
- **H1**: `verifyToken` middleware added to `POST /studio/realm`.
- **C7/C14**: Cron scheduler transaction removed (incompatible with standalone MongoDB); season schema fixed to include `status: 'active'` and `season_id`.
- **H2**: Payment verifier validates `tx.to` against whitelisted token contract addresses (USDC).
- **H3**: Regex injection fixed with `escapeRegex()` helper in UserService.
- **H15**: Match XP settlement uses atomic `$inc` instead of read-modify-write.
- **H16**: EventLogger uses atomic `findOneAndUpdate` counter for sequence numbering.
- **H17**: Unique index added on `pending_tx.tx_hash`.
- **H19**: Battle XP deduction uses atomic `findOneAndUpdate` with `{ xp: { $gte: 5 } }`.
- **M7**: Streak field name unified to `longestStreak` across all services.

### Database & Data Integrity Fixes
- **C11**: Leaderboard `$lookup` fixed: `foreignField: 'wallet'` (was `'wallet_address'`).
- **C12**: `findOneAndUpdate` return handling fixed for MongoDB driver v7.
- **H4**: XP ledger consolidated — `xp_history` changed to `xp_transactions`.
- **H5**: Tournament `totalRounds` now uses actual participant count, not `maxPlayers`.
- **H18**: Added `.limit()` to unbounded `.toArray()` queries.

### Frontend Fixes
- **C8**: Tournament, battle, and friend match navigation now passes `matchId`/`roomId` query params.
- **C9**: Wallet swap disabled with "Coming Soon" toast (was sending empty calldata to Uniswap Router).
- **C10**: WalletConnector Verify button now uses full SIWE flow via `api.auth.verifyWallet(..., true)`.
- **H11**: `GameModeModal` added to `SocketProvider` JSX tree with correct props.
- **H12**: Battle invite creation uses proper `fetch` with API base URL.
- **H13**: Result screen displays `xpLabel` and uses `Math.abs()` for rating — no more `--16 ELO` or `+undefined XP`.

### Additional Fixes
- **H8**: Chess threefold repetition detection restored via `moveHistory` array replay.
- **M2/M3**: Battle acceptance checks `challengedId` targeting and `expiresAt` expiry.
- **M4**: JWT config sourced from `app.config.js` instead of hardcoded defaults.
- **M5**: Guest socket tokens restricted to non-production environments.
- **M10**: Telegram MarkdownV2 characters properly escaped in notifications.
- **M11**: Nonce store entries auto-expire after 5 minutes (memory leak fix).
- **L2/L8**: Dead imports removed (EventLogger, BlockchainService).
