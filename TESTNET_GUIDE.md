# 🎮 NexPlay Protocol: Master Public Testnet Testing Guide

Welcome to the **NexPlay Protocol Testnet Beta** on **Base Sepolia (Chain ID: `84532`)**!

This guide outlines **everything** available to test in the NexPlay Web3 Arcade. Use this checklist to explore features, stress-test game logic, and report any edge-case bugs.

---

## 📋 Quick Specs & Setup
* **Network**: Base Sepolia Testnet (Ethereum L2)
* **Chain ID**: `84532`
* **Testnet Currency**: `SepoliaETH` (Free from faucets)
* **RPC Endpoint**: `https://sepolia.base.org`
* **Explorer**: [sepolia.basescan.org](https://sepolia.basescan.org)
* **Clients**: Web (Desktop Chrome/Brave/Edge, Mobile Safari/Chrome) & Native Android `.apk`

---

## 🚰 Free Testnet ETH Faucets
Grab free testnet ETH for gas, wagers, and escrow entries:
1. **Coinbase Faucet**: [faucet.quicknode.com/base/sepolia](https://faucet.quicknode.com/base/sepolia) (`0.1 ETH`/day)
2. **Alchemy Base Sepolia**: [alchemy.com/faucets/base-sepolia](https://www.alchemy.com/faucets/base-sepolia) (`0.5 ETH`/day)
3. **Superchain Faucet**: [console.optimism.io/faucet](https://console.optimism.io/faucet) (`0.05 ETH`/day)
4. **Paradigm Multi-Faucet**: [faucet.paradigm.xyz](https://faucet.paradigm.xyz/) (`0.5 ETH`/day)

---

## 📱 Mobile App Installation (Android)
1. Go to `/download` on your mobile device.
2. Tap **Download APK (30.2 MB)**.
3. Install and launch the app to test native 120 FPS hardware acceleration, full-screen landscape auto-rotation, and smooth virtual keyboard handling.

---

## 🎯 Master Testnet Checklist & Testing Modules

---

### 1. 🔐 Onboarding, Wallet & Authentication
* [ ] **External Web3 Wallet Connect**: Connect via MetaMask, Coinbase Smart Wallet (Passkey / FaceID), Rainbow, or Rabby.
* [ ] **Social Sign-In (Privy)**: Sign up/login using Google, X (Twitter), Discord, or Email. Verify a non-custodial embedded wallet is created automatically.
* [ ] **Sign Authentication Challenge**: Sign the SIWE message to establish an authenticated session.
* [ ] **Unique Username Creation**: Set a unique handle (e.g. `@PlayerOne`).
* [ ] **Claim XP & Daily Login Streaks**: Claim your daily login XP bonus and check the 🔥 streak counter increase in the top header.

---

### 2. 🎮 Game Modes (Pre-Lobby & Matchmaking)
* [ ] **Live Match (Ranked)**:
  - Select **Live Match** $\rightarrow$ Click **ENTER LIVE MATCH**.
  - Test pairing with another player in the queue ($<5\text{s}$).
  - Verify timer clock synchronization and ELO rating adjustments post-match ($+25$ Win, $-10$ Loss).
* [ ] **Practice Mode (vs AI Bots)**:
  - Choose difficulty: *Easy, Medium, or Hard*.
  - Verify AI bot response times, legal move generation, and reset/resign options.
* [ ] **Play Friends (Private Rooms & 6-Character Code)**:
  - Click **Play Friends** $\rightarrow$ Click **Create Room** (generates a 6-character code e.g. `NX8492`).
  - Click the **`ROOM: [CODE]`** badge in the top bar to verify the **6-character code is copied to clipboard**.
  - On a second device/tab, enter the 6-character room code in the input box and click **Join Room**.
  - Verify both players enter the exact same private match arena.

---

### 3. 🎙️ In-Game Controls & Real-Time Communication
* [ ] **WebRTC Voice Chat**:
  - Tap the **Microphone (🎙️)** icon to connect to voice chat.
  - Speak into the mic and verify the **glowing green audio pulse ring** lights up around your avatar.
  - Confirm opponent hears voice clearly with low latency ($<80\text{ms}$).
  - Test **Mute/Unmute** (mic icon turns red `MicOff`).
  - Open the **Voice Tab** in settings and test adjusting the **Remote Volume Slider** ($0\%\text{--}100\%$).
* [ ] **In-Game Live Text Chat Drawer**:
  - Tap the **Chat Bubble (💬)** button to slide open the chat drawer.
  - Send custom messages; verify timestamps and correct user attribution (`You` vs `@Opponent`).
  - Tap preset **Quick Emote Chips** (`Good game! 👏`, `Well played! ⚡`, `Nice move! 🎯`, `Rematch after this? 🔄`).
  - Verify audio chime plays upon sending/receiving messages.
* [ ] **Animated Emotes & Reactions**:
  - Tap the **Emote / Smiley** button.
  - Send animated reaction stickers/emojis; confirm they appear directly over the game board for both players.
* [ ] **NFT Board Skin & 3D Customization**:
  - Tap the **Palette / Gear (🎨)** icon.
  - **Skins Tab**: View your connected wallet's NFTs (across Base, ETH, Polygon, Arbitrum, Optimism, Zora).
  - Select an NFT $\rightarrow$ Click **Equip Skin** $\rightarrow$ Verify the 3D board texture updates to display the NFT artwork!
  - Adjust the **Skin Opacity Slider** ($20\%\text{--}100\%$).
  - **Themes Tab**: Switch between *Obsidian Cyber, Grandmaster Walnut, Royal Emerald Marble, Arcade Neon Grid, FIDE Championship Green*.
  - **Pieces Tab**: Switch piece designs (*Classic Wood, Modern Neon, 3D Rendered*).
* [ ] **Sound Controls & Music**:
  - Toggle Master Sound ON/MUTED from the top bar icon.
  - Adjust BGM (background music) and SFX volume sliders.
* [ ] **In-Game Action Bar & State Controls**:
  - **Draw Offer**: Tap 🤝 to propose a draw $\rightarrow$ Opponent sees an interactive Accept/Decline draw prompt banner.
  - **Resign / Surrender**: Surrender match and confirm instant score settlement.
  - **30-Second Disconnect Grace Period**: Close or refresh tab; confirm the 30s reconnection banner shows for the remaining player with an active **Claim Win by Disconnect** countdown.

---

### 4. ♟️ Game Rules, Logic & Move Mechanics
* [ ] **Chess 3D**:
  - Valid moves, piece path highlights, and legal captures.
  - Special moves: **Castling** (Kingside & Queenside), **En Passant**, and **Pawn Promotion Modal** (Queen, Rook, Bishop, Knight).
  - Checkmate detection, Stalemate, and 5-minute blitz clock countdowns.
* [ ] **Checkers 3D**:
  - Standard diagonal forward steps.
  - **Mandatory forced multi-jump capture chains**.
  - **King Crowning** promotion when reaching the 8th rank (allowing bidirectional movement).
* [ ] **Ludo 3D**:
  - 2-player and 4-player board configurations.
  - Cryptographic dice roll entropy.
  - **Rolling a 6**: Unlocks token from base + awards an extra bonus roll.
  - **Piece Knockouts**: Landing on an opponent's token knocks it back to their base and awards a bonus turn.
  - **Safe Zones**: Star-marked tiles protect tokens from being captured.
  - Navigating the home stretch lane into the center victory triangle.

---

### 5. 💳 In-App Wallet & Token Management
* [ ] **Balance Overview**: View connected wallet address, Base Sepolia ETH balance, and token holdings at `/wallet`.
* [ ] **Send Tokens**: Transfer testnet ETH or tokens to another wallet address or username.
* [ ] **Receive Tokens**: View your public address QR code and tap to copy address.
* [ ] **Activity & History Feed**: Inspect recent incoming/outgoing transactions, status, timestamps, and Basescan block explorer links.

---

### 6. ⚔️ 1v1 Battle Arena & Leaderboard Challenges
* [ ] **Direct Challenge from Leaderboard / Profile**:
  - Open `/leaderboard` or `/user/[username]`.
  - Click **"⚔️ Challenge 1v1 Battle"** on any player.
  - Select game (*Chess, Checkers, or Ludo*) and stake mode.
* [ ] **Real-Time Notification Bar & Announcements**:
  - Challenged player receives real-time toast alert: *"⚔️ Incoming Challenge from @Player!"*.
  - Activity feed / Notification bell lights up with challenge details.
* [ ] **Accept / Decline Challenge**:
  - Navigate to `/battle` $\rightarrow$ View **Incoming Wagers**.
  - Tap **Accept Challenge** $\rightarrow$ Both players are instantly redirected to the private game arena.
  - Tap **Decline Challenge** $\rightarrow$ Challenge is cancelled.

---

### 7. 👤 User Profile, Socials & NFT PFP
* [ ] **Change Display Name**: Update your in-game username in `/profile` or `/settings`.
* [ ] **Link Social Accounts**: Connect or edit your **X (Twitter)**, **Farcaster**, **Discord**, and **Telegram** handles.
* [ ] **Equip NFT as Profile Picture (PFP)**:
  - Open avatar selector.
  - Select any owned NFT from your connected wallet to set as your primary PFP.
* [ ] **Level & XP Progression**:
  - Check current Level badge, Tier rank, XP progress bar, and unlocked gamer perks.
* [ ] **Achievements Showcase**:
  - View unlocked and locked badges (e.g. *First Win, 5-Streak Master, Tournament Contender*).

---

### 8. 🏆 Tournaments & Smart Escrow Engine
* [ ] **Tournament Discovery & Filters**:
  - Navigate to `/tournaments`.
  - Filter by game (*All, Chess, Checkers, Ludo*) and status (*Live, Upcoming, Completed*).
  - Search tournaments by title.
* [ ] **Join Tournament**:
  - Register for open tournaments (Free, Sponsored, or NFT-Gated).
* [ ] **Continuous 4-Stage NFT Gating**:
  - Test joining an NFT-gated tournament.
  - Verify continuous ownership verification across:
    1. **Registration** $\rightarrow$ 2. **Check-In** $\rightarrow$ 3. **Match Launch** $\rightarrow$ 4. **Prize Settlement**.
* [ ] **5-Minute Check-In Window**:
  - When tournament status switches to `CHECK_IN`, verify the 5-minute countdown clock.
  - Tap **Check In**.
  - Confirm unconfirmed players are auto-forfeited when the timer hits `00:00`.
* [ ] **Single-Elimination Bracket Tree**:
  - View live binary bracket pairings on `/tournaments/[id]/bracket`.
  - Play Round 1 matches $\rightarrow$ verify winners automatically advance to Round 2 ($R2-M1$).
* [ ] **Championship Victory & Prize Payout**:
  - Play Finals $\rightarrow$ Winner is routed to `/tournaments/[id]/champion`.
  - Verify escrow prize pool distribution:
    - 🥇 **1st**: $50\%$ | 🥈 **2nd**: $25\%$ | 🥉 **3rd–4th**: $7.5\%$ | 🏅 **5th–8th**: $2.5\%$

---

### 9. 📊 Global Leaderboards (`/leaderboard`)
* [ ] **Timeframe Filters**: Test toggling between **Current Week**, **Last Week**, and **All Time**.
* [ ] **Game Filters**: Test filtering standings by **All**, **Chess**, **Checkers**, and **Ludo**.
* [ ] **Standings Table**: Verify player ranks, ELO ratings, win rates, matches played, and Level badges.

---

### 10. 🎨 GaaS Studio (Creator Hub) (`/studio`)
* [ ] **Tournament Creator**: Create custom tournaments (set game type, bracket format, participant limit, prize pool).
* [ ] **3D Board Customizer**: Live preview custom board textures, grid colors, and branding assets.
* [ ] **Creator Analytics**: Inspect hosted match metrics and player engagement statistics.

---

### 11. 🖼️ NFT Showcase & OpenSea Stats (`/nft`)
* [ ] **Browse Collections**: View featured gaming and PFP collections on Base.
* [ ] **Live Market Stats**: Verify floor price, 24h volume, total owners, and total supply.
* [ ] **Search Autocomplete**: Test typing collection names in the search bar.

---

### 12. 🌓 UI Theme & Audio Immersion
* [ ] **Theme Switcher**: Toggle between **Lush Green (Light)** and **Cyber Obsidian (Dark)** modes in the header.
* [ ] **SFX & Visual Consistency**: Verify cartoon button press animations, sound effects, and clean typography.

---

## 🔍 Priority Bug-Hunting Checklist for Testers

1. ⚡ **Rapid Clicking / Race Conditions**: Rapidly rolling dice or submitting moves during high latency.
2. 🔄 **Mid-Match Refresh**: Refreshing browser tab mid-game and confirming state recovery.
3. 📱 **Mobile Virtual Keyboard**: Opening text input in chat or forms without collapsing the canvas.
4. ⏱️ **Auto-Forfeit Clocks**: Confirming claim-win buttons unlock precisely when opponent timers expire.
5. 🎙️ **Voice Audio Cleanup**: Leaving a game room and ensuring microphone stream stops immediately.

---

## 📝 Bug Report Format

Share this template with your testers:

```markdown
### 🐛 Bug Summary
[Short description of the bug]

### 🕹️ Feature Affected
[Auth / Voice / Text Chat / NFT Skin / 1v1 Challenge / Gameplay / Wallet / Tournament / Profile]

### 📍 Steps to Reproduce
1. Navigate to '...'
2. Click on '...'
3. Perform '...'
4. Observed: '...'

### 🎯 Expected Behavior
[What should have happened]

### 📸 Attachments
[Screenshot, screen recording video, or console error log]

### ⚙️ Environment Details
- Device: [e.g. Android 14 / MacBook M2 / Windows 11]
- Client: [e.g. Native APK v1.0.0 / Chrome 124 / Safari iOS]
- Wallet Address: [0x...]
- Game / Room ID: [e.g. GM-10492 / TRN-94821]
```

### 💬 Submission Channels:
* **GitHub Issues**: [github.com/Expat-Q/base-miniapp-v2/issues](https://github.com/Expat-Q/base-miniapp-v2/issues)
* **Discord Community**: `#testnet-bugs` & `#testnet-feedback`
* **Telegram Group**: NexPlay Beta Testing Group
