# 🎮 NexPlay Protocol

> **The Decentralized Onchain Arcade, Esports Escrow & Web3 Gaming Protocol on Base L2**

[![Network: Base](https://img.shields.io/badge/Network-Base_L2-0052FF?logo=ethereum&logoColor=white)](https://base.org)
[![Chain ID: 84532](https://img.shields.io/badge/Chain_ID-84532_(Base_Sepolia)-8B5CF6)](https://sepolia.basescan.org)
[![Solidity: ^0.8.20](https://img.shields.io/badge/Solidity-^0.8.20-363636?logo=solidity)](https://soliditylang.org)
[![Next.js: 14](https://img.shields.io/badge/Next.js-14.x-black?logo=next.js)](https://nextjs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-22C55E.svg)](LICENSE)

---

## 🌟 Overview

**NexPlay** is a decentralized, high-performance Web3 competitive arcade and esports tournament protocol deployed on **Base Layer 2**. 

NexPlay combines real-time synchronous multiplayer gameplay, cryptographic fair play, non-custodial smart contract prize escrows, decentralized WebRTC voice chat, and continuous multi-chain NFT gating into a seamless mobile-first gaming experience.

---

## 🕹️ Core Game Suite

| Game | Format | Key Mechanics |
| :--- | :--- | :--- |
| **♟️ Chess 3D** | 1v1 Ranked / Practice / Friends | 5-Minute Blitz clock, 30s disconnect grace period, castling, en passant, pawn promotion modal, cryptographic anti-cheat move hashing. |
| **🔴 Checkers 3D** | 1v1 Ranked / Practice / Friends | Fast-paced draughts with mandatory forced multi-jump chains and 8th-rank King crowning. |
| **🎲 Ludo 3D** | 2–4 Player FFA / Teams | Cryptographic dice entropy, knockout bonus turns, safe star tiles, finish lane token racing. |

---

## ⚡ Key Features & Protocol Architecture

### 1. 🎙️ Real-Time P2P WebRTC Voice & In-Game Chat
- **Decentralized Voice Channels**: Sub-80ms latency peer-to-peer audio streaming via WebRTC with WebSockets signaling fallback.
- **Voice Activity Detection (VAD)**: Live pulsing avatar audio indicators and dynamic remote volume attenuation sliders.
- **In-Game Text & Emotes**: Slide-out live chat drawer with custom messaging and instant animated board reactions.

### 2. 🏛️ Smart Contract Tournament & Escrow Engine
- **Single-Elimination Brackets**: Mathematically verified binary bracket advancement tree ($R_{n+1}-M_{\lceil m/2 \rceil}$) with zero accidental BYEs.
- **5-Minute Check-In Lifecycle**: Automated countdown window and auto-forfeit claims against no-show opponents.
- **Automated Non-Custodial Payouts**: Audited [`TournamentPrizeEscrow.sol`](contracts/src/TournamentPrizeEscrow.sol) contract splits rewards directly to winners on Base:
  - 🥇 **1st Place**: $50\%$ of prize pool
  - 🥈 **2nd Place**: $25\%$ of prize pool
  - 🥉 **3rd–4th Place**: $7.5\%$ each
  - 🏅 **5th–8th Place**: $2.5\%$ each

### 3. 🔒 Continuous 4-Stage NFT Gating
- Verifies on-chain NFT ownership continuously across all key phases:
  $$\text{1. Registration} \longrightarrow \text{2. Check-In} \longrightarrow \text{3. Match Launch} \longrightarrow \text{4. Escrow Settlement}$$
- Prevents exploitation from players attempting to transfer or sell access passes mid-tournament.

### 4. 🎨 Multi-Chain NFT Board Skins & 3D Customizer
- Connect your wallet to automatically index owned NFTs across **Base, Ethereum, Polygon, Arbitrum, Optimism, and Zora**.
- Equip any NFT directly onto the 3D board texture with dynamic opacity and contrast sliders.
- Curated luxury theme presets: *Obsidian Cyber*, *Grandmaster Walnut*, *Royal Emerald Marble*, *Arcade Neon Grid*, and *FIDE Championship Green*.

### 5. 📱 Native Android Performance & Cross-Platform UI
- **Native Android APK**: 120 FPS hardware acceleration, responsive landscape auto-rotation, and virtual keyboard pan adjustments.
- **Progressive Web App (PWA)**: Installable on iOS Safari and Desktop Chrome with offline asset caching.
- **Universal Safe-Area Insets**: Seamless layout scaling across camera punch-holes, Dynamic Islands, and screen notches.

---

## 🛠️ Technology Stack

```mermaid
graph TD
    Client[Web & Android Client / Next.js 14] -->|WebSocket & WebRTC| Gateway[Node.js / Socket.IO Engine]
    Client -->|Wagmi / Viem / Privy| BaseChain[(Base Layer 2 RPC)]
    Gateway -->|Game State & ELO| Mongo[(MongoDB / In-Memory State)]
    BaseChain -->|Escrow Events & Payouts| Escrow[TournamentPrizeEscrow.sol]
    Client -->|Social & Metadata| OpenSea[OpenSea API / Farcaster]
```

* **Frontend**: Next.js 14, React 18, TailwindCSS, Framer Motion, Lucide Icons, Wagmi, Viem, Privy SDK.
* **Backend**: Node.js, Express, Socket.IO, WebRTC Signaling, MongoDB.
* **Smart Contracts**: Solidity `^0.8.20`, Hardhat, OpenZeppelin Contracts.
* **Mobile**: Capacitor 8, Android SDK (Java/Gradle).

---

## 🚀 Quick Start & Local Setup

### Prerequisites
* **Node.js**: `v18.x` or `v20.x`
* **npm** or **yarn**

### 1. Clone the Repository
```bash
git clone https://github.com/Expat-Q/base-miniapp-v2.git
cd base-miniapp-v2
```

### 2. Install Dependencies
```bash
# Install frontend dependencies
npm install

# Install backend dependencies
cd backend && npm install && cd ..
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your API credentials:
```bash
cp .env.example .env
```

### 4. Start Development Servers
```bash
# Terminal 1: Start Backend Server
cd backend
npm run dev

# Terminal 2: Start Next.js Frontend
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 📑 Documentation & Testing Resources

* **Testnet Testing Guide**: [`TESTNET_GUIDE.md`](TESTNET_GUIDE.md) — Comprehensive guide for beta testers, faucets, and bug bounties.
* **Interactive Protocol Docs**: Navigate to `/docs` within the running app for in-depth contract specifications, tokenomics, and gameplay mechanics.
* **Strategic Roadmap**: [`ROADMAP.md`](ROADMAP.md) — Multi-tier protocol milestones from Token Deployment to ZK-Compute.

---

## 📄 License
This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details. Built with ❤️ on **Base**.
