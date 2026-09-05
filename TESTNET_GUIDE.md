# 🎮 NexPlay Protocol: Complete Public Testnet Beta Testing Guide

Welcome to the **NexPlay Protocol Testnet Beta** on **Base Sepolia (Chain ID: `84532`)**! 

This guide provides testers, esports players, and community developers with step-by-step test cases for **all** NexPlay features — including **WebRTC Voice Chat**, **In-Game Text & Quick Chat**, **NFT Board Skin Equipping**, **Friend Invites & Social Hub**, **Direct 1v1 Battle Challenges**, **Live Ranked Matchmaking**, and the **Tournament Escrow Engine**.

---

## 📋 Table of Contents
1. [Testnet Quick Specs & Setup](#1-testnet-quick-specs--setup)
2. [Acquiring Base Sepolia Testnet ETH](#2-acquiring-base-sepolia-testnet-eth)
3. [Android Native App Installation](#3-android-native-app-installation)
4. [Testing Modules & Step-by-Step Scenarios](#4-testing-modules--step-by-step-scenarios)
   - [Module 1: 🎙️ WebRTC Real-Time Voice Chat](#module-1-️-webrtc-real-time-voice-chat)
   - [Module 2: 💬 In-Game Text Chat & Quick Reactions](#module-2--in-game-text-chat--quick-reactions)
   - [Module 3: 🎨 NFT Board Skins & 3D Customization](#module-3--nft-board-skins--3d-customization)
   - [Module 4: 👥 Invite Friends & Social Hub](#module-4--invite-friends--social-hub)
   - [Module 5: ⚔️ Direct 1v1 Battle Challenges & Wagers](#module-5-️-direct-1v1-battle-challenges--wagers)
   - [Module 6: 🏆 Live Ranked Matchmaking & ELO Progression](#module-6--live-ranked-matchmaking--elo-progression)
   - [Module 7: 🏛️ Tournament & Smart Escrow Engine](#module-7-️-tournament--smart-escrow-engine)
   - [Module 8: 🔒 Continuous 4-Stage NFT Gating](#module-8--continuous-4-stage-nft-gating)
5. [Bug Hunting Priority Checklist](#5-bug-hunting-priority-checklist)
6. [Bug Reporting Template & Channels](#6-bug-reporting-template--channels)
7. [Tester Incentives & Genesis Whitelist](#7-tester-rewards--genesis-whitelist)

---

## 1. Testnet Quick Specs & Setup

* **Network**: Base Sepolia Testnet (Ethereum Layer 2)
* **Chain ID**: `84532`
* **Currency**: Testnet ETH (`SepoliaETH`)
* **RPC URL**: `https://sepolia.base.org`
* **Explorer**: [sepolia.basescan.org](https://sepolia.basescan.org)
* **Authentication**: Coinbase Smart Wallet (Passkey / FaceID), Privy (Google / X / Discord / Email), or MetaMask / Rainbow.

---

## 2. Acquiring Base Sepolia Testnet ETH

Grab free testnet ETH to test wagers, smart contract escrows, and gasless smart wallet interactions:

| Faucet | URL | Daily Allocation | Requirement |
| :--- | :--- | :--- | :--- |
| **Coinbase Faucet** | [faucet.quicknode.com/base/sepolia](https://faucet.quicknode.com/base/sepolia) | `0.1 ETH` | Free / Coinbase Account |
| **Alchemy Base Sepolia** | [alchemy.com/faucets/base-sepolia](https://www.alchemy.com/faucets/base-sepolia) | `0.5 ETH` | Free Alchemy Account |
| **Superchain Faucet** | [console.optimism.io/faucet](https://console.optimism.io/faucet) | `0.05 ETH` | GitHub Login / Onchain ID |
| **Paradigm Multi-Faucet** | [faucet.paradigm.xyz](https://faucet.paradigm.xyz/) | `0.5 ETH` | Twitter / X Account |

---

## 3. Android Native App Installation

Android users can test 120 FPS hardware-accelerated gameplay, full-screen landscape orientation, and smooth virtual keyboard handling:

1. Open `/download` on your Android device.
2. Tap **Download APK (30.2 MB)**.
3. Open the downloaded file and select **Install** *(if prompted, enable "Allow from this source" in Android Settings)*.
4. Launch **NexPlay** and connect your wallet or social account.

---

## 4. Testing Modules & Step-by-Step Scenarios

---

### Module 1: 🎙️ WebRTC Real-Time Voice Chat

NexPlay features decentralized, low-latency WebRTC peer-to-peer audio streaming with WebSockets signaling and voice activity detection (VAD).

#### 🧪 Test Steps:
1. Start or join any Live 1v1 match (Chess, Checkers, or Ludo).
2. Look at the in-game action bar and tap the **Microphone (🎙️)** icon or open the **Customization Drawer** $\rightarrow$ **Voice Tab**.
3. Grant browser/system microphone permissions when prompted.
4. **Test Speaking**:
   - Speak into your microphone and verify that the glowing **Green Audio Ring** pulses around your avatar in real time.
   - Verify that your opponent hears your audio cleanly with zero stutter ($<80\text{ms}$ latency).
5. **Test Mute / Unmute**:
   - Tap the Mic icon to mute. Verify the icon turns red (`MicOff`) and audio transmission stops immediately.
6. **Test Remote Volume Adjustment**:
   - In the Voice tab, drag the **Voice Volume Slider** from $0\%$ to $100\%$. Confirm opponent audio attenuates accordingly.
7. **Test Disconnect / Exit**:
   - Leave the game or close the drawer; verify the microphone stream closes properly without background audio leakage.

---

### Module 2: 💬 In-Game Text Chat & Quick Reactions

In-game text chat allows players to communicate and trash-talk or cheer without leaving the 3D board view.

#### 🧪 Test Steps:
1. During an active 1v1 match, tap the **Chat Bubble (💬)** button.
2. The **In-Game Live Chat Drawer** will slide open from the right.
3. **Test Quick Emote Phrases**:
   - Tap one of the preset quick chips:
     - `Good game! 👏`
     - `Well played! ⚡`
     - `Nice move! 🎯`
     - `Rematch after this? 🔄`
   - Verify the message posts instantly with a sound chime and reflects on the opponent's screen.
4. **Test Custom Text Input**:
   - Type a custom message into the input field and press **Send** (or Enter).
   - Verify timestamps and that messages are attributed to your username (`You` vs `@Opponent`).
5. **Test Mobile Keyboard Behavior**:
   - On Android/mobile, open the chat input. Verify that the keyboard does not clip or hide the chat window.

---

### Module 3: 🎨 NFT Board Skins & 3D Customization

NexPlay allows players to skin their 3D game boards using any NFT they own across **Base, Ethereum, Polygon, Arbitrum, Optimism, or Zora**, or select from curated themes.

#### 🧪 Test Steps:
1. Open the **Gear / Palette (🎨)** icon during a match or navigate to `/studio`.
2. **Skins Tab (NFT Wallet Inspection)**:
   - Verify the drawer automatically indexes your connected wallet for NFTs across supported chains (Base, ETH, Polygon, etc.).
   - Select any NFT from your wallet.
   - Tap **Equip Skin**.
   - Watch the 3D board texture update dynamically to display your NFT artwork!
   - Adjust the **Skin Opacity Slider** ($20\%\text{--}100\%$) to blend the NFT with board grid lines.
3. **Themes Tab (Presets)**:
   - Switch between preset boards:
     - 🌌 *Obsidian Cyber* (Midnight obsidian & electric blue grid)
     - 🪵 *Grandmaster Walnut* (Warm polished walnut & maple grain)
     - 🟢 *Royal Emerald Marble* (Deep imperial emerald & mint cloth)
     - ⚡ *Arcade Neon Grid* (High-contrast cyan cyberpunk glow)
     - ♟️ *FIDE Championship Green* (Official tournament matte olive & ivory)
4. **Pieces & Audio Tab**:
   - Switch piece sets (Classic Wood, Modern Neon, 3D Rendered).
   - Adjust Background Music (BGM) and Sound Effects (SFX) sliders.
5. **Persistence Check**:
   - Refresh the page or start a new match. Confirm that your equipped skin and theme preferences persist in local storage.

---

### Module 4: 👥 Invite Friends & Social Hub

Connect with other players, track online presence, and invite friends directly into custom game rooms.

#### 🧪 Test Steps:
1. Navigate to the **Social Hub** at `/social`.
2. **Search & Follow Friends**:
   - Search for a player by their username or Base wallet address.
   - Tap **Follow** / **Add Friend**.
   - Verify their profile appears in your friend list with a live **Online / In-Game** indicator.
3. **Send Room Invite Link**:
   - Create a private game room.
   - Tap **Invite Friend** or **Copy Room Link** (`/game/[id]/play?room=...`).
   - Share the link with a tester or open it in an incognito window.
   - Confirm that the second player joins the exact same room lobby instantly.

---

### Module 5: ⚔️ Direct 1v1 Battle Challenges & Wagers

Challenge specific friends or community members directly to 1v1 duels with ELO rating stakes or USDC wagers.

#### 🧪 Test Steps:
1. Navigate to `/battle` or open a friend's profile at `/user/[username]`.
2. Tap **Direct 1v1 Challenge**.
3. **Configure Challenge**:
   - Choose the game (*Chess 3D*, *Checkers 3D*, or *Ludo 3D*).
   - Choose the stake mode (*Ranked ELO & XP* or *USDC Escrow Wager*).
   - Tap **Send Challenge**.
4. **Challenged Player Experience**:
   - The opponent receives a real-time notification / toast banner: *"⚔️ Incoming Challenge from @You!"*.
   - In `/battle` under **Incoming Wagers**, the challenged player can view details.
   - Tap **Accept Challenge** $\rightarrow$ Both players are automatically redirected into the private match arena!
   - *Test Decline*: Tap **Decline Challenge** $\rightarrow$ Challenge is canceled and refunded.

---

### Module 6: 🏆 Live Ranked Matchmaking & ELO Progression

Compete on the global ladder against randomly matched opponents of similar skill level.

#### 🧪 Test Steps:
1. On the Home page or Game page, select **Ranked 1v1 Matchmaking**.
2. Tap **Find Match**.
3. **Queue Pairing**:
   - Open a second account / browser window in matchmaking.
   - Verify that the matchmaker pairs the two players in $<5\text{s}$.
4. **Competitive Gameplay**:
   - Complete the match (Win, Loss, or Resign).
5. **ELO & XP Rating Updates**:
   - Verify rating formula post-match:
     $$\text{Win: } +25 \text{ ELO, } +100 \text{ XP} \qquad | \qquad \text{Loss: } -10 \text{ ELO, } +20 \text{ XP}$$
6. **Leaderboard Inspection**:
   - Navigate to `/leaderboard`.
   - Verify that your updated ELO rating and win/loss count reflect under **Current Week**, **Last Week**, and **All Time** tabs.

---

### Module 7: 🏛️ Tournament & Smart Escrow Engine

Test decentralized, single-elimination tournament brackets with automated escrow prize distribution.

#### 🧪 Test Steps:
1. **Create Tournament (in `/studio`)**:
   - Set format (*Single Elimination*), participant limit ($4, 8, 16$), and prize pool.
2. **Player Registration**:
   - Have multiple tester accounts join the tournament lobby from `/tournaments`.
3. **5-Minute Check-In Window**:
   - When the tournament status advances to `CHECK_IN`, verify the 5-minute countdown clock.
   - Tap **Check In**.
   - Confirm unverified players are forfeited automatically when the timer reaches `00:00`.
4. **Bracket Advancement**:
   - Open `/tournaments/[id]/bracket`.
   - Play Round 1 matches ($R1-M1$, $R1-M2$, etc.).
   - Confirm that the winner advances to Round 2 while the loser is flagged as eliminated.
5. **Championship Settlement**:
   - Play the Final match.
   - Confirm the winner is routed to `/tournaments/[id]/champion`.
   - Verify prize distribution:
     - 🥇 **1st**: $50\%$ | 🥈 **2nd**: $25\%$ | 🥉 **3rd–4th**: $7.5\%$ | 🏅 **5th–8th**: $2.5\%$

---

### Module 8: 🔒 Continuous 4-Stage NFT Gating

Test tournaments that require participants to hold a specific NFT collection or Genesis Pass.

#### 🧪 Test Steps:
1. Join an **NFT-Gated Tournament**.
2. **Verify the 4-Stage Continuous Lock**:
   - **Stage 1 (Registration)**: Initial on-chain balance check.
   - **Stage 2 (Check-In)**: Re-verification before bracket generation.
   - **Stage 3 (Match Start)**: On-chain check before launching game board.
   - **Stage 4 (Prize Claim)**: Final check before escrow token release.
3. *Edge Case*: If a player transfers out their NFT mid-tournament, verify that the system blocks match launch and marks the slot forfeited.

---

## 🔍 5. Bug Hunting Priority Checklist

Please focus extra attention on testing these scenarios:

* 🎙️ **Voice Chat**: Rapid muting/unmuting, browser tab backgrounding, mic permission revocation.
* 💬 **Text Chat**: Rapid messaging, long text truncation, emoji rendering on mobile.
* 🎨 **NFT Skins**: Loading large 4K NFT images, switching wallets, transparency slider extremes ($0\%$ vs $100\%$).
* ⚔️ **1v1 Challenges**: Accepting a challenge after the opponent has closed their tab.
* 🏆 **Ranked Disconnects**: Disconnecting mid-game and testing the **30-Second Grace Period & Auto-Claim**.
* 📱 **Mobile UI**: Typing into text inputs on Android without displacing the 3D board canvas.

---

## 📝 6. Bug Reporting Template & Channels

Found a bug or have a suggestion? Submit your report using this template:

```markdown
### 🐛 Bug Summary
[Clear 1-sentence title describing the issue]

### 🕹️ Feature Affected
[Voice Chat / Text Chat / NFT Skins / 1v1 Challenge / Ranked / Tournaments / Mobile]

### 📍 Steps to Reproduce
1. Navigate to '...'
2. Click on '...'
3. Perform '...'
4. Observed behavior: '...'

### 🎯 Expected Behavior
[What should have happened]

### 📸 Attachments
[Screenshot, screen recording video, or console log error]

### ⚙️ Environment Details
- Device: [e.g. Android 14 / MacBook M2 / Windows 11]
- Client: [e.g. Native APK v1.0.0 / Chrome 124 / Safari iOS]
- Wallet Address: [0x...]
- Game / Room ID: [e.g. GM-10492 / TRN-94821]
```

### 💬 Submission Links:
* **GitHub Issues**: [github.com/Expat-Q/base-miniapp-v2/issues](https://github.com/Expat-Q/base-miniapp-v2/issues)
* **Discord**: `#testnet-bugs` and `#testnet-feedback`
* **Telegram**: NexPlay Beta Testing Group

---

## 🎁 7. Tester Rewards & Genesis Whitelist

Testers who submit valid bug reports and actively participate in testnet matches will receive:

* 🎖️ **NexPlay Early Pioneer SBT Badge** (On-Chain Proof of Testing).
* 🎟️ **Guaranteed Tier 1 Genesis NFT Whitelist Allocation**.
* 💎 **$NEX Token Airdrop Multiplier Points** based on matches completed and bugs reported.

Happy Testing, Legends! 🚀🔥
