# NEXPLAY VERIFIED ARENA — FINAL IMPLEMENTATION PLAN & TECHNICAL BLUEPRINT

**Document Version:** 1.0.0 (Final Approved Architecture)  
**Target Milestone:** OKX X Layer Build X-Series: TapeOut Accelerate Hackathon  
**Target Submission Deadline:** December 7, 2026 at 23:59 UTC  
**Primary Networks:** OKX X Layer (zkEVM L2) & TapeOut Protocol (DeWEB & Logic Circuits)  
**Protected Network:** Base L2 (Ethereum Rollup — Zero Regression Baseline)  
**Architectural Stance:** Additive Multi-Chain Expansion with Complete Production Isolation  

---

## TABLE OF CONTENTS
1. [Executive Summary](#1-executive-summary)
2. [Final Approved Product Direction](#2-final-approved-product-direction)
3. [Decision Register](#3-decision-register)
4. [Existing NexPlay Architecture Audit](#4-existing-nexplay-architecture-audit)
5. [Final Target Architecture](#5-final-target-architecture)
6. [TapeOut Integration](#6-tapeout-integration)
7. [OKX X Layer Integration](#7-okx-x-layer-integration)
8. [Gameplay Architecture](#8-gameplay-architecture)
9. [Multiplayer Infrastructure](#9-multiplayer-infrastructure)
10. [Circuit Referee & Match Verification](#10-circuit-referee--match-verification)
11. [Tournament System](#11-tournament-system)
12. [Smart Contract Architecture](#12-smart-contract-architecture)
13. [Genesis Relics & NFT System](#13-genesis-relics--nft-system)
14. [Business & Revenue Model](#14-business--revenue-model)
15. [Payment & Economic Architecture](#15-payment--economic-architecture)
16. [User Experience & Screen Workflows](#16-user-experience--screen-workflows)
17. [Database & API Architecture](#17-database--api-architecture)
18. [Security & Trust Model](#18-security--trust-model)
19. [Migration & Backward Compatibility](#19-migration--backward-compatibility)
20. [Implementation Roadmap](#20-implementation-roadmap)
21. [Hackathon MVP Scope](#21-hackathon-mvp-scope)
22. [Testing & Acceptance Criteria](#22-testing--acceptance-criteria)
23. [Deployment & Operations](#23-deployment--operations)
24. [Cost & Resource Requirements](#24-cost--resource-requirements)
25. [Analytics & Success Metrics](#25-analytics--success-metrics)
26. [Risk Register](#26-risk-register)
27. [Outstanding Decisions & Gap Analysis](#27-outstanding-decisions--gap-analysis)
28. [Final Technical Recommendations](#28-final-technical-recommendations)

---

# 1. EXECUTIVE SUMMARY

**NexPlay Verified Arena** is an autonomous, tamper-proof Web3 competitive board game esports platform deployed on **OKX X Layer** and delivered via **TapeOut DeWEB**. It transforms casual and competitive Chess, Checkers, and 4-Player Ludo into mathematically verified, self-governing esports where:

1. **Frontends are Un-Phishable (DeWEB):** Web assets reside in an on-chain TapeOut Circuit Container verified byte-for-byte by SHA-256 hashes, eliminating DNS hijacking and phishing vectors.
2. **Referees are Un-Bribable (Circuits):** Tournament progression, anti-win-trading thresholds, and match certificates are certified deterministically by TapeOut digital logic circuits.
3. **Payouts are Non-Custodial & Instant (X Layer):** Prize pools escrowed in USDT or OKB are settled in zkEVM directly to winner wallets within 3 seconds of a verified victory, deducting a **2.5% protocol take-rate**.
4. **Economics are 100% Halal-Compliant (*Ju'ala*):** Peer-to-peer wagering is permanently disabled. Prize pools are funded by third-party sponsors and ecosystem grants; competitive players pay nominal administrative anti-bot fees ($0.50, free for Relic holders) rather than staking their capital against one another.
5. **Base Production is 100% Protected:** The active Base deployment (contracts, MongoDB records, WebSockets) remains the primary live system. X Layer runs as an isolated, additive extension.

---

# 2. FINAL APPROVED PRODUCT DIRECTION

### The 4 Core Pillars
* **Pillar 1 — NexPlay DeWEB Arena:** A dedicated, lightweight, static Single-Page Application (`client-xlayer`) packaged into an on-chain TapeOut circuit container and accessed via `.tape` or verified web gateways.
* **Pillar 2 — Verifiable Tournament Matrix:** Non-custodial single-elimination brackets and 7-Day Leaderboard Sprints powered by `TournamentPrizeEscrow.sol` deployed natively on OKX X Layer (Chain IDs `195`/`196`).
* **Pillar 3 — The Circuit Referee:** A universal, multi-game verification circuit on X Layer that certifies match completion certificates across **Chess, Checkers, and Ludo**, enforcing anti-collusion move minimums before advancing brackets or unlocking escrow payouts.
* **Pillar 4 — Proof-of-Checkmate Genesis Relics:** A strictly capped (10,000 max supply) collection of 100% on-chain vector SVG trophies minted on X Layer for **$0.50** (in OKB) upon receiving a circuit-certified tournament victory voucher, granting lifetime free entry to 7-Day Sprints.

---

# 3. DECISION REGISTER

| Decision ID | Item | Final Position | Context / Justification | Implementation Impact | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **DEC-001** | Base Migration vs. Expansion | **Multi-Chain Expansion** | Base has live traction, squad NFTs, and active users. A full migration would destroy existing progress. | Base contracts stay untouched; X Layer added in parallel (`chains[195/196]`). | **APPROVED** |
| **DEC-002** | Islamic Compliance (Wagering) | **Zero P2P Wagering (Ju'ala)** | Gambling (*Maysir/Qimar*) violates the founder's religious convictions. | `WAGERS_ENABLED` permanently false; all prizes third-party sponsored. | **APPROVED** |
| **DEC-003** | Tournament Platform Fee | **2.5% Protocol Take-Rate** | Standard esports rate; ensures sustainable revenue without deterring community organizers. | Added to `TournamentPrizeEscrow.settleTournament()`. | **APPROVED** |
| **DEC-004** | 7-Day Sprint Entry Fee | **$0.50 Admin Fee (Free for Relics)** | Filters out bot farms while remaining 100% Halal; gives continuous utility to Genesis Relic holders. | Added to sprint registration endpoint & contract check. | **APPROVED** |
| **DEC-005** | Genesis Relic Mint Fee | **$0.50 (in OKB) + 3% Royalties** | Accessible micro-transaction; creates instant collection demand; funds future community prize pools. | Configured in `NexPlayGenesisRelic.sol`. | **APPROVED** |
| **DEC-006** | Game Scope for Hackathon | **All 3 Games (Chess, Checkers, Ludo)** | Delivers maximum breadth and competitive differentiation for hackathon judges. | Universal Match Certificate standard implemented in Circuit Referee. | **APPROVED** |
| **DEC-007** | DeWEB Migration Scope | **Full-Platform Static Deployment (100% of Pages)** | Every single visual route (Home, Game Arenas, Tournaments, Studio, GaaS Hub, Profile, Customization, Leaderboards, etc.) is exported statically to DeWEB. Zero pages are omitted. | Full Next.js static build (`out/`) packaged via TapeOut toolchain (`HashPort`). Authoritative Node.js/Socket.IO backend operates as external service via WSS/HTTPS. | **APPROVED** |
| **DEC-008** | Robinhood Chain Stance | **Post-Hackathon Expansion Target** | Robinhood Chain is pre-configured in code (Chains `4663/46630`), but hackathon submission targets X Layer. | Preserved in `blockchain.config.js` for Phase 6. | **APPROVED** |
| **DEC-009** | AI Bot Verification (Idea 6) | **REJECTED (Cut from MVP)** | Circuit-based neural inference is technically high-risk and takes 20+ days. | Omitted from hackathon roadmap entirely. | **REJECTED** |
| **DEC-010** | TapeCode Game Forge (Idea 4) | **Roadmap Phase 5 (Post-Hackathon)** | Building a full no-code dApp compiler in 3 weeks invites scope creep. | Positioned as commercial scaling slide in pitch deck. | **APPROVED** |

---

# 4. EXISTING NEXPLAY ARCHITECTURE AUDIT

### 4.1 Component Inventory & Coupling

```mermaid
graph TD
    subgraph ClientLayer["Frontend (Next.js 14 / Pages Router)"]
        UI["React 18 / Tailwind CSS / Framer Motion"]
        W3["Privy Auth + Wagmi 1.4 + Viem 1.0"]
        Boards["LandscapeChessBoard / Checkers / Ludo"]
        HUD["Tournaments / Wallet / Customization / Profile"]
    end

    subgraph GatewayLayer["Real-Time Gateway (Node.js / Express 4.18)"]
        Socket["Socket.IO 4.8 (gameGateway.js / tournamentGateway.js)"]
        RoomMgr["roomManager.js (Active Game Rooms & Clocks)"]
        AuthMid["auth.middleware.js (JWT & EIP-191 Auth)"]
    end

    subgraph ServiceLayer["Application Services"]
        TournSvc["TournamentService.js (Brackets & State)"]
        BlockSvc["BlockchainService.js (Ethers v6 / Multi-Chain RPCs)"]
        ProgSvc["ProgressionService.js (XP, Streaks, Levels)"]
    end

    subgraph EngineLayer["Authoritative Game Engines"]
        ChessEng["chess.js 1.4 (FEN, PGN, Move Legality)"]
        CheckEng["checkersEngine.js (Matrix, Multi-Jump Chains)"]
        LudoEng["ludoEngine.js (4-Token Coordinates, Knockouts)"]
    end

    subgraph StateLayer["Persistence & Infrastructure"]
        Mongo[(MongoDB 7.0 / Mongoose)]
        Redis[(Redis / Socket.io Redis Adapter)]
    end

    subgraph ChainLayer["Live Contracts (Base Sepolia 84532)"]
        EscrowBase["TournamentPrizeEscrow.sol (0x4A59...)"]
        SquadNFT["SquadNFT (0x109a...)"]
    end

    UI --> W3
    UI --> Boards
    Boards --> Socket
    HUD --> Socket
    Socket --> RoomMgr
    Socket --> AuthMid
    Socket --> ChessEng
    Socket --> CheckEng
    Socket --> LudoEng
    Socket --> TournSvc
    TournSvc --> BlockSvc
    TournSvc --> Mongo
    BlockSvc --> EscrowBase
    RoomMgr --> Redis
```

### 4.2 Critical Architectural Realities
1. **Next.js SSR vs. DeWEB:** The webapp relies on Next.js Pages router with dynamic server routes (`src/pages/api/*`). This cannot be packaged as a monolith into DeWEB.
2. **Authoritative Server Engine:** Game moves are never trusted from the client. `gameGateway.js` evaluates every move against server-side `chess.js`, `checkersEngine.js`, and `ludoEngine.js`. Moves run over WebSockets with 0ms optimistic client rendering.
3. **Multi-Chain Pre-Wiring:** `backend/src/config/blockchain.config.js` is already configured to route requests by `chainId`. Adding X Layer (`195` / `196`) requires zero structural changes to the blockchain service.

---

# 5. FINAL TARGET ARCHITECTURE

```mermaid
graph TB
    subgraph DeWebDelivery["Pillar 1: Delivery Layer (TapeOut DeWEB on X Layer)"]
        DeWebNode["DeWEB Storage Node / .tape Gateway"]
        HashPort["HashPort SHA-256 Verified Container"]
        TapeKit["TapeKit Client-Side Hash Validator"]
        StaticClient["NexPlay Verified Arena Client (client-xlayer)"]
        DeWebNode --> HashPort --> TapeKit --> StaticClient
    end

    subgraph RealTimePlane["Real-Time Performance Plane (Off-Chain / Sub-50ms)"]
        GW["Authoritative WebSocket Gateway (gameGateway.js)"]
        Engines["Chess / Checkers / Ludo Engines"]
        CertGen["Match Certificate Generator"]
        StaticClient --"WSS (Moves & Clocks)"--> GW
        GW <--> Engines
        Engines --> CertGen
    end

    subgraph TapeOutVerification["Pillar 3: Arbitrator Plane (TapeOut Digital Circuits)"]
        CertGen --"Match Certificate"--> CircuitRef["TapeOut Circuit Referee (Netlist)"]
        CircuitRef --"1. Anti-Collusion Check"--> CircuitRef
        CircuitRef --"2. Participant Verification"--> CircuitRef
        CircuitRef --"3. Bracket State Transition"--> CircuitRef
        CircuitRef --> ProofOut["Signed Verification Proof"]
    end

    subgraph XLayerSettlement["Pillar 2 & 4: Settlement Plane (OKX X Layer zkEVM)"]
        ProofOut --> VerifierContract["CircuitRefereeVerifier.sol"]
        VerifierContract --> EscrowXLayer["TournamentPrizeEscrow.sol (Pillar 2)"]
        VerifierContract --> RelicXLayer["NexPlayGenesisRelic.sol (Pillar 4)"]
        EscrowXLayer --"2.5% Fee"--> Treasury["NexPlay Protocol Treasury"]
        EscrowXLayer --"97.5% Prize"--> WinnerWallet["Winner Wallet (USDT / OKB)"]
        RelicXLayer --"1-of-1 SVG"--> WinnerWallet
    end

    subgraph BaseProtected["Protected Base Production (UNTOUCHED)"]
        BaseWeb["nexplaygame.xyz (Standard Web2/Base)"]
        BaseEscrow["TournamentPrizeEscrow (0x4A59... on Base)"]
        BaseWeb --> GW
        GW --> BaseEscrow
    end
```

---

# 6. TAPEOUT INTEGRATION

### 6.1 Confirmed Capabilities & Operational Reality
* **DeWEB:** Stores immutable web bundles across decentralized nodes. Addresses are mapped via `.tape` domains or HTTP gateways. Every byte is verified via cryptographic hashes before execution.
* **HashPort:** Developer CLI tool used to hash, chunk, and package static web assets into on-chain Circuit Containers.
* **TapeKit:** Browser-level toolkit (Chrome extension / JavaScript resolver) that reads DeWEB containers directly from nodes and enforces zero-tamper hash verification.
* **Logic Circuits:** Deterministic digital logic gate netlists (NAND, NOR, LATCH, arithmetic adders). Best suited for state machine verification, mathematical thresholds, and hash comparison—**not** continuous 60 FPS physics.

### 6.2 Full-Platform DeWEB Packaging Scope (Zero Pages Left Out)

Every single visual interface, dashboard, and route across the entire NexPlay platform is exported statically and packaged into the DeWEB container. **No pages or features are omitted.**

The DeWEB container includes 100% of the following routes:
1. **Home & Landing (`/`):** Hero banner, live active matches, daily active player stats, game mode selectors.
2. **Game Arenas (`/game`, `/game/[id]`, `/game/[id]/play`, `/game/[id]/result`):** Full 3D Chess, Checkers, and 4-Player Ludo game interfaces with responsive boards, move histories, and clock HUDs.
3. **Tournament System (`/tournaments`, `/tournaments/create`, `/tournaments/[id]/*`):** Interactive bracket viewers, tournament registration, match rooms, tasks, and champion podiums.
4. **GaaS Studio (`/studio`):** Complete tournament creation studio, 3D game arena selection, prize escrow configuration, and multi-format bracket controls.
5. **GaaS Master Hub (`/gaas`):** Multi-tenant community project manager, whitelabel branding editors, and member progression analytics.
6. **Leaderboards (`/leaderboard`):** Global ELO ladders, game-specific leaderboards, and weekly 7-Day Sprint standings.
7. **Customization Hub (`/customization`):** 3D board skins, custom chess/checkers pieces, and cosmetic themes.
8. **Player Profiles (`/profile`, `/profile/badges`, `/profile/rewards`):** Career match history, Genesis Relic showcase, achievement badges, and reward redemption.
9. **Wallet & System (`/wallet`, `/notifications`, `/admin`, `/social`, `/docs`):** Complete wallet manager, transaction feeds, and notification centers.

```
[Full Next.js Client Export (out/)] ───► Contains 100% of all UI pages, 3D assets, sounds & styles
             │
             ▼ HashPort CLI
[Chunked Asset Merkle Tree + SHA-256 Hashes] 
             │
             ▼ TapeOut Protocol Transaction
[Minted Circuit Container (Artifact NFT)] 
             │
             ▼ Distributed across DeWEB Nodes
[Accessed via tape://nexplay.tape OR https://gateway.tapeout.net/nexplay]
             │
             ▼ WSS & HTTPS (CORS Enabled)
[Authoritative Game Server: backend/src/sockets/gameGateway.js (Node.js + MongoDB)]
```

### 6.3 Technical Execution & Backend Separation
* **Frontend Execution:** Next.js pages compile into static HTML/JS/CSS bundles via `output: 'export'`. TapeKit serves these static files directly from the on-chain container with SHA-256 integrity verification.
* **Backend Separation:** The Node.js + MongoDB + Socket.IO server (`backend/src/index.js`) remains the authoritative real-time game coordinator running on dedicated server infrastructure. The DeWEB client connects directly to this server via secure WebSockets (`wss://api.nexplaygame.xyz`) and REST APIs. If centralized DNS is ever compromised or blocked, the decentralized DeWEB client remains 100% accessible and operational.
* **Logic Circuit Verification:** The TapeOut digital logic circuit is not used for 60 FPS graphics rendering; rather, it deterministically validates the **Universal Match Certificate** and enforces anti-collusion move thresholds before any prize escrow or NFT mint can occur.

---

# 7. OKX X LAYER INTEGRATION

### 7.1 Network Parameters (Verified)
- **Mainnet:** Chain ID `196` | RPC: `https://xlayerrpc.okx.com` | Explorer: `https://www.okx.com/web3/explorer/xlayer`
- **Testnet:** Chain ID `195` | RPC: `https://testrpc.xlayer.tech` | Explorer: `https://www.okx.com/web3/explorer/xlayer-test`
- **Native Gas Token:** `OKB` (18 decimals)
- **Primary Stablecoin:** `USDT` (Bridged via official X Layer Bridge)

### 7.2 Hardhat Network Configuration (Additive)
In `hardhat.config.cjs`:
```javascript
networks: {
  // Existing Base Networks (Preserved)
  baseSepolia: { url: "https://sepolia.base.org", chainId: 84532, accounts: [process.env.DEPLOYER_PRIVATE_KEY] },
  baseMainnet: { url: "https://mainnet.base.org", chainId: 8453, accounts: [process.env.DEPLOYER_PRIVATE_KEY] },
  
  // NEW: OKX X Layer Networks
  xlayerTestnet: {
    url: process.env.XLAYER_TESTNET_RPC || "https://testrpc.xlayer.tech",
    chainId: 195,
    accounts: process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : []
  },
  xlayerMainnet: {
    url: process.env.XLAYER_MAINNET_RPC || "https://xlayerrpc.okx.com",
    chainId: 196,
    accounts: process.env.DEPLOYER_PRIVATE_KEY ? [process.env.DEPLOYER_PRIVATE_KEY] : []
  }
}
```

---

# 8. GAMEPLAY ARCHITECTURE

Gameplay across all three titles remains **100% responsive, sub-50ms, and off-chain during active play**. Zero blockchain transactions occur while moving pieces.

```
+---------------------------------------------------------------------------------------------------+
|                                 GAME MODES & OPERATIONAL SPECS                                    |
+-------------------+-----------------------+-----------------------+-------------------------------+
| Game Title        | Standard Ranked       | Speed Blitz Mode      | Tournament / Sprint Spec      |
+-------------------+-----------------------+-----------------------+-------------------------------+
| ♟️ Chess          | 5 min + 3s increment  | 3 min Blitz / 1m Bull | 3 min + 1s (Strict turn lock) |
| 🔴 Checkers       | 5 min classical       | 15s turn timer        | Forced-capture jump chains    |
| 🎲 Ludo           | 4-Token Marathon      | 2-Token Blitz         | 2-Token Sprint (4-6 min max)  |
+-------------------+-----------------------+-----------------------+-------------------------------+
```

### Disconnect & Reconnect Handling
- If a player loses connection during a match, a **30-second server grace timer** starts.
- The opponent's clock pauses for the first 15 seconds.
- If the player reconnects within 30s, the client receives a `game:state_sync` packet restoring the exact board state and remaining clock time.
- If the grace period expires, the server declares a **Technical Forfeit Victory** for the active player.

---

# 9. MULTIPLAYER INFRASTRUCTURE

The real-time multiplayer architecture is isolated in `backend/src/sockets/gameGateway.js` and `backend/src/games/core/roomManager.js`.

### 1. Optimistic UI Updates
When a player drops a piece, the board updates locally in **0ms**. Concurrently, a WebSocket packet (`game:move`) is emitted to the server. If legal, the server broadcasts the move to the opponent in ~15ms. If rejected, the client executes an elastic snap-back animation.

### 2. Dual Touch Handling
* **Drag-and-Drop:** Full physics drag with directional drop shadows.
* **Tap-to-Move:** Essential for mobile Telegram webviews. Tapping a piece illuminates valid destination squares in green; tapping a target square executes the move with zero precision frustration.

---

# 10. CIRCUIT REFEREE & MATCH VERIFICATION

### 10.1 Universal Match Certificate Schema
When any tournament or sprint game finishes, `gameGateway.js` compiles the canonical match certificate:

```typescript
export interface UniversalMatchCertificate {
  tournamentId: string;       // bytes32 hex
  matchId: string;            // uuid / bytes32
  gameType: 1 | 2 | 3;        // 1=Chess, 2=Checkers, 3=Ludo
  participants: string[];     // Player EVM addresses
  winner: string;             // Certified winner EVM address
  totalMoves: number;         // Move count
  terminalStateHash: string;  // keccak256(FEN | Matrix | Coordinates)
  timestamp: number;          // Block timestamp
  serverSignature: string;    // ECDSA signature from platform authority key
}
```

### 10.2 What the TapeOut Circuit Proves vs. Backend Trust
* **What the Circuit Proves (Mathematical Truth):**
  1. *Participant Legitimacy:* Proves `winner` belongs to `participants` assigned to that specific tournament bracket node.
  2. *Anti-Win-Trade Threshold:* Rejects any match where `totalMoves < MIN_MOVES` (15 for Chess, 10 for Checkers, 20 for Ludo), defeating 1-move forfeit farming.
  3. *Deterministic Bracket Promotion:* Calculates the updated bracket root hash with the winner advanced to round $N+1$.
* **What the Server Proves (Signature Truth):**
  1. Certifies that the physical moves occurred in the authoritative WebSocket engine without client tampering.

---

# 11. TOURNAMENT SYSTEM & COMPETITION FORMATS

NexPlay Verified Arena's tournament architecture directly mirrors the multi-format engine implemented in `src/pages/studio/index.tsx` (lines 200–210 & 1240–1280) and `src/pages/tournaments/create.tsx` (lines 438–456). Brackets are **never hardcoded to 16 players**; instead, organizers choose dynamically between three native competition formats:

### 11.1 Format A: Single-Elimination Seeded Knockout (`BRACKET`)
Organizers and players select from dynamically supported bracket sizes:
* **4 Players:** 2 Rounds (Semifinals & Finals — Quick Cup)
* **8 Players:** 3 Rounds (Fast Knockout — standard default, customizable by host)
* **16 Players:** 4 Rounds (Championship)
* **32 Players:** 5 Rounds (Large Community Cup)
* **64 Players:** 6 Rounds (Mega Tournament)

**Operational Workflow:**
- **Dynamic Capacity:** `maxPlayers` is dynamically set to `Number(bracketSize)` and `minPlayers` scales accordingly (`src/pages/studio/index.tsx:900-901`).
- **Check-In Window:** Automated 15-minute countdown window before bracket lock.
- **Circuit Referee Promotion:** When a match completes, the TapeOut Circuit Referee verifies the Universal Match Certificate; once validated, the winner is automatically advanced to the next round in real time via Socket.IO.
- **Instant Non-Custodial Payout:** The championship match victory triggers automated payout execution from `TournamentPrizeEscrow.sol` on OKX X Layer, retaining the approved 2.5% protocol take-rate.

### 11.2 Format B: Time-Bound Leaderboard Sprint (`BLITZ`)
Open point-ladder tournament format with live real-time leaderboard rankings. Duration options configured from `studio/index.tsx`:
* **24 Hours:** 1-Day Rapid Blitz Arena
* **72 Hours:** 3-Day Weekend Community Cup
* **120 Hours:** 5-Day Mid-Week Cup
* **168 Hours (7 Days):** Full 1-Week Seasonal Championship (Monday 00:00 UTC – Sunday 23:59 UTC)

**Operational Workflow:**
- **Access Gate:** **100% FREE for Genesis Relic holders**; **$0.50 administrative anti-sybil fee** for regular players (100% Halal; covers indexing and infrastructure costs).
- **Anti-Bot Scoring Formula:**
  $$\text{Score} = (\text{Wins} \times 3) + (\text{Draws} \times 1) - (\text{Losses} \times 1)$$
  *The $-1$ loss penalty deters bot farms and intentional throw accounts from farming score.*
- **Prize Settlement:** Sponsored grant pool (e.g. $200 USDT) distributed autonomously at the conclusion of the sprint to the Top 3 leaderboard winners on X Layer.

### 11.3 Format C: Casual Community Game Night (`GAME_NIGHT`)
- **Capacity:** Up to 100 concurrent players in open multiplayer lobbies.
- **Purpose:** Low-stakes community gameplay, Discord community integration, and guild member onboarding without escrow locks.

---

# 12. SMART CONTRACT ARCHITECTURE

Three contracts govern the Verified Arena on OKX X Layer:

```
contracts/src/xlayer/
├── TournamentPrizeEscrow.sol    [Prize Vault & 2.5% Fee Engine]
├── CircuitRefereeVerifier.sol   [Validates TapeOut Circuit Proofs]
└── NexPlayGenesisRelic.sol       [10k Capped On-Chain SVG NFT]
```

### 12.1 `TournamentPrizeEscrow.sol` Specification
- **Compiler:** Solidity `0.8.17`, Optimizer runs: `200`.
- **Fee Integration:**
  ```solidity
  uint256 public constant PROTOCOL_FEE_BPS = 250; // 2.5%
  address public protocolTreasury;

  function settleTournament(bytes32 _tournamentId, address[] calldata _winners, uint256[] calldata _payouts) external nonReentrant {
      require(msg.sender == refereeOracle || msg.sender == owner(), "Unauthorized referee");
      Tournament storage t = tournaments[_tournamentId];
      require(t.status == TournamentStatus.ACTIVE, "Not active");
      
      t.status = TournamentStatus.SETTLED;
      
      uint256 feeAmount = (t.prizeAmount * PROTOCOL_FEE_BPS) / 10000;
      uint256 distributablePrize = t.prizeAmount - feeAmount;
      
      // Transfer 2.5% fee to protocol treasury
      _transferFunds(t.tokenAddress, protocolTreasury, feeAmount);
      
      // Distribute 97.5% prize pool to verified winners
      for (uint256 i = 0; i < _winners.length; i++) {
          _transferFunds(t.tokenAddress, _winners[i], (_payouts[i] * distributablePrize) / t.prizeAmount);
      }
  }
  ```

---

# 13. GENESIS RELICS & NFT SYSTEM

### 13.1 `NexPlayGenesisRelic.sol` Parameters
- **Maximum Supply:** Exactly `10,000` tokens (Immutable).
- **Mint Fee:** **$0.50** (calculated in OKB at current rate via oracle or fixed 0.1 OKB).
- **Secondary Royalties:** 3.0% (EIP-2981 compliant) directed to the Community Prize Treasury.
- **100% On-Chain Vector Art:** Dynamic SVG constructed directly in `tokenURI()`:
  - Board coordinates, match timestamp, winner handle, decisive winning move trajectory.

### 13.2 Voucher Authorization Flow
```solidity
function mintRelic(bytes32 _matchId, uint8 _gameType, string calldata _moveNotation, bytes calldata _voucherSig) external payable nonReentrant {
    require(totalSupply() < 10000, "Collection Sold Out");
    require(msg.value >= mintFee, "Insufficient Mint Fee");
    require(!claimedMatches[_matchId], "Relic Already Minted");
    
    bytes32 messageHash = keccak256(abi.encodePacked(msg.sender, _matchId, _gameType, _moveNotation));
    require(recoverSigner(messageHash, _voucherSig) == circuitVerifierAddress, "Invalid Win Voucher");
    
    claimedMatches[_matchId] = true;
    _safeMint(msg.sender, nextTokenId++);
}
```

### 13.3 Secondary Marketplace Dynamics: Where, How & Why

The Genesis Relic secondary market is built around concrete gameplay utility and sustainable economic incentives, avoiding empty hype or speculation:

#### A. WHERE Users Trade
1. **OKX NFT Marketplace:** The primary native marketplace for OKX X Layer. Because Relics are minted directly on X Layer (Chain IDs `195`/`196`), they appear automatically in the user's OKX Web3 Wallet under "Collectibles / NFTs". Users can view floor prices, listings, and verified sales directly.
2. **Multi-Chain Aggregators (Element Market on X Layer):** Decentralized marketplace supporting X Layer zkEVM contract standards.
3. **In-App NexPlay Showcase (`/profile/rewards`):** Players can view their earned relics, check current market floor prices, and launch the OKX listing interface directly with a 1-click button.

#### B. HOW Listing & Royalties Function
* **ERC-721 + ERC-2981 Standard:** `NexPlayGenesisRelic.sol` implements standard ERC-721 alongside `IERC2981` (NFT Royalty Standard).
* **1-Click Listing from OKX Wallet:** The holder selects their Relic in their OKX wallet, sets their desired price in OKB or USDT (e.g. 15 OKB), and approves the standard marketplace listing.
* **Automated Royalty Enforcement:** When a buyer purchases the Relic on the secondary market:
  - 97.0% of the sale proceeds are sent directly to the seller's wallet.
  - **3.0% Secondary Royalty** is automatically enforced on-chain via ERC-2981 and routed to NexPlay contracts.
  - The 3.0% royalty is split: **50% to the NexPlay Treasury** (protocol maintenance) and **50% to the Community Prize Escrow** (to fund future sponsored tournaments).

#### C. WHY Users Trade (Economic Incentives & Utility)
* **Why Sellers List (Tournament Champions):**
  - High-tier esports players who win multiple tournaments accumulate duplicate Relic trophies.
  - Selling an extra Relic on the marketplace for $15–$50 allows champions to convert their competitive skill and achievements directly into liquid crypto earnings without waiting for future tournament prize distributions.
* **Why Buyers Purchase (Utility & Economic ROI):**
  1. **Permanent Sprint Entry Fee Waiver (Direct Financial Savings):** In the weekly 7-Day Sprint, regular players pay an administrative anti-sybil fee of $0.50/week ($26/year). **Holding a Genesis Relic grants 100% lifetime free entry**. For an active player, purchasing a Relic on secondary for $10–$15 pays for itself within months.
  2. **In-Game 3D Customization & Board Status:** Equipping a Relic unlocks dynamic golden 3D piece sets, custom animated board themes, and golden champion auras in multiplayer lobbies.
  3. **GaaS Studio Hosting Privileges:** Community organizers and DAOs holding a Genesis Relic receive discounted platform fees and priority bracket placement in the NexPlay GaaS directory.

---

# 14. BUSINESS & REVENUE MODEL

### 14.1 Revenue Stream Matrix

| Stream | Payer | Amount | Frequency | On/Off Chain | NexPlay Retention |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Escrow Take-Rate** | Tournament Prize Pools | **2.5%** | Per settled tournament | On-Chain (X Layer) | 100% to Protocol Treasury |
| **Sprint Admin Fee** | Non-Relic Sprint Players| **$0.50** | Weekly per player | On-Chain (X Layer) | Offsets server & indexing costs |
| **Genesis Relic Mint**| Verified Match Champions| **$0.50** | Per tournament win | On-Chain (X Layer) | 100% to Prize Growth Vault |
| **Secondary Royalties**| NFT Marketplace Buyers | **3.0%** | Per secondary trade | On-Chain (ERC-2981)| Split: 50% Treasury / 50% Prizes |
| **B2B Community Cups** | External DAOs / Projects| **$10–$25** (or $0)| Per custom cup setup | On/Off Chain | Aligns with 2.5% escrow take-rate |

### 14.2 Financial Projections (Monthly Scale Scenario)
* **Assumptions:** 20 community tournaments/month ($500 avg pool), 2,000 weekly sprint participants (50% paying $0.50 fee), 200 Genesis Relic mints.
  - Escrow Fees: $20 \times \$500 \times 2.5\% = \$250$
  - Sprint Admin Fees: $1,000 \text{ players} \times \$0.50 \times 4 \text{ weeks} = \$2,000$
  - Relic Mints: $200 \times \$0.50 = \$100$
  - **Total Monthly Protocol Revenue:** **$2,350 / month** at early testnet/mainnet scale, scaling directly with tournament volume.

---

# 15. PAYMENT & ECONOMIC ARCHITECTURE

```
                      SPONSORED TOURNAMENT CASH FLOW (HALAL)
                                        │
    [Sponsor Deposits $500 USDT into TournamentPrizeEscrow on X Layer]
                                        │
                         [Players Compete with $0 Stake]
                                        │
                   [Circuit Referee Certifies Winner Outcome]
                                        │
         ┌──────────────────────────────┴──────────────────────────────┐
         ▼                                                             ▼
[NexPlay Treasury: 2.5%]                                      [Verified Champion: 97.5%]
      $12.50 USDT                                                    $487.50 USDT
```

---

# 16. USER EXPERIENCE & SCREEN WORKFLOWS

### Screen Flow: The Competitive Player Journey
1. **DeWEB Landing (`nexplay.tape`):** Instant load via on-chain container hash. Security pill indicates *"Verified On-Chain Build"*.
2. **One-Click Auth:** Connects OKX Web3 Wallet or signs in with Google via Privy.
3. **Tournament Hub (`/arena`):** Displays active 16-player brackets and the ongoing 7-Day Sprint Leaderboard.
4. **Live Match Arena (`/arena/play`):** Full-screen tactical canvas (Chess, Checkers, or Ludo). Clocks synchronize at 60 FPS.
5. **Circuit Verification Modal:** On checkmate, an animated HUD flashes: *"Verifying Move Certificate via TapeOut Circuit..."* $\rightarrow$ Green confirmation in 2 seconds.
6. **Victory Claim & Mint:** Prize unlocks automatically in wallet. One-click button to mint the 1-of-1 Genesis Relic trophy.

---

# 17. DATABASE & API ARCHITECTURE

### MongoDB Collection Schema Updates (Additive Only)
```javascript
// New Collection: xlayer_tournaments
{
  "_id": ObjectId,
  "tournamentId": "0x8f4b...",       // bytes32
  "network": "XLAYER",              // Disambiguates from BASE
  "chainId": 196,
  "gameType": "CHESS",              // CHESS | CHECKERS | LUDO
  "prizePool": "500 USDT",
  "escrowAddress": "0x...",
  "status": "ACTIVE",               // CREATED | ACTIVE | SETTLED | CANCELLED
  "circuitProofHash": "0x...",
  "winners": ["0x..."],
  "payouts": ["487500000"]
}

// New Collection: sprint_leaderboard
{
  "weekNumber": 48,
  "walletAddress": "0x...",
  "relicHolder": true,
  "wins": 12,
  "draws": 2,
  "losses": 3,
  "totalPoints": 35,                // (12*3) + (2*1) - (3*1) = 35
  "lastMatchAt": ISODate
}
```

---

# 18. SECURITY & TRUST MODEL

```mermaid
graph TD
    subgraph AttackSurfaces["Threat Surfaces & Attack Vectors"]
        A1["1. DNS / Frontend Phishing"]
        A2["2. Move-1 Forfeit Farming"]
        A3["3. Replay of Winning Voucher"]
        A4["4. Smart Contract Escrow Drain"]
    end

    subgraph DefenseMechanisms["NexPlay Defense Architecture"]
        D1["DeWEB On-Chain Hashing: SHA-256 verified by TapeKit"]
        D2["Circuit Referee Threshold: Enforces minMoves >= 15"]
        D3["Claimed Vouchers Mapping: claimedMatches[matchId] = true"]
        D4["NonReentrant + Pull-Payment Vault + Fixed 2.5% Math"]
    end

    A1 --> D1
    A2 --> D2
    A3 --> D3
    A4 --> D4
```

---

# 19. MIGRATION & BACKWARD COMPATIBILITY

### Backward Compatibility Guarantees:
1. **Zero Base Contract Impact:** `TournamentPrizeEscrow.sol` on Base Sepolia (`0x4A59...`) remains 100% active.
2. **Network Disambiguation:** All socket events carry a `network` tag (`BASE` vs `XLAYER`). Base players never interact with X Layer contracts unless they deliberately switch networks in the arena.
3. **No Database Overwrites:** New X Layer records populate dedicated collections (`xlayer_tournaments`, `xlayer_certificates`).

---

# 20. IMPLEMENTATION ROADMAP

```
[PHASE 1: AUDIT & BLUEPRINT] ──► [PHASE 2: X LAYER CONTRACTS] ──► [PHASE 3: DEWEB CLIENT] ──► [PHASE 4: CIRCUIT REFEREE] ──► [PHASE 5: DEMO & SUBMISSION]
       (COMPLETED)                     NOV 18 - NOV 22                  NOV 23 - NOV 27               NOV 28 - DEC 2                    DEC 3 - DEC 7
```

### Phase 2: OKX X Layer Environment & Contract Deployment (Nov 18 – Nov 22)
* Tasks: Configure hardhat networks, deploy `TournamentPrizeEscrow.sol` with 2.5% fee logic and `NexPlayGenesisRelic.sol` to X Layer Testnet (Chain 195).
* Deliverable: Verified contract addresses on OKX X Layer Explorer.

### Phase 3: DeWEB Client Packaging via HashPort (Nov 23 – Nov 27)
* Tasks: Export isolated static client (`client-xlayer`), run `HashPort` packaging, verify container loading on `TapeKit`.
* Deliverable: Live working URL loading NexPlay from an on-chain container.

### Phase 4: Circuit Referee & Multi-Game Integration (Nov 28 – Dec 2)
* Tasks: Implement Universal Match Certificate schema for Chess, Checkers, and Ludo; wire the verification proof to trigger escrow payouts.
* Deliverable: Automated end-to-end match completion and payout on X Layer testnet.

### Phase 5: Demo Video, Pitch Deck & Hackathon Submission (Dec 3 – Dec 7)
* Tasks: Record 3-minute video walkthrough, polish public GitHub repo, complete official submission form on OKX Build X-Series portal.
* Deliverable: Official Hackathon Submission confirmation before Dec 7, 23:59 UTC.

---

# 21. HACKATHON MVP SCOPE

To guarantee delivery before December 7, the MVP scope is strictly bounded:
* [x] **IN SCOPE:**
  - DeWEB-hosted static client loading via on-chain container.
  - Multi-game real-time play (Blitz Chess, Speed Checkers, 2-Token Ludo Blitz).
  - Universal Match Certificate generation on match end.
  - Circuit Referee verification proof validating winner and move threshold.
  - Automated payout of OKB/USDT escrow on X Layer with 2.5% protocol fee.
  - Dynamic on-chain SVG Genesis Relic mint for $0.50.
* [ ] **OUT OF SCOPE (Roadmap Phase 6):**
  - Full AI neural bot inference in circuits (Idea 6).
  - No-code community arena generator wizard (Idea 4).
  - Robinhood Chain mainnet live routing (pre-configured, but inactive for hackathon).

---

# 22. TESTING & ACCEPTANCE CRITERIA

1. **Test Suite 1: Regression Test (Base Stability)**
   * `npx tsc --noEmit` must exit with code 0.
   * `backend/src/tests/gameEngines.test.js` must pass 100% across Chess, Checkers, and Ludo.
2. **Test Suite 2: X Layer Escrow Test**
   * Deposit 10 OKB $\rightarrow$ Settle match $\rightarrow$ Verify 0.25 OKB (2.5%) sent to Treasury and 9.75 OKB sent to winner.
3. **Test Suite 3: Circuit Anti-Collusion Test**
   * Simulate a 2-move resignation match $\rightarrow$ Circuit Referee must reject with `ERROR_INSUFFICIENT_MOVES`.

---

# 23. DEPLOYMENT & OPERATIONS

### Deployment Checklist:
- [ ] Deploy `contracts/src/xlayer/TournamentPrizeEscrow.sol` to X Layer Testnet (Chain ID `195`).
- [ ] Deploy `contracts/src/xlayer/NexPlayGenesisRelic.sol` to X Layer Testnet.
- [ ] Run `HashPort package ./client-xlayer/dist` $\rightarrow$ Obtain container transaction hash.
- [ ] Configure `backend/src/config/blockchain.config.js` with deployed X Layer addresses.
- [ ] Perform live smoke test with OKX Web3 Wallet.

---

# 24. COST & RESOURCE REQUIREMENTS

* **X Layer Deployment Gas:** ~0.05 OKB (< $2.50) total deployment cost due to low zkEVM fees.
* **DeWEB Container Minting:** Standard TapeOut container storage transaction.
* **Engineering Allocation:** 1 Full-Stack Lead (Integration & Sockets), 1 Smart Contract Engineer (X Layer & Relic SVG), 1 QA tester.

---

# 25. ANALYTICS & SUCCESS METRICS

* **Funnel Conversion:** Tracking percentage of DeWEB visitors who connect wallet and complete a match.
* **Matchmaking Pairing Latency:** Target < 5 seconds.
* **Verification Latency:** Circuit Referee certification target < 3 seconds.
* **Relic Mint Conversion:** Target > 40% of tournament winners minting their $0.50 Genesis Relic.

---

# 26. RISK REGISTER

| Risk ID | Description | Impact | Likelihood | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| **RSK-01** | X Layer Testnet RPC Congestion | Medium | Low | Maintain multi-RPC pool in `BlockchainService.js`. |
| **RSK-02** | DeWEB Cross-Origin WSS Block | High | Low | Backend CORS explicitly permits `*` and DeWEB gateway origins. |
| **RSK-03** | Circuit Gate Overflow | High | Very Low | Abstract Universal Certificate minimizes on-chain gate footprint. |
| **RSK-04** | Base Regression During Build | Critical | Zero | Isolated directory convention ensures zero Base source file edits. |

---

# 27. OUTSTANDING DECISIONS & GAP ANALYSIS

All critical architectural, economic, and game-scope decisions are **officially closed and finalized**:
- *Protocol take-rate:* 2.5% (**CLOSED**).
- *Sprint admin fee:* $0.50, free for Relic holders (**CLOSED**).
- *Relic mint price:* $0.50 (**CLOSED**).
- *Game scope:* Chess, Checkers, and Ludo (**CLOSED**).
- *Wagering:* Permanently disabled for Halal compliance (**CLOSED**).
- *Remaining Minor Item:* Selecting the exact OKB/USD fixed oracle ratio for the $0.50 mint fee (can be defaulted to `0.05 OKB` for testnet).

---

# 28. FINAL TECHNICAL RECOMMENDATIONS

### Final Execution Verdict:
# 👉 **PROCEED TO PHASE 2 (X LAYER CONTRACTS & ENVIRONMENT)**

1. Treat this document as the unalterable architectural baseline for the hackathon.
2. Maintain strict isolation: all new work occurs in `/contracts/src/xlayer/`, `/client-xlayer/`, and additive backend adapter files.
3. Begin Phase 2 immediately to establish verified smart contract deployments on OKX X Layer Testnet.

---
*Certified & Approved for Engineering Execution.*
