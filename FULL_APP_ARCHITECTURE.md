# BASE SPORT FANTASY — FULL APP ARCHITECTURE

## 1. The Big Picture

```text
                         ┌──────────────────────────┐
                         │      BASE SPORT FANTASY  │
                         │    ONCHAIN GAMING HUB    │
                         └────────────┬─────────────┘
                                      │
             ┌────────────────────────┼────────────────────────┐
             │                        │                        │
             ▼                        ▼                        ▼
       ┌───────────┐            ┌───────────┐           ┌────────────┐
       │  PLAYERS  │            │   GAMES   │           │  PROJECTS  │
       └─────┬─────┘            └─────┬─────┘           └──────┬─────┘
             │                        │                        │
             ▼                        ▼                        ▼
        Identity                 Game Engine              GaaS Portal
        Profile                  Match Engine              Campaigns
        Wallet                   Realtime                  Tournaments
        XP / Level               Matchmaking               NFT Gating
        NFTs                     Game State                Rewards
        Achievements             Results                   Analytics
             │                        │                        │
             └────────────────────────┼────────────────────────┘
                                      ▼
                            ┌─────────────────────┐
                            │  PLATFORM SERVICES  │
                            ├─────────────────────┤
                            │ Auth                │
                            │ NFT Verification    │
                            │ Tournament Engine   │
                            │ Reward Engine       │
                            │ Notification        │
                            │ Analytics           │
                            │ Anti-Cheat          │
                            └──────────┬──────────┘
                                       ▼
                              ┌────────────────┐
                              │ BASE / ONCHAIN │
                              └────────────────┘
```

---

# 2. The Three Users of the Platform

The application has three major distinct surfaces:

1. **PLAYER APP**: "I want to play something fun, level up, and compete."
2. **PROJECT DASHBOARD**: "I want my community to have gaming utility with their NFTs."
3. **PLATFORM ADMIN**: "I need to control and monitor the entire ecosystem."

---

# 3. PLAYER APP (4 Core Tabs)

```text
┌───────────────────────────────────┐
│                                   │
│            PAGE CONTENT           │
│                                   │
├───────────────────────────────────┤
│ Home │ Games │ Compete │ Profile │
└───────────────────────────────────┘
```

### 1. HOME (`/`)
* **Player summary**: Avatar, username, level, XP progress bar.
* **Continue playing** & Active matches.
* **Live now ticker**: Real-time scores and live spectating.
* **Featured tournaments**: High-stakes cups with countdown timers.
* **Recommended games**: 1-tap quick play.
* **Daily quests**: Milestone XP tasks.
* **Trending projects / NFT Realms**: Top community hubs.

### 2. GAMES (`/game`)
* **Catalogue by category**: Featured, Quick Play, Ranked, Strategy, Board, Arcade.
* **Supported initial games**: Connect 4, Chess, Checkers, Ludo.
* **Game Page**: Banner, description, average match time, Quick Play, Ranked, Practice vs Bot, Tournaments, Leaderboard.

### 3. COMPETE (`/compete` & `/tournaments`)
* **Battles**: Direct 1v1 challenges.
* **Ranked**: Elo rating ladder.
* **Tournaments**: Single-elimination & Swiss brackets.
* **Leagues**: Seasonal round-robin tables.
* **Community & Collection Wars**: Cross-community aggregated score battles.
* **Leaderboards**: Global, game-specific, and friends rankings.

### 4. PROFILE (`/profile`)
* **Identity Hub**: Avatar, username, bio, level, XP, win rate, Elo ratings.
* **Trophy Room & Achievements**: Unlocked badges and digital trophies.
* **Wallets & Social Accounts**: Embedded social wallet, primary wallet, connected wallets, X, Farcaster.
* **Held NFTs & Game Skins**: Verified NFT inventory stamped onto Connect 4 discs & Chess pieces.
* **Claimable Rewards**: Seasonal credits, prize claims, and loot cases.

---

# 4. Matchmaking & Synchronous Engine Architecture

### Central Matchmaking Service
```text
PLAYER ──► Select Game ──► Select Mode ──► MATCHMAKING SERVICE ──► Match Created ──► GAME ROOM
```

### Decoupled Match Engine
```text
MATCH ENGINE
      │
      ├──── Connect 4 Engine
      ├──── Chess Engine
      ├──── Checkers Engine
      ├──── Ludo Engine
      └──── Arcade Engine
```

### Server-Authoritative Synchronous Protocol
```text
PLAYER A (WebSocket) ──► REALTIME GATEWAY ──► MATCH SERVER ──► GAME ENGINE ──► UPDATE STATE ──► BROADCAST ──► PLAYER B
```

* **Reconnection Handling**: Server keeps match alive during network drops with a configurable 30-45s grace period before forfeit.

---

# 5. GaaS Project Portal & NFT Verification

### Project Journey
```text
Connect Wallet ──► Create Project ──► Add Collection (Base 0x...) ──► Verify Ownership ──► Customize Arena ──► Launch Tournament in 60s
```

### NFT Verification Service
* Centralized verification for token ownership, collection balance, token IDs, or combined conditions (e.g. NFT + ERC-20).
* Reusable across tournaments, quests, skins, campaigns, and community gates.

---

# 6. On-Chain vs. Off-Chain Separation

* **OFF-CHAIN**: Match state, moves, WebSockets, matchmaking, XP counters, leaderboards, quests, analytics, notifications.
* **ON-CHAIN (Base L2)**: NFT ownership, token gating, reward escrow settlement, NFT badges, tournament trophies, on-chain claims.

---

# 7. Modular Codebase Architecture

```text
src/
├── pages/
│   ├── index.tsx          (Home Tab)
│   ├── game/              (Games Tab & Game Routes)
│   ├── tournaments/       (Compete / Tournaments)
│   ├── leaderboard.tsx    (Compete / Leaderboard)
│   ├── battle/            (1v1 Battles)
│   ├── profile.tsx        (Profile & Trophy Room)
│   ├── project/           (GaaS Project Pages / Realms)
│   ├── admin/             (Platform Admin)
│   └── api/               (Platform API Endpoints)
│
├── components/
│   ├── ui/                (Cyberpunk Design System Component Kit)
│   ├── games/             (Standardized GameEngines: Connect4, Chess, Checkers, Ludo)
│   ├── tournaments/       (Bracket Renderers & Modal Wizards)
│   └── Navbar.tsx, BottomNav.tsx, WalletConnector.tsx
│
├── providers/             (SocketProvider, Wagmi, Privy)
├── lib/                   (API clients, NFT indexer, Database helpers)
├── contracts/             (Base L2 Smart Contracts)
└── hooks/, store/, types/, utils/
```

> **The Core Rule**: *A game should be a plugin, not the platform.* Adding a new game requires only implementing `GameEngine` and registering it with the central Match Engine.
