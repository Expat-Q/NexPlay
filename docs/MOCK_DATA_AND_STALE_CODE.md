# Mock Data, Unreasonable Logic, and Stale Features

**Date:** 2026-08-24
**Method:** repo-wide grep + read. Import counts verified by matching actual `from '…'`
statements, not loose name matches.

Companion to `PRODUCTION_READINESS.md`. That report covered security and ops; this one
covers **things that are fake, things that are wrong, and things that are left over**.

The headline: two surfaces (Studio and the Leaderboard) don't just show mock data — they
write fabricated values into the production database and invent statistics about real
users. And roughly a third of the frontend is a dead fantasy-sports app.

---

# A · Mock data presented to users as real

## A-1 · The leaderboard invents statistics about real players ⚠️ worst offender

`src/pages/api/leaderboard.ts`. This one is severe because it mixes real and fabricated
data in the same response, with no way for the client to tell them apart.

| Line | What it does |
|---|---|
| `:73-186` | `DEFAULT_PLAYERS` — 8 invented players (`Elisun` 142W/9L, `sharkyfin`, …) |
| `:320-322` | On **any** Mongo error, `console.warn` and fall through — so a DB outage silently serves the 8 fake players |
| `:325` | The players fallback carries **no `source` marker**, unlike guilds at `:237` which sets `source: 'fallback'`. The client cannot distinguish real from fake |
| `:296` | `losses: userProfile?.losses \|\| Math.floor(wins * 0.25)` — **fabricates a loss count from the win count** |
| `:298` | Win rate computed from that invented number → every real player displays ~80%, regardless of actual record |
| `:308` | `level: userProfile?.level \|\| (25 + Math.floor(wins / 3))` — invents a level |
| `:309` | `score: (wins * 25) + (xp ? xp/10 : 100)` — invents 100 points of score when XP is missing |
| `:314-315` | `nftProject: … (index % 2 === 0 ? 'Based Fellas' : 'Pudgy Base')` and `nftBadge: index % 2 === 0 ? '🔵' : '🐧'` — **assigns real users to NFT guilds they don't belong to, alternating by row position**, ignoring their actual profile |
| `:332-348` | If the caller isn't on the board, invents an entry for them: **rank 24, level 12, 14W/7L, 67% win rate**. A brand-new user sees a fabricated personal record |
| `:295` | `const wins = entry.wins \|\| 1` — floors everyone at 1 win |
| `:247,252,256` | Queries the `battles` collection on `winner_wallet` / `game_type` (snake_case), while the Express backend writes `game_sessions` — so this reads a different dataset than the rest of the app |

**Fix.** Return only what the database actually contains. Delete `DEFAULT_PLAYERS`. On a DB
error return **503**, don't fall through to fiction. Every response carries
`source: 'live' | 'unavailable'`. Fields that aren't known are `null` and render as `—`:
no derived `losses`, no derived `level`, no default score, no index-parity guild
assignment. If the caller is unranked, say "unranked" — don't invent a record. Point the
aggregation at the same collection the backend writes.

## A-2 · The bracket page never fetches anything

`src/pages/tournaments/[id]/bracket.tsx:115-116`:

```ts
const r16Nodes = DEFAULT_R16_NODES;
const qfNodes  = DEFAULT_QF_NODES;
```

There is no data fetch on this page. `DEFAULT_R16_NODES` (`:31`) and `DEFAULT_QF_NODES`
(`:58`) are hardcoded. **Every tournament shows the same fake Round-of-16 and
quarterfinals**, whatever `[id]` is in the URL — including the tournament a user is
actually playing in.

**Fix.** Fetch the real bracket for `[id]`, render a loading skeleton, and render an
explicit "bracket not drawn yet" state for tournaments that haven't started.

## A-3 · Fake tournaments are the default state and the error state

`src/pages/tournaments/index.tsx` — `DEFAULT_TOURNAMENTS` (`:47`) is used three times:

- `:137` as the **initial** `useState` value → fake tournaments render on first paint,
  every time
- `:169` when the API returns nothing
- `:173` in the `catch` → on API failure the fake list stays on screen

**Fix.** Initial state `[]` with a skeleton; empty API → empty state; error → error state
with retry. Delete the constant.

## A-4 · Studio is theatrical — and it writes fake data into the real database

`src/pages/studio/index.tsx`. Every action in this page reports success without doing the
thing.

**`handleFetchOpenSea` (`:283-317`)** — when the collection lookup fails it fabricates one:

```ts
const mockCol = {
  name: collectionQuery.replace(/-/g, ' ').toUpperCase(),
  floorPrice: '0.65 ETH',
  totalSupply: 7777,
  contractAddress: `0x${Math.random().toString(16).slice(2, 12)}...`,
  verified: true          // ← marks an invented collection as verified
};
…
toast.success(`Connected "${mockCol.name}" via OpenSea!`);
```

And `:312-313` — the **`catch` block calls `toast.success`**. The error path reports
success. (Note this route also 404s unconditionally today; see P1-10 in the other report.)

**`handleSaveAndDeployRealm` (`:328-363`)** — toasts
`🎉 Realm "…" successfully launched and live!` but the only effect is
`setProjects([newProj, ...projects])` — React state, lost on refresh. Nothing is deployed,
nothing persisted. Hardcodes `holders: '1.2K'`, `players: '150'`, `verified: true`.

**`handleDepositEscrow` (`:366-375`)** — pure theater:

```ts
setTimeout(() => {
  toast.success(`Locked ${escrowPrizeAmount} ${escrowToken} into TournamentPrizeEscrow on ${NETWORK_NAME}!`);
}, 1500);
```

No transaction. No contract call. A founder is told their prize money is locked onchain.

**`handleConfirmAndFundTournament` (`:393-408`)** — this is the one that does real damage:

```ts
const fakeTxHash = `0x${randomHex}`;
const res = await api.tournaments.create({ …, escrowTxHash: fakeTxHash });
```

It fabricates a hash and **sends it to the real tournament API as `escrowTxHash`**. So the
production database accumulates tournaments that look funded and are not. Combined with
`scheduler.js:74` (which parses `prizePool` out of a display string and defaults to 100
USDC), the settlement cron will attempt **real USDC payouts for tournaments whose escrow
was never funded**. This is a money bug, not a cosmetic one.

**Fix.** Either build it or gate it. If Studio ships in v1: real escrow deposit via a
contract write with the real hash, `create` rejecting any `escrowTxHash` it cannot verify
onchain (server-side, with the unique-index replay guard from P0-8), realm creation
persisted through `POST /api/v1/nft/studio/realm` (which already exists at
`nftRoutes.js:383`), no invented collections, and the `catch` reporting the error. If it
doesn't ship in v1: hide the route. What must not happen is the current middle state, where
fake hashes reach the payout path.

## A-5 · The admin "create tournament" button creates nothing

`src/pages/admin/index.tsx:53-58`:

```ts
setIsCreatingTourney(true);
setTimeout(() => {
  toast.success(`Published "${tourneyTitle}" (${tourneyPrize} USDC) to Base!`);
  router.push('/tournaments');
}, 1200);
```

A 1.2 s fake delay, a success toast naming a USDC prize, then navigation away — so the
admin doesn't notice the tournament isn't there. The dashboard stat cards above it are
hardcoded too (`Retention (7D) 42%`, `+5%`).

Note `src/components/admin/CreateTournamentForm.tsx` and
`src/pages/api/tournaments/create.ts` both exist. The button just isn't wired to them.

**Fix.** Call the real endpoint, await it, surface failures, and navigate only on success.
Replace the hardcoded stats with real aggregates or remove the cards.

## A-6 · Bot opponents' scores are dice rolls decided at submit time

- `src/pages/api/tournaments/submit_score.ts:68-69` — `botScore = Math.random()*4000+1500`,
  `botTime = Math.random()*300+60`
- `src/pages/api/league/submit-score.ts:73` — `botScore = Math.random()*2500+1500`
- `src/pages/api/admin/advance_bots.ts:37-42` — both players' scores randomised

A real player submits their result and the server *then* rolls the opponent's score.
Whether they advance is a coin flip, not their performance. In a bracket with a USDC prize
that is a fairness problem, and it's unauditable after the fact.

**Fix.** Bots should have deterministic difficulty (a fixed target derived from the round
and the bot's rating), computed and **persisted when the match is created** — not generated
at submission. Then a result can be re-checked.

## A-7 · Onboarding presents a stock gallery as the user's onchain NFTs

`src/components/onboarding/OnboardingFlow.tsx:87` `ONCHAIN_NFT_GALLERY`, triplicated into
a scrolling marquee at `:248` and `:264`, with items hardcoded as CryptoPunk (`:312`),
Pudgy Penguin (`:328`), mfer (`:344`), Bored Ape (`:360`). `DEFAULT_NFT_AVATARS[0]` (`:102`)
is the pre-selected avatar.

As decoration on a marketing screen this is defensible; as anything implying "your NFTs" it
isn't. `GET /api/v1/nft/onboarding-avatars` already exists (`nftRoutes.js:100`) and returns
real curated avatars.

**Fix.** Use the real endpoint for anything selectable. If the marquee stays as pure
chrome, label it as example art.

## A-8 · Wallet

Covered as P0-6 in `PRODUCTION_READINESS.md`: mock listings behind a "Live" badge,
`Math.random()` transaction hashes, a Send button that toasts success without a
transaction, hardcoded token prices, phantom inventory inserts, fake sponsored-gas line,
third-party QR that renders the zero address.

---

# B · Unreasonable logic

## B-1 · Biased shuffle used for bracket seeding

```js
[...participants].sort(() => Math.random() - 0.5)      // tournaments/start.ts:54
[...squads].sort(() => 0.5 - Math.random())            // backend/src/api/league.js:692
                                                       // admin/seed_league.ts:84
                                                       // league/simulation.ts:61
```

A comparator that returns random values is **not** a uniform shuffle — the resulting
permutation distribution is measurably skewed and depends on the sort implementation.
Positions near the ends of the array are far likelier to stay put. For seeding a bracket
with a prize attached, "we randomised it" isn't true.

**Fix.** Fisher–Yates:

```js
for (let i = a.length - 1; i > 0; i--) {
  const j = Math.floor(Math.random() * (i + 1));
  [a[i], a[j]] = [a[j], a[i]];
}
```

Better still for tournaments: seed a deterministic PRNG from the tournament id so the draw
is reproducible and disputes are settleable.

## B-2 · Error paths that report success

- `studio/index.tsx:312-313` — `catch` → `toast.success`
- `api/leaderboard.ts:320`, `:230` — DB errors `console.warn` and fall through to mock data
- `studio/index.tsx:297-311` — the "not found" branch fabricates a result instead of
  reporting not-found

A failure the user is told is a success is worse than an error message: they act on it.

**Fix.** Catch blocks report the failure. Never `toast.success` in a `catch`.

## B-3 · Fabricated derived values

The `||` fallbacks in `api/leaderboard.ts` (`losses`, `level`, `score`, `nftProject`,
`wins || 1`) all turn "unknown" into a plausible-looking number. Plausible fake data is
harder to spot than a dash, and users will believe it.

**Fix.** Unknown is `null`, rendered `—`. Nothing derived from an invented input.

## B-4 · Nine unauthenticated seed / debug / bot routes

Zero auth markers in any of them:

```
src/pages/api/admin/seed_dummy.ts        src/pages/api/admin/seed_with_user.ts
src/pages/api/admin/seed_full.ts         src/pages/api/admin/advance_bots.ts
src/pages/api/admin/seed_league.ts       src/pages/api/test/check-league.ts
src/pages/api/admin/seed_4_player.ts     src/pages/api/debug/[id].ts
src/pages/api/league/debug-data.ts
```

`advance_bots.ts` mutates real tournament state. The `seed_*` routes write fake users and
tournaments into the production database. `debug-data.ts` and `debug/[id].ts` dump internal
records to anyone.

**Fix.** These are development tools — delete them from the deployed app, or guard every
one with `if (process.env.NODE_ENV === 'production') return res.status(404).end()` *and*
the `requireAdmin` helper from P0-1.

## B-5 · Money parsed from a display string (cross-reference)

`backend/src/cron/scheduler.js:74` — `parseInt(prizePool.replace(/[^0-9]/g,'') || '100')`,
then paid out as USDC. Detailed as P1-15. It matters more in light of A-4: a fake-funded
tournament created in Studio with `prizePool: "250 USDC"` will have 250 real USDC sent to
its winner by the retry cron.

## B-6 · Correct, for contrast — don't "fix" this one

The Ludo dice **is** server-authoritative in multiplayer.
`src/pages/game/[id]/play.tsx:703-714`:

```ts
if (socket && !isPractice) socket.emit('game:roll-dice', { roomId: matchRoomId });
else setTimeout(() => setLudoDiceVal(Math.floor(Math.random()*6)+1), 600);
```

Client-side RNG only in practice mode, which is correct. The home page
(`src/pages/index.tsx:413`) likewise has a genuine "No Live Tournament Right Now" empty
state rather than filler. Both are the pattern the rest of the app should follow.

---

# C · Stale features

## C-1 · An entire second copy of the old app is sitting in the repo

`base-miniapp-clean/` — **336 files**, with its own `node_modules`, `.next`, `contracts`,
`artifacts`, `backend`, `package.json`, `hardhat.config.cjs`, `mvp.md`, `error.mvp.md`.

It is the previous fantasy-sports product. It is **not gitignored and not tracked** — the
only entry `git ls-files` returns is the bare directory name — so it's 336 untracked files
that show up in every `git status`, get scanned by editors and greps, and confuse anyone
searching the codebase (several of my own search hits landed in it).

**Fix.** Delete it, or move it outside the repo. If it must stay for reference, add
`base-miniapp-clean/` to `.gitignore` and note why in the README.

## C-2 · The fantasy-sports layer is dead code, verified by import statement

Zero `from '…'` imports anywhere in the live app:

| Module | What it is |
|---|---|
| `src/lib/formations.ts` | Basketball, volleyball, futsal, American football, rugby formations and positions |
| `src/contracts/squadNFT.ts` | `SQUAD_NFT_ABI`, `LEAGUE_MANAGER_ABI`, `BASE_SQUAD_PAYMENT_ABI`, `ERC20_ABI` |
| `src/lib/leagueApi.ts` | 12 league endpoint wrappers — only reachable via a lazy `require` at `src/lib/backendApi.ts:185` |
| `src/data/word-connect.ts` | Puzzle data for a game not in the app |
| `src/data/fill-box.ts` | Same |
| `src/components/ui/Modal.tsx` | Dead — see P2-28; it's the shared modal that was never adopted |

Dead chains (each module's only consumer is itself dead):

- `src/store/squadStore.ts` → imported only by `src/hooks/useSquadBuilder.ts` → **0
  importers**
- `src/data/influencers.ts` → imported only by `src/pages/api/league/influencers.ts`

**Fix.** Delete all of the above except `ui/Modal.tsx`, which should be rewritten as the
accessible modal primitive the app actually needs (P2-28).

## C-3 · Two API generations, and the old one is the fantasy app

`backend/src/index.js:127` is candid about it — `// Legacy API routes for backward
compatibility` — then mounts a second surface beside `/api/v1/*`:

```js
app.use('/api/users', usersRouter);        app.use('/api/battles', require('./api/mongo/battles'));
app.use('/api/games', gamesRouter);        app.use('/api/league', leagueRouter);
app.use('/api/metadata', metadataRouter);  app.use('/api/leaderboard', leaderboardRouter);
app.use('/api/pending-tx', pendingTxRouter);
```

On the Next side, the same generation persists as 8 `/api/league/*` routes (`fixtures`,
`standings`, `influencers`, `register`, `simulation`, `submit-score`, `status`,
`debug-data`) and 2 `/api/squads/*` routes (`index`, `vote`).

Every one of these is unauthenticated attack surface for a product that no longer exists.

**Fix.** Delete the legacy mounts and both Next route groups. If any client still depends
on one, that's a bug to fix in the client.

## C-4 · The weekly reset cron resets the wrong leaderboard

`backend/src/cron/scheduler.js:137-167` archives and clears the `squads` and `votes`
collections — the fantasy-sports leaderboard. The game leaderboard the app actually
displays is never reset, so "Season" is decorative.

**Fix.** Point `resetLeaderboard()` at the real collections and define what a season reset
means for chess/checkers/ludo (archive ratings? zero XP? snapshot only?). Until that's
decided, disabling the cron is more honest than resetting unrelated data.

## C-5 · Games that aren't in the app

`src/data/word-connect.ts`, `src/data/fill-box.ts`, `src/components/games/Connect4.tsx`.
And `src/components/tournaments/TournamentModal.tsx:281` still routes there:

```ts
// Redirect to Generic Game with params. Assuming 'word-connect' for MVP.
```

So a tournament match can navigate to a game the app doesn't ship.

**Fix.** Delete the data files and Connect4, and repoint `TournamentModal` at the
tournament's real `gameType`.

## C-6 · Design-system demo pages are public routes

`src/pages/empty-states.tsx` and `src/pages/error-states.tsx` are component galleries, live
at `/empty-states` and `/error-states` in production.

**Fix.** Move them under a dev-only path, put them in Storybook, or delete them.

## C-7 · Two founder-facing surfaces

`src/pages/studio/index.tsx` (~1600 lines) and `src/pages/gaas/index.tsx` (~950 lines)
both do whitelabel/community-realm creation, with overlapping forms (project name, slug,
description, socials) and duplicated `SUPPORTED_CHAINS`. `gaas/index.tsx:897-900` has its
own "Coming Soon Games" section.

**Fix.** Pick one and delete the other. They will drift, and Studio is already the one
wired (however falsely) to the tournament API.

## C-8 · Mock events and placeholders in the backend indexer

`backend/src/indexer/index.js:287` `mockSquadMintedEvent`, `:303` `mockSquadVotedEvent`,
and `:146` `const teamStrength = 100; // Placeholder value`. The indexer indexes the dead
fantasy contracts.

**Fix.** Delete with C-2/C-3.

## C-9 · The app disagrees with itself about wagers

`src/components/game/GamePreLobbyModal.tsx:70` and `:97`:

> "High Stakes Wagers coming soon! Smart contract escrow under audit."

That's the honest answer. But `src/pages/battle/index.tsx:452` offers a **"Custom USDC
amount"** input and `battle/create.tsx` accepts a wager — which `battleRoutes.js:48-75`
stores and never collects (P0-8). Two contradictory truths about whether wagers work,
depending on which screen the user is on.

**Fix.** Make `GamePreLobbyModal`'s answer the only answer until escrow is real: remove the
wager inputs from the battle screens too.

## C-10 · Stale mock API routes and deploy config

`src/pages/api/opensea/{listings,buy,list-nft}.ts` (P0-6) and `backend/vercel.json` +
`backend/src/vercel-entry.js` (P1-20).

---

# Suggested order

**Highest value first — these are cheap deletions with real risk reduction:**

1. **A-4 Studio's fake `escrowTxHash`** — it is writing unverifiable data into the payout
   path. Gate the page or wire it properly. Nothing else here can cost real money.
2. **B-4 delete the 9 seed/debug/bot routes** — pure deletion, removes prod write access.
3. **A-1 leaderboard** — delete `DEFAULT_PLAYERS`, remove every `||` fabrication, add
   `source`, 503 on DB error. Users are currently shown invented records of themselves.
4. **A-5 admin create-tournament, A-2 bracket, A-3 tournaments list** — three screens that
   lie; each is a small, contained fix.
5. **C-1 delete `base-miniapp-clean/`, C-2 delete the dead fantasy modules, C-3 delete the
   legacy API mounts and `/api/league` + `/api/squads`** — the largest reduction in
   surface area for the least risk, since all of it is provably unreferenced.
6. **B-1 Fisher–Yates**, **A-6 deterministic bot difficulty**, **C-4 reset cron**,
   **C-9 wager contradiction**.
7. **C-5, C-6, C-7, C-8** — cleanup.

Steps 1–3 are correctness-critical. Step 5 is the one that will make the codebase legible
again: it removes several hundred files and an entire unauthenticated API generation
without touching a single live feature.
