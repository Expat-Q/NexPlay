# BASE SPORT FANTASY → ONCHAIN GAMES-AS-A-SERVICE (GaaS)

### Core Proposition
> **Give NFT projects the infrastructure to launch games, competitions, campaigns, and rewards for their communities without building gaming infrastructure themselves.**

```text
                    PLATFORM
                       │
          ┌────────────┴────────────┐
          │                         │
       PLAYERS                  PROJECTS
          │                         │
   Play games                  Create games
   Join tournaments            Create tournaments
   Earn XP                     Create campaigns
   Build reputation            NFT-gate access
   Earn rewards                Reward holders
          │                         │
          └────────────┬────────────┘
                       │
                GAME INFRASTRUCTURE
                       │
            ┌──────────┼──────────┐
            │          │          │
          Games     Matches    Rewards
            │          │          │
            └──────────┼──────────┘
                       │
                     BASE
```

---

# 1. The 6 Major Systems

### ① Identity
Who is this player?
* X / Twitter
* Farcaster
* Wallet (Embedded & Imported)
* NFT Holdings
* Profile
* Level
* XP
* Achievements
* Reputation

### ② Game Engine
What are they playing?
* Chess
* Connect 4
* Checkers
* Ludo
* Arcade Games
* Future Games

### ③ Competition Engine
What are they competing in?
* Battles (1v1)
* Ranked Matches
* Tournaments
* Leagues
* Clan Wars
* Collection vs Collection

### ④ Community / GaaS Engine
Who is hosting the experience?
* NFT Projects
* Communities
* Brands
* DAOs
* Sponsors

### ⑤ Reward Engine
What do they receive?
* XP
* Badges
* NFTs
* Tokens
* ETH / USDC
* Whitelist Spots
* Digital Trophies

### ⑥ Analytics
What happened?
* Players
* Matches
* Retention
* Tournament Participation
* NFT Holder Activity
* Rewards
* Revenue

---

# 2. The Complete Player Journey

```text
LANDING PAGE
      ↓
SOCIAL LOGIN / WALLET
      ↓
CREATE PROFILE
      ↓
DISCOVER GAMES
      ↓
PLAY FIRST GAME
      ↓
EARN XP
      ↓
LEVEL UP
      ↓
DISCOVER COMMUNITIES
      ↓
CONNECT NFT
      ↓
JOIN NFT-GATED EVENT
      ↓
PLAY TOURNAMENT
      ↓
WIN
      ↓
REWARD
      ↓
SHARE RESULT
      ↓
RETURN
```

> **Key Rule**: NFT ownership is NOT required to play casually. A casual gamer enters first; NFT ownership becomes an additional layer of utility and access.

---

# 3. The Project Journey (B2B SaaS)

1. **Create Project**: Connect wallet.
2. **Verify Collection**: Chain (`Base`) + Contract (`0x...`).
3. **Verify Ownership**: Platform confirms administrator control.
4. **Customize Community**: Logo, Banner, Colors, Description, X, Farcaster, Discord.
5. **Select Games**: Choose enabled games (Chess, Connect 4, Ludo, Arcade).
6. **Create Campaign**: (e.g. *Genesis Community Cup*, 32 Players, Chess, NFT Holders Only, Prize: 0.1 ETH).
7. **Publish**: Project receives their custom portal: `yourapp.com/project/projectname`.

---

# 4. The Home Page UI Flow

Answers: **"What can I do right now?"**

```text
GOOD MORNING, PLAYER 👋

Level 24
██████████░░ 2,420 XP

🔥 LIVE NOW
[ Project Cup ] — 24/32 players — Chess — [JOIN]

───────────────────────────────
🎮 PLAY
Chess     Connect 4     Ludo     Arcade

───────────────────────────────
🏆 TOURNAMENTS
View all →

───────────────────────────────
🔥 TRENDING COMMUNITIES
Project A     Project B     Project C
```

---

# 5. The Game Arcade Lobby

* **Quick Play**: Chess, Connect 4, Checkers, Ludo, Arcade
* **Competitive**: Ranked, Battles, Tournaments
* **Practice**: Play vs Bot (AI)

---

# 6. Game Architecture & Standardization

Every game implements a standard contract:

```typescript
interface GameEngine {
  createMatch(): MatchState;
  validateAction(action: Action, state: MatchState): boolean;
  applyAction(action: Action, state: MatchState): MatchState;
  getState(): MatchState;
  getResult(): MatchResult;
  isFinished(): boolean;
}
```

---

# 7. The Synchronous Real-Time System

```text
Player A                    Player B
   │                           │
   └──► Matchmaking Queue ◄────┘
               │
          Match Created
               │
           Countdown
               │
             LIVE
               │
   Player A (Action) ──► WebSocket ──► Match Server ──► Game Engine (Validate & State Update)
                                                               │
   Player B ◄──────── Broadcast New State ◄────────────────────┘
```

> **Server-Authoritative**: Never trust client-side calculations for scores, winner determination, timers, or moves.

---

# 8. Match State & Lifecycle

* **Match Fields**: `id`, `gameId`, `playerA`, `playerB`, `status`, `state`, `turn`, `startedAt`, `lastActivity`, `winner`, `result`, `version`.
* **Match Statuses**: `CREATED` → `WAITING` → `READY` → `COUNTDOWN` → `LIVE` → `PAUSED` → `COMPLETED` (`FORFEITED`, `DISPUTED`, `CANCELLED`).

---

# 9. Disconnect Handling & Grace Period

* Keep match alive upon mobile disconnect.
* Display **"Reconnecting... (30s grace period)"**.
* If player reconnects within grace window: re-authenticate, fetch latest state snapshot, and resume.
* If timer expires: match forfeited.

---

# 10. Games Roadmap

* **Tier 1 (Multiplayer Core)**: Tic-Tac-Toe, Connect 4, Checkers.
* **Tier 2 (Strategic Depth)**: Chess, Ludo (2–4 players, RNG).
* **Tier 3 (Fast-Paced Arcade)**: Reaction, Dodge, Tap Challenge, Memory, Endless Runner (10–60s matches).
* **Tier 4 (Physics-Based)**: Snooker, Billiards (Later phase).

---

# 11. Level & Rating System

* **Global Player Level**: Platform-wide XP progression (e.g. Level 28, 3,420 XP).
* **Game-Specific Rating**: Independent Elo ratings per game (e.g. Chess: 1420, Ludo: 1210, Arcade: 870).

---

# 12. XP Economy & Anti-Farming

* **Sources**: Playing, winning, tournament entries, daily challenges, quests, clan wars.
* **Anti-Farming**: Full XP for first 5 casual games/day; diminishing XP curve thereafter to prevent bot farming.

---

# 13. Progression Tiers

* Level 1–9: `Rookie`
* Level 10–19: `Amateur`
* Level 20–29: `Competitor`
* Level 30–49: `Pro`
* Level 50–74: `Elite`
* Level 75–99: `Master`
* Level 100+: `Legend`

---

# 14. Competition Engine

* **Battles**: Direct 1v1 challenges.
* **Ranked**: Matchmaking based on Elo rating.
* **Tournaments**: Bracket-based knockouts.
* **Leagues**: Points-based seasonal tables.
* **Clan Wars**: Community vs Community point aggregation.
* **Collection Wars**: NFT collection vs NFT collection.

---

# 15. Tournament System & Formats

* **Formats**: Single Elimination, Double Elimination, Round Robin, Swiss, Leaderboard Survival.
* **Configurable Fields**: Game, format, player cap, start time, registration deadline, NFT requirement, prize pool.

---

# 16. Tournament Lifecycle

```text
DRAFT → PUBLISHED → REGISTRATION → FULL → LOCKED → STARTING → LIVE → COMPLETED → REWARDS → ARCHIVED
```

---

# 17. Tournament Bracket Progression

* Binary tree bracket resolver (8, 16, 32, 64 players).
* Decoupled from game type: Tournament Engine listens to match result event `(Winner = PlayerA)` and auto-advances the bracket.

---

# 18. NFT Verification Service

* Verify token balance via RPC/Indexer:
  * `Collection == X`
  * `Balance >= 1`
  * `Specific Token ID / Trait`
  * `Collection A + ERC-20 B`

---

# 19. NFT Identity & Customization

* Avatar & Profile Frame.
* In-Game Discs (Connect 4) & Pieces (Chess/Checkers).
* Custom Board Themes.
* Tournament Access Badge.

---

# 20. Community System & Pages

* Dedicated URL per project (`/project/[slug]`).
* Displays banner, live players, active cups, community leaderboard, and Discord/X links.

---

# 21. Clan Wars

* Cross-community competitions (e.g. Project A vs Project B).
* Every holder's match victory adds to the community point pool.

---

# 22. Campaign & Quest Engine

* Projects deploy structured campaigns: Tournaments, Quests, Daily Challenges, Seasonal Events.
* Example Quest: *Play 3 matches + Win 1 + Reach Level 5 → 500 XP + NFT Badge*.

---

# 23. Reward Engine

* Generic reward dispatcher:
  * XP
  * NFTs / Soulbound Badges
  * ERC-20 / ETH / USDC
  * Whitelist Allocations

---

# 24. On-Chain vs. Off-Chain Separation

* **OFF-CHAIN**: Game state, moves, WebSockets, matchmaking, XP counters, leaderboards, quests, analytics.
* **ON-CHAIN (Base L2)**: NFT ownership verification, token gating, reward payouts, trophy NFT mints, on-chain claims.

---

# 25. Project Admin Dashboard

* View holder stats: Verified holders, active players, matches played, tournament entries, rewards distributed, 7-day retention.
* Action buttons: `Create Campaign`, `Create Tournament`, `Configure Skins`.

---

# 26. Social & Sharing Layer

* Rich share cards generated for Twitter/X, Farcaster frames, and Telegram:
  * *"🏆 I just won Round 2 of the Project X Community Cup!"*

---

# 27. Security & Anti-Cheat

* Server-authoritative move validation.
* Rate limiting and sequence-numbered actions.
* Anomaly detection (impossible reaction times, farming loops).
* Role-based access control (`SUPER_ADMIN`, `PLATFORM_ADMIN`, `PROJECT_ADMIN`, `MODERATOR`).

---

# 28. Phased Development Roadmap

1. **Phase 0**: Product Foundation & Technical Specs.
2. **Phase 1**: Auth, Profiles, Basic Database & Admin.
3. **Phase 2**: Real-Time Socket Engine (Connect 4 & Tic-Tac-Toe).
4. **Phase 3**: Unified GameEngine (Checkers, Chess, Ludo).
5. **Phase 4**: Player Progression (XP, Levels, Badges).
6. **Phase 5**: Competition (Ranked, Tournaments, Brackets).
7. **Phase 6**: NFT Layer (Verification, Gated Rooms, Custom Skins).
8. **Phase 7**: GaaS Project Portal (Self-Serve Tournament Builder).
9. **Phase 8**: Campaign & Quest Engine.
10. **Phase 9**: On-Chain Rewards & Escrow Settlement.
11. **Phase 10**: Analytics & Monetization.
12. **Phase 11**: Scale & Mobile Optimization.

---

# 29. The MVP Milestone

* **Players**: Social Login + Wallet + Profile + XP/Level + 2–3 Games (Connect 4, Chess) + Real-time 1v1 + Leaderboard.
* **NFT**: Balance check + Gated tournament entry + NFT Avatar/Skin.
* **Projects**: Project page + Tournament creation + Prize setting.
* **Admin**: Project, tournament, user, and reward management.

---

# 30. Core Architecture Summary

```text
                   GaaS PLATFORM
                        │
        ┌───────────────┼────────────────┐
        │               │                │
     PLAYERS         PROJECTS         GAMES
        │               │                │
      LEVELS        CAMPAIGNS         MATCHES
      RANKS         TOURNAMENTS       ENGINE
      XP            NFT GATES         REALTIME
      BADGES        REWARDS           ENGINE
        │               │                │
        └───────────────┼────────────────┘
                        │
                 BASE BLOCKCHAIN
```

> **The games are the hook. The competition is the retention. NFTs are the community/utility layer. The project dashboard is the customer product. The infrastructure is the business.**
