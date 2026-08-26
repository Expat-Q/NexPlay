# Production Readiness Audit

**Date:** 2026-08-22
**Scope:** full app — Express/Socket.IO/Mongo backend and Next.js frontend
**Verdict:** **not safe to ship as-is.** The build is green, but eight P0 issues let an
unauthenticated caller wipe the database, award themselves wins, and decide tournament
brackets — and the wallet reports transactions that never happened.

---

## Objective status

| Check | Result |
|---|---|
| `npx tsc --noEmit` | clean (exit 0) |
| `npm run build` | succeeds — warnings only |
| Shared first-load JS | **904 kB** (797 kB of it in `_app`) |
| ESLint | ~100 `no-img-element` warnings |
| Standalone engine tests | 32/32 pass (Ludo 10, Chess 12, Checkers 10) |
| `npx jest` | **24/25** — 1 failure, `src/tests/gameEngines.test.js:188` |
| `console.log` in `src/` | 79 |
| Env hygiene | good — only `.env.example` files tracked, `.gitignore` covers the rest |

One thing to know before reading further: `tsc` passes only because
`src/pages/api/opensea/{listings,buy,list-nft}.ts` are present in the working tree.
Those are the mock routes described in P0-6. Removing them breaks the wallet's imports
until it is repointed at the real backend.

---

# P0 — ship blockers

## P0-1 · The Next.js admin API has no authentication

15 of the 17 routes under `src/pages/api/admin/` have no auth check at all.

- `admin/reset.ts` — `POST {action:'FULL_WIPE'}` runs `deleteMany({})` on `users`,
  `battles`, and `squads`. One curl destroys the app.
- `admin/set_match_winner.ts` — anyone sets any match's winner.
- `admin/reset-season.ts` and `admin/migrate_xp.ts` — the auth check exists but is
  commented out.

**Fix.** Add `src/lib/serverAuth.ts` exporting `requireAdmin(req)` that verifies the
backend JWT *and* checks the wallet against an env-only admin list; call it as the first
statement in every `admin/*` handler. Delete `reset.ts` outright — a FULL_WIPE endpoint
has no place in a deployed app; if it is needed for local resets, guard it with
`if (process.env.NODE_ENV === 'production') return res.status(404).end()`.

## P0-2 · The scheduled season reset is publicly callable

`src/pages/api/cron/reset-leaderboard.ts` has its
`Authorization: Bearer ${process.env.CRON_SECRET}` check commented out, and `vercel.json`
wires it to a real cron (`0 11 * * 5`). Anyone who guesses the path can archive and clear
the season on demand.

**Fix.** Uncomment the check, set `CRON_SECRET` in the Vercel project (Vercel then sends
it automatically on cron invocations), and return 401 without it. Same treatment for any
other route under `api/cron/`.

## P0-3 · JWT secret and admin wallet are hardcoded in git

`backend/src/middleware/authMiddleware.js`:

```js
const JWT_SECRET = process.env.JWT_SECRET || 'baseminiappv2_super_secret_jwt_key_2026_sepolia';
const ADMIN_WALLETS = ['0x61846dcd0c6cc7e4d7c640ebfb1d0a2c159b632e', ...];
```

If `JWT_SECRET` is unset in the deployment environment — which nothing prevents — every
token is signed with a value that is public in this repository. Anyone can mint an admin
token.

**Fix.** Remove the literal and fail closed at boot:
`if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is required')`. Move the admin
wallet list to `ADMIN_WALLETS` env only. Rotate the secret before deploying, since the old
one is in history.

## P0-4 · State-mutating `/api/v1/*` routes take identity from the request body

`verifyToken` is applied in exactly two places: `adminRoutes.js:10` and
`authRoutes.js:76`. Everything else trusts whatever the caller sends.

| Route | Body | What a caller gets |
|---|---|---|
| `POST /api/v1/games/matches/settle` | `{userId, outcome}` | Award yourself unlimited wins and XP |
| `POST /api/v1/users/:id/update` | profile fields | Edit anyone's profile |
| `POST /api/v1/tournaments/:id/matches/advance` | `{winnerUser}` | Decide any bracket |
| `POST /api/v1/battles/:id/cancel` | `{userAddress}` | Cancel other people's battles |

This makes the leaderboard, XP, and tournament results meaningless.

**Fix.** `router.use(verifyToken)` at the top of `gameRoutes`, `userRoutes`,
`tournamentRoutes`, and `battleRoutes` (keeping genuinely public GETs on separate
unprotected routers). Then derive identity from `req.user.walletAddress` and **ignore
body-supplied ids entirely** — deleting the `userId`/`userAddress`/`winnerUser` reads is
part of the fix, not just adding the middleware. Match outcomes must come from the
server's own engine state, never from the client (see P0-5).

## P0-5 · Socket.IO accepts any identity and any result

`backend/src/sockets/gameGateway.js:12` reads
`const { roomId, userId, username, side, gameType, avatar, rating } = data;` straight off
the wire, and `:38` falls back to `userId || 'anonymous'`. There is no handshake auth.
Worse, the client drives `SessionManager.concludeMatch(...)` at `:190` and `:262`.

So a scripted client can join any room impersonating any user and declare itself the
winner — no game required.

**Fix.**

1. `io.use((socket, next) => …)` verifying the JWT from `socket.handshake.auth.token`;
   reject otherwise. Store the verified id on `socket.data.userId`.
2. Ignore `data.userId` everywhere; use `socket.data.userId`.
3. Move win determination server-side: `concludeMatch` should be called by the engine when
   its own authoritative state reaches a terminal position, not by a client message.
4. Verify room membership before accepting a move for a room.

## P0-6 · The wallet fabricates transactions

The wallet page asserts things that did not happen:

- `src/pages/api/opensea/buy.ts` and `list-nft.ts` return
  `txHash: '0x' + Array.from({length:64},()=>Math.floor(Math.random()*16).toString(16)).join('')`
  — a random hex string presented as a transaction hash.
- `src/pages/api/opensea/listings.ts` is 758 lines of hardcoded collections, surfaced
  under a **"Live"** badge (`wallet/index.tsx:730`) and an "All EVM & Multi-Chain" label
  with a pulsing green dot (`:544`).
- `handleSendSubmit` (`:360-379`) plays a win sound and toasts
  `Successfully sent ${sendAmount} ${sendAsset}!` — there is no transaction in the
  function at all.
- After a fake buy, `:409-422` inserts the NFT into the user's inventory
  (`setUserNfts(prev => [newOwnedItem, ...prev])`), so the UI shows an asset they don't
  own.
- `handleMakeOfferSubmit` (`:436-458`) toasts success against an endpoint that doesn't
  exist.
- `:1345` displays `~$0.02 (Sponsored)` as the gas cost. Nothing sponsors it.
- `:233` `const ethPriceUsd = 2680.50;` and `:237-342` hardcode every token price and
  `change` percentage; 7 of 8 tokens hardcode `balanceUsd: '$0.00'`.
- The receive QR (`:1549-1555`) sends the user's address to `api.qrserver.com` as a URL
  query, and renders `0x0000…0000` when the address hasn't loaded — scan it and funds go
  nowhere.

**Fix.** Delete the three `api/opensea/*` mock routes. The real implementations already
exist on the backend (`backend/src/api/v1/nftRoutes.js:195-356`) and are already wrapped
in `src/lib/api.ts` under `api.marketplace.*` — repoint the page at those and use
`src/types/opensea.ts` (whose `TokenPrice.usd` is deliberately `number | null` so unknown
rates render as `—`, not `$0.00`). Then:

- Send: `usePrepareSendTransaction` + `useSendTransaction` with address validation,
  balance check, gas estimate, and a confirm step; report the real hash with a Basescan
  link, or the real error.
- Buy: `POST /marketplace/fulfillment` → submit the returned unsigned Seaport tx from the
  user's wallet. Remove the optimistic inventory insert; refetch owned NFTs after
  confirmation.
- List: ERC-721 `setApprovalForAll` to the Seaport conduit → `signTypedData` →
  `POST /marketplace/listings`.
- Offers: remove the button until there's an endpoint behind it.
- QR: render locally with `react-qr-code` (already installed); disable the tab until the
  address is known.
- Remove the "Live" badge, the multi-chain claim, and the sponsored-gas line.

`src/types/opensea.ts:111` also needs `contract` → `contractAddress` to match what
`OpenSeaService.getUserNFTs` actually returns.

## P0-7 · `image-proxy` is an open SSRF with unbounded buffering

`src/pages/api/image-proxy.ts` fetches any `http(s)://` URL the client supplies, with no
allowlist, and returns the body with `Access-Control-Allow-Origin: '*'` and the upstream
`content-type`. From inside a Vercel function that reaches private addresses and cloud
metadata endpoints. It also buffers the whole response via `arrayBuffer()` with no size
cap.

Separately, `IPFS_GATEWAYS[0]` is `https://cloudflare-ipfs.com/ipfs/`, which was
decommissioned — it is tried first with a 3.5 s timeout, so every IPFS image pays that
delay before falling through.

**Fix.** Allowlist hostnames (`i.seadn.io`, `openseauserdata.com`, your IPFS gateways);
reject anything else, plus non-http schemes and private/link-local IP ranges after DNS
resolution; require the upstream `content-type` to start with `image/`; stream with a
~5 MB cap; set CORS to your own origin. Drop the dead Cloudflare gateway. Longer term,
`next/image` with `remotePatterns` removes most of the need for this route.

## P0-8 · Wagers are recorded but no money ever moves

`backend/src/api/v1/battleRoutes.js:48-75` stores
`wagerAmountUsdc: parseFloat(wagerAmountUsdc) || 0` and nothing else — no collection, no
escrow, no payout. Users can see a staked battle that stakes nothing.

`backend/src/utils/paymentVerifier.js` is a complete ETH + ERC-20 verifier that is
**imported nowhere** (grep-confirmed repo-wide). When it is wired up it will need work
first: no replay protection (the same `txHash` can be submitted repeatedly), no
confirmation count, no check that the sender is the calling user, and its provider uses
`escrowChainId` — Base **Sepolia** — while the app runs on mainnet (8453).

Escrow itself is testnet-only: `blockchain.config.js:11` has mainnet
`tournamentPrizeEscrow` as `0x000…0`, `:54` pins `escrowChainId` to 84532, and
`scheduler.js:62` falls back to the hardcoded Sepolia address `0x4A591bD5…`. So the
settlement cron on a mainnet app writes to a testnet contract.

**Fix — pick one, explicitly:**

- **Ship without real money.** Feature-flag wagers and onchain prizes off, hide the UI,
  and label tournament prizes as non-custodial/off-chain. This is the low-risk path and
  unblocks everything else.
- **Ship with real money.** Deploy `TournamentPrizeEscrow` to 8453, set
  `BASE_ESCROW_ADDRESS`, move `escrowChainId` to 8453, wire `verifyTransaction` into a
  deposit endpoint with a **unique index on `txHash`**, a minimum confirmation count, and
  a `from === req.user.walletAddress` check — then test the full deposit → settle → payout
  loop on mainnet with small amounts before opening it up.

---

# P1 — correctness and operations

## P1-9 · Two backends, and one of them can't persist anything

There are 36 Express routes under `/api/v1/*` and 25 Next.js API routes, with overlapping
responsibilities. The Next.js side stores state in ways that cannot work on Vercel:

- `src/pages/api/tournaments/_store.ts` — an array on `globalThis`
- `src/pages/api/users/_store.ts` — an in-memory `Record`
- `src/pages/api/battles/_store.ts` — JSON writes to `process.cwd()/data/battles.json`

Each lambda invocation gets its own memory and a read-only filesystem, so writes are lost
and reads are inconsistent between requests. Users will see data appear and vanish.

**Fix.** Make the Express + Mongo backend the single source of truth. Delete `_store.ts`
and either remove the duplicate Next routes or reduce them to thin proxies over
`src/lib/api.ts`.

## P1-10 · A frontend fetch that always 404s

`src/pages/studio/index.tsx:290` fetches the relative path
`` `/api/v1/nft/collection/...` ``, but `next.config.js` defines no `rewrites` — that path
doesn't exist on the Next server.

**Fix.** Call `api.*` from `src/lib/api.ts` (which resolves the absolute backend URL), or
add a `/api/v1/:path*` rewrite to the backend.

## P1-11 · Production can silently point at localhost

`getApiBaseUrl()` in `src/lib/api.ts` falls back to `http://localhost:8080`. If
`NEXT_PUBLIC_BACKEND_API_URL` is missing at build time, the deployed bundle asks the
user's own machine for data and every call fails with no explanation.

**Fix.** Throw at module load when it's unset and `NODE_ENV === 'production'`; a failed
build beats a broken deploy.

## P1-12 · CORS accepts any `*.vercel.app`, and sockets accept everything

`backend/src/index.js` allows an origin if
`origin.endsWith('.vercel.app') || origin.endsWith('.base.org')`, with
`credentials: true`. Anyone can deploy `evil-clone.vercel.app` and make credentialed
requests against the API. The Socket.IO CORS callback is worse — its else-branch is
`callback(null, true)`, allowing every origin.

**Fix.** One exact-match allowlist from `CORS_ORIGINS` (comma-separated), used by both
Express and Socket.IO. No suffix matching when `credentials: true`.

## P1-13 · No `trust proxy`, and rate limits don't survive or scale

`backend/src/index.js` never calls `app.set('trust proxy', 1)`. Behind Render's proxy,
`req.ip` is the proxy for every request, so `globalLimiter` (120/min) throttles all users
as one bucket. `rateLimiter.js` also uses the default in-memory store, so limits reset on
each deploy and aren't shared across instances.

**Fix.** `app.set('trust proxy', 1)`, a shared store (Redis or Mongo), and a
`keyGenerator` keyed on the authenticated wallet for logged-in routes so one user can't
exhaust everyone's quota.

## P1-14 · The scheduler runs on every instance, with no idempotency

`initScheduler()` is called unconditionally at boot. It schedules the leaderboard reset,
an hourly gas check, and — critically —
`retryPendingOnchainSettlements()` every 15 minutes, which calls
`escrowContract.settleTournament(...)`. Two instances means two concurrent payout attempts
for the same tournament.

`retryPendingOnchainSettlements` only marks `SETTLED_ONCHAIN` *after* `tx.wait(1)`
(`scheduler.js:77-89`), so a crash between send and confirmation leaves the row as
`PENDING_RETRY` and the next run sends a second payout.

**Fix.** Gate on `if (process.env.RUN_SCHEDULER === 'true')` and set it on exactly one
instance, or take a Mongo lock (`findOneAndUpdate` on a `cron_locks` doc with a TTL) at the
top of each job. Independently, flip status to `SETTLING` and persist the tx hash *before*
awaiting confirmation, so a retry can check the chain instead of re-sending.

## P1-15 · Payout amounts are parsed out of a display string

`scheduler.js:74`:

```js
const rawPrize = parseInt((t.prizePool || '100').replace(/[^0-9]/g, '') || '100', 10);
const payoutUnits = ethers.parseUnits(rawPrize.toString(), 6);
```

`"$1,200 USDC"` → 1200 (right by luck). `"$1.5k"` → 15. `"100 USDC + NFT"` → 100. And when
`prizePool` is missing it **defaults to paying 100 USDC** rather than failing.

**Fix.** Store `prizePoolUnits` as an integer in smallest units when the tournament is
created, and read only that. Never parse money out of a label; never default an amount —
skip and alert.

## P1-16 · No graceful shutdown, no crash handlers, no 404

`backend/src/index.js` has no `SIGTERM` handler, so every Render deploy severs in-flight
requests and live socket rooms mid-match. There is no `unhandledRejection` or
`uncaughtException` handler, and no terminal 404 handler (unmatched routes fall through to
the error handler or hang).

**Fix.** On `SIGTERM`/`SIGINT`: stop accepting connections, `io.close()`, drain, close the
Mongo client, exit. Log and exit on `uncaughtException`; log on `unhandledRejection`. Add
`app.use((req, res) => res.status(404).json(errorResponse('NOT_FOUND', …)))` after the
routers.

## P1-17 · The health check reports success unconditionally

The health route hardcodes `blockchain: { status: 'ONLINE' }` and doesn't check Mongo. The
platform's health probe therefore can't detect a broken instance, and won't restart or
route around one.

**Fix.** Probe `provider.getBlockNumber()` and a Mongo `ping` with short timeouts; return
503 when either fails.

## P1-18 · The hot collections have no indexes

`backend/src/db/mongoInit.js` creates 13 indexes, all on legacy collections. Nothing on
`game_sessions`, `tournaments`, `battles`, or `xp_transactions` — the collections every
match, lobby, and leaderboard read touches. Every one of those queries is a collection
scan, which will look fine in testing and fall over under load. `nft_cache` and
`nft_stats_snapshots` have no TTL and grow forever.

**Fix.** Add: `game_sessions` — unique on `roomId`, plus `status` and `createdAt`;
`tournaments` — unique on `id`, plus `onchainSettlementStatus`; `battles` — unique on `id`,
plus `status` and `createdAt`; `xp_transactions` — compound `{userId: 1, createdAt: -1}`.
TTL indexes on both cache collections. And when payments land, a **unique** index on
`payments.txHash` (that index *is* the replay protection from P0-8).

## P1-19 · CI has a failing test

`npx jest` fails 1 of 25 at `src/tests/gameEngines.test.js:188`: it asserts Checkers
captures are mandatory, but commit `b2121a9be` intentionally made them optional. The
standalone engine suites (32/32) all pass.

**Fix.** Update the assertion to the current rule and add a case asserting a
non-capturing move is legal when a capture is available. A red suite that everyone ignores
is the same as no suite.

## P1-20 · `backend/vercel.json` would silently break multiplayer

It routes all traffic to `src/vercel-entry.js` via `@vercel/node`. Serverless functions
can't hold the persistent WebSocket connections `gameGateway.js` depends on, so deploying
the backend there breaks realtime play in a way that looks like flaky networking.
`.env.production` points at Render, so the file is currently unused — which is exactly why
it will be trusted by mistake later.

**Fix.** Delete `backend/vercel.json` and `src/vercel-entry.js`, or add a header comment
stating the backend requires a persistent host.

## P1-21 · `Math.random()` in server-side game logic

Bot scoring and bracket shuffles call `Math.random()` inside route handlers. Results aren't
reproducible, can't be audited after a dispute, and on multiple instances two calls for the
same match can disagree.

**Fix.** Seed a deterministic PRNG from the match/tournament id, or compute once and
persist the outcome.

---

# P2 — quality, performance, polish

## P2-22 · 904 kB shared first-load JS

797 kB of that is in `_app`, because `_app.tsx` mounts Privy + wagmi + viem on every
route, including pages with no wallet interaction. On the mobile connections a Farcaster
mini-app actually runs on, that's a multi-second first paint.

**Fix.** Lazy-load the Privy/Wagmi provider tree with `next/dynamic` (`ssr: false`) so it
only loads on wallet routes, and run `@next/bundle-analyzer` to confirm what else is
riding along.

## P2-23 · ~100 raw `<img>` elements

No lazy loading, no responsive sizing — full-resolution NFT art downloaded on mobile.

**Fix.** `next/image` with `remotePatterns` for the OpenSea/seadn/IPFS hosts. This also
removes most of `image-proxy`'s reason to exist (P0-7).

## P2-24 · TypeScript isn't really checking anything

`tsconfig.json` has `strict: false` and **no `target`**, so it defaults to an ancient ES
level — that's why `formatPrice` in `src/types/opensea.ts` had to be written with string
arithmetic instead of BigInt.

**Fix.** Set `"target": "es2020"` first, then enable `strictNullChecks` and
`noImplicitAny`, fixing fallout directory by directory. Full `strict` after that.

## P2-25 · Config gaps in `.env.production`

- No `NEXT_PUBLIC_PRIVY_APP_ID`, so `_app.tsx:121` falls back to the hardcoded
  `"cmjl6b70d006fjp0d9axwkjxv"`. Production auth depends on a literal in git.
- Only Sepolia contract addresses, while `NEXT_PUBLIC_NETWORK_CHAIN_ID` is 8453.

**Fix.** Set the Privy app id in the deployment environment and delete the fallback. Add
mainnet addresses, or explicitly disable the features that need them (see P0-8).

## P2-26 · Farcaster manifest doesn't match the app

`public/.well-known/farcaster.json` has a valid `accountAssociation`, and all three
referenced assets (`logo.jpg`, `splash.png`, `farcaster.jpg`) exist. But:

- The association is signed for `basesportfantasy.vercel.app`. Deploy anywhere else and
  verification fails.
- `description` describes "the ultimate fantasy sports league on Base"; the app ships
  chess, checkers, and ludo.
- No `webhookUrl`, though the backend has a `NotificationService` — so notifications can
  never be delivered.

**Fix.** Re-sign for the final production domain, correct the copy, and add `webhookUrl`
if notifications are meant to work.

## P2-27 · 79 `console.log` calls ship to users

**Fix.** `compiler: { removeConsole: { exclude: ['error', 'warn'] } }` in
`next.config.js`.

## P2-28 · Wallet UI defects, independent of the data problems

`src/pages/wallet/index.tsx` is 1,579 lines and carries a set of mechanical bugs worth
fixing when it's split up:

- **9 invalid Tailwind classes** — `py-0.2` / `mt-0.2` at `:544, 595, 713, 730, 777, 818,
  833, 1063, 1187`. Not real classes; they silently do nothing, which is why the spacing
  looks off.
- **Stale closure** — the effect at `:226-230` lists deps
  `[mounted, selectedChainFilter, openSeaSubTab]` but closes over `marketplaceSearch`.
- **No debounce** — `:876-879` refetches OpenSea on every keystroke.
- **Misleading spinners** — "Querying live OpenSea data…" at `:982-986` and `:1050-1054`
  covers purely in-memory array filters.
- **No empty states** — bare `.map()` at `:989`, `:1057`, `:1106`; an empty wallet renders
  as a blank panel.
- **Misaligned columns** — a 12-column grid header (`:974-980`) sits above
  `flex justify-between` rows (`:996`).
- **Modal stacking** — the offer modal opens behind the detail modal (`:1216`).
- **5 hand-rolled `fixed inset-0 z-50` overlays**, none with Esc-to-close or a focus trap.
  `src/components/ui/Modal.tsx` exists for this and has **zero importers** — it's dead
  code, so it can be rewritten as the shared accessible primitive without touching
  anything else. (`src/components/ui/GameCloseButton.tsx` has `title="Close"` but no
  `aria-label`.)
- **One shared fallback image** — the same Unsplash frog at `:829, 1008, 1073, 1117, 1179,
  1325`, so a broken collection image looks like real art.
- **`select-none` on the page root** (`:516`) blocks copying a wallet address.
- **Back button hardcodes `router.push('/')`** (`:534`) instead of `router.back()`.

---

# Suggested order

1. **Lock the doors** — P0-1, P0-2, P0-3, P0-4, P0-5. Mostly middleware; this is the
   difference between "has bugs" and "trivially destroyable."
2. **Stop asserting false things** — P0-6 (delete the mocks, real Send, real QR, drop the
   fake badges/toasts/inventory inserts) and P0-7.
3. **Decide the money question** — P0-8. Flags-off is a legitimate v1 answer and is far
   faster than the alternative.
4. **Make it survivable** — P1-9, P1-11, P1-12, P1-13, P1-14, P1-15, P1-16, P1-17, P1-18.
5. **Make CI mean something** — P1-19, then P2-24.
6. **Polish** — P2-22, P2-23, P2-28.

Items 1–3 are the actual ship gate. Everything in P1 will hurt within days of real
traffic; nothing in P2 will stop a launch.
