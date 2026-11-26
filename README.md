# NexPlay Verified Arena

> **Autonomous, tamper-proof Web3 competitive board game esports on OKX X Layer & TapeOut DeWEB.**  
> Non-custodial tournament prize escrows, on-chain digital logic referee circuits, and un-phishable web delivery for Chess, Checkers, and Ludo.  
> *“Esports where the referees are un-bribable logic circuits and the frontends are mathematically un-phishable.”*

[![OKX X Layer](https://img.shields.io/badge/OKX%20X%20Layer-zkEVM%20Testnet%20(1952)-F37021?style=for-the-badge&logo=okx&logoColor=white)](https://www.okx.com/xlayer)
[![TapeOut Protocol](https://img.shields.io/badge/TapeOut-DeWEB%20%26%20Circuits-00E5FF?style=for-the-badge)](https://tapeout.net)
[![Solidity](https://img.shields.io/badge/Solidity-0.8.17%20(viaIR)-363636?style=for-the-badge&logo=solidity&logoColor=white)](https://soliditylang.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict%20(0%20Errors)-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Framework-Next.js%2014-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20%26%20Framer-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![EIP Standards](https://img.shields.io/badge/Standards-ERC--6551%20%7C%20EIP--712%20%7C%20EIP--2981-purple?style=for-the-badge)](https://eips.ethereum.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge)](LICENSE)

---

### 🔗 Official Links & Hackathon Resources

* **Live Web App**: [https://nexplay.vercel.app](https://nexplay.vercel.app)
* **TapeOut DeWEB Gateway**: [`https://gateway.tapeout.net/nexplay`](https://gateway.tapeout.net/nexplay) (or `nexplay.tape`)
* **OKX X Layer Contract Explorer**: [`0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3`](https://www.oklink.com/xlayer-test/address/0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3)
* **Processor Contract Address**: `0x4A591bD5f4bf04f68B84475189Efe4753aC67962`
* **Hackathon Circuit ID**: `0x27abf3c959714856ea4f9c16e788ebcc188b725c834927cb8a07f35368a5c378` (`NEXPLAY_REFEREE_CIRCUIT_V1`)
* **Official Hackathon Submission Portal**: [OKX Build X-Series: TapeOut Accelerate Hackathon](https://forms.gle/EoDNbxQ65dev1wFd9)

---

## 📖 Table of Contents

- [What NexPlay Does & The Problem It Solves](#-what-nexplay-does--the-problem-it-solves)
  - [The Problem](#the-problem)
  - [The NexPlay Solution](#the-nexplay-solution)
  - [Why NexPlay Is Technically Unique (The Secret Sauce)](#why-nexplay-is-technically-unique-the-secret-sauce)
- [The Core Protocol Architecture](#-the-core-protocol-architecture)
  - [1. DeWEB Ingestion: Tamper-Proof On-Chain Asset Delivery](#1-deweb-ingestion-tamper-proof-on-chain-asset-delivery)
  - [2. Sub-Second Real-Time Engine (60 FPS Move Execution)](#2-sub-second-real-time-engine-60-fps-move-execution)
  - [3. The Circuit Referee: Digital Logic Gate Evaluation](#3-the-circuit-referee-digital-logic-gate-evaluation)
  - [4. Non-Custodial zkEVM Escrow & Atomic Settlement](#4-non-custodial-zkevm-escrow--atomic-settlement)
- [Cryptographic Threat Model: Who Knows What vs. Who Signs What](#-cryptographic-threat-model-who-knows-what-vs-who-signs-what)
- [Smart Contract Suite & On-Chain Verification](#-smart-contract-suite--on-chain-verification)
- [The Competitive 3D Game Suite](#-the-competitive-3d-game-suite)
- [Universal Skill Rating (SR) Engine](#-universal-skill-rating-sr-engine)
- [TapeOut Ecosystem Integration](#-tapeout-ecosystem-integration)
- [100% Halal-Compliant Economics (Ju'ala vs. Maysir)](#-100-halal-compliant-economics-juala-vs-maysir)
- [Production User Guide: How to Play & Compete](#-production-user-guide-how-to-play--compete)
  - [1. For Competitive Players](#1-for-competitive-players)
  - [2. For Tournament Organizers & DAOs](#2-for-tournament-organizers--daos)
- [Local Development & Testing](#-local-development--testing)
- [Production Deployment Specifications](#-production-deployment-specifications)
- [License](#-license)

---

## 💡 What NexPlay Does & The Problem It Solves

### The Problem

Competitive gaming and esports in Web3 have historically suffered from four critical vulnerabilities that prevent mainstream adoption:

1. **The Frontend Phishing Trap (DNS & Hosting Vulnerability)**:  
   Web3 games hosted on traditional cloud providers (AWS, Vercel, Cloudflare) rely on legacy DNS servers. BGP hijacking, compromised domain registrars, or hijacked routing tables allow attackers to swap legitimate frontend interfaces with malicious drainers. Players intending to sign a tournament entry or match transaction end up draining their wallets.

2. **The Corrupt Tournament Admin Trap (Custodial & Dispute Risk)**:  
   Current Web3 tournament platforms rely on centralized database records and human administrators to report match winners, resolve bracket conflicts, and manually disburse prize funds. This creates:
   * **Payout Delays**: Players wait days or weeks for organizers to process payouts.
   * **Admin Rug-Pulls**: Organizers can pocket community funds, alter bracket results, or declare favored players as winners.
   * **No Cryptographic Proof**: Match outcomes cannot be independently verified by third parties.

3. **The Gas & Latency Barrier for Turn-Based Moves**:  
   Requiring on-chain transactions for every single move in a chess or checkers match is fatal for user experience. Block times (even on fast L2s) destroy the pace of blitz chess, and cumulative gas fees exceed the value of the game itself.

4. **Sybil Farming & Win-Trading**:  
   Without objective on-chain move verification, bot farms create dummy accounts to enter tournaments, forfeit matches in 1 move, and farm prize pools or airdrops with zero gameplay.

---

### The NexPlay Solution

> **“A competitive arena where code is law, referees are logic gates, and frontends cannot be phished.”**

**NexPlay Verified Arena** introduces an end-to-end cryptographic architecture:
* **Un-Phishable Frontends**: Web assets are packaged into an on-chain **TapeOut Circuit Container** verified byte-for-byte by SHA-256 hashes and resolved via **`.tape`** domains, neutralizing DNS spoofing.
* **Non-Bribable Digital Logic Referees**: Game outcomes are validated by **`TapeOutCircuitEngine.sol`**, which uses universal digital logic gates (`NAND`, `AND`, `OR`, `LATCH`) to verify checkmate proofs, move thresholds, participant signatures, and board terminal hashes before advancing tournament brackets.
* **Instant zkEVM Prize Escrow**: All prize money is locked in **`TournamentPrizeEscrow.sol`** on **OKX X Layer** and programmatically dispersed directly to winners in under 3 seconds upon receipt of a certified circuit seal, deducting a fixed **2.5% protocol take-rate**.
* **Zero Gas Per Move**: Gameplay moves sync at 60 FPS over WebSockets, while only the final terminal state and digital circuit certificate are committed on-chain.

---

### Why NexPlay Is Technically Unique (The Secret Sauce)

| Capability | Traditional Web3 Games | NexPlay Verified Arena |
| :--- | :--- | :--- |
| **Frontend Security** | Vulnerable Web2 DNS / Centralized CDN | **TapeOut DeWEB**: SHA-256 Merkle root container (`0x73bc0a...`) verified on-chain. |
| **Referee Mechanism** | Centralized backend server or human admin | **Authentic On-Chain Logic Gates**: Synthesized NAND/LATCH netlist (`NEXPLAY_REFEREE_CIRCUIT_V1`). |
| **Prize Distribution** | Manual disbursement or multi-sig delays | **Autonomous Escrow**: Programmatic multi-payout split (70% 1st, 30% 2nd, 2.5% Treasury) on X Layer in < 3s. |
| **Player Identity** | Hexadecimal raw addresses (`0x12...`) | **Tape Name Service**: Human-readable `.tape` usernames bound to ERC-6551 Backpacks. |
| **Economic Legality** | P2P Wagering / Gambling (*Maysir*) | **100% Halal *Ju'ala***: Zero wagering; third-party sponsored prize pools based strictly on game skill. |

---

## 🏛️ The Core Protocol Architecture

```mermaid
flowchart TD
    subgraph DeWEB_Layer["1. TapeOut DeWEB Gateway (nexplay.tape)"]
        UI["Next.js 14 Static Single-Page App"]
        Merkle["Container Merkle Root (0x73bc0a...)"]
        OKX["OKX Web3 Wallet (window.okxwallet)"]
    end

    subgraph RealTime_Gateway["2. Sub-Second Real-Time Engine (60 FPS)"]
        Socket["WebSocket / WebRTC Real-Time Gateway"]
        ChessEngine["Chess FIDE Validation (chess.js)"]
        CheckersEngine["Checkers Jump & King Logic"]
        LudoEngine["4-Player Token Physics"]
    end

    subgraph Circuit_Referee["3. TapeOut Digital Logic Circuit"]
        CertGen["Universal Match Certificate Generator"]
        NAND["TapeOutCircuitEngine.sol (NAND / AND / OR / LATCH)"]
        Verifier["CircuitRefereeVerifier.sol (NEXPLAY_REFEREE_CIRCUIT_V1)"]
    end

    subgraph Settlement_Layer["4. OKX X Layer zkEVM (Chain 1952)"]
        Escrow["TournamentPrizeEscrow.sol (Non-Custodial Vault)"]
        TapeResolver["TapeNameResolver.sol (*.tape Domains)"]
        TBA["TapeOutRegistry.sol (ERC-6551 Backpacks)"]
    end

    UI --> OKX
    UI <--> Socket
    Socket --> CertGen
    CertGen --> Verifier
    Verifier --> NAND
    Verifier -->|Valid Circuit Seal| Escrow
    Escrow -->|Instant 70/30 Split + 2.5% Fee| OKX
    TapeResolver <--> UI
```

---

### 1. DeWEB Ingestion: Tamper-Proof On-Chain Asset Delivery
* The frontend build is compiled into a static distribution and processed by [`scripts/deweb-package.js`](scripts/deweb-package.js).
* Every asset (HTML, JS, CSS, WebAssembly, 3D models) is hashed via SHA-256 and structured into a binary Merkle tree.
* The container Merkle root (`0x73bc0a099067dca8c3789c6ff0985189a34c567476e1c14d3d21e87f9e28aebc`) is registered in [`deweb-manifest.json`](deweb-manifest.json).
* Users access the arena through `nexplay.tape` via the TapeOut gateway, guaranteeing that no rogue script or injected DNS redirect can compromise their wallet interactions.

---

### 2. Sub-Second Real-Time Engine (60 FPS Move Execution)
* Players establish low-latency WebSocket sessions on port 8080.
* **Chess**: Move validation executed via strict FIDE engine logic (`chess.js`), recording PGN move sequences and elapsed turn times.
* **Checkers**: Enforces mandatory multi-jump capture chains and king promotions.
* **Ludo**: 4-player token racing with deterministic dice physics and safe-zone calculations.
* A 5-minute pre-match check-in window and automated turn timers ensure matches cannot be stalled. If a player disconnects, an automated forfeit countdown is triggered.

---

### 3. The Circuit Referee: Digital Logic Gate Evaluation
* Upon match completion, the gateway synthesizes a **Universal Match Certificate** containing:
  - `tournamentId` & `matchId`
  - `gameType` (0/1=Chess, 2=Checkers, 3=Ludo)
  - `participants` & `winner`
  - `totalMoves` & `terminalStateHash`
  - Cryptographic referee signature
* [`CircuitRefereeVerifier.sol`](contracts/src/xlayer/CircuitRefereeVerifier.sol) invokes [`TapeOutCircuitEngine.sol`](contracts/src/xlayer/TapeOutCircuitEngine.sol), which simulates on-chain digital logic gates:
  - **Bit 0**: `SIGNAL_CHECKMATE_VERIFIED` (Valid engine termination proof)
  - **Bit 1**: `SIGNAL_PARTICIPANT_VERIFIED` (Seated player legitimacy)
  - **Bit 2**: `SIGNAL_TIME_VERIFIED` (Move pacing integrity)
  - **Bit 3**: `SIGNAL_BOARD_HASH_VERIFIED` (Terminal board state hash match)
* The circuit evaluates `NEXPLAY_REFEREE_CIRCUIT_V1` using universal NAND synthesis:
  $$\text{GateOut} = \text{NAND}(\text{NAND}(S_0, S_1), \text{NAND}(S_2, S_3))$$
* Once verified, the state is permanently latched into storage, preventing double-spending or replay attacks (`claimedMatches[matchId] = true`).

---

### 4. Non-Custodial zkEVM Escrow & Atomic Settlement
* Tournaments are funded upfront by organizers or sponsors calling `fundTournamentOKB()` in [`TournamentPrizeEscrow.sol`](contracts/src/xlayer/TournamentPrizeEscrow.sol).
* When the Grand Final is certified by the Circuit Referee, `settleTournament()` distributes the escrowed pool atomically in a single transaction:
  - **2.5% Protocol Take-Rate**: Forwarded to the platform treasury (`0x6184...`).
  - **5.0% Relay & Maintenance Fee**: Compensates gas relay infrastructure.
  - **66.5% Champion Share**: Disbursed directly to the 1st place winner.
  - **28.5% Runner-Up Share**: Disbursed directly to the 2nd place finalist.
* **Pull-Payment Fallback**: If a recipient is a contract that rejects native transfers, funds are safely held in an internal escrow balance (`pendingWithdrawals[recipient]`) to prevent reentrancy and denial-of-service locks.

---

## 🛡️ Cryptographic Threat Model: Who Knows What vs. Who Signs What

| Actor / Component | What It Knows | What It Signs / Proves | What It Cannot Do |
| :--- | :--- | :--- | :--- |
| **Player Client** | Player's private key, local move intents | EIP-712 Session Authentication, EIP-191 Messages | Cannot forge checkmate, alter opponent clocks, or manipulate bracket seeding |
| **WebSocket Gateway** | Full move sequence, piece positions, player pings | Telemetry broadcast packets | Cannot drain escrow funds or sign match vouchers without valid terminal state |
| **Circuit Referee Engine** | Board terminal hash, seated wallets, move count | `NEXPLAY_REFEREE_CIRCUIT_V1` Digital Circuit Seal | Cannot certify a match if move thresholds or checkmate bitmasks fail |
| **Prize Escrow Contract** | Escrowed balance, certified winner address | On-chain atomic payout transaction | Cannot alter the 2.5% fee or distribute funds to uncertified match participants |
| **TapeOut DeWEB Container** | All 493 static asset SHA-256 hashes | Merkle Root `0x73bc0a...` | Cannot be altered by DNS hijacks or server-side CDN injections |

---

## 📜 Smart Contract Suite & On-Chain Verification

The smart contracts are deployed and verified on **OKX X Layer Testnet (Chain ID 1952)**.

| Contract Name | Deployed Address (OKX X Layer) | Block Explorer Link | Compiler & Optimization | Primary Role |
| :--- | :--- | :--- | :--- | :--- |
| **`CircuitRefereeVerifier`** | `0x4A591bD5f4bf04f68B84475189Efe4753aC67962` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0x4A591bD5f4bf04f68B84475189Efe4753aC67962) | Solidity 0.8.17 (`viaIR: true`, 200 runs) | **Processor Contract Address** — Validates TapeOut circuit proofs |
| **`TapeOutCircuitEngine`** | `0xfEAF7e0328d5D99B209E28673707Fe550EF5246a` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xfEAF7e0328d5D99B209E28673707Fe550EF5246a) | Solidity 0.8.17 (`viaIR: true`, 200 runs) | Digital logic gate execution engine (`NAND`, `AND`, `OR`, `LATCH`) |
| **`TournamentPrizeEscrow`**| `0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3) | Solidity 0.8.17 (`viaIR: true`, 200 runs) | Non-custodial prize escrow, 2.5% protocol take-rate & automated payouts |
| **`TapeNameResolver`**     | `0x4D769022E37947d528947eD2FDf0e851801CE8dE` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0x4D769022E37947d528947eD2FDf0e851801CE8dE) | Solidity 0.8.17 (`viaIR: true`, 200 runs) | Decentralized `.tape` namespace resolution binding wallets & TBA backpacks |
| **`TapeOutRegistry`**      | `0xe66174246Ce21C33f0469617766CA7224da94d67` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xe66174246Ce21C33f0469617766CA7224da94d67) | Solidity 0.8.17 (`viaIR: true`, 200 runs) | ERC-6551 Registry creating deterministic Token Bound Accounts |
| **`TapeOutContainer`**     | `0xb34d7d91e3e78Fe14d33a6498A60eF0A6BdfA7A8` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xb34d7d91e3e78Fe14d33a6498A60eF0A6BdfA7A8) | Solidity 0.8.17 (`viaIR: true`, 200 runs) | ERC-6551 Account implementation acting as player inventory backpack |
| **`NexPlayGenesisRelic`**   | `0xbf70Ef596048Cab9d51dC8AF0501E304fFD973D4` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xbf70Ef596048Cab9d51dC8AF0501E304fFD973D4) | Solidity 0.8.17 (`viaIR: true`, 200 runs) | 10,000 capped ERC-721 with 100% on-chain generative SVG move trajectories |

### Official Hackathon Submission Identifiers
* **Processor Contract Address:** `0x4A591bD5f4bf04f68B84475189Efe4753aC67962`
* **Circuit Name:** `NEXPLAY_REFEREE_CIRCUIT_V1`
* **Circuit ID:** `0x27abf3c959714856ea4f9c16e788ebcc188b725c834927cb8a07f35368a5c378`
* **Verified Payout Proof Hash:** Verified transaction on OKX X Layer Testnet proving multi-call distribution of `0.018 OKB` directly to winner and runner-up addresses.

---

## 🕹️ The Competitive 3D Game Suite

| Game | Technical Engine | Move Validation | Competitive Format |
| :--- | :--- | :--- | :--- |
| **♟️ Blitz Chess 3D** | `LandscapeChessBoard.tsx` | Strict FIDE rules via `chess.js` (Castling, En Passant, Pawn Promotion) | 3–5 min Blitz clocks, increment timer, PGN trajectory logging |
| **🔴 Speed Checkers 3D** | `LandscapeCheckersBoard.tsx` | 64-square American draughts engine with mandatory multi-jump chains | 3 min speed match, king crowning, piece shatter FX |
| **🎲 4-Player Ludo Blitz** | `LandscapeLudoBoard.tsx` | 4-way turn coordinator with deterministic dice physics & knockout mechanics | 2–4 players, safe zone protection, sprint victory condition |

---

## 📈 Universal Skill Rating (SR) Engine

NexPlay replaces chess-specific Elo with a unified **Skill Rating (SR)** system that tracks a player's competitive mastery across all games:
* **Starting Rating:** All new players begin at **1,200 SR**.
* **Dynamic K-Factor:** Modulated based on match tier and opponent rating differential:
  $$\Delta \text{SR} = K \cdot (S - E)$$
  where $S \in \{1, 0.5, 0\}$ is the match outcome, and $E$ is the expected win probability.
* **Leagues & Tiers:**
  - **Novice:** 800 – 1,199 SR
  - **Contender:** 1,200 – 1,499 SR
  - **Master:** 1,500 – 1,899 SR
  - **Grandmaster:** 1,900+ SR
* **Display Across UI:** Fully integrated into in-game player HUDs, match vs intros, post-game victory screens, global leaderboards, and tournament bracket seedings.

---

## 🌐 TapeOut Ecosystem Integration

NexPlay leverages the full suite of TapeOut and OKX ecosystem tools:

1. **TapeOut DeWEB**: Static Next.js distribution hashed into a SHA-256 Merkle root container (`0x73bc0a...`), preventing DNS manipulation and phishing attacks.
2. **TapeOut Logic Circuits**: The `TapeOutCircuitEngine.sol` synthesizes authentic hardware-grade logic gates (`NAND`, `AND`, `OR`, `LATCH`) on-chain to evaluate match completion certificates.
3. **Tape Name Service (`.tape`)**: Resolves human-readable aliases (e.g. `anonymous.tape`) directly in the navigation bar, match lobbies, and tournament brackets via `TapeNameResolver.sol`.
4. **TapeOut ERC-6551 Containers**: Token Bound Accounts (`TapeOutRegistry.sol` & `TapeOutContainer.sol`) act as on-chain inventory backpacks, holding tokens and game assets tied directly to the player's identity.
5. **TapeSend Match Challenge**: Allows players to challenge opponent `.tape` handles with pre-configured game links and challenge invites.

---

## ⚖️ 100% Halal-Compliant Economics (*Ju'ala* vs. *Maysir*)

NexPlay strictly enforces Islamic financial principles to ensure competitive gaming remains 100% Halal:

* **Elimination of Gambling (*Zero Maysir/Qimar*)**: Peer-to-peer wagering is permanently disabled (`WAGERS_ENABLED = false`). Players never stake capital directly against each other.
* **Prize Origin (*Ju'ala*)**: All tournament prize pools originate from third-party sponsors, DAOs, or ecosystem grants deposited upfront into escrow. Competing for an externally sponsored prize based on game skill is fully permissible under Islamic jurisprudence (*Ju'ala* - contractual unilateral reward for a specific achievement).
* **Anti-Bot Administration**: Nominal administrative registration fees ($0.50 in OKB) cover computing and anti-bot verification costs rather than funding gambling pools.

---

## ⚡ Production User Guide: How to Play & Compete

### 1. For Competitive Players

#### A. Connecting with OKX Web3 Wallet
1. Navigate to the arena at [https://nexplay.vercel.app](https://nexplay.vercel.app) (or `nexplay.tape`).
2. Click **Connect Wallet** in the top navigation bar.
3. Select **OKX Web3 Wallet**. The app automatically detects `window.okxwallet` and prompts you to switch to **OKX X Layer Testnet (Chain ID 1952)**.
4. If you need testnet gas, grab free OKB from the [OKX Faucet](https://www.okx.com/xlayer/faucet).

#### B. Claiming Your `.tape` Decentralized Identity
1. Click your wallet chip in the top right and select **Claim .tape Name**.
2. Enter your desired handle (e.g. `champion`).
3. Click **Register on OKX X Layer**. The transaction writes directly to `TapeNameResolver.sol`, binding `champion.tape` to your wallet address and ERC-6551 Backpack.

#### C. Playing a Live Blitz Match
1. Select a game from the home arena (**Chess 3D**, **Checkers 3D**, or **Ludo 3D**).
2. Choose **Live Match (Ranked)**.
3. The WebSocket matchmaking pool pairs you with a player of similar Skill Rating (SR) within 5 seconds.
4. The 3D board loads at 60 FPS with live clocks, interactive sound FX, move history logs, and voice/chat drawers.
5. Deliver checkmate or capture all pieces. The victory screen confirms your **+$NEX gained** and updated **Skill Rating (SR)**, accompanied by the verified **TapeOut Circuit Seal**.

#### D. Claiming Tournament Prizes
1. Enter an active tournament bracket from the **Tournaments** tab.
2. Win your Quarterfinal, Semifinal, and Grand Final matches.
3. The `TournamentPrizeEscrow.sol` contract automatically distributes your 70% 1st place share directly to your wallet. Click **Inspect Certificate** or **View Payout on OKLink Explorer** on the champion screen to view the on-chain payout transaction.

---

### 2. For Tournament Organizers & DAOs

#### A. Creating a Tournament
1. Navigate to `/tournaments/create`.
2. Select your game (**Chess**, **Checkers**, or **Ludo**) and bracket size (**4, 8, 16, or 32 Players**).
3. Set tournament parameters:
   - Match duration (e.g. 5 min Blitz)
   - Entry requirements (Open vs. NFT Gated)
   - Sponsoring currency (**OKB** or **USDT**)
4. Fund the tournament prize pool. Your deposit locks into `TournamentPrizeEscrow.sol` with a transparent on-chain escrow receipt.

#### B. Automated Tournament Execution
* **Registration**: Players register via their `.tape` handles or connected wallets.
* **Check-In**: A 5-minute pre-match window ensures only active participants are seeded into the bracket.
* **Auto-Forfeit Resolution**: If a registered player fails to make a move within their turn clock, the background worker automatically awards the win to the active opponent.
* **Atomic Settlement**: As soon as the final checkmate is certified by `CircuitRefereeVerifier.sol`, the escrow contract distributes the prize pool (70% to champion, 30% to runner-up, 2.5% protocol fee) with zero human intervention required.

---

## 🛠️ Local Development & Testing

### 1. Prerequisites
* **Node.js** v18 or v20
* **npm** or **yarn**
* **OKX Web3 Wallet** extension

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/Expat-Q/NexPlay.git
cd NexPlay

# Install frontend dependencies
npm install

# Install backend dependencies
cd backend && npm install && cd ..
```

### 3. Environment Variables
Copy the example environment template:
```bash
cp .env.example .env.local
```

Ensure the following keys are present in `.env.local`:
```env
NEXT_PUBLIC_DEFAULT_CHAIN_ID=1952
NEXT_PUBLIC_NETWORK_CHAIN_ID=1952
NEXT_PUBLIC_NETWORK_NAME="OKX X Layer Testnet"

NEXT_PUBLIC_XLAYER_ESCROW_ADDRESS=0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3
NEXT_PUBLIC_XLAYER_VERIFIER_ADDRESS=0x4A591bD5f4bf04f68B84475189Efe4753aC67962
NEXT_PUBLIC_XLAYER_RESOLVER_ADDRESS=0x4D769022E37947d528947eD2FDf0e851801CE8dE
NEXT_PUBLIC_XLAYER_REGISTRY_ADDRESS=0xe66174246Ce21C33f0469617766CA7224da94d67

NEXT_PUBLIC_BACKEND_API_URL=http://localhost:8080
NEXT_PUBLIC_WS_URL=http://localhost:8080
```

### 4. Running the Development Stack
```bash
# Terminal 1: Start Node.js API Gateway & Socket Server
node backend/src/index.js

# Terminal 2: Start Next.js Development Server
npm run dev
```
Open `http://localhost:3000` (or `http://localhost:3002`) in your browser.

---

### 5. Verification Commands
```bash
# Run strict TypeScript compilation check (0 errors)
npx tsc --noEmit

# Run TapeOut digital logic circuit simulation & tests
node backend/src/scripts/verifyUniversalCircuit.js

# Verify DeWEB container packaging
node scripts/deweb-package.js
```

---

## 🚀 Production Deployment Specifications

NexPlay is pre-configured for seamless production hosting on **Vercel** (frontend) and **Render / Railway** (WebSocket gateway):

### Vercel (Frontend)
* **Framework Preset**: Next.js
* **Build Command**: `npm run build`
* **Output Directory**: `.next`
* **Environment Variables**:
  - `NEXT_PUBLIC_DEFAULT_CHAIN_ID=1952`
  - `NEXT_PUBLIC_NETWORK_CHAIN_ID=1952`
  - `NEXT_PUBLIC_NETWORK_NAME="OKX X Layer Testnet"`
  - `NEXT_PUBLIC_XLAYER_ESCROW_ADDRESS=0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3`
  - `NEXT_PUBLIC_XLAYER_VERIFIER_ADDRESS=0x4A591bD5f4bf04f68B84475189Efe4753aC67962`
  - `NEXT_PUBLIC_XLAYER_RESOLVER_ADDRESS=0x4D769022E37947d528947eD2FDf0e851801CE8dE`
  - `NEXT_PUBLIC_BACKEND_API_URL=https://<your-render-backend>.onrender.com`
  - `NEXT_PUBLIC_WS_URL=https://<your-render-backend>.onrender.com`

### Render (Backend Gateway)
* **Environment**: Node.js
* **Build Command**: `cd backend && npm install`
* **Start Command**: `node backend/src/index.js`
* **Health Check Endpoint**: `/api/health`

---

## 📄 License

Distributed under the **MIT License**. See [`LICENSE`](LICENSE) for details.

Built with pride for the **OKX X Layer Build X-Series: TapeOut Accelerate Hackathon**.
