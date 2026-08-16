# Base Sport Fantasy — Backend Technical Specification

**Document version:** 1.0  
**Status:** Development Specification  
**Backend:** TypeScript / NestJS  
**Database:** MongoDB  
**Cache & Real-Time State:** Redis  
**Real-Time:** WebSockets / Socket.IO  
**Queue:** BullMQ  
**Blockchain:** Base / Robinhood Chain  
**Architecture:** Modular Monolith → Scalable Services when required  

---

# 1. System Objective

The backend will provide the infrastructure for a Web3 gaming platform where users can:

* Create an account through X/Farcaster/wallet.
* Maintain a gaming profile.
* Play Chess, Checkers, and Ludo.
* Practice against bots.
* Challenge other users in 1v1 battles.
* Play synchronous real-time matches.
* Participate in tournaments and leagues.
* Earn XP, levels, ratings, and achievements.
* Connect wallets.
* Verify NFT ownership on Base / Robinhood chain.
* Unlock NFT-based gaming perks.
* Use NFT artwork as game assets (boards, pieces, dice).
* Participate in NFT-community-specific competitions.

The platform must also eventually allow NFT projects to use the infrastructure as a **Game-as-a-Service (GaaS) platform**.

---

# 2. Core Architecture

```text
                         CLIENT
                           │
              ┌────────────┴────────────┐
              │                         │
           REST API                 WebSocket
              │                         │
              └────────────┬────────────┘
                           │
                    ┌──────▼──────┐
                    │ API SERVER  │
                    │   NestJS    │
                    └──────┬──────┘
                           │
       ┌───────────────────┼────────────────────┐
       │                   │                    │
       ▼                   ▼                    ▼
    MongoDB              Redis                Queue (BullMQ)
       │                   │                    │
       │                   │             ┌──────┼──────┐
       │                   │             │      │      │
       ▼                   ▼             ▼      ▼      ▼
 Persistent          Real-time       NFT    Rewards  Jobs
 Data                State           Sync
       │
       ▼
 Blockchain (Base / Robinhood) / External APIs
```

---

# 3. Architectural Decision

For V1, **do not build microservices**. Use a modular monolith:

```text
One backend application
        │
        ├── Auth Module
        ├── User Module
        ├── Game Module
        ├── Matchmaking Module
        ├── Tournament Module
        ├── NFT Module
        ├── Reward Module
        ├── Progression Module
        ├── Leaderboard Module
        └── Admin Module
```

Each module has clear boundaries and interfaces. Later, individual modules can be extracted into standalone services if traffic requires.

---

# 4. Technology Stack

* **Backend**: Node.js, TypeScript, NestJS
* **Database**: MongoDB (Mongoose / MongoDB Driver / Prisma)
* **Real-time**: Socket.IO / WebSockets
* **Cache**: Redis
* **Queues**: BullMQ
* **File Storage**: S3-compatible object storage (NFT assets, game backgrounds, project logos, sounds, avatars, banners)
* **Blockchain**: Base & Robinhood Chain RPC / indexing infrastructure (isolated behind a unified `BlockchainService` interface)

---

# 5. Repository Structure

```text
backend/src/
│
├── main.ts
├── app.module.ts
│
├── config/
│   ├── database.config.ts
│   ├── redis.config.ts
│   ├── blockchain.config.ts
│   └── storage.config.ts
│
├── common/
│   ├── guards/
│   ├── decorators/
│   ├── filters/
│   ├── interceptors/
│   ├── pipes/
│   ├── errors/
│   └── utils/
│
├── auth/
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   ├── auth.module.ts
│   ├── strategies/
│   └── dto/
│
├── users/
├── profiles/
├── social/
├── wallets/
│
├── games/
│   ├── game.module.ts
│   ├── game.service.ts
│   ├── game.gateway.ts
│   ├── core/
│   │   ├── game-engine.interface.ts
│   │   ├── game-session.service.ts
│   │   ├── game-event.service.ts
│   │   └── game-result.service.ts
│   │
│   ├── chess/
│   │   ├── chess.engine.ts
│   │   ├── chess.validator.ts
│   │   ├── chess.state.ts
│   │   └── chess.service.ts
│   │
│   ├── checkers/
│   │   ├── checkers.engine.ts
│   │   ├── checkers.validator.ts
│   │   ├── checkers.state.ts
│   │   └── checkers.service.ts
│   │
│   └── ludo/
│       ├── ludo.engine.ts
│       ├── ludo.validator.ts
│       ├── ludo.state.ts
│       └── ludo.service.ts
│
├── matchmaking/
├── battles/
├── tournaments/
├── leagues/
│
├── progression/
│   ├── xp/
│   ├── levels/
│   ├── ratings/
│   ├── achievements/
│   └── badges/
│
├── nft/
│   ├── projects/
│   ├── collections/
│   ├── ownership/
│   ├── perks/
│   └── assets/
│
├── rewards/
├── leaderboards/
├── notifications/
├── analytics/
├── blockchain/
├── storage/
├── admin/
└── health/
```

---

# 6. Database Architecture (MongoDB Collections)

```text
User
 │
 ├── SocialAccount
 ├── Wallet
 ├── Profile
 ├── XPTransaction
 ├── Achievement
 ├── GamePlayer
 ├── GameRating
 ├── TournamentParticipant
 └── NFTHolding

GameSession
 │
 ├── GamePlayer
 ├── GameEvent
 └── GameResult

Tournament
 │
 ├── TournamentParticipant
 ├── TournamentMatch
 ├── SocialTask
 └── Reward

NFTProject
 │
 ├── NFTCollection
 ├── NFTPerk
 ├── NFTAsset
 └── ProjectAdmin
```

---

# 7. Users Collection (`users`)

| Field | Type | Notes |
|---|---|---|
| `_id` / `id` | UUID / ObjectId | Primary key (Universal permanent internal ID) |
| `username` | String | Unique handle |
| `displayName` | String | Display name |
| `avatarUrl` | String | Social avatar URI |
| `status` | String | `ACTIVE` \| `BANNED` \| `SUSPENDED` |
| `createdAt` | Date | Creation timestamp |
| `updatedAt` | Date | Last updated timestamp |

*Rule:* Never use an X username or wallet address as the primary user ID.

---

# 8. Social Accounts (`social_accounts`)

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | Primary key |
| `userId` | UUID | Reference to `users.id` |
| `provider` | String | `X` \| `FARCASTER` |
| `providerUserId`| String | External user ID |
| `username` | String | Social handle |
| `avatarUrl` | String | Avatar URI |
| `metadata` | Object | Platform metadata |
| `connectedAt` | Date | Connection timestamp |

---

# 9. Wallets (`wallets`)

```typescript
interface WalletDocument {
  id: string;
  userId: string;
  address: string;          // 0x...
  chainId: number;          // 8453 (Base), Base Sepolia, Robinhood
  walletType: string;       // 'privy' | 'metamask' | 'coinbase'
  isPrimary: boolean;
  verifiedAt: Date;
  createdAt: Date;
}
```
*Index Constraint:* `UNIQUE(chainId, address)` (Verified with EIP-712 / personal_sign challenge).

---

# 10. Profiles (`profiles`)

```typescript
interface ProfileDocument {
  id: string;
  userId: string;
  bio: string;
  level: number;
  lifetimeXp: number;
  totalGames: number;
  wins: number;
  losses: number;
  draws: number;
  currentStreak: number;
  longestStreak: number;
  createdAt: Date;
  updatedAt: Date;
}
```

---

# 11. XP & Level System

```typescript
interface XPTransactionDocument {
  id: string;
  userId: string;
  amount: number;
  source: 'GAME_COMPLETION' | 'GAME_WIN' | 'TOURNAMENT_WIN' | 'ACHIEVEMENT' | 'DAILY_CHALLENGE';
  referenceType: string;
  referenceId: string;
  createdAt: Date;
}
```

### Level Curve
* Level 1: 0 XP
* Level 2: 100 XP
* Level 3: 250 XP
* Level 4: 500 XP
* Level 5: 850 XP ...

---

# 12. Game Ratings (`game_ratings`)

*Level ≠ Competitive Elo Rating.* Each game tracks its own skill rating:

```typescript
interface GameRatingDocument {
  id: string;
  userId: string;
  gameType: 'CHESS' | 'CHECKERS' | 'LUDO';
  rating: number; // Default: 1200
  wins: number;
  losses: number;
  draws: number;
  updatedAt: Date;
}
```

---

# 13. Game Sessions (`game_sessions`)

```typescript
interface GameSessionDocument {
  id: string;
  gameType: 'CHESS' | 'CHECKERS' | 'LUDO';
  mode: 'PRACTICE' | 'CASUAL' | 'RANKED' | 'BATTLE' | 'TOURNAMENT';
  status: 'WAITING' | 'READY' | 'LIVE' | 'PAUSED' | 'COMPLETED' | 'FORFEITED' | 'CANCELLED';
  createdBy: string;
  tournamentId?: string;
  battleId?: string;
  state: Record<string, any>; // Canonical game state JSON
  startedAt?: Date;
  endedAt?: Date;
  winnerId?: string;
  loserId?: string;
  createdAt: Date;
  updatedAt: Date;
}
```

---

# 14. Game Players (`game_players`)

```typescript
interface GamePlayerDocument {
  id: string;
  gameId: string;
  userId: string;
  side: 'WHITE' | 'BLACK' | 'RED' | 'BLUE' | 'GREEN' | 'YELLOW';
  score: number;
  result?: 'WIN' | 'LOSS' | 'DRAW';
  joinedAt: Date;
  disconnectedAt?: Date;
  reconnectedAt?: Date;
}
```

---

# 15. The Generic `GameEngine` Interface

Every game engine plugs into the platform via this standardized interface:

```typescript
export interface GameEngine<State, Move> {
  createInitialState(): State;
  validateMove(state: State, playerId: string, move: Move): { isValid: boolean; reason?: string };
  applyMove(state: State, move: Move): State;
  getAvailableMoves(state: State, playerId: string): Move[];
  isGameOver(state: State): { isOver: boolean; winner?: string; reason?: string } | null;
  serializeState(state: State): unknown;
}
```

* **Chess Engine**: FEN state, turn, castling, en passant, check, checkmate, stalemate, 50-move rule.
* **Checkers Engine**: 8x8 draughts board, turn, forward moves, multi-jump captures, King promotions.
* **Ludo Engine**: 15x15 board, turn rotation, server-generated secure random dice rolls, token positions, safe zones, home victory.

---

# 16. Game Event Log (`game_events`)

```typescript
interface GameEventDocument {
  id: string;
  gameId: string;
  sequenceNumber: number; // 1, 2, 3...
  playerId: string;
  eventType: 'GAME_STARTED' | 'MOVE_MADE' | 'DICE_ROLLED' | 'PLAYER_DISCONNECTED' | 'PLAYER_RECONNECTED' | 'GAME_FINISHED';
  payload: Record<string, any>;
  createdAt: Date;
}
```

---

# 17. Real-Time WebSocket Protocol

### Client ➔ Server Events
* `game:join` — Authenticate and enter game room.
* `game:ready` — Declare readiness.
* `game:move` — Submit move with `{ clientEventId, gameId, move }` (Idempotent).
* `game:roll-dice` — Request server-generated dice roll.
* `game:resign` — Forfeit match.
* `game:offer-draw` / `game:accept-draw` / `game:reject-draw` — Draw proposals.
* `game:ping` — Latency measurement.

### Server ➔ Client Events
* `game:joined` / `game:ready` / `game:started`
* `game:state` — Full authoritative state snapshot.
* `game:move-accepted` / `game:move-rejected`
* `game:timer` — 1-second server clock tick.
* `game:player-disconnected` (triggers 30-60s grace period countdown).
* `game:player-reconnected` (restores state).
* `game:finished` / `game:forfeit` / `game:error`

---

# 18. Mobile Disconnection & Idempotency

* **Idempotency**: Every client move contains a unique `clientEventId`. Duplicate events from network retries are discarded.
* **Disconnection Grace Period**: 30–60 second reconnection window. Server clock continues running. Auto-forfeit occurs only if grace period expires.

---

# 19. Matchmaking Engine (Redis Queues)

Redis queues:
* `matchmaking:chess:casual`
* `matchmaking:chess:ranked`
* `matchmaking:checkers:ranked`
* `matchmaking:ludo:ranked`

Item structure:
```json
{
  "userId": "uuid",
  "gameType": "CHESS",
  "mode": "RANKED",
  "rating": 1240,
  "joinedAt": 1770000000
}
```
*Matches by Elo rating, expanding range ±50 every 5 seconds.*

---

# 20. 1v1 Battle System (`battles`)

```typescript
interface BattleDocument {
  id: string;
  challengerId: string;
  challengedId?: string;
  gameType: 'CHESS' | 'CHECKERS' | 'LUDO';
  wagerAmountUsdc: number;
  status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'STARTED' | 'COMPLETED';
  gameId?: string;
  expiresAt: Date;
  createdAt: Date;
}
```

---

# 21. Tournament Engine (`tournaments`)

```typescript
interface TournamentDocument {
  id: string;
  projectId?: string;
  name: string;
  description: string;
  gameType: 'CHESS' | 'CHECKERS' | 'LUDO';
  mode: 'SINGLE_ELIMINATION' | 'ROUND_ROBIN';
  status: 'DRAFT' | 'PUBLISHED' | 'REGISTRATION_OPEN' | 'FULL' | 'REGISTRATION_CLOSED' | 'LIVE' | 'COMPLETED' | 'CANCELLED' | 'SETTLED';
  maxPlayers: 8 | 16 | 32 | 64;
  currentPlayers: number;
  registrationStart: Date;
  registrationEnd: Date;
  startTime: Date;
  prizePool: string;
  entryType: 'FREE' | 'NFT_GATED' | 'FEE';
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### `tournament_participants`
* `id`, `tournamentId`, `userId`, `seed`, `status` (`REGISTERED` | `ELIGIBLE` | `ACTIVE` | `ELIMINATED` | `FINALIST` | `WINNER` | `DISQUALIFIED`), `wins`, `losses`, `eliminatedAt`, `joinedAt`.

### `tournament_matches`
* `id`, `tournamentId`, `round`, `matchNumber`, `playerOneId`, `playerTwoId`, `gameId`, `winnerId`, `status`, `scheduledAt`, `completedAt`.

### `social_tasks`
* `id`, `tournamentId`, `platform` (`X` | `FARCASTER`), `taskType` (`X_FOLLOW` | `X_LIKE` | `X_REPOST` | `FARCASTER_FOLLOW` | `FARCASTER_CAST`), `target`, `description`, `required`, `verificationConfig`.

---

# 22. NFT Engine & GaaS Multi-Tenant Architecture

```text
NFT PROJECT
     ↓
COLLECTIONS
     ↓
NFT HOLDERS
     ↓
GAME PERKS & CUSTOM ASSETS
```

### `nft_projects`
* `id`, `name`, `slug`, `description`, `logoUrl`, `bannerUrl`, `websiteUrl`, `xUrl`, `farcasterUrl`, `status`, `createdAt`, `updatedAt`.

### `nft_collections`
* `id`, `projectId`, `chainId` (Base / Robinhood), `contractAddress`, `name`, `symbol`, `standard` (`ERC721` | `ERC1155`), `totalSupply`, `verified`, `createdAt`.

### `nft_holdings`
* `id`, `collectionId`, `walletAddress`, `tokenId`, `userId`, `quantity`, `lastVerifiedAt`.

### `nft_perks`
* `id`, `projectId`, `collectionId`, `name`, `description`, `perkType` (`CUSTOM_BOARD` | `CUSTOM_PIECES` | `CUSTOM_AVATAR` | `XP_MULTIPLIER` | `TOURNAMENT_ACCESS` | `EXCLUSIVE_TOURNAMENT` | `CUSTOM_SOUND`), `configuration`, `active`.

### `nft_assets`
* `id`, `projectId`, `collectionId`, `assetType` (`GAME_BOARD` | `PIECE` | `BACKGROUND` | `AVATAR` | `FRAME` | `SOUND` | `MUSIC` | `EFFECT` | `BANNER`), `name`, `assetUrl`, `metadata`, `status`.

### `user_equipped_assets`
* `id`, `userId`, `gameType`, `assetType`, `assetId`, `equippedAt`.

---

# 23. Reward Engine (`rewards`)

```typescript
interface RewardDocument {
  id: string;
  type: 'XP' | 'POINTS' | 'NFT' | 'TOKEN' | 'BADGE';
  amount: number;
  assetReference?: string;
  recipientId: string;
  sourceType: 'TOURNAMENT' | 'BATTLE' | 'ACHIEVEMENT' | 'SEASON';
  sourceId: string;
  status: 'PENDING' | 'QUEUED' | 'SETTLED' | 'FAILED';
  createdAt: Date;
  settledAt?: Date;
}
```

---

# 24. Blockchain Abstraction Layer

```typescript
export interface BlockchainService {
  verifyWalletSignature(address: string, message: string, signature: string): Promise<boolean>;
  getNFTBalance(chainId: number, contract: string, wallet: string): Promise<number>;
  getNFTMetadata(chainId: number, contract: string, tokenId: string): Promise<unknown>;
  sendReward(recipient: string, asset: unknown): Promise<string>;
}
```

---

# 25. REST API & WebSocket Route Map

### Auth & User Endpoints
* `POST /api/v1/auth/login/x`
* `POST /api/v1/auth/login/farcaster`
* `POST /api/v1/auth/wallet/challenge`
* `POST /api/v1/auth/wallet/verify`
* `GET  /api/v1/auth/me`
* `GET  /api/v1/users/me`
* `PATCH /api/v1/users/me`
* `GET  /api/v1/users/:id/stats`
* `GET  /api/v1/users/:id/achievements`

### Games, Matchmaking & Battles
* `GET  /api/v1/games`
* `POST /api/v1/games/practice`
* `POST /api/v1/matchmaking/join`
* `POST /api/v1/matchmaking/leave`
* `POST /api/v1/battles`
* `POST /api/v1/battles/:id/accept`

### Tournaments & Admin
* `GET  /api/v1/tournaments`
* `GET  /api/v1/tournaments/:id/bracket`
* `POST /api/v1/tournaments/:id/join`
* `POST /api/v1/admin/tournaments`
* `POST /api/v1/admin/tournaments/:id/publish`
* `POST /api/v1/admin/tournaments/:id/settle`

### NFT & GaaS
* `GET  /api/v1/nft/projects`
* `GET  /api/v1/nft/projects/:id/collections`
* `GET  /api/v1/users/me/nfts`
* `POST /api/v1/users/me/assets/:id/equip`

---

# 26. 11-Sprint Development Sequence

* **Sprint 1 — Foundation**: NestJS, MongoDB connection pool, Redis, auth foundation, logger, error handling.
* **Sprint 2 — Users & Profiles**: Users, Profiles, Social accounts, Wallets, XP audit logs, Levels, Stats.
* **Sprint 3 — Generic Game Engine**: `GameSession`, `GamePlayer`, `GameEvent`, `GameResult`, `GameEngine` interface.
* **Sprint 4 — Chess Engine**: Chess rules, server-authoritative move validator, state manager, result evaluator.
* **Sprint 5 — Real-Time Engine**: Socket authentication, game rooms, moves sync, authoritative timers, reconnect grace periods.
* **Sprint 6 — Checkers + Ludo Engines**: Checkers multi-jumps, Ludo 15x15 board & secure server dice rolling.
* **Sprint 7 — Matchmaking**: Quick Match, Ranked Elo queue, 1v1 Battle challenges.
* **Sprint 8 — Progression**: XP transactions, Level curve, game-specific Elo ratings, Achievements, Leaderboards.
* **Sprint 9 — Tournaments**: Registration, social tasks verification, bracket generation, auto-advancement, settlement.
* **Sprint 10 — NFT Engine**: Base & Robinhood token ownership indexer, NFT gating, perks, custom assets equipping.
* **Sprint 11 — GaaS Platform**: Project onboarding dashboard, realm branding, asset upload studio, project analytics.

---

# 27. The Core Principle

> **Games are the foundation. Competition is the engagement layer. Progression is the retention layer. NFTs are the ownership/customization layer. GaaS is the business layer.**

> **The client is never authoritative.** All moves, timers, dice rolls, and game outcomes are verified and determined by the backend server.
