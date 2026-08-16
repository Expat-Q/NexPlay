# BASE SPORT FANTASY — BACKEND ARCHITECTURE BLUEPRINT

For Base Sport Fantasy evolving into an **NFT-focused Game-as-a-Service platform**, the backend needs to support three things from day one:

1. **Games** — players can actually play.
2. **Communities/NFT projects** — projects can create branded gaming experiences.
3. **Competition** — matchmaking, tournaments, rankings, rewards and progression.

And importantly, we should build it so you don't have to rewrite the backend every time you add a new game.

---

## 1. The Backend Philosophy

Don't build:
> Chess backend + Ludo backend + Checkers backend + Tournament backend + NFT backend separately.

Build:
> **One Gaming Platform Engine + individual game engines plugged into it.**

```text
                    BASE SPORT FANTASY
                           │
                    ┌──────▼──────┐
                    │ API / SERVER │
                    └──────┬──────┘
                           │
       ┌───────────────────┼────────────────────┐
       │                   │                    │
       ▼                   ▼                    ▼
 USER SYSTEM         GAME ENGINE          NFT SYSTEM
       │                   │                    │
       ▼                   ▼                    ▼
 PROFILE             Chess Engine          NFT Projects
 LEVELS              Ludo Engine           NFT Verification
 XP                  Checkers Engine       NFT Assets
 ACHIEVEMENTS        Future Games          NFT Perks
       │                   │
       └──────────┬────────┘
                  ▼
          COMPETITION ENGINE
                  │
       ┌──────────┼───────────┐
       ▼          ▼           ▼
   Matchmaking Tournaments Leaderboards
       │          │           │
       └──────────┼───────────┘
                  ▼
             REWARD ENGINE
                  │
          ┌───────┼────────┐
          ▼       ▼        ▼
         XP      NFTs     Tokens
```

---

## 2. Recommended Backend Stack

Since you're already using **TypeScript**, stay with TypeScript throughout.

### Core

**Backend**
* Node.js
* TypeScript
* NestJS / Modular Fastify / Express Architecture

### Database
* **PostgreSQL** — Primary source of truth:
  * users, profiles, games, matches, tournaments, players, XP, levels, achievements, NFT projects, NFT collections, rewards, transactions, social accounts, admin settings.

### Real-Time
* **WebSockets / Socket.IO**:
  * live chess, live checkers, live Ludo, matchmaking, game state, timers, player presence, rematches, spectators.

### Cache / Real-Time State
* **Redis**:
  * active games, online players, matchmaking queue, timers, rate limits, temporary game state, sessions, leaderboard cache.

### Background Jobs
* **BullMQ + Redis**:
  * NFT verification, blockchain indexing, reward distribution, tournament settlement, notifications, leaderboard updates, XP calculations, scheduled tournaments, analytics processing.

---

## 3. Overall Backend Architecture

```text
backend/
│
├── auth/
├── users/
├── profiles/
├── social/
├── wallets/
│
├── games/
│   ├── core/
│   ├── chess/
│   ├── checkers/
│   ├── ludo/
│   └── future-games/
│
├── matchmaking/
│
├── tournaments/
├── leagues/
├── battles/
│
├── progression/
│   ├── xp/
│   ├── levels/
│   ├── achievements/
│   └── badges/
│
├── nft/
│   ├── projects/
│   ├── collections/
│   ├── ownership/
│   ├── assets/
│   └── perks/
│
├── rewards/
│
├── leaderboards/
│
├── notifications/
│
├── admin/
│
├── analytics/
│
├── blockchain/
│
└── infrastructure/
    ├── database/
    ├── redis/
    ├── queues/
    ├── websocket/
    └── storage/
```

---

## 4. Authentication System

```text
User opens app
      ↓
Connect X / Farcaster / Wallet
      ↓
Backend verifies identity
      ↓
Create/find user
      ↓
Create session
      ↓
Return authenticated user
```

User account has a universal internal ID (`user_id: UUID`), linking X accounts, Farcaster accounts, and Wallets.

---

## 5. User Database Schema

### `users`
* `id` (UUID)
* `username`
* `display_name`
* `avatar_url`
* `created_at`
* `updated_at`
* `status`
* `level`
* `xp`
* `total_wins`
* `total_losses`

### `social_accounts`
* `id`
* `user_id`
* `provider` (`x` | `farcaster`)
* `provider_user_id`
* `username`
* `avatar_url`
* `access_token_reference`
* `connected_at`

### `wallets`
* `id`
* `user_id`
* `address`
* `chain`
* `wallet_type`
* `is_primary`
* `connected_at`

---

## 6. Profile System

```text
Profile
│
├── Avatar
├── Username
├── Level
├── XP
├── Rank
├── Games Played
├── Wins
├── Losses
├── Win Rate
├── Achievements
├── NFT Collection
├── Equipped NFT
├── Game Statistics
├── Tournament History
├── Badges
└── Wallet
```

---

## 7. Level + XP Engine

```text
Finish game        +10 XP
Win game           +25 XP
Tournament win     +100 XP
Tournament entry   +10 XP
Daily challenge    +20 XP
Achievement        +50 XP
```

```text
XP → Level:
Level 1: 0 XP
Level 2: 100 XP
Level 3: 250 XP
Level 4: 500 XP
Level 5: 850 XP ...
```

### `xp_transactions` (Audit Trail)
* `id`
* `user_id`
* `source`
* `amount`
* `reference_id`
* `created_at`

---

## 8. Game Engine Interface

```typescript
export interface GameEngine {
  createGame(config: GameConfig): Promise<GameSession>;
  joinGame(gameId: string, player: GamePlayer): Promise<void>;
  startGame(gameId: string): Promise<void>;
  makeMove(gameId: string, player: GamePlayer, move: any): Promise<MoveResult>;
  validateMove(gameId: string, player: GamePlayer, move: any): boolean;
  getState(gameId: string): GameState;
  endGame(gameId: string, result: GameResult): Promise<void>;
  forfeitGame(gameId: string, player: GamePlayer): Promise<void>;
}
```

---

## 9. Game Session Model

### `game_sessions`
* `id`
* `game_type` (`chess` | `checkers` | `ludo`)
* `mode` (`PRACTICE` | `CASUAL` | `RANKED` | `BATTLE` | `TOURNAMENT`)
* `status` (`WAITING` | `READY` | `LIVE` | `PAUSED` | `COMPLETED` | `FORFEITED` | `CANCELLED`)
* `created_at`
* `started_at`
* `ended_at`
* `winner_id`
* `loser_id`
* `tournament_id`
* `room_id`

---

## 10. Game Players Model

### `game_players`
* `id`
* `game_id`
* `user_id`
* `side` (Chess: `WHITE` / `BLACK`; Ludo: `RED` / `BLUE` / `GREEN` / `YELLOW`)
* `score`
* `result`
* `joined_at`

---

## 11. Synchronous & Server-Authoritative Architecture

```text
PLAYER A
   │
   │ move
   ▼
WEBSOCKET
   │
   ▼
GAME SERVER
   │
   ▼
GAME ENGINE
   │
   ├── Validate move
   ├── Update state
   ├── Update timer
   ├── Determine result
   │
   ▼
REDIS / DATABASE
   │
   ▼
WEBSOCKET
   │
   ├──────────────► PLAYER A
   │
   └──────────────► PLAYER B
```

---

## 12. Canonical Game Flow & State

Server owns canonical state:
* **Chess**: `position` (FEN), `turn`, `move_number`, `castling_rights`, `en_passant`, `halfmove_clock`.
* **Checkers**: `board`, `current_turn`, `pieces`, `kinged_pieces`.
* **Ludo**: `current_turn`, `dice_value`, `player_positions`, `tokens_home`, `tokens_finished`.

---

## 13. Mobile Disconnection Logic

```text
Disconnected
     ↓
30–60 second grace period
     ↓
Reconnect?
    / \
  YES  NO
   ↓    ↓
Resume  Forfeit
```

*Server timers keep ticking.*

---

## 14. Elo / Ratings System

* **Level**: Measures overall playtime and progression.
* **Rating**: Measures competitive skill per game type.

### `game_ratings`
* `user_id`
* `game_type`
* `rating` (Default: 1200)
* `wins`
* `losses`
* `draws`

---

## 15. Tournament Engine & Brackets

Lifecycle:
`DRAFT` ➔ `PUBLISHED` ➔ `REGISTRATION` ➔ `FULL` ➔ `LOCKED` ➔ `STARTING` ➔ `LIVE` ➔ `COMPLETED` ➔ `SETTLED`

### `tournaments`
* `id`, `name`, `description`, `game_type`, `mode`, `max_players`, `current_players`, `status`, `registration_start`, `registration_end`, `start_time`, `prize_pool`, `entry_requirement`, `created_by`.

### `tournament_participants`
* `id`, `tournament_id`, `user_id`, `seed`, `status`, `wins`, `losses`, `eliminated_at`.

### `social_tasks`
* `id`, `tournament_id`, `type`, `platform`, `target`, `description`, `verification_method`, `required`.

---

## 16. NFT Engine & Project Realms (GaaS Model)

```text
NFT PROJECT
     ↓
COLLECTION
     ↓
NFT HOLDERS
     ↓
GAME PERKS
```

### `nft_projects`
* `id`, `name`, `slug`, `description`, `logo`, `banner`, `website`, `x_url`, `discord_url`, `farcaster_url`, `created_at`.

### `nft_collections`
* `id`, `project_id`, `chain`, `contract_address`, `standard`, `name`, `symbol`, `total_supply`.

### NFT Perks & Assets
* **Holder-only tournaments** (Token-gated).
* **Custom boards & pieces** (Uploaded to Object Storage).
* **Custom avatars & victory SFX**.
* **XP Multipliers** (1.2x boost).

---

## 17. Multi-Tenant Architecture & Roles

```text
BASE SPORT FANTASY
        │
        ├── Project A
        ├── Project B
        ├── Project C
        └── Default Arcade
```

### Roles
* `SUPER_ADMIN` — System-wide operations.
* `PROJECT_ADMIN` — Project realm & branding.
* `TOURNAMENT_ADMIN` — Competitions & brackets.
* `MODERATOR` — Reports & fair-play moderation.

---

## 18. Audit Trails & Security

* **`game_events`**: Immutable event log (`event_id`, `game_id`, `sequence`, `player_id`, `event_type`, `event_data`, `created_at`).
* **Anti-Cheat**: Server-authoritative state, move validation, rate limiting, replay detection, signed results.
* **Onchain Settlements**: Off-chain gameplay ➔ Onchain batch reward payouts.

---

## 19. API & WebSocket Specification

### REST API
* `/api/v1/auth`
* `/api/v1/users`
* `/api/v1/profile`
* `/api/v1/social`
* `/api/v1/wallets`
* `/api/v1/games` (`/chess`, `/checkers`, `/ludo`)
* `/api/v1/matches` & `/api/v1/matchmaking`
* `/api/v1/tournaments` & `/api/v1/battles`
* `/api/v1/leaderboards` & `/api/v1/levels`
* `/api/v1/nft/projects` & `/api/v1/nft/perks`
* `/api/v1/rewards`
* `/api/v1/admin`

### WebSockets
* `/ws/game` (Move sync, timers, emotes)
* `/ws/matchmaking` (Queue, matches)
* `/ws/tournament` (Bracket updates, lobby countdowns)
* `/ws/notifications` (In-app alerts)

---

## 20. 10-Phase Implementation Roadmap

1. **Phase 1 — Infrastructure**: NestJS/Modular TypeScript, PostgreSQL, Redis, Queues, Environment.
2. **Phase 2 — Authentication**: Universal UUID, Social accounts (X, Farcaster), Wallets, Sessions.
3. **Phase 3 — Core Game Engine**: Generic `GameEngine` interface + Chess engine first.
4. **Phase 4 — Real-Time Engine**: WebSockets, room timers, move validation, disconnect/reconnect logic, Checkers & Ludo.
5. **Phase 5 — Matchmaking**: Quick Match, Ranked, 1v1 Challenges, Elo expansion.
6. **Phase 6 — Progression**: XP transactions audit, Level curve, game ratings, achievements, badges.
7. **Phase 7 — Tournaments**: Brackets generation, social tasks verification, auto-advancement, settlement.
8. **Phase 8 — NFT Engine**: Blockchain indexer, wallet token verification, NFT skins & perks.
9. **Phase 9 — GaaS Platform**: Project onboarding, realm branding, asset upload studio, project analytics.
10. **Phase 10 — On-Chain Economy**: Gasless reward claims, sponsored prize pool escrow, NFT badge minting.
