# Page-by-Page Audit

**Date:** 2026-08-24
**Scope:** every non-game page, starting at the home page and leaderboard, then all sub-pages.
**Method:** full read of each file, plus greps to verify reachability, writers for fields
that are only read, and endpoint contracts.

Companion to `PRODUCTION_READINESS.md` (security/ops), `MOCK_DATA_AND_STALE_CODE.md`
(fake data / dead code), and `GAME_AUDIT.md` (the game layer). This one walks the
**navigation surface**: what each page tells the user, and whether it's true.

The headline: **a player who loses a tournament match is shown a gold trophy and told they
won.** `play.tsx` computes the real outcome, settles it, passes `status=loss` in the URL,
and `tournaments/[id]/result.tsx` ignores the parameter and renders "YOU WON!" as static
markup. Below that, seven pages tell the user they hold or have been paid money that no
transaction exists for, and eleven pages have no data layer at all.

---

# Severity 0 · Pages that report the wrong outcome or fake money

## S0-1 · A lost tournament match renders "YOU WON!" ⚠️ worst finding

`src/pages/game/[id]/play.tsx:584-586` ends a tournament match like this:

```ts
const queryParams = `status=${status}&opponent=${oppParam}&rating=${ratingDelta}&xp=${xpGained}&streak=${streak}&oldElo=${oldElo}&newElo=${newElo}`;
if (tournamentId) {
  router.push(`/tournaments/${tournamentId}/result?${queryParams}`);
}
```

`status` is the real result. The match has already been settled through
`api.games.settleMatch` (`:563-570`), so Elo and XP have moved. Now
`src/pages/tournaments/[id]/result.tsx:20`:

```ts
const { id, round = 'Round 1', next = 'Next Round' } = router.query;
```

`status` is never read. Neither is `xp`, `rating`, `newElo`, `oldElo`, or `streak`. The page
body is static:

| Line | Renders unconditionally |
|---|---|
| `:52` | `/images/gold_trophy.jpg` with a green victory glow |
| `:65` | `YOU WON!` |
| `:76` | `+200 XP` |
| `:81` | `Bracket Status: Advanced ✓` |
| `:68` | `Next: {next}` → literally **"Next: Next Round"** |

So every tournament match — win, loss, or draw — ends on a victory screen claiming
advancement. The actual XP the server awarded is sitting unused in `?xp=`, and the static
`+200 XP` contradicts the tournament detail page's own prize table, which lists +200 XP as
the *quarterfinalist* payout (`tournaments/[id]/index.tsx:70`).

**Fix.** Read `status` and branch on win/loss/draw. Render the real `xp`, `rating`, and
`newElo` from the query params that are already being passed. "Advanced" must come from the
bracket, not from markup — and until bracket advancement is real (see `GAME_AUDIT` and A-6),
say "result recorded" instead of "Advanced ✓".

## S0-2 · Every user is told they have 50 USDC to claim

`src/pages/profile/rewards.tsx:23`:

```ts
const [claimableUSDC, setClaimableUSDC] = useState<number>(50.00);
```

Under a hero card reading **"CLAIMABLE ONCHAIN REWARDS"** (`:82`) and
**"Instant payout to your {NETWORK_NAME} wallet"** (`:92`). The rewards list (`:26-31`) is
hardcoded: 'Base Community Cup Winner' 50.00 USDC, 'Weekly Leaderboard Top 25' 10.00 USDC.

Claiming is a state update and a toast:

```ts
const handleClaimAll = () => {
  setRewardsList((prev) => prev.map((r) => ({ ...r, status: 'claimed' })));
  setClaimableUSDC(0);
  setHasClaimedAll(true);
  toast.success('All rewards successfully transferred to your Base wallet!', { icon: '🎉' });
};   // :43-48
```

No contract call, no API call, no transaction. A brand-new user with zero matches is told
they won a tournament and then told the payout landed in their wallet.

## S0-3 · The champion page pays a prize taken from the URL

`src/pages/tournaments/[id]/champion.tsx:23`:

```ts
const { id, prize = 'Prize', tournamentName = 'Tournament' } = router.query;
```

```ts
const handleClaim = () => {
  setHasClaimed(true);
  toast.success(`${prize} & +1,500 XP transferred to your Base wallet!`);
};   // :36-39
```

`/tournaments/anything/champion?prize=500%20USDC` renders "CHAMPION", "1ST PLACE WINNER",
"Grand Prize: 500 USDC", the visitor's own username (`:110`), and a claim button that toasts
a completed transfer. There is **no fetch on this page** — no check that the tournament
exists, that it finished, or that the visitor played in it. The button then locks to
"Prize Claimed ✓" (`:147`), so the user has no way to discover nothing happened.

Nothing in the app routes here (verified by grep) — it is a dead page, but publicly
reachable by URL and perfectly shaped for a fabricated screenshot.

## S0-4 · Wagers are collected in UI and never in reality

`src/pages/battle/index.tsx` runs real API calls — `getBattles`, `createBattle`,
`acceptBattle` — which puts it ahead of most pages here. But no money moves:

```ts
const wagerNum = parseFloat(wagerAmount) || 10;
const res = await api.matchmaking.createBattle(currentUserId, currentUsername, selectedGameForChallenge.toUpperCase(), wagerNum);
toast.success(`1v1 Wager Battle Created for ${wagerNum} USDC!`, { icon: '⚔️' });   // :65-72
```

`handleAcceptBattle` (`:83-92`) accepts with no payment either. `battleRoutes.js:48-75`
stores the number and never collects it (P0-8). There is **no balance check** — a user with
$0 can post a $50,000 battle — and `parseFloat(x) || 10` silently converts garbage to 10
USDC while accepting negatives.

This is the contradiction from `MOCK_DATA_AND_STALE_CODE.md` C-9, now with the exact path:
`GamePreLobbyModal.tsx:70` says *"High Stakes Wagers coming soon! Smart contract escrow
under audit"*, while `/battle` takes a custom USDC amount (`:450-456`) and confirms the
battle. Two screens, two opposite truths.

## S0-5 · `/studio` has no 404 gate, so the fake escrow hash path is live

Grepping `studio/index.tsx` for `404`/`notFound`/env gating returns **nothing**, and
`next.config.js` has no redirect for it. `MOCK_DATA_AND_STALE_CODE.md` A-4 documents that
`handleConfirmAndFundTournament` fabricates a hash and posts it as `escrowTxHash` to the
real tournament API. That path is reachable in production today, and
`src/pages/tournaments/create.tsx` **redirects users into it**:

```ts
router.replace('/studio?tab=tournaments');
```

Combined with `scheduler.js:74` parsing the prize out of a display string, a tournament
created here can trigger a real USDC payout attempt against escrow that was never funded.
This is the item to close first.

---

# Severity 1 · Pages that assert false facts about people

## S1-1 · Everyone is Rank #1

| File | Line | Code |
|---|---|---|
| `leaderboard.tsx` | `:135` | `const currentUserRank = userRankIndex >= 0 ? userRankIndex + 1 : (liveUser?.profile?.rank || 1);` |
| `profile/index.tsx` | `:107` | `globalRank: '#1',` |

A user who is not on the board falls through `|| 1` and is pinned to the leaderboard as
**Rank #1**. `profile.rank` is never written by any backend code, so the fallback is the
normal case, not the edge case.

## S1-2 · Everyone is a Legendary Grandmaster

`src/pages/profile/badges.tsx`:

```ts
const userElo = liveUser?.profile?.elo || 1200;      // :49
…
unlocked: userElo >= 1200,                           // :60
rarity: 'Legendary (Top 3%)',                        // :64
```

1200 is the default Elo, so the unlock threshold is met by every user including those with
no profile at all. Meanwhile `userTournamentsWon = liveUser?.profile?.tournamentsWon || 0`
(`:52`) reads a field **no backend code ever writes** (verified against
`ProgressionService`), so "Tournament Titan — Mythic (Top 1%)" can never unlock for anyone.

## S1-3 · Every visited profile is verified

`src/pages/user/[username].tsx` has no data layer whatsoever:

```ts
const profile = {
  username: userKey.charAt(0).toUpperCase() + userKey.slice(1),
  level: 0, rank: 'Unranked', globalRank: '--', rating: 0, wins: 0, games: 0,
  winRate: '0%', avatar: '/images/chess_3d.jpg', equippedNft: 'None', bio: '',
};   // :27-40
```

The route param is used only to title-case a display name. `/api/users/[address]` exists and
is not called. On top of that:

- `:101-103` renders a **blue ✓ verified checkmark for every profile visited**
- `:95` renders an always-green online dot
- `:143` says "4 Showcased" above `badges = []` (`:42`) — a header claiming 4 items over an
  empty grid
- `:49-52` follow is local state + toast; `:76` share toasts "Profile URL copied!" without
  copying
- no `BottomNav`

## S1-4 · Every NFT is owned by you, and every collection is verified

`src/pages/nft/[collection]/[tokenId].tsx` is entirely hardcoded (`:32-52`) — any collection
slug and any token id renders `Base Legend #{tokenId}` with the chess thumbnail:

```ts
owner: '0x71C...49b8 (You)',      // :39  a fake address labelled "(You)"
contract: '0x8f2...91a2',         // :40  a fake truncated contract
```

plus an **"Owned by You"** badge (`:130`) and `isEquipped` defaulting to `true` (`:30`).
`handleToggleEquip` (`:54-57`) is declared and never rendered — dead.

`src/pages/nft/[collection]/index.tsx` gives any slug typed into the URL an unconditional
blue ✓ (`:81-83`) and the label **"Official Realm"** (`:85`), over hardcoded market stats:
floor 0.42 ETH, volume 124 ETH, holders 3,240 (`:27-36`). The description is Base Legends'
regardless of slug, and the name is built with `collectionKey.replace('-', ' ')` — no `/g`,
so `ape-warriors-club` renders as `APE WARRIORS-CLUB`.

## S1-5 · Tournament check-in tasks are honor-system checkboxes, one pre-ticked

`src/pages/tournaments/[id]/tasks.tsx`:

```ts
const [completedTasks, setCompletedTasks] = useState<number[]>([1]);   // :31
```

Task 1, "Follow Tournament Host on X", arrives **already ticked green** without the user
doing anything. `handleToggleTask` (`:68-76`) is pure local state — no follow check, no
repost check, no Discord membership check, and tasks toggle back off.

Then `handleVerify` (`:78-116`) **never reads `completedTasks`**. It POSTs to
`/api/tournaments/join` regardless. The entire gate is decorative, while the button reads
**"Verifying onchain seat..."** (`:201`) under a green shield and the subtitle "Community &
Holder Verification" (`:139`). No onchain read happens anywhere on the page.

`task.url` (`:50,57,64`) is never used — the rows don't link out, so "Follow Tournament Host
on X" doesn't open X. The URLs also point at the dead brand
(`https://twitter.com/BaseSportFantasy`) and bare domains.

## S1-6 · Battle outcomes are decided by spectator votes

`src/pages/battle/[id].tsx` — a third battle system, distinct from `/battle` and
`/battle/create`, carried over from the fantasy-sports app:

```ts
await fetch("/api/battles/vote", { … body: JSON.stringify({ battleId: battle.id, playerKey }) });   // :127-131
```

The winner is `battle.player1.score > battle.player2.score` (`:280-281`), and a vote
increments a player's score (`:120-121`). So a chess battle is won by whoever gets more
votes, not by whoever wins the game. Compounding it:

- `hasVoted` is local `useState` (`:22`) — reload and vote again, unlimited
- the increment is optimistic with **no rollback**; the catch toasts "Vote failed" (`:134`)
  and leaves the score raised on screen
- the "One Shot Rule" disables Play when `score > 0` (`:323`, `:425`) — so **a spectator
  voting for you locks you out of your own match**
- `isPlayer2` treats *anyone who isn't player 1* as the opponent (`:244-245`), including
  when `player2.address === 'waiting...'` — a magic string in an address field — so any
  visitor is shown Accept/Decline
- `alert()` with raw `JSON.stringify(error.debug)` in production (`:183-185`), and a
  **"Debug Info (Screenshot this)"** panel in the not-found state (`:220-226`)

---

# Severity 2 · Prize and reward arithmetic that is wrong

## S2-1 · The prize table distributes 112.5% of the pool

`src/pages/tournaments/[id]/index.tsx:63-71`:

```ts
const rawPrize = parseInt((tournament?.prizePool || '1.0').replace(/[^0-9.]/g, '') || '1', 10) || 1;
const currency = (tournament?.prizePool || 'ETH').replace(/[0-9.\s]/g, '') || 'ETH';

const prizeDistribution = [
  { place: '1st Place (Champion)',        reward: `${(rawPrize * 0.5).toFixed(2)} ${currency}` , … },
  { place: '2nd Place (Runner-up)',       reward: `${(rawPrize * 0.25).toFixed(2)} ${currency}`, … },
  { place: '3rd - 4th Semifinalists',     reward: `${(rawPrize * 0.125).toFixed(2)} ${currency}`, … },
  { place: '5th - 8th Quarterfinalists',  reward: `${(rawPrize * 0.03125).toFixed(2)} ${currency}`, … },
];
```

Four distinct bugs in nine lines:

1. **The total exceeds the pool.** 50% + 25% + (2 × 12.5%) + (4 × 3.125%) = **112.5%**. The
   page promises more than the prize pool holds.
2. **`parseInt` truncates the decimal.** `parseInt('1.5', 10)` → `1`. A 2.5 ETH pool
   displays as 2 ETH and 1st place shows 1.00 instead of 1.25.
3. **The currency regex keeps punctuation.** `"$1,000 USDC"` → `"$,USDC"`, so the reward
   renders as `500.00 $,USDC`.
4. **The split is invented client-side** and is not what the backend pays. This is the same
   display-string parsing as `scheduler.js:74` (B-5) but with a *different* default
   (`'1.0'`) and a different split, so the page and the payout cron disagree by construction.

## S2-2 · Fallbacks that assert money facts

| File | Line | Fallback | Consequence |
|---|---|---|---|
| `tournaments/[id]/index.tsx` | `:145` | `entryFee \|\| 'Free'` | a paid tournament missing the field advertises **Free** entry |
| `tournaments/[id]/index.tsx` | `:103` | `organizerName \|\| 'Official Sponsored Cup'` | any tournament looks officially sponsored |
| `tournaments/[id]/lobby.tsx` | `:65` | `prizePool \|\| 'Sponsored USDC'` | a prizeless tournament shows a sponsored prize pill |
| `battle/index.tsx` | `:234` | `wagerAmountUsdc \|\| 10` | a 0-wager battle displays **10 USDC** |
| `index.tsx` | `:387` | `prizePool \|\| '$1,000 USDC Pool'` | home page advertises $1,000 |

And the fetch error path on `tournaments/[id]/index.tsx:45` is `console.warn` only, so a
404 tournament leaves `tournament = null` and renders "Tournament Arena" with a **full fake
metrics strip** — 16 players, 5m Blitz, Free entry — instead of a not-found state.

## S2-3 · Five different XP multipliers, none implemented

Verified against `ProgressionService`: no multiplier logic exists anywhere in the backend.

| Claim | Location |
|---|---|
| `1.5x XP Boost` | `leaderboard.tsx:818` (guild modal) |
| `1.3x XP Boost` | `level/index.tsx:37` (level perk) |
| `+35% Holder Boost` | `profile/index.tsx:489` (NFTs tab) |
| `1.5x XP multipliers` | `tournaments/[id]/index.tsx:205` |
| `+20% XP on all matches` | `nft/[collection]/index.tsx:166` |
| `XP Multiplier 1.25x` | `nft/[collection]/[tokenId].tsx:43` |
| "Badges grant multiplier bonuses" | `profile/badges.tsx:162` |

Six numbers for the same nonexistent mechanic. Separately, four different XP *costs* are
asserted on the battle pages — "CREATE BATTLE (5 XP)" (`create.tsx:295`), "5 XP deducted"
(`[id].tsx:171`), "DECLINE (-10 XP)" (`:412`), "ACCEPT CHALLENGE (-5 XP)" (`:419`) — all
fired unconditionally without reading any XP delta from the response.

---

# Severity 3 · Pages with no data layer

Eleven pages perform zero fetches, or hold hardcoded arrays while a real endpoint sits
unused.

| Page | State | Endpoint that exists and isn't called |
|---|---|---|
| `level/index.tsx` | `currentLevel = 18`, `currentXP = 3240` (`:27-31`) — **every user is Level 18** | profile data is already on `liveUser` |
| `achievements/index.tsx` | hardcoded progress (42/50 wins `:62`, 5/7 streak `:72`, 6/10 stakes `:92`) | — |
| `customization/index.tsx` | avatars are game thumbnails renamed as NFTs (`:33-38`) | — |
| `user/[username].tsx` | zeroed literal (`:27-40`) | `/api/users/[address]` |
| `notifications/index.tsx` | `useState<NotificationItem[]>([])` (`:38`) | `/api/activity.ts` |
| `social/index.tsx` | `const friends: FriendItem[] = []` (`:37`) | `/api/farcaster/following.ts`, `search.ts` |
| `nft/my-nfts.tsx` | `const walletNFTs: WalletNFT[] = []` (`:45`) | `OpenSeaService.getUserNFTs` |
| `nft/[collection]/index.tsx` | 3 empty arrays + hardcoded stats (`:27-42`) | — |
| `nft/[collection]/[tokenId].tsx` | fully hardcoded (`:32-52`) | — |
| `nft/[collection]/leaderboard.tsx` | `topPodium = []`, `rankingsList = []` (`:33-34`) | — |
| `tournaments/[id]/result.tsx` | fully static (S0-1) | its own query params |

### Counts that contradict the empty list beneath them

- `social/index.tsx:97-99` — tabs read **"Friends (24)"**, "Following (18)", "Followers (42)"
  over `friends = []`
- `battle/index.tsx:144` — tab reads **"Challenges (2)"** while the body renders
  `incomingChallenges.length`, normally 0
- `user/[username].tsx:143` — **"4 Showcased"** over an empty badge grid
- `leaderboard.tsx:249` — **"TOP 200 RANKINGS"** while `api/leaderboard.ts:18` defaults
  `limit = 50` and the page never passes one
- `index.tsx:313` — **"3 Games Live"** hardcoded

### Latent bugs in the never-rendered branches

- `nft/[collection]/leaderboard.tsx:100,113,125` — the podium reads `topPodium[0]` for rank
  **2**, `[1]` for rank **1**, `[2]` for rank 3. Supply sorted data and the top two players
  swap places.
- `nft/[collection]/leaderboard.tsx:155` — `item.name.slice(0,2)` throws on a null name.
- `battle/index.tsx:347-375` — the history renderer has no draw case (`result === 'win' ? W : L`).
- `nft/my-nfts.tsx:43` — `equippedTokenId` defaults to `'284'`, so if NFTs ever load, token
  #284 shows "Equipped ✓" regardless of ownership.

---

# Severity 4 · Controls that report success without acting

| Control | File | What it actually does |
|---|---|---|
| 5 settings toggles | `settings/index.tsx:39-43` | local `useState`; never call the real `AudioManager`, which already persists `bsf_sound_enabled` / `bsf_haptics_enabled` / `bsf_sfx_volume` |
| "Claim +N XP" | `achievements/index.tsx:100-105` | sets status to completed, toasts "Added to Level Progress!" — nothing added |
| "Deploy" loadout | `customization/index.tsx:59-62` | toasts "deployed to your live matches!", then `router.push('/level')`. Saves nothing |
| "Share Invite Link" | `social/index.tsx:129` | toasts "Invite link copied!" without copying |
| "Add" friend | `social/index.tsx:72` | toasts instructions |
| Follow | `user/[username].tsx:49-52` | local state + toast |
| Equip NFT | `nft/my-nfts.tsx:52-56` | local state + toast; doesn't write the `equipped_nft_avatar` key other components read |
| "Mark all read" | `notifications/index.tsx:40-43` | operates on an empty array |

`settings/index.tsx` also declares `musicEnabled` and never renders it, ships
`v2.4.0 (Build 36)` (`:222`), and logs out incompletely:

```ts
sessionStorage.removeItem('bsf_onboarding_done');
localStorage.removeItem('bsf_custom_username');
localStorage.removeItem('bsf_user_profile');      // :52-54
```

It misses `bsf_onboarding_completed`, `bsf_selected_champion`, `equipped_nft_avatar`, and
`bsf_user_avatar` — so the previous account's avatar leaks into the next session, and since
`onboarding.tsx:11` gates on `bsf_onboarding_completed` (the key that *isn't* cleared),
onboarding never shows again after a settings logout. `profile/index.tsx:189-194` clears the
right key, so the two logout paths behave differently.

---

# Severity 5 · Three battle systems and four status vocabularies

`/battle`, `/battle/create`, and `/battle/[id]` are three different products in one folder.

|  | `battle/index.tsx` | `battle/create.tsx` | `battle/[id].tsx` |
|---|---|---|---|
| API | `@/lib/api` `matchmaking.*` | `@/lib/backendApi` `createBattle` | both, simultaneously |
| Design | dark `#080C14`, `BottomNav` | light/dark gray, `Navbar` | light/dark gray, no nav |
| Money | USDC wager input | **no wager field** | none |
| Identity gate | none | **hard-requires linked X** (`:90-93`) | none |
| Outcome | game result | — | **spectator votes** |
| Mode param | `mode=wager` | `mode=pvp` | `mode=pvp` |

Status strings never agree: `battle/index.tsx:94` filters `PENDING|STARTED`;
`battle/[id].tsx:62` polls for `ACTIVE`; `:49` checks `COMPLETED|CANCELLED`; `:248-249`
checks `PENDING|ACTIVE`. Because the backend emits `ACTIVE` and the lobby looks for
`STARTED`, **a started battle never appears as active in the lobby**.

`battle/[id].tsx` also runs **two overlapping polls on the same record** — `fetchBattleData`
every 10 s via `api.matchmaking.getBattle` (`:43`) and a second interval every 5 s via the
legacy `getBattle` (`:59-71`) — hitting two different endpoints for one battle.

Other issues:

- `battle/index.tsx:36,74` — `friendUsername` is the modal's first field, autofocused,
  labelled "Friend Username", and **never passed to `createBattle`** (`:66-71`). "Create
  Direct Challenge" silently creates an open battle anyone can accept.
- `battle/index.tsx:41` — `currentUserId = user?.id || 'player_' + (localStorage.getItem('guest_id') || 'guest')`,
  so **every guest shares the id `player_guest`**; `isMyChallenge` (`:211`) then shows one
  guest another guest's battle as their own, with "Enter" instead of "Accept".
- `battle/index.tsx:88` — Accept routes to `/game/…/play?battleId=…&mode=wager`, which
  `play.tsx` does not read as a wager context, so the battle record is never linked to the
  game that settles it.
- `battle/create.tsx:79` — `https://unavatar.io/twitter/${clean}` from raw unencoded input,
  sending every opponent handle typed to a third party; `'https://unavatar.io/placeholder'`
  (`:78`) is not a real endpoint, so the fallback is a broken image.
- `battle/create.tsx:146` — the X share text advertises "Base Sport Fantasy", publicly.
- `battle/create.tsx:46` — effect deps include `router.query` (new object identity most
  renders) → repeated `getUserProfile` calls.
- `tournaments/[id]/index.tsx:257,261` — participant avatars call `dicebear.com` with the
  **participant's wallet address as the seed**, leaking every address to a third party on
  render.

---

# Severity 6 · Tournament flow: the pairing doesn't exist

- **`tournaments/[id]/lobby.tsx:185`** — "Enter Match" hardcodes the query string
  `?round=Round%201&opponent=Opponent`. There is no pairing lookup, and the button is live
  even at 0/8 registered and before the start time.
- **`tournaments/[id]/match.tsx:21`** — consequently the "LIVE MATCHUP" card shows you
  facing a player literally named **"Opponent"**, initials "OP", with a green online dot
  (`:134`) and the label "Seeded Opponent" (`:138`). `?opponent=Magnus` in the URL produces a
  screenshot of a match against Magnus.
- **`match.tsx:49-63`** — an 8-second countdown auto-pushes into the game whether or not the
  tournament exists or has started. Its deps are `[tournamentId, router, gameKey]`, and
  `gameKey` changes from `'chess'` to the real game when the fetch resolves — **re-running
  the effect and starting a second interval** on an already-decremented countdown, so the
  timer jumps and can push twice.
- **`lobby.tsx:136,150`** — rows highlight on `p.isYou`, a field the backend never sets, and
  `useAccount` isn't imported. The "YOU" badge never appears for anyone.
- **`lobby.tsx:119,156`** — "Seeded by Rating" over a list in raw array order with
  `Seed #{p.seed || i + 1}`; `:161` shows `p.status || 'READY'`, so every player reads READY.
- **`lobby.tsx:61` vs `index.tsx:73`** — `maxPlayers || 8` in the lobby, `|| 16` on the
  detail page. The same tournament reports 16 players on one screen and 8 on the next,
  changing whether "Registration Full" appears.
- **`lobby.tsx:41`** — with no `startTime` the countdown never starts and displays a static
  `00:00:00` under "Tournament Starts In".
- **`index.tsx:203-205`** — "Championship Perks" claims "Automated server-authoritative move
  validation" (contradicted by `GAME_AUDIT` E-7, where turn ownership is never checked),
  "**Instant prize distribution to connected wallet upon finals victory**" (no payout path
  exists — P0-8), and the 1.5x multiplier from S2-3.
- **`index.tsx:231,237,240`** — rules 1, 3, and 4 are hardcoded assertions: "16 total
  bracket seeds" from a `|| 16` default, a "30-Second Reconnection Grace Period", and
  "Winning players advance automatically" — which per A-6 is a bot dice roll.
- **`index.tsx:199`** — `{tournament?.description}` renders nothing when absent, leaving the
  About tab blank.

---

# Severity 7 · Navigation, naming, and chrome

## S7-1 · Six pages are unreachable from the bottom nav

`components/ui/Navigation.tsx:18-44` has exactly five tabs: Home, Leaderboard, Tournament,
NFT, Wallet. `/notifications`, `/social`, `/achievements`, `/level`, `/settings`, and
`/customization` are reachable only via cross-links between each other. (`/profile` is
reachable from the home avatar, `index.tsx:247`.)

`TopBar`'s `hasNotification` defaults to **`true`** (`:105`), so every TopBar with a
notification button renders a permanent red unread dot — the same defect as the home page's
hardcoded dot (`index.tsx:299`).

## S7-2 · Design-doc "Frame N" numbering is in the shipped UI

Not comments — rendered text. `nft/my-nfts.tsx:102` renders a **"Frame 20"** pill;
`nft/[collection]/[tokenId].tsx:99-105` renders the breadcrumb "20. My NFTs ➔ 21. Details"
and "Next: 22. Studio". Button labels: "Customize Avatar & Skins in Studio (Frame 22)"
(`:186`), "View Project Leaderboard (Frame 23)" (`:196`), "Open Customization Studio
(Frame 22)" (`my-nfts.tsx:219`), "View Level & XP Perks (Frame 24)" (`:228`), "View (Frame
25)" (`level/index.tsx:141`), "Check Level 18 Progress (Frame 24)" (`achievements:276`),
and `customization/index.tsx:277,287`. Page titles carry it too: "20 My NFTs", "21 NFT
Details", "23 Leaderboard", "19 {name} Realm", "30 Player Profile".

Those "Studio" links all point at `/customization`, not `/studio` — two different pages
share the name.

## S7-3 · The dead product name is in every title and one public share

`Base Sport Fantasy` appears in the `<title>` of nearly every page audited, and in
`battle/create.tsx:146`, where it goes out **publicly** in the X share text, and in
`champion.tsx:42`.

## S7-4 · Smaller items

- `leaderboard.tsx:846` hardcodes `api.auth.verifyWallet(address, 8453, …)` instead of
  `NETWORK_CHAIN_ID` from `@/lib/env`.
- `leaderboard.tsx:747` Challenge passes a **username** where an address is needed;
  `:860` opens `opensea.io/collection/${guild.id || 'base'}`.
- `leaderboard.tsx:421` keys rows by `player.rank`; the pinned user card duplicates the
  user's own row in the list.
- `index.tsx:83` — `verifyWallet` effect deps `[address, privyUser, mounted, selectedChampion]`
  re-POST on every change.
- `index.tsx:476-484` — the notification drawer holds one hardcoded item and never links to
  `/notifications`; `:221` the 1v1 widget always uses `ARCADE_GAMES[0]`.
- `index.tsx:169,177,185` — presence is a fallback string: `'Live Ranked' : '58 Online'`
  (then 42, then 76).
- `profile/index.tsx:433-441` — "Recent Matches" fabricates **one** synthetic row
  ("Ranked 1v1 Battle / Completed Match / +N Wins") when `games > 0`; there is no match
  history endpoint. `:462-463` pins Checkers and Ludo ratings to 1200 and labels Ludo
  "4-Player Blitz", which `GAME_AUDIT` L-1 shows does not exist. `:108` takes
  `ratings[0].rating` regardless of game. `:114` sets `nextXP = level * 200` while `:330`
  draws the bar from `currentXP % 200`.
- `profile/badges.tsx` id/title drift: `speed-demon` → "Tactical Champion",
  `whale-tactician` → "First Blood" (category "Earnings"), `streak-14` for a 7-day rule.
- `nft/[collection]/index.tsx:113` — the Staked card's value is hardcoded `1,120` inline
  while its label reads from `projectDetails.staked`.
- `nft/[collection]/leaderboard.tsx:56,61` — "Base Legends Realm" subtitle for every slug,
  and a hardcoded "Season 4" badge; the weekly/monthly/all-time tabs are local state that
  filters nothing (`:31,79`).
- `game/index.tsx` redirects `/game` → `/`, but `battle/index.tsx:275` still offers "Find
  New Match in Arcade" pointing there, so the button just bounces home.
- `404.tsx` / `_error.tsx` are honest and correct, but use `min-h-[50vh]` and light-gray
  Tailwind — a different design system from the app — and neither has nav.

---

# What's right — don't "fix" these

- `index.tsx:412-418` — a genuine "No Live Tournament Right Now" empty state.
- `leaderboard.tsx:404-411, 520-527` — real empty states; `:138-141` honest 0-defaults for
  wins/losses/winRate.
- `profile/index.tsx` — real `verifyWallet` sync, real `useBalance` (`:64-67`), and a
  working settings-modal save through `api.users.update` +
  `api.users.linkSocialAccount` (`:640-660`).
- `profile/badges.tsx` — derives from real profile fields, unlike `level` and `achievements`.
- `tournaments/[id]/index.tsx` — real fetch, real loading state, real participants empty
  state, and a real `isUserRegistered` check against the connected wallet (`:75-79`).
- `tournaments/[id]/lobby.tsx` — real fetch, real countdown, real empty state.
- `battle/index.tsx` — real `getBattles`/`createBattle`/`acceptBattle` calls.
- `nft/my-nfts.tsx`, `nft/[collection]/*` — the empty arrays are rendered through **real
  empty states** ("No NFTs found in your wallet", "No leaderboard entries yet") rather than
  filler. Wire the fetch and these pages are correct.
- `404.tsx`, `_error.tsx`, `game/index.tsx`, `tournaments/create.tsx`, `onboarding.tsx` —
  small and honest.

---

# Suggested order

1. **S0-1 — the losing-player victory screen.** Read `status` in
   `tournaments/[id]/result.tsx`. The data is already in the URL; this is a small edit to the
   most damaging bug in the app.
2. **S0-5 — gate `/studio`** (and therefore `/tournaments/create`) until the escrow work
   lands. It is the only live path that can move real USDC against unfunded escrow.
3. **S0-2, S0-3 — delete the fake claim flows.** `profile/rewards.tsx` and
   `tournaments/[id]/champion.tsx` should render "no rewards yet" and a real result, or be
   hidden. Nothing should toast a completed wallet transfer without a transaction.
4. **S0-4 — remove the wager inputs** from `/battle` until escrow is real, matching
   `GamePreLobbyModal`'s honest message (C-9).
5. **S1-1, S1-2, S1-3, S1-4 — remove the `|| 1` / `|| 1200` / unconditional-✓ defaults.**
   Unknown renders as `—` or "Unranked"; verified badges come from data or don't render.
6. **S2-1 — fix or remove the prize table.** As written it promises 112.5% of the pool in a
   currency string like `$,USDC`. It should read the backend's actual distribution.
7. **S1-5 — either implement task verification or delete the tasks page** and register
   directly. A pre-ticked checkbox behind the words "Verifying onchain seat" is worse than
   no gate.
8. **S1-6 — pick one battle system.** Three implementations, four status vocabularies, and
   a vote-decided winner for a board game. Delete `battle/[id].tsx`'s voting and the legacy
   create flow.
9. **S3 — wire the eleven dataless pages,** starting with the four whose endpoints already
   exist (`notifications` → `/api/activity`, `social` → `/api/farcaster/*`, `user/[username]`
   → `/api/users/[address]`, `nft/my-nfts` → `OpenSeaService.getUserNFTs`). Remove the
   hardcoded counts above empty lists.
10. **S4 — connect the settings toggles to `AudioManager`** (it already persists exactly
    these preferences) and unify the two logout paths on one key list.
11. **S2-3 — delete every multiplier claim** until one exists. Six numbers for one
    nonexistent mechanic.
12. **S6 — real pairing** for `lobby` → `match`, and remove the auto-push countdown until a
    match actually exists to enter.
13. **S7 — strip "Frame N" from user-facing copy and titles**, rename "Base Sport Fantasy",
    add the missing nav entries, and default `TopBar.hasNotification` to `false`.
