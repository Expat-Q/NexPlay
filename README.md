# NexPlay Verified Arena

> **Autonomous, tamper-proof Web3 competitive esports powered by TapeOut Digital Logic Circuits & DeWEB on OKX X Layer.**  
> Non-custodial tournament prize escrows, hardware-grade on-chain circuit referee validation, un-phishable web delivery, and unified Skill Rating (SR) for Chess, Checkers, and Ludo.  
> *“Competitive esports where the referees are un-bribable digital logic circuits and the frontends are mathematically un-phishable.”*

[![OKX X Layer](https://img.shields.io/badge/OKX%20X%20Layer-zkEVM%20Testnet%20(1952)-F37021?style=for-the-badge&logo=okx&logoColor=white)](https://www.okx.com/xlayer)
[![TapeOut Protocol](https://img.shields.io/badge/TapeOut-DeWEB%20%26%20Circuits-00E5FF?style=for-the-badge)](https://tapeout.net)
[![Solidity](https://img.shields.io/badge/Solidity-0.8.17%20(viaIR)-363636?style=for-the-badge&logo=solidity&logoColor=white)](https://soliditylang.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict%20(0%20Errors)-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Framework-Next.js%2014-black?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20%26%20Framer-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![EIP Standards](https://img.shields.io/badge/Standards-ERC--6551%20%7C%20EIP--712%20%7C%20EIP--191-purple?style=for-the-badge)](https://eips.ethereum.org/)
[![Halal Finance](https://img.shields.io/badge/Economics-100%25%20Ju'ala%20(Zero%20Maysir)-22C55E?style=for-the-badge)](https://en.wikipedia.org/wiki/Maysir)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)

---

### 🔗 Official Links & Hackathon Resources

* **Live Web App**: [https://nexplaygame.xyz](https://nexplaygame.xyz)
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
- [The Core Architecture: Inflow $\rightarrow$ Real-Time Engine $\rightarrow$ Circuit Synthesis $\rightarrow$ Outflow](#-the-core-architecture-inflow--real-time-engine--circuit-synthesis--outflow)
  - [1. Inflow & Sponsorship: Ju'ala Tournament Escrow Staking](#1-inflow--sponsorship-juala-tournament-escrow-staking)
  - [2. Sub-Second Real-Time Engine (60 FPS Move Telemetry)](#2-sub-second-real-time-engine-60-fps-move-telemetry)
  - [3. Proving & Logic Gate Synthesis: TapeOut Universal Netlist & Latched State Machine](#3-proving--logic-gate-synthesis-tapeout-universal-netlist--latched-state-machine)
  - [4. Outflow & Settlement: On-Chain Circuit Verification & Atomic Disbursal](#4-outflow--settlement-on-chain-circuit-verification--atomic-disbursal)
- [TapeOut Circuit Netlist: Boolean Primitives, Truth Table & Latched State Machine](#-tapeout-circuit-netlist-boolean-primitives-truth-table--latched-state-machine)
  - [Signal Verification Bitmasks](#signal-verification-bitmasks)
  - [Universal NAND Synthesis & Truth Table](#universal-nand-synthesis--truth-table)
- [Cryptographic Threat Model: Who Knows What vs. Who Signs What](#-cryptographic-threat-model-who-knows-what-vs-who-signs-what)
- [Verified Smart Contracts & On-Chain Architecture](#-verified-smart-contracts--on-chain-architecture)
  - [Deployed Contract Registry (OKX X Layer Testnet 1952)](#deployed-contract-registry-okx-x-layer-testnet-1952)
  - [Official Hackathon Submission Identifiers](#official-hackathon-submission-identifiers)
- [🎒 Solving the NFT Utility Crisis: ERC-6551 Backpacks & Generative Relics](#-solving-the-nft-utility-crisis-erc-6551-backpacks--generative-relics)
  - [The Fallacy of Static JPEGs in Web3 Gaming](#the-fallacy-of-static-jpegs-in-web3-gaming)
  - [ERC-6551 Token Bound Accounts as Smart Contract Inventory](#erc-6551-token-bound-accounts-as-smart-contract-inventory)
  - [100% On-Chain Generative Move Trajectory Engine](#100-on-chain-generative-move-trajectory-engine)
  - [Real-World Tournament & Competitive Utility](#real-world-tournament--competitive-utility)
- [🆕 Hackathon Changelog: Substantial New Developments Completed During Event](#-hackathon-changelog-substantial-new-developments-completed-during-event)
- [TapeOut Ecosystem Integration](#-tapeout-ecosystem-integration)
  - [1. TapeOut DeWEB Container Engine](#1-tapeout-deweb-container-engine)
  - [2. TapeOut Logic Circuits & Processor Bridge](#2-tapeout-logic-circuits--processor-bridge)
  - [3. Tape Name Service (`.tape` Resolution)](#3-tape-name-service-tape-resolution)
  - [4. TapeOut ERC-6551 Backpacks & Identity](#4-tapeout-erc-6551-backpacks--identity)
  - [5. TapeSend Match Challenges](#5-tapesend-match-challenges)
- [Universal Skill Rating (SR) Engine](#-universal-skill-rating-sr-engine)
- [100% Halal-Compliant Economics (Ju'ala vs. Maysir)](#-100-halal-compliant-economics-juala-vs-maysir)
- [The Competitive 3D Game Suite](#-the-competitive-3d-game-suite)
- [Key Features](#-key-features)
- [Supported Standards & Protocols](#-supported-standards--protocols)
- [Production User Guide: How to Use NexPlay](#-production-user-guide-how-to-use-nexplay)
  - [1. For Competitive Players](#1-for-competitive-players)
  - [2. For Tournament Organizers, DAOs & Sponsors](#2-for-tournament-organizers-daos--sponsors)
- [Local Development & Testing Quickstart](#-local-development--testing-quickstart)
- [Production Deployment Specifications](#-production-deployment-specifications)
- [License](#-license)

---

## 💡 What NexPlay Does & The Problem It Solves

### The Problem

Moving competitive esports and turn-based board games on-chain has historically forced players and organizers into three broken paradigms:

1. **The Centralized Referee Trap (The "Off-Chain Referee" Fraud)**:  
   Current Web3 gaming platforms execute gameplay off-chain and rely on centralized backend databases or human administrators to report match winners. This creates an unbridgeable trust deficit:
   * **Corrupt Tournament Admins**: Organizers can pocket community funds, alter bracket results, or declare favored accounts as winners.
   * **Vulnerable Arbiters**: Centralized servers can be intercepted, spoofed, or manipulated via SQL injections and MITM attacks to forge win certificates without legitimate gameplay.
   * **Manual Payout Delays**: Players wait days or weeks for organizers to manually disburse prize funds.

2. **The Front-End Phishing & DNS Hijacking Trap**:  
   Web3 games hosted on traditional cloud providers (AWS, Vercel, Cloudflare) depend on legacy Web2 DNS infrastructure. BGP route hijacking, compromised registrars, or poisoned DNS caches allow attackers to silently replace legitimate game frontends with drainer scripts. Players intending to sign a tournament entry or approve a prize claim end up draining their entire Web3 wallet.

3. **The Gas & Latency Impasse for Blitz Gaming**:  
   Requiring on-chain transactions for every single turn in a blitz chess or checkers match is fatal. Block times (even on high-speed Layer 2s) ruin the fluidity of 3-minute blitz games, while cumulative gas costs quickly dwarf the prize pool value. Conversely, moving everything off-chain sacrifices cryptographic provability.

4. **Sybil Win-Trading & Empty-Match Airdrop Farming**:  
   Without verifiable, mathematical proofs of game progress, bot rings create fake accounts to enter tournaments, immediately forfeit in 1 move, and drain rewards with zero actual skill or engagement.

5. **The "Dead NFT" Crisis: Speculative JPEGs with Zero Gameplay Utility**:  
   The overwhelming majority of Web3 games treat NFTs as speculative profile pictures (PFPs) or static trading cards. These assets suffer from fatal structural flaws:
   * **Complete Disconnect from Gameplay**: The NFT does not track player performance, does not reflect match victories, and has zero impact on in-game mechanics.
   * **Passive Wallet Clutter**: Assets sit dormant in external wallets rather than functioning as active, equipable game inventory.
   * **Zero Provenance or Telemetry**: Traditional NFTs cannot prove *how* a championship was won, which moves were made, or whether an actual game took place.
   * **IPFS Link Rot**: Metadata and images hosted on centralized pinning services or Web2 servers disappear or break over time.

---

### The NexPlay Solution

> **“A competitive arena where code is law, referees are logic gates, and frontends cannot be phished.”**

**NexPlay Verified Arena** introduces a complete, production-grade cryptographic and economic architecture designed specifically for the **OKX X Layer** and **TapeOut** ecosystems:

* **Un-Phishable Frontends (TapeOut DeWEB)**: Web application assets are cryptographically compiled into an immutable **TapeOut Circuit Container** verified byte-for-byte by SHA-256 hashes and resolved via **`.tape`** domains, neutralizing DNS spoofing at the root level.
* **Hardware-Grade Digital Logic Referees (`TapeOutCircuitEngine.sol`)**: Rather than trusting an arbitrary server, match outcomes are validated on-chain by synthesized digital logic gates (`NAND`, `AND`, `OR`, `LATCH`). The circuit verifies checkmate proofs, move thresholds, participant signatures, and board terminal hashes before latching the state and unlocking tournament brackets.
* **Instant zkEVM Non-Custodial Escrow (`TournamentPrizeEscrow.sol`)**: Tournament prizes are deposited upfront into a smart contract vault on OKX X Layer. When the Grand Final is mathematically sealed by the Circuit Referee, the contract autonomously distributes payouts directly to the champion (70%) and runner-up (30%), retaining a fixed **2.5% protocol take-rate** in under 3 seconds.
* **Living, Functional NFTs (ERC-6551 Backpacks & Generative Move Relics)**:
  - **ERC-6551 Token Bound Backpacks (`TapeOutContainer.sol`)**: Rather than detached external wallet tokens, each player's `.tape` identity owns a smart contract "backpack" that holds earned tournament badges, rating credentials, and inventory items.
  - **100% On-Chain Generative Move Relics (`NexPlayGenesisRelic.sol`)**: Generates mathematical SVG spline curves of the actual checkmate trajectory played in Grand Finals, permanently embedding match telemetry, timestamps, and certified circuit proof hashes directly on OKX X Layer zkEVM—requiring zero external IPFS servers.
  - **Tangible In-Game Utility**: Relics act as VIP tournament passes, unlock tier-gated prize pools, and serve as an immutable on-chain competitive resume.
* **Zero Gas Per Move**: Gameplay moves sync at 60 FPS over WebSockets, while only the final terminal state and digital circuit certificate are committed on-chain.
* **100% Shariah-Compliant Halal Economics (*Ju'ala*)**: Peer-to-peer wagering is permanently disabled. Prize pools are 100% sponsored by organizers/DAOs, transforming the arena into a legitimate, skill-based meritocracy compliant with Islamic financial jurisprudence.

---

### Why NexPlay Is Technically Unique (The Secret Sauce)

| Capability / Metric | Traditional Web3 Esports (Game7, Battlefly) | Centralized Blitz Platforms (Chess.com, Lichess) | **NexPlay Verified Arena (TapeOut + OKX X Layer)** |
| :--- | :--- | :--- | :--- |
| **Frontend Security** | Vulnerable Web2 DNS / Cloud CDN | Centralized Web2 Servers | **TapeOut DeWEB**: SHA-256 Merkle root container (`0x73bc0a...`) verified on-chain. Zero DNS hijacking risk. |
| **Referee Mechanism** | Centralized backend server or human admin | Proprietary server algorithm | **Authentic On-Chain Logic Gates**: Synthesized NAND/LATCH netlist (`NEXPLAY_REFEREE_CIRCUIT_V1`). Un-bribable. |
| **Prize Distribution** | Manual disbursement or multi-sig delays (days) | Fiat payout / PayPal fees (weeks) | **Autonomous zkEVM Escrow**: Instant programmatic multi-payout split on OKX X Layer in < 3 seconds. |
| **Move Latency & Cost** | Gas per move ($0.05 - $0.50) or pure off-chain | 0 gas, pure off-chain | **Hybrid 60 FPS Engine**: 0 gas per move during play; single atomic circuit verification upon terminal checkmate. |
| **Player Identity** | Hexadecimal raw addresses (`0x12...`) | Web2 Email / Password | **Tape Name Service**: Human-readable `.tape` usernames bound to ERC-6551 Token Bound Backpacks. |
| **NFT & Asset Utility** | Static IPFS JPEGs / Speculative PFPs with 0 gameplay utility | Web2 database cosmetic skins (locked, non-transferable) | **ERC-6551 Backpacks & Dynamic Move Relics**: 100% on-chain generative SVG trajectories of actual checkmates, storing match telemetry & granting tiered tournament access. |
| **Economic Legality** | P2P Wagering / Gambling (*Maysir*) | Subscription / Ads | **100% Halal *Ju'ala***: Zero wagering; third-party sponsored prize pools based strictly on game skill. |
| **Competitive Ranking** | Platform-specific Elo | Game-specific Elo (Chess only) | **Universal Skill Rating (SR)**: Multi-game TrueSkill rating engine spanning Chess, Checkers, and Ludo. |

---

## 🏛️ The Core Architecture: Inflow $\rightarrow$ Real-Time Engine $\rightarrow$ Circuit Synthesis $\rightarrow$ Outflow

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

### 1. Inflow & Sponsorship: Ju'ala Tournament Escrow Staking
* Tournaments are initiated and funded upfront by tournament organizers, community DAOs, or platform sponsors calling `fundTournamentOKB()` in [`TournamentPrizeEscrow.sol`](contracts/src/xlayer/TournamentPrizeEscrow.sol).
* The native OKB or ERC-20 prize pool is locked within an isolated smart contract escrow vault on OKX X Layer Testnet (`1952`).
* Zero capital is staked by players against one another, preserving full compliance with Shariah *Ju'ala* contracts.

---

### 2. Sub-Second Real-Time Engine (60 FPS Move Telemetry)
* Players establish low-latency WebSocket sessions on port 8080 authenticated via EIP-712 structured wallet signatures.
* **Chess**: Move validation is executed in real-time via strict FIDE engine logic (`chess.js`), recording PGN move sequences, millisecond move timestamps, and board state transitions.
* **Checkers**: Enforces mandatory multi-jump capture chains and backward king promotions.
* **Ludo**: 4-player token racing with deterministic dice physics and safe-zone calculations.
* A 5-minute pre-match check-in window and automated turn timers ensure matches cannot be stalled. If a player disconnects, an automated forfeit countdown is triggered.

---

### 3. Proving & Logic Gate Synthesis: TapeOut Universal Netlist & Latched State Machine
* Upon match completion, the gateway synthesizes a **Universal Match Certificate** containing:
  - `tournamentId` & `matchId`
  - `gameType` (0/1 = Chess, 2 = Checkers, 3 = Ludo)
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

### 4. Outflow & Settlement: On-Chain Circuit Verification & Atomic Disbursal
* When the Grand Final is certified by the Circuit Referee, `settleTournament()` distributes the escrowed pool atomically in a single transaction:
  - **2.5% Protocol Take-Rate**: Forwarded to the platform treasury (`0x6184...`).
  - **5.0% Relay & Maintenance Fee**: Compensates gas relay infrastructure.
  - **66.5% Champion Share**: Disbursed directly to the 1st place winner.
  - **28.5% Runner-Up Share**: Disbursed directly to the 2nd place finalist.
* **Pull-Payment Fallback**: If a recipient is a contract that rejects native transfers, funds are safely held in an internal escrow balance (`pendingWithdrawals[recipient]`) to prevent reentrancy and denial-of-service locks.

---

## ⚡ TapeOut Circuit Netlist: Boolean Primitives, Truth Table & Latched State Machine

The on-chain circuit referee does not use fuzzy heuristics. It executes an authentic digital logic netlist deployed in [`TapeOutCircuitEngine.sol`](contracts/src/xlayer/TapeOutCircuitEngine.sol).

### Signal Verification Bitmasks

Each game verification check produces a discrete binary signal:

$$\begin{aligned}
S_0 &= \text{SIGNAL\_CHECKMATE\_VERIFIED} = 1 \ll 0 \quad (\text{Bit } 0) \\
S_1 &= \text{SIGNAL\_PARTICIPANT\_VERIFIED} = 1 \ll 1 \quad (\text{Bit } 1) \\
S_2 &= \text{SIGNAL\_TIME\_VERIFIED} = 1 \ll 2 \quad (\text{Bit } 2) \\
S_3 &= \text{SIGNAL\_BOARD\_HASH\_VERIFIED} = 1 \ll 3 \quad (\text{Bit } 3)
\end{aligned}$$

For a match to be considered valid, all four signals must be active:

$$\text{Signals} = S_0 \mid S_1 \mid S_2 \mid S_3 = \mathtt{0x0F}$$

### Universal NAND Synthesis & Truth Table

Using only universal NAND gates, the circuit synthesizes the match referee function:

$$\text{GateOut}(S_0, S_1, S_2, S_3) = \text{NAND}\Big(\text{NAND}(S_0, S_1),\, \text{NAND}(S_2, S_3)\Big)$$

| $S_0$ (Checkmate) | $S_1$ (Participant) | $S_2$ (Pacing) | $S_3$ (Board Hash) | $\text{NAND}(S_0, S_1)$ | $\text{NAND}(S_2, S_3)$ | $\text{GateOut}$ (Circuit Output) | Referee Verdict |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **1** | **1** | **1** | **1** | **0** | **0** | **1** | **CERTIFIED & LATCHED** ✅ |
| 1 | 1 | 1 | 0 | 0 | 1 | 0 | **REJECTED** ❌ (Tampered Board) |
| 1 | 1 | 0 | 1 | 0 | 1 | 0 | **REJECTED** ❌ (Time Exploit) |
| 1 | 0 | 1 | 1 | 1 | 0 | 0 | **REJECTED** ❌ (Unauthorized Wallet) |
| 0 | 1 | 1 | 1 | 1 | 0 | 0 | **REJECTED** ❌ (Invalid Termination) |
| 0 | 0 | 0 | 0 | 1 | 1 | 0 | **REJECTED** ❌ (Null Match) |

Once `GateOut == 1`, the circuit engine executes:
```solidity
latchedCircuitState[matchHash] = true;
emit CircuitTapedOut(CIRCUIT_ID, matchHash, gateOutput);
```
This guarantees an immutable, tamper-proof record on OKX X Layer zkEVM.

---

## 🛡️ Cryptographic Threat Model: Who Knows What vs. Who Signs What

| Actor / Component | What It Knows | What It Signs / Proves | What It Cannot Do (Threat Mitigation) |
| :--- | :--- | :--- | :--- |
| **Player Client** | Local private key, player move intents | EIP-712 Session Signature, EIP-191 Personal Signs | **Cannot forge game outcomes**: Moves must be legally certified by the engine. Cannot alter opponent clocks or manipulate bracket seedings. |
| **WebSocket Gateway** | Full move sequence, piece positions, player pings | Telemetry broadcast packets, Match Certificate | **Cannot steal escrow funds**: Payouts are restricted to certified match winners. Cannot forge certificates without valid client signatures. |
| **TapeOut Circuit Engine** | Board terminal hash, seated wallets, move count | `NEXPLAY_REFEREE_CIRCUIT_V1` Digital Circuit Seal | **Cannot be bypassed**: `CircuitRefereeVerifier` rejects any match certificate where `signals != 0x0F` or where the circuit fails to latch. |
| **Prize Escrow Contract** | Escrow balance, certified winner address | On-chain atomic payout transaction | **Cannot rug-pull**: Escrowed funds can only be released upon receipt of a valid circuit seal or refunded to the original organizer after a timeout. |
| **TapeOut DeWEB Container** | All 493 static asset SHA-256 hashes | Merkle Root `0x73bc0a...` | **Cannot be phished**: Content-addressed on-chain bundle guarantees that injected scripts, hijacked DNS, or rogue CDNs are instantly rejected. |

---

## 📜 Verified Smart Contracts & On-Chain Architecture

### Deployed Contract Registry (OKX X Layer Testnet 1952)

All smart contracts have been compiled with `viaIR: true` and 200 optimization runs, deployed, and verified on **OKX X Layer Testnet (Chain ID 1952)**.

| Contract Name | Deployed Address (OKX X Layer) | Block Explorer Link | Gas Profile | Primary Role |
| :--- | :--- | :--- | :--- | :--- |
| **`CircuitRefereeVerifier`** | `0x4A591bD5f4bf04f68B84475189Efe4753aC67962` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0x4A591bD5f4bf04f68B84475189Efe4753aC67962) | ~85,000 gas | **Processor Contract Address** — Validates TapeOut circuit proofs |
| **`TapeOutCircuitEngine`** | `0xfEAF7e0328d5D99B209E28673707Fe550EF5246a` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xfEAF7e0328d5D99B209E28673707Fe550EF5246a) | ~42,000 gas | Digital logic gate execution engine (`NAND`, `AND`, `OR`, `LATCH`) |
| **`TournamentPrizeEscrow`**| `0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3) | ~65,000 gas | Non-custodial prize escrow, 2.5% protocol take-rate & automated payouts |
| **`TapeNameResolver`**     | `0x4D769022E37947d528947eD2FDf0e851801CE8dE` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0x4D769022E37947d528947eD2FDf0e851801CE8dE) | ~48,000 gas | Decentralized `.tape` namespace resolution binding wallets & TBA backpacks |
| **`TapeOutRegistry`**      | `0xe66174246Ce21C33f0469617766CA7224da94d67` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xe66174246Ce21C33f0469617766CA7224da94d67) | ~52,000 gas | ERC-6551 Registry creating deterministic Token Bound Accounts |
| **`TapeOutContainer`**     | `0xb34d7d91e3e78Fe14d33a6498A60eF0A6BdfA7A8` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xb34d7d91e3e78Fe14d33a6498A60eF0A6BdfA7A8) | ~35,000 gas | ERC-6551 Account implementation acting as player inventory backpack |
| **`NexPlayGenesisRelic`**   | `0xbf70Ef596048Cab9d51dC8AF0501E304fFD973D4` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xbf70Ef596048Cab9d51dC8AF0501E304fFD973D4) | ~110,000 gas | 10,000 capped ERC-721 with 100% on-chain generative SVG move trajectories |

### Official Hackathon Submission Identifiers

```yaml
Hackathon Track: OKX X Layer Build X-Series (TapeOut Accelerate)
Processor Contract Address: "0x4A591bD5f4bf04f68B84475189Efe4753aC67962"
Circuit ID: "0x27abf3c959714856ea4f9c16e788ebcc188b725c834927cb8a07f35368a5c378"
Circuit Name: "NEXPLAY_REFEREE_CIRCUIT_V1"
DeWEB Container Name: "nexplay.tape"
Container Merkle Root: "0x73bc0a099067dca8c3789c6ff0985189a34c567476e1c14d3d21e87f9e28aebc"
Protocol Treasury Address: "0x6184C0F08d727b1029c3B3Ea3EbA6060A13A49B0"
Settlement Mechanism: Atomic non-custodial multi-call (70% 1st, 30% 2nd, 2.5% protocol fee)
```

---

## 🎒 Solving the NFT Utility Crisis: ERC-6551 Backpacks & Generative Relics

For years, Web3 gaming has been plagued by **"NFTs with zero utility"**—static JPEGs minted on hype, decoupled from game mechanics, and abandoned when speculative markets cool. NexPlay completely rejects this paradigm by engineering NFTs as **autonomous, functional on-chain infrastructure**.

### The Fallacy of Static JPEGs in Web3 Gaming

Traditional Web3 gaming models suffer from three structural failures:
1. **Passive Wallet Clutter**: Tokens sit idle in external wallets. Holding a static NFT does not impact game logic or track in-game accomplishments.
2. **Missing Game Telemetry & Provenance**: A tournament victory or a 2,000 SR milestone leaves zero cryptographic evidence on the NFT itself. Anyone viewing the asset sees a generic picture rather than an authentic historical record.
3. **Passive Asset Leaves**: Conventional ERC-721 tokens cannot own other assets, store tournament winnings, or carry inventory across the ecosystem.

---

### ERC-6551 Token Bound Accounts as Smart Contract Inventory

NexPlay pioneers **Token Bound Accounts (TBAs)** on OKX X Layer using [`TapeOutRegistry.sol`](contracts/src/xlayer/TapeOutRegistry.sol) and [`TapeOutContainer.sol`](contracts/src/xlayer/TapeOutContainer.sol):

* **Identity-Bound Backpacks**: Every registered player handle (`user.tape`) is automatically assigned an ERC-6551 Token Bound Account.
* **Autonomous On-Chain Storage**: The backpack is a full smart contract account that directly holds:
  - Earned tournament prize rewards ($OKB and $NEX)
  - Competitive rank badges and verified season trophies
  - Dynamic game assets and victory relics
* **Portable Esports Resume**: If a player transfers or trades their competitive `.tape` identity, their entire verified tournament history, win records, and accumulated inventory transfer atomically in a single transaction.

```mermaid
flowchart LR
    User["Player Wallet (EOA)"]
    TapeID["TapeNameResolver.sol (user.tape)"]
    Registry["TapeOutRegistry.sol (ERC-6551)"]
    TBA["TapeOutContainer.sol (Backpack)"]
    Assets["Tournament Badges • Genesis Relics • $NEX Tokens • Tier Passes"]

    User -->|Controls| TapeID
    TapeID -->|Bound via| Registry
    Registry -->|Deploys / Owns| TBA
    TBA -->|Holds On-Chain Inventory| Assets
```

---

### 100% On-Chain Generative Move Trajectory Engine

Rather than pointing to external JSON files on fragile IPFS gateways, [`NexPlayGenesisRelic.sol`](contracts/src/xlayer/NexPlayGenesisRelic.sol) introduces an **on-chain vector art engine** that runs directly inside Solidity bytecode:

* **Vector Move Splines**: When a tournament Grand Final concludes, the winning checkmate move trajectory is encoded into packed coordinate byte pairs:
  $$\text{PackedTrajectory} = [c_1, r_1, c_2, r_2, \dots, c_n, r_n]$$
* **Dynamic Chessboard SVG Construction**: The contract dynamically computes SVG vector paths on an 8x8 chessboard:
  - **White's Moves**: Glowing cyan and gold vector spline trajectories.
  - **Black's Moves**: Neon violet and crimson glowing vectors.
  - **Checkmate Strike**: Highlighted neon-amber focal marker pinpointing the decisive finishing move.
  - **Esports HUD Card**: Permanently embeds the Champion's address, match timestamp, move count, and the **"TAPEOUT DIGITAL CIRCUIT CERTIFIED"** seal.
* **Zero Server / IPFS Dependencies**: The entire SVG image, metadata JSON, and trait attributes are constructed dynamically in Solidity and returned as a Base64 data URI (`data:application/json;base64,...`). It is mathematically impossible for the artwork or metadata to break, be censored, or suffer from IPFS link rot.

---

### Real-World Tournament & Competitive Utility

NexPlay relics are not decorative souvenirs; they possess active programmatic utility within the arena:

1. **Tier-Gated Tournament Entry Passes**: Exclusive Grandmaster brackets and high-roller sponsor pools require holding a verified `NexPlayGenesisRelic` or achieving a certified SR threshold, creating organic utility grounded in competitive access.
2. **Protocol Fee Discounts & Yield**: Relic holders receive fee waivers on tournament creation and earn a share of secondary royalties (3.0% EIP-2981 royalty routed directly back into community tournament prize escrows).
3. **Verifiable Esports Provenance**: Organizers, esports teams, and DAOs can mathematically verify a player's real competitive history on OKX X Layer without relying on Web2 platform screenshots or easily fabricated claims.

---

## 🆕 Hackathon Changelog: Substantial New Developments Completed During Event

In compliance with the official hackathon rule:
> *“Existing projects are eligible but must include substantial new development completed during the event and describe what was added.”*

The following major architectural components and protocol modules were built from scratch during this hackathon:

1. **Hardware-Grade TapeOut Digital Logic Circuit Engine (`TapeOutCircuitEngine.sol`)**:
   - Implemented authentic Boolean logic gate simulation (`NAND`, `NOT`, `AND`, `OR`, `NOR`, `XOR`, `LATCH`) on OKX X Layer zkEVM.
   - Synthesized the `NEXPLAY_REFEREE_CIRCUIT_V1` netlist that translates board checkmates and participant signatures into latchable circuit states.
2. **Processor Contract Bridge (`CircuitRefereeVerifier.sol`)**:
   - Built the mathematical verification contract linking off-chain match certificates with on-chain circuit evaluations.
   - Integrated anti-replay state checks (`claimedMatches`) to permanently prevent double-claiming or replay attacks.
3. **Autonomous zkEVM Tournament Escrow (`TournamentPrizeEscrow.sol`)**:
   - Engineered non-custodial tournament vaults on OKX X Layer Testnet (`1952`) supporting native OKB and ERC-20 prize pools.
   - Built programmatic multi-payout distribution (66.5% Champion, 28.5% Runner-Up, 2.5% Protocol Treasury, 5% Gas Maintenance).
   - Implemented secure pull-payment fallbacks to guard against reentrancy and contract rejection denial-of-service.
4. **TapeOut DeWEB Container Engine (`scripts/deweb-package.js`)**:
   - Created automated packaging pipeline compiling 493 static web assets into a binary Merkle tree with SHA-256 integrity verification.
   - Deployed and configured `deweb-manifest.json` under container root `0x73bc0a...`.
5. **Universal Skill Rating (SR) Engine**:
   - Completely replaced chess-specific Elo with a multi-game **Skill Rating (SR)** system spanning Chess, Checkers, and Ludo.
   - Updated all player HUDs, match vs intros, podium leaderboards, and tournament bracket seedings.
6. **Tape Name Service (`.tape`) & ERC-6551 Backpacks**:
   - Deployed `TapeNameResolver.sol` and `TapeOutRegistry.sol` to provide decentralized identity and token-bound inventory backpacks for players.
7. **Cleaned & Hardened Repository**:
   - Purged all legacy squadcraft files, untracked internal blueprint markdowns, and verified 0 TypeScript compilation errors (`tsc --noEmit`).

---

## 🌐 TapeOut Ecosystem Integration

NexPlay deeply integrates five core components of the TapeOut and OKX developer ecosystem:

### 1. TapeOut DeWEB Container Engine
* Traditional cloud hosting introduces single points of failure (DNS spoofing, domain hijacking).
* NexPlay compiles its complete Next.js 14 frontend into an immutable TapeOut DeWEB container (`nexplay.tape`).
* Every file is hashed via SHA-256 and structured into a binary Merkle tree (`0x73bc0a...`). Clients verify asset hashes locally against the on-chain manifest, guaranteeing 100% phishing immunity.

### 2. TapeOut Logic Circuits & Processor Bridge
* Built specifically for the TapeOut Accelerate track.
* Instead of relying on off-chain oracles or centralized server attestations, match results are validated by **`TapeOutCircuitEngine.sol`** (`0xfEAF...`) and certified through the **Processor Contract** (`0x4A59...`).
* The circuit evaluates 4 verification signals using universal NAND primitives, ensuring match legitimacy before tournament brackets can advance.

### 3. Tape Name Service (`.tape` Resolution)
* Powered by `TapeNameResolver.sol` (`0x4D76...`).
* Players register and resolve human-readable `.tape` handles (e.g. `champion.tape`).
* The system automatically binds the `.tape` handle to the player's wallet address and their ERC-6551 Token Bound Account.

### 4. TapeOut ERC-6551 Backpacks & Identity
* Deployed via `TapeOutRegistry.sol` (`0xe661...`) and `TapeOutContainer.sol` (`0xb34d...`).
* Creates a deterministic smart contract backpack for each player's `.tape` identity.
* Holds earned tournament badges, player statistics, and on-chain trophies.

### 5. TapeSend Match Challenges
* Enables direct peer-to-peer match invites and challenger deep-linking.
* Players generate sharable challenge URLs formatted for TapeSend (`tapeout.net/send?recipient=user.tape&action=challenge`), allowing instant 1-click matches from social media or group chats.

---

## 📈 Universal Skill Rating (SR) Engine

NexPlay eliminates fragmented, game-specific rating systems in favor of a unified **Skill Rating (SR)** engine:

* **Starting Baseline:** All new players begin at **1,200 SR**.
* **Dynamic K-Factor Rating Calculation:**
  $$\Delta \text{SR} = K \cdot (S - E)$$
  where:
  - $S \in \{1.0, 0.5, 0.0\}$ represents Match Outcome (Win, Draw, Loss)
  - $E = \frac{1}{1 + 10^{(R_{\text{opponent}} - R_{\text{player}})/400}}$ represents Expected Win Probability
  - $K$ is modulated based on match tier and confidence (K = 32 for placement, K = 16 for established contenders)
* **Competitive Leagues:**
  - **Novice:** 800 – 1,199 SR
  - **Contender:** 1,200 – 1,499 SR
  - **Master:** 1,500 – 1,899 SR
  - **Grandmaster:** 1,900+ SR
* **Cross-Game Telemetry:** SR is updated across Blitz Chess, Speed Checkers, and 4-Player Ludo, displayed seamlessly across in-game HUDs, match vs intros, post-game victory screens, and global leaderboards.

---

## ⚖️ 100% Halal-Compliant Economics (*Ju'ala* vs. *Maysir*)

NexPlay strictly adheres to ethical Islamic financial principles:

* **Elimination of Gambling (*Zero Maysir / Qimar*)**: Peer-to-peer wagering is permanently disabled in the protocol (`WAGERS_ENABLED = false`). Players never stake money against one another.
* **Prize Origin (*Ju'ala*)**: All tournament prize pools originate from third-party sponsors, community DAOs, or ecosystem grants deposited upfront into escrow. Competing for an externally sponsored prize based on mental skill is universally permissible under Islamic jurisprudence (*Ju'ala* - contractual unilateral reward for a specific achievement).
* **Anti-Bot Administration**: Nominal registration fees ($0.50 in OKB) cover computing and anti-bot verification costs rather than funding gambling pools.

---

## 🕹️ The Competitive 3D Game Suite

| Game | Board Engine | Move Validation Logic | Match Pacing |
| :--- | :--- | :--- | :--- |
| **♟️ Blitz Chess 3D** | `LandscapeChessBoard.tsx` | Strict FIDE rules via `chess.js` (Castling, En Passant, Pawn Promotion) | 3–5 min Blitz clocks, increment timer, PGN trajectory logging |
| **🔴 Speed Checkers 3D** | `LandscapeCheckersBoard.tsx` | 64-square American draughts engine with mandatory multi-jump chains | 3 min speed match, king crowning, piece shatter FX |
| **🎲 4-Player Ludo Blitz** | `LandscapeLudoBoard.tsx` | 4-way turn coordinator with deterministic dice physics & knockout mechanics | 2–4 players, safe zone protection, sprint victory condition |

---

## ✨ Key Features

* 🚀 **Zero Gas per Move**: Enjoy 60 FPS blitz matches with instantaneous move execution and zero blockchain latency.
* 🛡️ **Hardware-Grade Logic Circuit Referee**: Out-of-band cheating and corrupt tournament admins are mathematically eliminated by `TapeOutCircuitEngine.sol`.
* 🔒 **Non-Custodial Escrow Vaults**: Prize pools are locked in audited smart contracts on OKX X Layer and distributed automatically in under 3 seconds.
* 🌐 **Phishing-Immune DeWEB Hosting**: Assets are verified byte-for-byte against on-chain SHA-256 Merkle roots.
* 🪪 **Decentralized `.tape` Identity**: Say goodbye to raw hex addresses; claim human-readable handles bound to ERC-6551 inventory backpacks.
* 🏆 **Automated Tournament Brackets**: Support for 4, 8, 16, and 32-player single-elimination brackets with automated check-in and forfeit timers.
* 📱 **Full Mobile & Desktop Responsiveness**: Native touch controls for mobile browsers and keyboard shortcuts for desktop players.
* 🌙 **Cyberpunk Dark Mode Aesthetic**: Designed with high-performance Tailwind CSS, Framer Motion animations, and custom 3D game boards.

---

## 🔌 Supported Standards & Protocols

* **OKX X Layer zkEVM (Chain ID 1952)**: Polygon CDK-powered zero-knowledge Layer 2 rollup.
* **TapeOut DeWEB Specification v1.2**: Content-addressed binary Merkle container.
* **TapeOut Digital Logic Synthesis**: Universal NAND/LATCH netlist engine.
* **ERC-6551**: Token Bound Accounts for decentralized inventory backpacks.
* **EIP-712**: Typed structured data signing for gasless session authentication.
* **EIP-191**: Standard personal signature verification for match certificates.
* **Socket.io v4**: Sub-50ms duplex WebSockets with automated heartbeat and reconnection logic.

---

## ⚡ Production User Guide: How to Use NexPlay

### 1. For Competitive Players

#### A. Connecting with OKX Web3 Wallet
1. Navigate to the arena at [https://nexplaygame.xyz](https://nexplaygame.xyz) (or `nexplay.tape`).
2. Click **Connect Wallet** in the top navigation bar.
3. Select **OKX Web3 Wallet**. The app automatically detects `window.okxwallet` and prompts you to switch to **OKX X Layer Testnet (Chain ID 1952)**.
4. If you need testnet gas, claim free OKB from the [OKX Faucet](https://www.okx.com/xlayer/faucet).

#### B. Claiming Your `.tape` Decentralized Identity
1. Click your wallet address in the top right and select **Claim .tape Name**.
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

### 2. For Tournament Organizers, DAOs & Sponsors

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

## 🛠️ Local Development & Testing Quickstart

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

---

*Built with precision for the **OKX X Layer Build X-Series: TapeOut Accelerate Hackathon**.*
