# 🏛️ Base Sport Fantasy (BSF) - Comprehensive Game Architecture Design

> **Production Architectural Specification**  
> Platform: Base Network (Base Sepolia Chain `84532` / Base Mainnet `8453`)  
> Tech Stack: Next.js 14, React 18, Node.js Express, Socket.IO, MongoDB, Wagmi/Viem, Privy.

---

## 1. 🌐 System Topology Overview

The platform operates as a hybrid Web2/Web3 real-time multiplayer gaming system. High-frequency interactions (matchmaking, piece moves, chat, timers, and game logic) run through a low-latency authoritative Node.js/Socket.io backend, while player identity, NFT boards, and tournament escrow payouts settle on Base.

```mermaid
graph TB
    subgraph Client Layer ["📱 Client Layer (Mobile & Web)"]
        UI["Next.js 14 Frontend<br/>(React, Tailwind, Framer Motion)"]
        Privy["Privy Auth & Smart Wallets"]
        AudioHaptics["Sound & Haptics Engine<br/>(Web Audio API + Assets)"]
        SpriteRenderer["3D Sprite Renderers<br/>(Chess, Checkers, Ludo)"]
    end

    subgraph Gateway Layer ["⚡ Real-Time Gateway & API Layer"]
        HTTP["REST API Server<br/>(Express / Port 8080)"]
        SocketGateway["Authoritative Socket.io Gateway<br/>(Lobbies, Rooms, State Sync)"]
        Matchmaker["Matchmaking Queue Engine<br/>(Live 1v1, Rating-Based Pairs)"]
    end

    subgraph Core Engine Layer ["♟️ Authoritative Game Logic Engine"]
        ChessEngine["Authoritative Chess Engine<br/>(FIDE Rules, FEN Validator)"]
        CheckersEngine["Authoritative Checkers Engine<br/>(American/English Draughts)"]
        LudoEngine["Authoritative Ludo Engine<br/>(4-Token Race, Anti-Cheat Dice)"]
        EloEngine["Glicko/Elo Rating Calculator<br/>(K-Factor = 32)"]
    end

    subgraph Persistence Layer ["💾 Database & Storage Layer"]
        Mongo["MongoDB Cluster<br/>(Users, Matches, Tournaments, Quests)"]
        CronSched["Cron Automation Engine<br/>(Daily Reset, Leaderboard Sync)"]
    end

    subgraph Web3 Layer ["⛓️ Base Blockchain Layer"]
        BaseChain["Base Network (Chain ID: 84532)"]
        Escrow["Tournament Escrow Smart Contract"]
        NFTRental["NFT Board Skins & Collectibles"]
    end

    UI <-->|"WebSocket (Low Latency)"| SocketGateway
    UI <-->|"HTTPS JSON API"| HTTP
    UI <-->|"EIP-1193 / RPC"| Privy
    Privy <--> BaseChain

    SocketGateway <--> Matchmaker
    SocketGateway <--> ChessEngine
    SocketGateway <--> CheckersEngine
    SocketGateway <--> LudoEngine
    SocketGateway <--> Mongo

    HTTP <--> EloEngine
    HTTP <--> Mongo
    CronSched <--> Mongo
    CronSched <--> Escrow
```

---

## 2. 📱 Frontend Architecture

The frontend is built on **Next.js 14 (Pages Router)** optimized for Telegram/Farcaster mini-app viewports and full desktop landscape viewports.

### 2.1 Component Hierarchy
```
src/
├── components/
│   ├── BottomNav.tsx                # Persistent mobile navigation with 3D cartoon icons
│   ├── GameModeModal.tsx            # Solo Bot / Live 1v1 / Invite Friend selector
│   ├── game/
│   │   ├── LandscapeChessBoard.tsx  # react-chessboard with 3D piece sprite renderer
│   │   ├── LandscapeCheckersBoard.tsx# Custom 8x8 checkers matrix with 3D piece & king sprites
│   │   ├── LandscapeLudoBoard.tsx   # Custom 15x15 Ludo board with 3D pawns & yard sockets
│   │   ├── InGameTopBar.tsx         # Room code, ping, sound toggle, chat, voice, settings
│   │   ├── InGamePlayerHUD.tsx      # Player 1 & 2 cards, clocks, active turn indicator, 3D VS
│   │   ├── InGameRightControls.tsx  # Move notation log, 3D dice rolling, draw & resign CTAs
│   │   ├── InGameChatDrawer.tsx     # Real-time encrypted text chat drawer
│   │   └── EmotesTray.tsx           # Floating reaction stickers & quick emojis
├── pages/
│   ├── index.tsx                    # Command Center (Level progress, Quests, Arcade Grid)
│   ├── game/
│   │   ├── index.tsx                # Arcade selection with game cards & filters
│   │   ├── [id].tsx                 # Pre-lobby game details, rules & leaderboard stats
│   │   ├── [id]/matchmaking.tsx     # Animated radar search, match found & 3D VS matchup
│   │   ├── [id]/play.tsx            # Core game viewport with real-time socket controller
│   │   └── [id]/result.tsx          # Victory / Defeat screen with 3D splash art & XP delta
│   ├── battle/                      # Instant 1v1 matchmaking & wager matches
│   ├── tournaments/                 # Sponsored tournament brackets & prize pools
│   └── profile/                     # Player stats, achievement badges & NFT inventory
└── utils/
    ├── sound.ts                     # Dual procedural Web Audio API + static asset SFX engine
    └── api.ts                       # Typed REST API client for backend communication
```

### 2.2 Asset & Visual Pipeline
- **3D Sprites**: Standalone PNGs with alpha channel located in `public/assets/`:
  - `pieces/chess/` (`wK`, `wQ`, `wR`, `wB`, `wN`, `wP`, `bK`, `bQ`, `bR`, `bB`, `bN`, `bP`)
  - `pieces/checkers/` (`light`, `light_king`, `dark`, `dark_king`)
  - `pieces/ludo/` (`token_blue`, `token_red`, `token_green`, `token_yellow`, `dice_1`..`dice_6`)
  - `cartoon_ui/` (6 color themes: `blue`, `green`, `yellow`, `red`, `pink`, `purple`)
  - `splash/` (`victory.png`, `defeat.png`, `vs.png`)
  - `boards/` (`chess_wood.png`, `ludo_board.png`)

---

## 3. ⚡ Real-Time Socket.IO Networking Architecture

```mermaid
sequenceDiagram
    autonumber
    actor P1 as Player 1 (White / Blue)
    participant GW as Socket.IO Gateway
    participant Engine as Authoritative Game Engine
    actor P2 as Player 2 (Black / Red)

    Note over P1, P2: 1. Matchmaking & Room Handshake
    P1->>GW: find_match { gameType: 'chess', userId, rating }
    P2->>GW: find_match { gameType: 'chess', userId, rating }
    GW->>P1: match_found { roomId, opponent: P2 }
    GW->>P2: match_found { roomId, opponent: P1 }
    P1->>GW: join_game { roomId, userId }
    P2->>GW: join_game { roomId, userId }
    GW-->>P1: game_started { fen, turn: 'w', timers: { w: 300, b: 300 } }
    GW-->>P2: game_started { fen, turn: 'w', timers: { w: 300, b: 300 } }

    Note over P1, P2: 2. Authoritative Move Validation
    P1->>GW: make_move { from: 'e2', to: 'e4' }
    GW->>Engine: validateMove('e2', 'e4', currentFen)
    alt Legal Move
        Engine-->>GW: Move OK (New FEN, Clock Switch)
        GW->>P1: move_success { fen, move, turn: 'b' }
        GW->>P2: opponent_moved { move, fen, turn: 'b' }
    else Illegal Move
        Engine-->>GW: Move Rejected
        GW->>P1: move_error { error: 'Illegal Move' }
    end

    Note over P1, P2: 3. Game Over & Elo Settlement
    P1->>GW: make_move { from: 'd1', to: 'h5' } (Checkmate)
    GW->>Engine: isCheckmate(newFen)
    Engine-->>GW: TRUE (Winner: P1)
    GW->>P1: game_over { result: 'win', winner: P1, eloDelta: +25, xp: +150 }
    GW->>P2: game_over { result: 'loss', winner: P1, eloDelta: -25, xp: +50 }
    GW->>Mongo: Persist match record & Update Elo/XP
```

### 3.1 Socket Events Protocol

| Event Name | Direction | Payload | Description |
|---|---|---|---|
| `find_match` | Client ➔ Server | `{ gameType, userId, rating }` | Enqueue player in matchmaking pool |
| `cancel_matchmaking` | Client ➔ Server | `{ userId }` | Remove player from queue |
| `match_found` | Server ➔ Client | `{ roomId, opponent, countdown }` | Pair confirmed; starts 5s ready countdown |
| `join_game` | Client ➔ Server | `{ roomId, userId, username }` | Join the active multiplayer game room |
| `make_move` | Client ➔ Server | `{ from, to, piece, promotion }` | Submit piece move for server validation |
| `opponent_moved` | Server ➔ Client | `{ move, fen, activeTurn, time }` | Broadcast validated move to opponent |
| `ludo_roll_dice` | Client ➔ Server | `{ roomId, userId }` | Request authoritative random dice roll |
| `ludo_dice_rolled`| Server ➔ Client | `{ roll, validTokens, autoPass }` | Authoritative dice result (1–6) |
| `send_chat` | Client ➔ Server | `{ roomId, message, sender }` | In-game text message broadcast |
| `send_emote` | Client ➔ Server | `{ roomId, emoteId, sender }` | In-game emoji/reaction broadcast |
| `game_over` | Server ➔ Client | `{ result, winner, reason, stats }` | Authoritative match conclusion |

---

## 4. 🧠 Authoritative Game Engines

To prevent client-side tampering, modified clients, or speed-hacking, **all core rules run authoritatively on the backend**:

### 4.1 FIDE Chess Engine
- Powered by a headless server-side `chess.js` instance per room.
- Validates standard moves, castling (kingside/queenside), en passant, pawn promotion, and absolute pins.
- Detects Check, Checkmate, Stalemate, Insufficient Material, and the 50-move rule.

### 4.2 Checkers Engine (`backend/src/rules/checkersEngine.js`)
- 8×8 American/English Draughts rule implementation.
- Mandatory diagonal moves on dark squares only.
- Multi-jump chain capture locking (player must complete all jumps before turn passes).
- King crowning upon reaching the opposite baseline row.
- Elimination win condition and 0-legal-moves trap win condition.

### 4.3 Ludo Engine (`backend/src/rules/ludoEngine.js`)
- 4-player / 2-player 57-tile track with colored home stretches.
- Cryptographically secure server-side random dice generation (`crypto.randomInt(1, 7)`).
- Requires roll of `6` to launch from the Yard.
- Safe zone tiles (tiles 9, 14, 27, 40) where opponent capture is prohibited.
- Anti-infinite-turn rule: 3 consecutive sixes automatically forfeits the turn.
- Auto-pass: If a rolled number has 0 legal moves, turn automatically advances to opponent without stalling.

---

## 5. 💾 Database Schema (MongoDB)

```mermaid
erDiagram
    USERS ||--o{ MATCHES : participates
    USERS ||--o{ TOURNAMENT_ENTRIES : joins
    TOURNAMENTS ||--o{ MATCHES : contains

    USERS {
        string _id PK
        string privyId UK
        string walletAddress UK
        string username
        number eloRating
        number level
        number xp
        number winStreak
        object stats
        date lastLogin
    }

    MATCHES {
        string _id PK
        string gameType
        string roomId UK
        string playerWhite FK
        string playerBlack FK
        string winner FK
        string endReason
        number movesCount
        array moveHistory
        number playerWhiteEloDelta
        number playerBlackEloDelta
        date createdAt
    }

    TOURNAMENTS {
        string _id PK
        string name
        string gameType
        string prizePool
        string status
        array participants
        object bracket
        date startTime
    }
```

---

## 6. ⛓️ Web3 & Smart Contract Integration

| Layer | Component | Implementation |
|---|---|---|
| **Authentication** | Embedded / External Wallet | Privy SDK (Social login, Email, Coinbase Wallet, MetaMask, Rainbow) |
| **Network** | Base Sepolia Testnet | Chain ID: `84532`, RPC: `https://sepolia.base.org` |
| **Contract Interaction** | Viem / Wagmi v2 | Native typed hooks for tournament entry and escrow claims |
| **Escrow** | Non-Custodial Escrow | Prize pool locked in escrow contract until server oracle validates final bracket winner |
| **NFT Collectibles** | Custom Game Skins | Verifies player NFT holdings to unlock custom board textures & piece skins |

---

## 7. 🛡️ Security, Anti-Cheat & Reliability

1. **Authoritative State Enforcement**: Client only sends player *intent* (`from`, `to`). Server evaluates legality against the official state tree before updating clients.
2. **Server-Side Clocks**: Time counting runs on backend timestamps (`Date.now()`); client visual timer is purely an interpolation display.
3. **Reconnection & State Recovery**: Disconnected players have a 60-second grace window to reconnect (`join_game` with identical `userId`) and resume the game from the current FEN/board state without forfeiting.
4. **Rate Limiting & Anti-Spam**: WebSocket gateway enforces throttling on rapid move submissions and chat spam.
