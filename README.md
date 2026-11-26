# ⚡ NexPlay Verified Arena
### *Autonomous, Tamper-Proof Web3 Competitive Board Game Esports on OKX X Layer & TapeOut DeWEB*

[![OKX X Layer](https://img.shields.io/badge/OKX%20X%20Layer-zkEVM%20(Chain%201952)-F37021?style=for-the-badge&logo=okx&logoColor=white)](https://www.okx.com/xlayer)
[![TapeOut Protocol](https://img.shields.io/badge/TapeOut-DeWEB%20%26%20Circuits-00E5FF?style=for-the-badge)](https://tapeout.net)
[![Solidity](https://img.shields.io/badge/Solidity-0.8.17-363636?style=for-the-badge&logo=solidity&logoColor=white)](https://soliditylang.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge)](LICENSE)

---

## 🌟 Executive Overview

**NexPlay Verified Arena** is an autonomous, tamper-proof Web3 competitive esports platform engineered for the **OKX X Layer Build X-Series: TapeOut Accelerate Hackathon**.

It transforms classic board games (**Chess 3D, Checkers 3D, and 4-Player Ludo**) into mathematically certified, self-governing competitive arenas where:
1. **Frontends are Un-Phishable (DeWEB):** Platform assets reside in an on-chain TapeOut Circuit Container verified byte-for-byte by SHA-256 hashes, neutralizing DNS hijacking and phishing vectors.
2. **Referees are Un-Bribable (Digital Logic Circuits):** Match certification, anti-collusion move thresholds, and winner declarations are deterministically evaluated by on-chain TapeOut digital logic gates (`NEXPLAY_REFEREE_CIRCUIT_V1`).
3. **Payouts are Non-Custodial & Instant (OKX X Layer):** Tournament prize pools escrowed in OKB or USDT settle within 3 seconds of circuit verification, automatically distributing winnings with a **2.5% protocol take-rate**.
4. **Economics are 100% Halal (*Ju'ala*):** Peer-to-peer wagering is eliminated (*zero Maysir/Qimar*). Prize pools are funded by sponsors and organizers, allowing players to compete strictly on game skill.
5. **Universal Multi-Game Ranking:** Replaces chess-specific Elo with a unified **Skill Rating (SR)** engine across all games.

---

## 🏛️ System Architecture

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

## 📜 Verified Smart Contracts (OKX X Layer Testnet - 1952)

All smart contracts have been compiled with Solidity `0.8.17` (IR optimizer enabled, 200 runs), deployed, and verified on the OKX X Layer zkEVM testnet.

| Contract Name | Address (OKX X Layer Testnet) | Explorer Link | Primary Role |
| :--- | :--- | :--- | :--- |
| **`CircuitRefereeVerifier`** | `0x4A591bD5f4bf04f68B84475189Efe4753aC67962` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0x4A591bD5f4bf04f68B84475189Efe4753aC67962) | **Processor Contract Address** — Validates TapeOut circuit signatures & match proofs |
| **`TapeOutCircuitEngine`** | `0xfEAF7e0328d5D99B209E28673707Fe550EF5246a` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xfEAF7e0328d5D99B209E28673707Fe550EF5246a) | Authentic on-chain logic gate engine (`NAND`, `AND`, `OR`, `LATCH`) |
| **`TournamentPrizeEscrow`**| `0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3) | Non-custodial prize escrow, 2.5% protocol take-rate & automated winner payouts |
| **`TapeNameResolver`**     | `0x4D769022E37947d528947eD2FDf0e851801CE8dE` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0x4D769022E37947d528947eD2FDf0e851801CE8dE) | Decentralized `.tape` namespace resolution binding wallets & TBA backpacks |
| **`TapeOutRegistry`**      | `0xe66174246Ce21C33f0469617766CA7224da94d67` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xe66174246Ce21C33f0469617766CA7224da94d67) | ERC-6551 Registry creating deterministic Token Bound Account containers |
| **`TapeOutContainer`**     | `0xb34d7d91e3e78Fe14d33a6498A60eF0A6BdfA7A8` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xb34d7d91e3e78Fe14d33a6498A60eF0A6BdfA7A8) | ERC-6551 Account implementation acting as player inventory backpack |
| **`NexPlayGenesisRelic`**   | `0xbf70Ef596048Cab9d51dC8AF0501E304fFD973D4` | [Inspect on OKLink ↗](https://www.oklink.com/xlayer-test/address/0xbf70Ef596048Cab9d51dC8AF0501E304fFD973D4) | 10,000 capped ERC-721 with 100% on-chain generative SVG vector move art |

### Hackathon Circuit Submission Details
* **Processor Contract Address:** `0x4A591bD5f4bf04f68B84475189Efe4753aC67962`
* **Circuit Name:** `NEXPLAY_REFEREE_CIRCUIT_V1`
* **Circuit ID:** `0x27abf3c959714856ea4f9c16e788ebcc188b725c834927cb8a07f35368a5c378` (`keccak256("NEXPLAY_REFEREE_CIRCUIT_V1")`)

---

## 🔒 TapeOut DeWEB Container & Anti-Phishing Verification

NexPlay packages 100% of all 40 visual routes into a static on-chain container hosted via DeWEB:

* **Tape Domain:** `nexplay.tape`
* **Gateway URL:** `https://gateway.tapeout.net/nexplay`
* **Circuit Container Merkle Root:**  
  `0x73bc0a099067dca8c3789c6ff0985189a34c567476e1c14d3d21e87f9e28aebc`
* **Total Assets Indexed & Hashed:** 493 files (`35.748 MB`, SHA-256)
* **Packaging Manifests:** [`deweb-manifest.json`](deweb-manifest.json) & [`hashport-manifest.json`](hashport-manifest.json)

---

## 🕹️ The 3D Game Suite

* **♟️ Blitz Chess 3D:** FIDE standard rules, castling, en passant, pawn promotion, and PGN move trajectory logging for circuit certification.
* **🔴 Speed Checkers 3D:** Rapid 64-square draughts with mandatory multi-jump capture chains and king promotions.
* **🎲 4-Player Ludo Blitz:** Fast token racing with animated dice physics, home stretch safe zones, and knockouts.

---

## ⚙️ Quickstart (Local Development)

### 1. Prerequisites
* **Node.js** v18 or v20
* **npm** or **yarn**
* **OKX Web3 Wallet** extension or mobile app

### 2. Installation
```bash
git clone https://github.com/Expat-Q/NexPlay.git
cd NexPlay

# Install frontend dependencies
npm install

# Install backend dependencies
cd backend && npm install && cd ..
```

### 3. Environment Configuration
Copy the provided environment template:
```bash
cp .env.example .env.local
```

Ensure your `.env.local` contains:
```env
NEXT_PUBLIC_DEFAULT_CHAIN_ID=1952
NEXT_PUBLIC_NETWORK_CHAIN_ID=1952
NEXT_PUBLIC_NETWORK_NAME="OKX X Layer Testnet"

NEXT_PUBLIC_XLAYER_ESCROW_ADDRESS=0x109aE8155775C6579ceb6b9EA0Fe0F4eb369a9D3
NEXT_PUBLIC_XLAYER_VERIFIER_ADDRESS=0x4A591bD5f4bf04f68B84475189Efe4753aC67962
NEXT_PUBLIC_XLAYER_RESOLVER_ADDRESS=0x4D769022E37947d528947eD2FDf0e851801CE8dE
```

### 4. Run Development Servers
```bash
# Terminal 1: Start backend gateway & socket engine (port 8080)
node backend/src/index.js

# Terminal 2: Start Next.js frontend (port 3000 or 3002)
npm run dev
```

Visit `http://localhost:3000` (or `http://localhost:3002`) and connect your OKX Web3 Wallet.

---

## 🧪 Testing & Verification Suite

```bash
# Run strict TypeScript compilation check (0 errors)
npx tsc --noEmit

# Run TapeOut digital logic circuit simulation & tests
node backend/src/scripts/verifyUniversalCircuit.js

# Test OKX X Layer smart contracts via Hardhat
npx hardhat test --network hardhat
```

---

## 📄 License

MIT License — Copyright (c) 2026 NexPlay Protocols. Built with pride for the **OKX X Layer & TapeOut Accelerate Hackathon**.


* 🌍 **Website**: [nexplaygame.xyz](https://www.nexplaygame.xyz)
* 📖 **Documentation**: [/docs](https://www.nexplaygame.xyz/docs)
* 🐦 **Twitter / X**: [@NexPlayGame](https://twitter.com)
* 💬 **Telegram & Discord**: NexPlay Community Hub

---

<p align="center">
  <b>Built with ❤️ on Base</b>
</p>
