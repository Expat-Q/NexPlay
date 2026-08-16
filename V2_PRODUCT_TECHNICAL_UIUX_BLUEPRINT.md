# BASE SPORT FANTASY — V2 PRODUCT, TECHNICAL & UI/UX BLUEPRINT

Base Sport Fantasy is evolving into an onchain gaming platform and Game-as-a-Service (GaaS) infrastructure for NFT communities. The platform combines competitive games, real-time matches, player progression, tournaments, NFT utility, and project-level community tools.

---

## 1. Product Vision
Games attract users. Competition keeps them engaged. Progression gives them a reason to return. NFTs give communities utility. The GaaS infrastructure gives NFT projects a reason to use the platform.

---

## 2. Core Platform Structure
* **PLAYER SYSTEM** — Profile, wallet, NFTs, XP, levels, ratings, achievements, and match history.
* **GAME SYSTEM** — Game catalogue, matchmaking, real-time matches, game state, and results.
* **COMPETITION SYSTEM** — Battles, ranked games, tournaments, leagues, leaderboards, and community wars.
* **NFT / COMMUNITY SYSTEM** — NFT verification, project pages, NFT-gated events, and collection battles.
* **GaaS SYSTEM** — Project dashboard, tournament builder, campaigns, quests, rewards, and analytics.
* **ONCHAIN SYSTEM** — Wallets, NFT ownership, reward claims, badges, and tournament rewards.

---

## 3. User Types
* **Players**: Create profiles, connect social accounts and wallets, play games, earn XP, join competitions, connect NFTs, and earn rewards.
* **NFT Projects**: Create branded gaming communities, tournaments, campaigns, NFT-gated competitions, rewards, and analytics.
* **Platform Admin**: Manage users, projects, games, tournaments, campaigns, rewards, featured content, disputes, and platform operations.

---

## 4. Main Navigation (4 Core Tabs)
1. **HOME** — Personalized feed, level/XP, active matches, featured tournaments, quick play, quests, and trending communities.
2. **GAMES** — Game catalogue organized by strategy, board, casual, arcade, and competitive categories.
3. **COMPETE** — Battles, ranked games, tournaments, leagues, leaderboards, and community/collection wars.
4. **PROFILE** — Player identity, level, XP, ratings, achievements, NFTs, social accounts, wallets, match history, and settings.

---

## 5. Player Profile & Wallet
* The profile is the player's gaming identity. It displays avatar/NFT, username, level, XP, wins/losses, game ratings, achievements, NFTs, social accounts, and match history.
* **Wallet functionality belongs inside Profile**: Users can connect a wallet, set a primary wallet, connect additional wallets, view NFT holdings, and claim rewards.
* **Frictionless Entry**: Users can play basic games without connecting a wallet immediately. Wallet connection becomes necessary for NFT-gated events and onchain rewards.

---

## 6. Identity System
A player's identity combines X, Farcaster, wallet, NFT, username, avatar, level, XP, achievements, and game statistics. Connected social profiles provide the player's initial username and profile image.

---

## 7. Level & XP System
* Every player has a platform-wide level separate from individual game ratings.
* **XP Sources**: Playing matches, winning matches, tournament participation, tournament victories, quests, daily challenges, community events, and achievements.
* **Anti-Farming Rules**: Activity limits and progression rules (e.g. daily diminishing returns).
* **Suggested Ranks**:
  * Level 1–9: `Rookie`
  * Level 10–19: `Amateur`
  * Level 20–29: `Competitor`
  * Level 30–49: `Pro`
  * Level 50–74: `Elite`
  * Level 75–99: `Master`
  * Level 100+: `Legend`

---

## 8. Achievement System
Achievements create long-term progression (e.g. *Chess Master*, *Tournament Champion*, *Battle Veteran*, *Community Champion*, *7-Day Streak*, *Legend*). Achievements can be represented by onchain badges (Soulbound / ERC-1155).

---

## 9. Game Architecture & Standard Interface
All games use common platform infrastructure so adding a new game does not require rebuilding matchmaking, tournaments, rankings, or profiles.
* **Common Lifecycle**: `Create Match` → `Validate Action` → `Apply Action` → `Update State` → `Return State` → `Check Completion` → `Return Result`.
* **Initial Games**: Connect 4, Chess, Checkers, and Ludo. Additional short arcade games introduced later.
* Games prioritized by technical simplicity and high competitive replay value.

---

## 10. Real-Time Multiplayer
* **Server-Authoritative Architecture**:
  ```text
  Player → WebSocket → Match Server → Game Engine → Validate Action → Update Game State → Broadcast State
  ```
* **Strict Rule**: The client must **not** determine winner, score, valid moves, match result, timer outcome, or XP/rewards.
* **Match Lifecycle States**: `CREATED`, `WAITING`, `READY`, `COUNTDOWN`, `LIVE`, `PAUSED`, `COMPLETED`, `FORFEITED`, `DISPUTED`, `CANCELLED`.

---

## 11. Disconnection Handling
* Reconnection grace period (e.g., 30–45s).
* On reconnect: Authenticate, locate active match, retrieve latest state snapshot, restore game, and continue.
* If the player fails to reconnect before expiration: Match is forfeited.

---

## 12. Game Modes
1. **Practice**: Play against a bot or solo practice environment.
2. **Casual**: Play without affecting competitive rating.
3. **Ranked**: Play for rating and competitive ladder progression.
4. **Battle**: Direct 1v1 challenge against a specific friend/opponent.
5. **Tournament**: Compete through a structured bracket.
6. **Community Event**: Represent an NFT community in a clan war.

---

## 13. Battle System (1v1)
* Flow: `Player A challenges Player B` → `Player B accepts` → `Match room created` → `Countdown` → `Live game` → `Winner determined` → `XP/rating updated` → `Result displayed`.
* Constraint: Players can only have one active battle at a time.

---

## 14. Tournament System
* **Configurable Fields**: Name, banner, game, game mode, player limit, start date, registration deadline, prize pool, NFT requirements, social tasks, rules.
* **Statuses**: `DRAFT`, `PUBLISHED`, `REGISTRATION`, `FULL`, `LOCKED`, `STARTING`, `LIVE`, `COMPLETED`, `ARCHIVED`.
* Registration automatically locks when full. Practice mode available prior to kickoff without affecting the bracket. Quitting/inactivity results in forfeit.

---

## 15. Tournament Registration & Brackets
* **Verification**: Verify required social tasks (Follow X, join community) and NFT holding before entry.
* **Bracket Sizes**: 4, 8, 16, and 32 players using single elimination (modular to support Swiss/Round-Robin later).
* **Flow**: `Registration` → `Locked` → `Round 1` → `Semifinal` → `Final` → `Champion`.

---

## 16. Leaderboards
* Global Leaderboard
* Game-Specific Elo Leaderboards (Chess, Connect 4, Checkers, Ludo)
* Community / Project Leaderboards
* Tournament Standings & Seasonal Rankings

---

## 17. NFT Verification System
* **Verification Pipeline**: `Wallet` → `Blockchain / Indexer (Base)` → `Collection` → `Token Ownership` → `Eligibility`.
* **Flexible Rules**: Owning $\ge 1$ NFT, specific collection, specific token ID, or combined NFT + ERC-20 condition.

---

## 18. NFT Gaming Utility
* Avatars & Profile Frames
* Custom Game Skins (Connect 4 Discs, Chess Pieces)
* Custom Board Themes & Backgrounds
* Tournament & Community Gated Access
* Special Achievement Badges

---

## 19. Project / NFT Community Pages (`/project/[slug]`)
Dedicated branded gaming hub for each NFT project:
* Collection stats & banner
* Active player count
* Instant play links (with project skins applied)
* Active tournaments & community leaderboard
* Active campaigns & clan war standings

---

## 20. Community & Collection Wars
* **Community Wars**: NFT communities compete via aggregated points from wins, tournament placements, participation, and quests.
* **Collection Wars**: Structured head-to-head collection competitions with live leaderboard tracking.

---

## 21. Campaign & Quest System
* Projects create tournaments, quests, challenges, and seasonal events.
* **Sample Quest Chain**: *Play 3 matches → Win 1 match → Reach Level 5 → Join Tournament → Receive 500 XP + NFT Badge*.

---

## 22. Reward System
* **Reward Types**: XP, NFTs, ERC-20 Tokens, ETH, USDC, Badges, Digital Trophies, Whitelist Allocations.
* **Tracking**: Source, recipient, amount, status, claim status, transaction hash, and timestamp.

---

## 23. Project Dashboard (B2B SaaS)
* **Sections**: Overview, Tournaments, Campaigns, Quests, Rewards, Community, Analytics, Customization, Settings.
* **Analytics**: Active players, NFT holders, matches played, tournament entries, rewards distributed, 7D retention, quest completion rate.

---

## 24. Tournament Builder (Self-Serve)
* **Admin Flow**: `Create Tournament` → `Name/Banner` → `Select Game` → `Select Format` → `Set Player Limit` → `Set Start Time` → `Set NFT Requirements` → `Set Social Tasks` → `Set Prize` → `Review & Publish`.
* Enables any NFT project to launch a tournament in minutes without code.

---

## 25. Project Customization Engine
Admins customize: Logo, banner, theme colors, background wallpaper, profile frames, game skins, badges, and social links.

---

## 26. Notifications & Social Layer
* **Triggers**: Incoming challenge, tournament starting in 10m, bracket round advancement, victories, rewards ready to claim, new community tournament, leaderboard overtake.
* **Viral Sharing**: One-click rich share cards for Twitter/X, Farcaster frames, and Telegram.

---

## 27. Onchain vs. Offchain Architecture
* **OFF-CHAIN**: Real-time game state, moves, WebSockets, matchmaking, XP counters, leaderboards, quests, analytics, notifications, match history.
* **ON-CHAIN (Base L2)**: NFT ownership verification, token gating, reward escrow settlement, NFT badges, tournament trophies, reward claims.

---

## 28. Technical Architecture
* **Frontend**: Next.js 14, Tailwind CSS, TypeScript, Wagmi/Viem, Privy.
* **Backend Services**: Auth, Users, Wallets, Projects, NFT Indexer, Games, Matches, Matchmaker, Tournaments, Campaigns, Quests, Leaderboards, Rewards, Achievements, Notifications, Analytics.
* **Real-time Infrastructure**: Node.js + WebSockets (Socket.io) + Redis for matchmaking queues, session locks, and temporary match states.

---

## 29. Database Schema Entities
`users`, `wallets`, `social_accounts`, `projects`, `project_admins`, `collections`, `games`, `matches`, `match_events`, `tournaments`, `tournament_players`, `tournament_rounds`, `campaigns`, `quests`, `leaderboards`, `seasons`, `user_xp`, `achievements`, `badges`, `nft_holdings`, `rewards`, `reward_claims`, `notifications`, `transactions`, `audit_logs`.

---

## 30. Security Architecture
* Never trust client inputs for outcomes or balances.
* Server-side move validation, action sequence numbering, rate limiting, role-based access (`SUPER_ADMIN`, `PLATFORM_ADMIN`, `PROJECT_ADMIN`, `MODERATOR`), reward idempotency keys, and anti-cheat telemetry.

---

## 31. UI/UX Direction
* **Vibe**: Competitive Gaming + Premium Web3 + Social Community.
* **Core Principle**: Mobile-first, responsive, fast, high contrast, clean touch targets (min 48px), gaming-centric (not a generic DeFi dashboard).
* **Supported Screen Widths**: 360px, 375px, 390px, 430px, tablet, and desktop.

---

## 32. UI Design System Tokens & Components
* **Color Palette**: Background (`#0a0b1e`), Surface (`#13152A`), Elevated Surface (`#1C1F3E`), Border (`rgba(255,255,255,0.08)`), Primary Accent (`#676FFF` / `#3B82F6`), Secondary Neon (`#00FFA3` / `#A855F7`), Danger (`#EF4444`), Warning (`#F59E0B`), Success (`#10B981`).
* **Typography**: Display (Heavy Black / Orbitron / Outfit), Headings (Bold Sans), Body (Medium Inter), Captions & Timers (Monospace).
* **Spacing Scale**: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
* **Component Library**: Primary/Secondary Buttons, Game Cards, Tournament Cards, Player Cards, NFT Cards, Leaderboard Rows, XP Progress Bars, Modals, Bottom Sheets, Toast Notifications, Countdowns, In-Match HUD.

---

## 33. The 20 UI Screens (Development Order)
1. `01 Onboarding` — Social auth, username creation, avatar selection.
2. `02 Home` — Personalized feed, XP bar, live match ticker, quick play, trending projects.
3. `03 Games` — Arcade directory by genre (Strategy, Board, Casual).
4. `04 Game Details` — Rules, leaderboards, mode selector (Bot, Casual, Ranked).
5. `05 Matchmaking` — Radar queue overlay, opponent found animation, match countdown.
6. `06 Live Game` — Mobile touch canvas, turn timer, opponent HUD, quick emotes, sound effects.
7. `07 Match Result` — Winner animation, XP gained, rating change, rematch/share buttons.
8. `08 Compete` — Hub for 1v1 Battles, Ranked Ladder, Tournaments, and Clan Wars.
9. `09 Tournament` — Active tournaments list, registration status, prize pools.
10. `10 Tournament Details` — Rules, bracket structure, participants, requirements.
11. `11 Tournament Bracket` — Interactive visual bracket tree (4/8/16/32 players).
12. `12 Leaderboard` — Global, game-specific, and seasonal standings.
13. `13 Profile` — Player stats, level, XP, badges, match history, settings.
14. `14 Wallet` — Embedded/imported wallets, balances, primary wallet switcher, claims.
15. `15 NFTs` — Connected NFT gallery, eligibility checker, custom skin selector.
16. `16 Achievements` — Trophy showcase, completed quests, badge claims.
17. `17 Project Page` — Branded community portal (`/project/[slug]`), live cups.
18. `18 Project Dashboard` — B2B founder portal: analytics, holder retention, campaigns.
19. `19 Tournament Builder` — Step-by-step wizard to launch community cups.
20. `20 Campaign Builder` — Quest & rewards creation suite for community admins.

---

## 34. UI Development Process
`Design References` → `Visual Direction` → `Design Tokens` → `Component Library` → `Navigation` → `Core Screens` → `Prototype` → `User Testing` → `Responsive Polish` → `Frontend Implementation`.

---

## 35. Phased Development Roadmap (0 to 11)
* **PHASE 0 — Product Architecture**: Specifications, schema, standard contracts.
* **PHASE 1 — UI/UX**: Design system, tokens, component library, mobile screens.
* **PHASE 2 — Frontend Foundation**: Next.js structure, routing, responsive shell.
* **PHASE 3 — Backend Foundation**: Auth, users, wallets, projects, NFT verification.
* **PHASE 4 — Real-Time Game Engine**: Socket.io gateway, match rooms, server validation.
* **PHASE 5 — Progression**: XP, levels, game ratings, achievements, streaks.
* **PHASE 6 — Competition**: Battles, ranked matches, leaderboards, tournaments, brackets.
* **PHASE 7 — NFT Layer**: Token gating, custom game piece skins, NFT identity.
* **PHASE 8 — GaaS Infrastructure**: Project onboarding, dashboard, tournament builder.
* **PHASE 9 — Campaign System**: Quests, daily challenges, Community/Collection Wars.
* **PHASE 10 — Rewards**: Escrow ledger, claims, onchain badges & prize settlement.
* **PHASE 11 — Analytics**: Player statistics & B2B project holder retention analytics.

---

## 36. MVP Scope (Launch Package)
* **PLAYER**: Social login, wallet, profile, XP/levels, 2–3 games (Connect 4, Chess, Checkers), real-time 1v1, ranked, tournaments, leaderboards.
* **NFT**: NFT ownership check, NFT-gated tournament, NFT avatar/skin.
* **PROJECT**: Project registration, collection verification, project page, tournament creator with prize configuration.
* **ADMIN**: User, project, tournament, and reward management.

---

## 37. First Killer GaaS Use Case
> **"Launch an NFT Community Tournament in 60 Seconds"**
* **Flow**: `Connect Wallet` → `Select NFT Collection` → `Choose Connect 4` → `32 Players` → `NFT Holders Only` → `Prize: 0.1 ETH` → `Publish`.
* **Result**: Branded tournament page live instantly + analytics dashboard tracking holder engagement.

---

## 38. What NOT to Build Yet
Do not build: Marketplace, full social network, 20+ games, complex token economy, DAO governance, onchain game moves, native mobile store app, physics engine (snooker), white-label subdomains.

---

## 39. Final Architectural Formula
```text
                   GaaS PLATFORM
                        │
        ┌───────────────┼────────────────┐
        │               │                │
     PLAYERS         PROJECTS         GAMES
        │               │                │
      LEVELS        CAMPAIGNS         MATCHES
      RANKS         TOURNAMENTS       ENGINE
      XP            NFT GATES         REALTIME
      BADGES        REWARDS           ENGINE
        │               │                │
        └───────────────┼────────────────┘
                        │
                 BASE BLOCKCHAIN
```
> **The games are the hook. The competition is the retention. NFTs are the community/utility layer. The project dashboard is the customer product. The infrastructure is the business.**
