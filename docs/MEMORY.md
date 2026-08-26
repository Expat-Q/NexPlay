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

## 2. Authentication & Security Invariants
- **SIWE & Signature Verification**: All wallet authentication (`POST /api/v1/auth/wallet/verify`) strictly verifies `address`, `signature`, and `message` using Ethers `verifyMessage`. Nonces are checked against `nonceStore` and immediately invalidated to prevent replay attacks (`C1`, `C2`).
- **RBAC & Admin Guarding**:
  - Admin endpoints require either valid verified JWT with database role `'admin'` or `x-admin-key: 213478` (`C3`, `C4`).
  - Next.js serverless routes verify `ADMIN_SECRET_KEY` (`213478`) using `verifyAdminAuth`.
- **Match Settlement**:
  - Direct client settlement (`/matches/settle`) is blocked behind internal admin secret.
  - Sockets handle match results authoritatively via `SessionManager.concludeMatch`.

## 3. Real-Time Multiplayer Invariants
- **Single Socket Gateway**: All real-time games pass through `gameGateway.js`. Competing handlers (`battleHandler.js`) have been removed (`C7`, `H1`).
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
- **Full Alignment on All 4 Flagged Pages**:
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
