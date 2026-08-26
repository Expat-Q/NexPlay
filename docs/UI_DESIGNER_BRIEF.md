# 🎨 Base Sport Fantasy (BSF) — Comprehensive UI/UX Designer Brief

> **Project Goal**: Transform a Web3 social arcade into a world-class, **Stylized 3D Mobile Board Game Platform** (Chess, Checkers, Ludo) running on Base.  
> **Target Audience**: Mobile-first Web3 gamers, casual board game players, Telegram/Farcaster mini-app users.  
> **Target Platforms**: Mobile viewports (390×844px iPhone standard, Telegram WebApp), iPad/Tablet, and Desktop Landscape (1920×1080px).

---

## 1. 🌟 The Core Vision & Visual Aesthetic

### What This App IS:
- **A vibrant, high-energy arcade**: Think *Clash Royale*, *Brawl Stars*, or *Ludo King* meets sleek esports luxury.
- **Stylized 3D / Isometric Aesthetic**: Glossy materials, bevels, depth, ambient rim glows, tactile 3D game pieces, and juicy bubble/cartoon buttons.
- **Fast & Tactile**: Every button tap has haptic feel, micro-animations, and visual feedback (squish, scale, glow).

### What This App IS NOT:
- ❌ **NOT a flat crypto dashboard** with sterile grey tables and generic Lucide outline icons.
- ❌ **NOT a boring corporate website** with plain HTML borders.
- ❌ **NOT an over-complicated dark web app**.

---

## 2. 🎨 Design System & Visual Tokens

```
┌────────────────────────────────────────────────────────────────────────┐
│ 🎨 COLOR PALETTE (Dark Luxury Cyber + Vibrant Accents)                 │
├────────────────────────────────────────────────────────────────────────┤
│ • Background Canvas:  #080C14 (Deep Void Navy)                         │
│ • Surface Panels:     #0E1424 (Dark Slate HUD) with #1E293B border     │
│ • Elevated Cards:     #131C31 (Polished Glass Card)                   │
│ • Primary Cyan/Blue:  #2F69FF / #00E5FF (Action buttons & Player 1)    │
│ • Gold / Yellow:      #FACC15 / #EAB308 (XP, Trophies, Win streaks)    │
│ • Emerald Green:      #22C55E (Victory, Active Turn, Online, Accept)   │
│ • Crimson Red:        #EF4444 (Defeat, Resign, Decline, Player 2)      │
│ • Royal Purple:       #8B5CF6 / #A855F7 (Battle Arena, Quests, Magic)  │
└────────────────────────────────────────────────────────────────────────┘
```

### Typography:
- **Display / Headers**: Bold, punchy, slightly condensed Game Display Font (e.g., *Russo One*, *Bebas Neue*, or *Montserrat Black* uppercase).
- **Body & UI**: Clean, modern sans-serif (*Inter* / *Plus Jakarta Sans*), 10px–14px with high contrast.
- **Numbers, Clocks & Notation**: Bold, readable Monospace (*JetBrains Mono* / *Chakra Petch*).

### Button & Icon Style:
- **Buttons**: Circular or pill-shaped glossy jelly buttons with top specular highlights, bevel borders, and rich saturated drop shadows.
- **Icons**: Saturated 3D cartoon icons (Home castle, Gamepad, Elemental swords, Champion trophy, Knight helmet).

---

## 3. 📱 Complete Screen-by-Screen Breakdown

---

### Screen 1: 🏠 Home / Command Center (`src/pages/index.tsx`)
**Purpose**: The main hub where users see their progress, claim daily rewards, and jump straight into a game.

```
┌──────────────────────────────────────────────────┐
│ [Avatar] GM, @PlayerOne 👋        [🔔] [Connect] │
│ 0x82f...3a91 (Base Sepolia)                      │
├──────────────────────────────────────────────────┤
│ ⚡ LEVEL 4                          1,250 XP Total │
│ [██████████████████████░░░░░░░] (75% to Level 5) │
│ 50 XP to Level 5                     Gold Tier   │
├──────────────────────────────────────────────────┤
│ 🏆 INSTANT 1v1 BATTLE HERO CARD                  │
│ [3D Chess Artwork] Live Arena • Cross-Device     │
│                    [▶ PLAY NOW BUTTON]           │
├──────────────────────────────────────────────────┤
│ 🏆 TOURNAMENT STATUS CARD                        │
│ "Weekly Base Masters" • $500 USDC Prize Pool     │
│ [3D Gold Trophy]   [ VIEW TOURNAMENT ➔ ]         │
├──────────────────────────────────────────────────┤
│ 🔥 DAILY QUESTS                                  │
│ • Daily Login (+50 XP)        [✔ CLAIMED]        │
│ • Win 1 Ranked Match (+100 XP)[▶ PLAY]           │
├──────────────────────────────────────────────────┤
│ 🕹️ ARCADE QUICK GRID                             │
│ [Chess 3D]       [Checkers 3D]      [Ludo 3D]    │
│ 1,420 Active     890 Active         2,100 Active │
├──────────────────────────────────────────────────┤
│ [🏠 Home]  [🎮 Games]  [⚔️ BATTLE]  [🏆 Compete] [👤]│
└──────────────────────────────────────────────────┘
```

**Key UI Components to Design**:
1. **User Header**: Avatar circle with online green status dot, ENS/wallet pill, notification bell button.
2. **Level & XP Progress Bar**: Neon cyan-to-purple gradient bar with rank badge (Novice, Gold, Master).
3. **Hero Quick Battle Card**: Dynamic card featuring 3D artwork and a glossy primary CTA button.
4. **Tournament Banner**: Trophy graphic, prize pool badge, sponsored non-custodial escrow indicator.
5. **Daily Quests List**: Streak flame counter, checklist items with "+50 XP" tags, and Claim/Play buttons.
6. **Bottom Navigation Bar**: Floating glass bar with 5 circular cartoon icons (Home, Games, Battle, Compete, Profile).

---

### Screen 2: 🕹️ Arcade / Game Discovery (`src/pages/game/index.tsx`)
**Purpose**: The arcade catalog where players browse all available board games and filter by category.

**Key UI Components to Design**:
1. **Search & Filter Tabs**: Pill tabs for `All`, `Ranked`, `Casual`, `Practice`.
2. **Game Card List / Grid**:
   - 3D Game Thumbnail (1:1 ratio, rounded corners, bevel border).
   - Game Title, Genre Tag (e.g. `1v1 • Strategy`, `4-Player • Race`).
   - Active Player Count (e.g. `1,250 Playing`).
   - Glossy Blue `[Play]` button.

---

### Screen 3: 📋 Pre-Lobby & Game Details (`src/pages/game/[id].tsx`)
**Purpose**: Shows game statistics, rules, player leaderboard standing, and mode launch.

**Key UI Components to Design**:
1. **Hero Header**: 3D background artwork with game title, category, and back navigation.
2. **Personal Rating Stat Bar**: 4-column card showing `Elo Rating` (e.g. 1200), `Global Rank` (#42), `Wins` (18), `Win Rate` (68%).
3. **Quick Rules Carousel**: 3 short bullet cards explaining movement and victory conditions.
4. **Recent Match History**: Last 5 matches with opponent avatar, timestamp, result tag (`WIN +25` in green / `LOSS -20` in red).
5. **Bottom Floating Action Button**: Full-width glossy `[ Play Now • RANKED ]` button.

---

### Screen 4: 🎯 Game Mode Selection Modal (`GameModeModal.tsx`)
**Purpose**: Modal overlay when a player clicks "Play", letting them pick how to play.

**Key UI Components to Design**:
1. **3 Mode Cards**:
   - 🤖 **VS CPU Bot**: "Practice against AI Engine" (Blue theme, Cyber bot icon).
   - ⚡ **Live 1v1 Matchmaking**: "Find a random online opponent" (Yellow/Orange theme, Lightning icon).
   - 🔗 **Invite Friend**: "Send challenge link via Telegram / WhatsApp" (Purple theme, Share/link icon).
2. **Wager Toggle (Optional)**: Free Play vs Paid Wager (0.001 ETH / 1 USDC).
3. **Close Button**: Glossy red circular `X` button in the top right.

---

### Screen 5: ⚡ Matchmaking & VS Screen (`src/pages/game/[id]/matchmaking.tsx`)
**Purpose**: The queue and matchup screen with two states:

```
STATE A: SEARCHING                   STATE B: MATCH FOUND (1v1 VS)
┌──────────────────────────────┐     ┌──────────────────────────────┐
│ [01 Finding Opponent] 00:08s │     │ [02 Match Found]   00:05s    │
│                              │     │                              │
│       (((( 📡 ))))           │     │         MATCH FOUND!         │
│     Radar Pulse Rings        │     │                              │
│                              │     │  [YOU]        ⚡       [OPP]  │
│ Searching Global Pool...     │     │  @Player   3D VS   @GrandMaster│
│                              │     │  1200 Elo  LOGO     1240 Elo │
│ [📋 Copy Direct Invite Link] │     │                              │
│ [🤖 Switch to AI Bot]        │     │ Match starts in: [██████░░░] │
│                              │     │                              │
│ [❌ CANCEL QUEUE BUTTON]     │     │ [✔ ACCEPT MATCH]  [Decline]  │
└──────────────────────────────┘     └──────────────────────────────┘
```

**Key UI Components to Design**:
1. **Radar Pulse**: Animated concentric glowing rings with player avatar in the center.
2. **Match Found 1v1 Card**:
   - Player Card (Avatar, Name, Rating) on the left.
   - 3D Fiery Energy **"VS"** Battle Emblem in the center.
   - Opponent Card (Avatar, Name, Rating) on the right.
3. **5-Second Countdown Bar**: Smooth draining progress bar.
4. **Accept & Decline CTAs**: High-contrast green glossy Accept button.

---

### Screen 6: ♟️ In-Game Play Screen (`src/pages/game/[id]/play.tsx`)
**Purpose**: The central live gameplay interface. Designed for optimal ergonomics on mobile portrait and desktop landscape.

```
┌────────────────────────────────────────────────────────────────────────┐
│ [⬅ Exit]  Room: #BSF-982 [🔗]     [Ping: 24ms]  [🔊] [🎤] [💬] [⭐] [⚙]│
├─────────────────┬───────────────────────────────────┬──────────────────┤
│ 👤 OPPONENT HUD │           CENTER BOARD            │ 🕹️ RIGHT CONTROLS│
│ [Avatar] @Bot   │                                   │ • Live Move Log: │
│ 1250 Elo        │   ┌───┬───┬───┬───┬───┬───┐       │   1. e4   e5     │
│ ⏱️ 04:32        │   │ ♜ │ ♞ │ ♝ │ ♛ │ ♚ │ ♝ │       │   2. Nf3  Nc6    │
│ ────────────────│   ├───┼───┼───┼───┼───┼───┤       │   3. Bc4  Bc5    │
│      ⚡ VS ⚡    │   │ ♟ │ ♟ │ ♟ │ ♟ │ ♟ │ ♟ │       │ ──────────────── │
│ ────────────────│   ├───┼───┼───┼───┼───┼───┤       │ [🔄 Draw] [↩ Undo│
│ 👤 PLAYER (YOU) │   │   │   │ ♞ │   │   │   │       │                  │
│ [Avatar] @You   │   └───┴───┴───┴───┴───┴───┘       │ [❌ RESIGN GAME] │
│ 1200 Elo        │   (Wood grain texture & 3D pieces)│                  │
│ ⏱️ 04:55 [ACTIVE│                                   │ (OR Ludo Dice Box│
│    TURN GLOW]   │                                   │  with 3D Face)   │
└─────────────────┴───────────────────────────────────┴──────────────────┘
```

**Key Sub-Components**:
1. **Top Bar**: Exit button, Room code badge with copy feedback, Ping indicator (`24ms`), Sound FX toggle, Voice mic toggle, In-game Chat icon, Emote trigger, Customization drawer trigger.
2. **Player HUD (Left Side / Top-Bottom in portrait)**:
   - Opponent card & Player card with active turn neon border (`#22C55E`).
   - Digital Chess Clock with low-time warning red pulse (< 10s).
   - 3D VS badge dividing both cards.
3. **Board Renderers**:
   - **Chess**: 8×8 wood texture with high-res 3D pieces (King, Queen, Rook, Bishop, Knight, Pawn), valid destination move dots, capture highlight rings.
   - **Checkers**: 8×8 dark-wood matrix with 3D light & dark discs, double-stacked crowned King discs.
   - **Ludo**: 15×15 stylized 4-color board with 4 colored token yards, circular launching sockets, cross tracks, star safe zones, and center victory triangle.
4. **Right Controls Tray**:
   - Move history table with scrollbar.
   - Ludo: 3D Dice Tray featuring animated 3D dice faces (1–6) and glossy `[Roll Dice]` button.
   - Action buttons: `[Offer Draw]`, `[Undo]`, `[Resign / Leave]`.
5. **Drawers & Modals**:
   - **Chat Drawer**: Sliding side drawer with chat messages and quick text pills ("Good game!", "Well played!").
   - **Emotes Tray**: Popover with animated emoji reactions floating over the board.
   - **Kill Toast Banner**: Sliding top banner ("You captured Opponent's Knight! ⚔️").

---

### Screen 7: 🏆 Match Result / End Screen (`src/pages/game/[id]/result.tsx`)
**Purpose**: Post-match celebration, rewards distribution, and rematch flow.

```
┌──────────────────────────────────────────────┐
│ [ Victory Tag / Defeat Tag ]        [↗ Share]│
│                                              │
│             [ 🏆 3D VICTORY SPLASH ]         │
│          (Golden Trophy, Crown & Confetti)   │
│                                              │
│                  VICTORY!                    │
│           You defeated @Opponent             │
│                                              │
│   ┌────────────────────┬─────────────────┐   │
│   │ XP EARNED          │ RATING          │   │
│   │ ⭐ +150 XP         │ 📈 +25 Elo      │   │
│   └────────────────────┴─────────────────┘   │
│                                              │
│            🔥 WIN STREAK: 3 GAMES            │
│                                              │
│   [🔄 PLAY AGAIN / REMATCH BUTTON (Primary)] │
│   [🏠 RETURN HOME BUTTON (Secondary)]        │
│   [ ➔ Share Result Card on Farcaster/X ]     │
└──────────────────────────────────────────────┘
```

**Key UI Components to Design**:
1. **Victory / Defeat Splash Graphics**:
   - Victory: 3D Championship Trophy cup with floating crown, laurel wreath, and confetti burst.
   - Defeat: 3D Battle-worn crimson shield with crossed swords and purple embers.
2. **Outcome Stat Cards**: `+150 XP` reward card and `+25 Elo` rating change card.
3. **Action Buttons**: Glossy Green `[Play Again]` CTA and Dark `[Return Home]` secondary button.

---

### Screen 8: 👤 Player Profile & Trophy Room (`src/pages/profile.tsx`)
**Purpose**: Showcase identity, blockchain wallet, tournament trophies, and cosmetic inventory.

**Key UI Components to Design**:
1. **Profile Card**: Large avatar, username, wallet address copy pill, Level & Rank badge.
2. **Career Statistics**: Total Matches, Win Rate (%), Total Wins, Current Streak, Highest Elo.
3. **Trophy Room / Achievements**: Gold, Silver, Bronze tournament medals, achievement badges (First Win, 10 Win Streak, Checkmate Master).
4. **NFT Inventory / Skins**: Unlocked board wood textures, neon boards, and custom piece skins.

---

## 4. 📐 Micro-Interactions & State Guidelines

1. **Piece Drag & Drop**:
   - Hovered square: Subtle glowing highlight (`#00E5FF` at 20% opacity).
   - Valid move squares: Small pulsing glowing cyan dot.
   - Valid capture square: Pulsing red target ring around enemy piece.
   - Placed piece: Smooth 150ms drop with soft tactile bounce.
2. **Turn Transitions**:
   - Active player's HUD card pulses with a gentle green glow (`#22C55E`).
   - Turn notification chime plays with haptic buzz.
3. **Dice Roll (Ludo)**:
   - Clicking `[Roll Dice]` triggers a 0.6s 3D tumble animation before locking onto the final face (1–6).
   - Rolling a `6` triggers an explosive golden spark burst + bonus turn sound.
4. **Low Time Warning**:
   - When player timer drops below 10 seconds, the clock border pulses crimson (`#EF4444`) with ticking sound.

---

## 5. 📦 Deliverable Checklist for the UI Designer

When delivering the Figma design system, provide:

- [ ] **Figma Design File**: Organized pages for `01_Design_System`, `02_Mobile_Screens`, `03_Landscape_InGame`, `04_Modals_and_Drawers`.
- [ ] **Color & Typography Styles**: Predefined Figma styles for dark background tokens, primary accents, and fonts.
- [ ] **Component Library (Variants & Auto-Layout)**:
  - Buttons (Default, Hover, Pressed, Disabled) across Blue, Green, Red, Yellow, Purple.
  - Player HUD Cards (Idle state vs Active Turn glowing state).
  - Modal Frames with rounded corners and glass blur backgrounds.
- [ ] **Game Board Assets**:
  - Chess 8×8 board frame & square coordinates.
  - Checkers 8×8 board frame.
  - Ludo 15×15 board vector layout with all 4 yards, track arrows, and center victory star.
- [ ] **Exported PNG/SVG Asset Pack**: Sliced at 1x, 2x, and 3x for mobile retina displays.
