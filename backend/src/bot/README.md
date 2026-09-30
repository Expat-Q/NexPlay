# NexPlay Bot V2 Architecture

## Overview

NexPlay Bot V2 provides a clean, modular, platform-agnostic application architecture for powering Discord interactions, Telegram bot flows, and future messaging adapters.

> **Golden Rule of Bot V2:**  
> **"Platform adapters translate platform events into NexPlay actions. They must not own NexPlay business logic."**

---

## Architectural Layers

```
                                 ┌─────────────────────────┐
                                 │   Platform Webhooks /   │
                                 │    Gateway Interactions │
                                 └───────────┬─────────────┘
                                             │
                       ┌─────────────────────┴─────────────────────┐
                       ▼                                           ▼
          ┌──────────────────────────┐               ┌──────────────────────────┐
          │  Discord Adapter         │               │  Telegram Adapter        │
          │  (Validates signature/   │               │  (Validates initData/    │
          │   Ed25519 & unpacks)     │               │   HMAC & unpacks)        │
          └────────────┬─────────────┘               └─────────────┬────────────┘
                       │                                           │
                       └─────────────────────┬─────────────────────┘
                                             │ Normalized InteractionContext
                                             ▼
                               ┌──────────────────────────┐
                               │    InteractionRouter     │
                               │  (Auth, Rate Limit, ACL) │
                               └─────────────┬────────────┘
                                             │
                                             ▼
                               ┌──────────────────────────┐
                               │ InteractionSessionManager│
                               │  (Ownership, Expiry,     │
                               │   Optimistic Concurrency)│
                               └─────────────┬────────────┘
                                             │
                                             ▼
                               ┌──────────────────────────┐
                               │   SessionStateMachine    │
                               │ (Guards, History, Steps) │
                               └─────────────┬────────────┘
                                             │
                                             ▼
                               ┌──────────────────────────┐
                               │     Application Flow     │
                               │  (e.g., DuelFlow, etc.)  │
                               └─────────────┬────────────┘
                                             │
                                             ▼
                               ┌──────────────────────────┐
                               │  Domain View Models      │
                               │  (Pure Data Objects:     │
                               │   GameViewModel, etc.)   │
                               └─────────────┬────────────┘
                                             │
                       ┌─────────────────────┴─────────────────────┐
                       ▼                                           ▼
          ┌──────────────────────────┐               ┌──────────────────────────┐
          │ Discord Renderer         │               │ Telegram Renderer        │
          │ (Builds Discord Embeds,  │               │ (Builds HTML/MarkdownV2  │
          │  ActionRows & Buttons)   │               │  & Inline Keyboards)     │
          └──────────────────────────┘               └──────────────────────────┘
```

---

## Directory Structure

```
backend/src/bot/
├── core/
│   ├── BotErrors.js               # Unified domain & session error hierarchy
│   ├── InteractionContext.js      # Platform-agnostic interaction context
│   ├── InteractionRouter.js       # Action registry, middleware & transition dispatcher
│   ├── InteractionSession.js      # Persistent multi-step state model
│   ├── InteractionSessionManager.js # Session lifecycle, concurrency & ownership manager
│   ├── SessionIdentifier.js       # Compact opaque custom_id / callback codec
│   ├── SessionRepository.js       # MongoDB persistence repository with memory fallback
│   ├── SessionStateMachine.js     # Declarative flow & state transition engine
│   └── index.js                   # Core exports
├── models/
│   ├── BotInteractionSession.js   # MongoDB collection schema & index definitions
│   └── index.js
├── application/
│   ├── designSystem/              # Tokens, colors, platform limits, semantic intents
│   ├── flows/                     # Multi-step business orchestrators
│   └── viewModels/                # Platform-agnostic view data contracts
│       ├── DailyViewModel.js
│       ├── DuelViewModel.js
│       ├── GameViewModel.js
│       ├── HomeViewModel.js
│       ├── LeaderboardViewModel.js
│       ├── ProfileViewModel.js
│       ├── TournamentViewModel.js
│       ├── WalletViewModel.js
│       └── index.js
├── adapters/
│   ├── discord/                   # Discord-specific parsing & payload handlers
│   │   └── renderer/              # Discord embed, button & state renderers
│   └── telegram/                  # Telegram-specific parsing & payload handlers
│       └── renderer/              # Telegram MarkdownV2, keyboard & state renderers
└── README.md                      # Architecture documentation
```

---

## Phase 3: Interaction Sessions & State Machine

### 1. Persistent InteractionSession Contract
Represents multi-step state stored in MongoDB collection `bot_interaction_sessions`:
```javascript
{
  id: "sess_...",
  userId: "usr_...",           // Canonical NexPlay user ID
  platform: "discord",         // 'discord' | 'telegram' | 'web'
  platformUserId: "123456...", // Discord Snowflake or Telegram ID
  flow: "challenge",           // Flow identifier
  state: "select_opponent",    // Current state machine step
  data: { game: "ludo" },      // Serializable state data (no UI objects)
  version: 2,                  // Optimistic concurrency counter (increments on mutation)
  status: "active",            // 'active' | 'completed' | 'cancelled' | 'expired' | 'failed'
  createdAt: Date,
  updatedAt: Date,
  expiresAt: Date,
  lastInteractionId: "int_...",// Idempotency tracking key
  metadata: {
    stateHistory: ["idle"]     // Powers platform-agnostic BACK navigation
  }
}
```

### 2. Session Lifecycle

```text
CREATE
  ↓
ACTIVE ──[TRANSITION]──► ACTIVE
  │
  ├───[COMPLETED]──────► COMPLETED
  ├───[CANCELLED]──────► CANCELLED
  ├───[EXPIRED]────────► EXPIRED
  └───[FAILED]─────────► FAILED
```

### 3. Concurrency, Ownership & Security
- **Optimistic Concurrency**: Atomic MongoDB filter `{ id: sessionId, version: expectedVersion }` with `$inc: { version: 1 }`. Prevents lost updates when users double-click buttons.
- **Idempotency**: Repeated interactions with identical `interactionId` return deterministic safe duplicate results without re-executing state machine transitions.
- **Strict Ownership**: Server-side verification ensures `session.userId === ctx.userId` and `session.platformUserId === ctx.platformUserId`. Malicious payload tampering is rejected with `SESSION_FORBIDDEN`.
- **Lazy & Active Expiration**: Expired sessions are lazily marked `EXPIRED` upon access and rejected.
- **Restart Recovery**: State survives server crashes and process restarts because MongoDB is the authoritative persistent store.

### 4. Semantic Navigation
Platform renderers dispatch generic semantic events:
- `BACK`: Backtracks to previous state from `metadata.stateHistory`.
- `HOME`: Resets flow to initial state (`idle`).
- `CANCEL`: Cancels session and updates status to `cancelled`.
- `REFRESH`: Idempotently retains current state.

---

## Phase 4: Interaction Router, Event Normalization & Flow Dispatch

### 1. Unified Event Pipeline
Every incoming Discord interaction, Telegram update, or webhook payload flows through a canonical normalization pipeline:
```
Raw Transport Payload (Discord / Telegram)
                  │
                  ▼
   Platform Adapter (`DiscordAdapter` / `TelegramAdapter`)
                  │
                  ▼
      `InteractionContext` (Platform-Agnostic)
                  │
                  ▼
         `InteractionRouter`
      ┌───────────┴───────────┐
      ▼                       ▼
Stateless Flow         Session-Bound Flow
  (e.g., Daily)           (e.g., Challenge / Matchmaking)
      │                       │
      │                  SessionManager (Load, Validate, State Machine Transition)
      │                       │
      └───────────┬───────────┘
                  ▼
         `BotFlow.handle()`
                  │
                  ▼
        `ApplicationResult` (ok, state, viewModel, effects)
```

### 2. Normalized Interaction Types & Semantic Events
- **InteractionTypes**: `COMMAND`, `BUTTON`, `SELECT`, `MODAL`, `CALLBACK`, `CONTEXT_MENU`, `WEB_APP`.
- **BotEvents**: Canonical action vocabulary including `OPEN_HOME`, `OPEN_PLAY`, `SELECT_GAME`, `START_MATCHMAKING`, `CREATE_CHALLENGE`, `SELECT_OPPONENT`, `ACCEPT_CHALLENGE`, `CLAIM_DAILY`, `OPEN_TOURNAMENTS`, `OPEN_WALLET`, and standard navigation events (`BACK`, `HOME`, `CANCEL`, `CONFIRM`, `REFRESH`).

### 3. ApplicationResult & Domain Flow Execution
Each flow handler subclassing `BotFlow` receives an `InteractionContext` (and optional active `InteractionSession`) and returns an `ApplicationResult`:
```javascript
{
  ok: true,
  flow: "challenge",
  state: "select_opponent",
  session: InteractionSession,
  viewModel: DuelViewModel,
  effects: [
    { type: "SEND_DM", payload: { targetUserId: "..." } }
  ],
  metadata: { ... }
}
```
Errors return structured, platform-safe error objects (`ApplicationResult.failure(error)`) containing safe user-facing messages, developer debug messages, and HTTP-like status codes without crashing the process.

---

## Phase 5: NexPlay Home, Universal Navigation & First Production Flow

### 1. Unified Home Architecture
NexPlay Home serves as the central community and gaming hub across platforms:
```
Command / Webhook (/nexplay, /play, /start, nx:nav:home)
                        │
                        ▼
      Platform Adapter (`DiscordAdapter` / `TelegramAdapter`)
                        │
                        ▼
            `InteractionContext` (event: OPEN_HOME)
                        │
                        ▼
              `InteractionRouter`
                        │
                        ▼
                  `HomeFlow`
          (Resolves user, level, XP, streaks,
           featured games, and semantic actions)
                        │
                        ▼
                 `HomeViewModel`
         (Pure data presentation contract)
           ┌────────────┴────────────┐
           ▼                         ▼
   `DiscordFeatureRenderer`  `TelegramFeatureRenderer`
   (Embed + Select + Buttons) (MarkdownV2 + Inline Keyboard)
           │                         │
           ▼                         ▼
     Discord Client            Telegram Client
```

### 2. Universal Navigation
Canonical semantic navigation actions:
- `HOME` / `OPEN_HOME`: Opens or returns to the central NexPlay Home hub.
- `REFRESH`: Idempotently re-evaluates current user statistics, active games, and streaks.
- `BACK`: Backtracks to previous state in session-bound flows.
- `CANCEL`: Exits active workflows safely.

### 3. Legacy Feature Compatibility Bridges
For subsystems not yet migrated to V2 `BotFlow` classes (e.g. Tournaments, Wallet), `InteractionRouter` provides non-invasive compatibility bridges that return appropriate ViewModels without duplicating or rewriting working legacy services.

---

## Phase 6 + Phase 7: Discord V2 Core Flow Migration + Challenge/Duel V2 System

### 1. Core Flow Architecture
Core interaction flows have been fully migrated into the platform-agnostic application layer:
- **`PlayFlow`**: Arcade catalog presentation and game launcher supporting Chess, Checkers, and Ludo (`PlayViewModel`, `GameViewModel`).
- **`ProfileFlow`**: Server-isolated and global player progression, level, lifetime XP, win rate, and linked Base wallet presentation (`ProfileViewModel`).
- **`DailyFlow`**: 24h cooldown streak tracking and +50 XP reward claiming integrated with `ProgressionService` (`DailyViewModel`).
- **`LeaderboardFlow`**: Dual-mode server-specific and global Base network ELO rankings table presentation (`LeaderboardViewModel`).
- **`ChallengeFlow`**: Full 1v1 duel orchestrator with interactive wizard steps, direct slash challenges, and live arena generation (`DuelViewModel`).

### 2. 1v1 Duel State Machine & Lifecycle
`ChallengeFlowDefinition` governs the complete challenge lifecycle:
```
           ┌────────────┐
           │    idle    │
           └─────┬──────┘
                 │ (START / CREATE_CHALLENGE / SELECT_GAME)
                 ▼
         ┌───────────────┐
         │  select_game  │ (Choose Chess, Checkers, Ludo)
         └───────┬───────┘
                 │ (SELECT_GAME / CONFIRM)
                 ▼
       ┌───────────────────┐
       │  select_opponent  │ (Select opponent Discord tag)
       └─────────┬─────────┘
                 │ (SELECT_OPPONENT / CONFIRM)
                 ▼
           ┌───────────┐
           │  confirm  │ (Review time control & stakes)
           └─────┬─────┘
                 │ (CONFIRM_CHALLENGE)
                 ▼
           ┌───────────┐
 ┌─────────┤  pending  ├─────────┐
 │ (DECLINE) └───┬───┬───┘ (CANCEL)│
 │               │   │             │
 ▼               │   │             ▼
┌──────────┐     │   │     ┌───────────┐
│ declined │     │   │     │ cancelled │
└──────────┘     │   │     └───────────┘
                 │   │ (5-min timeout)
  (ACCEPT)       │   └─────────────┐
  ┌──────────────┘                 ▼
  ▼                          ┌───────────┐
┌──────────┐                 │  expired  │
│ accepted │                 └───────────┘
└──────────┘
```

### 3. Authoritative DB vs Ephemeral Interaction State
- **`bot_interaction_sessions`**: Ephemeral multi-step UI wizard data (`gameType`, `opponentId`, `timeControl`).
- **`battles`**: Canonical authoritative battle record in MongoDB (`id`, `challengerDiscordId`, `opponentDiscordId`, `status: PENDING|ACCEPTED|DECLINED|EXPIRED|CANCELLED`, `expiresAt`, `roomId`).
- **`game_sessions`**: Live multiplayer match document generated upon acceptance (`status: 'WAITING'`, `mode: 'BATTLE'`, `battleId`, `roomId`) for real-time WebSocket gameplay.

### 4. Security & Validation Rules
- **Self-Challenge Guard**: Rejects user attempting to challenge themselves (`ValidationError`).
- **Duplicate Protection**: Prevents duplicate active pending challenges against the same opponent (`ConflictError`).
- **Authorization Enforcement**: Only the explicitly challenged opponent can accept or decline; third-party attempts are rejected (`ForbiddenError`). Challenger cannot accept their own challenge.
- **Expiration Protection**: Battles older than 5 minutes or marked `EXPIRED` reject acceptance (`ValidationError`).
- **Terminal State Idempotency**: Already accepted, declined, or cancelled battles reject duplicate state transitions (`ConflictError`).

### 5. Safe Strangler Routing Pattern
In `backend/src/discord/bot.js`, incoming interactions (`/challenge`, `/stats`, `/leaderboards`, `/daily`, `/play`, button components) are intercepted and routed through `defaultRouter.handle(interaction)` with `DiscordFeatureRenderer` formatting, falling back gracefully to legacy handlers if any unmigrated edge case is encountered.


