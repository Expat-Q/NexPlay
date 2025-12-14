# Implementation Plan — Full Product (wallets, stats, stars preview, profile, squads, publish, voting, leaderboard, rewards, on-chain + off-chain integration)

Below is a **comprehensive, actionable implementation plan** that covers everything you asked for: the Stars/Stats section, user profile with wallet registration and saved progress, on-chain vote & publish flow, leaderboard ranking, reward pool handling, IPFS metadata, backend indexer and verification, anti-cheat, monitoring, testing and deployment. This plan is organized into phases, concrete tasks, APIs/DB schema, smart contract interface, frontend flow patterns, backend indexer behaviour, and checklists so you can implement end-to-end with minimal ambiguity.

---

# 1. High-level architecture (one-line)

Users pay small ETH fees to a smart contract on Base; the contract emits canonical events (VoteCast, SquadPublished). A backend indexer listens to events, writes verified records to Postgres, computes team strength and leaderboard, and the frontend reads from backend APIs. Squads metadata is stored on IPFS. Rewards are held in the contract and distributed by an admin or via claimable proofs.

---

# 2. Core design principles / rules

* **Canonical truth = on-chain events.** Frontend only proposes txs; the backend trusts contract events.
* **Never mark a vote/publish as successful until an on-chain receipt/event is verified (with confirmations).**
* **Persist metadata on IPFS (CID) before publishing on-chain.** Include CID in published metadata.
* **Keep on-chain contract minimal.** Enforce payment and per-wallet limits on chain; heavy computation off-chain.
* **All funds are stored in the contract balance.** Distribution is either admin-triggered or claimable.
* **Indexing must handle reorgs & confirmations.** Wait for N confirmations then update DB.
* **Anti-abuse:** on-chain limits + off-chain heuristics (rate, wallet age, IP patterns).
* **Auditable:** store txHash, blockNumber, CID, and full event logs for every action.

---

# 3. Phases & Milestones (no durations — just ordered milestones)

**Phase 0: Prep & infra**

* Set up repo, dev branch, CI, issue tracker
* Provision RPC endpoints (Base mainnet/testnet) and key for admin (multisig)
* Provision DB (Postgres), IPFS pinning (Pinata/Lighthouse/Infura), monitoring (Sentry/Prometheus)

**Phase 1: Smart contract + local tests**

* Design and implement `SquadVoting` contract (vote, publish, events, distribute)
* Unit tests (Hardhat/Foundry)
* Deploy to testnet

**Phase 2: Backend indexer & APIs**

* Build event listener & DB schema
* Implement API routes for frontend: register user, save draft, get squads, pending tx, leaderboard, stats
* IPFS upload helper

**Phase 3: Frontend flows**

* Wallet connect/UI (RainbowKit/wagmi)
* Create squad flow (save draft, upload metadata)
* Publish flow (tx + pending state)
* Vote flow (tx + pending state)
* Profile page (wallet registration + stats)
* Stars preview + home stats

**Phase 4: Reward distribution & admin tools**

* Admin distribution script or claimable implementation
* Admin UI to trigger distribution & audit winners

**Phase 5: Hardening & launch readiness**

* Security review & basic audit
* Load testing indexer
* UX polish, mobile testing
* Launch on mainnet

**Phase 6: Post-launch**

* Monitor for abuse and tune heuristics
* Add automation (scheduled distribution if desired)
* Add additional features (claimable payouts, KYC gating, social verification)

---

# 4. Concrete artifact list (what you’ll produce)

* Solidity `SquadVoting.sol` with events: `VoteCast`, `SquadPublished`, `RewardsDistributed`
* Backend indexer (Node.js) listening to events, writing to Postgres
* Next.js API routes for register/save/pending queries
* Frontend components for create/players/positions/preview, publish button, vote button, profile, leaderboard
* IPFS upload utility & pinning
* Admin scripts for distribution & audit
* Tests: Hardhat contract tests, integration tests for indexer + provider, E2E for frontend flows
* Monitoring dashboards & alerts

---

# 5. Database schema (recommended Postgres)

Key tables (columns shown; adapt to your conventions):

```sql
-- users
users (
  wallet text PRIMARY KEY,
  username text,
  created_at timestamptz DEFAULT now(),
  last_seen timestamptz,
  meta jsonb -- optional - preferences
);

-- squads (persistent drafts + published)
squads (
  team_id text PRIMARY KEY,        -- unique ID (UUID or ipfs CID prefix)
  owner_wallet text REFERENCES users(wallet),
  team_name text,
  sport text,
  players jsonb,                   -- player objects
  team_strength numeric DEFAULT 0, -- computed off-chain
  metadata_cid text,               -- IPFS CID for full metadata
  published boolean DEFAULT false,
  published_tx text,               -- txHash
  published_block bigint,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- votes (one row per on-chain vote)
votes (
  tx_hash text PRIMARY KEY,
  voter_wallet text,
  team_id text REFERENCES squads(team_id),
  amount_wei numeric,
  block_number bigint,
  timestamp timestamptz DEFAULT now()
);

-- pending_transactions (frontend places a pending record when a tx is sent)
pending_tx (
  tx_hash text PRIMARY KEY,
  wallet text,
  team_id text,
  type text,        -- 'vote'|'publish'
  created_at timestamptz DEFAULT now(),
  resolved boolean DEFAULT false,
  success boolean DEFAULT NULL
);

-- leaderboard snapshot (computed table, materialized or cached)
leaderboard (
  team_id text PRIMARY KEY,
  owner_wallet text,
  team_name text,
  votes_count int,
  team_strength numeric,
  score numeric,
  rank int,
  last_updated timestamptz
);

-- distributions (audit trail)
distributions (
  id serial PRIMARY KEY,
  tx_hash text,
  total_amount_wei numeric,
  distribution_meta jsonb,
  created_at timestamptz DEFAULT now()
);
```

---

# 6. Smart contract design (interface & events)

**Primary operations**

* `vote(bytes32 teamId)` payable — requires `VOTE_FEE` (0.00015 ETH). Emits `VoteCast`.
* `publishSquad(bytes32 teamId, string metadataCID)` payable — requires `PUBLISH_FEE` (0.00015 ETH) and records owner/published flag. Emits `SquadPublished`.
* `distributeRewards(address[] winners, uint256[] amounts)` restricted (admin or multisig) — distributes ETH and emits `RewardsDistributed`.
* `getVotes(bytes32 teamId) view returns (uint256)`
* `getPublishedOwner(bytes32 teamId) view returns (address)`

**Events**

```solidity
event VoteCast(bytes32 indexed teamId, address indexed voter, uint256 amountWei, uint256 blockNumber, bytes32 txHash);
event SquadPublished(bytes32 indexed teamId, address indexed owner, string metadataCID, uint256 amountWei, uint256 blockNumber, string txHash);
event RewardsDistributed(uint256 totalWei);
```

**On-chain limits**

* `MAX_VOTES_PER_WALLET` per team (2) enforced on chain.
* Optionally, per-team max total votes? (not necessary).

**Contract holds funds** — distribution from contract balance.

---

# 7. IPFS & metadata strategy

**Metadata content** (JSON) stored on IPFS and pinned:

```json
{
  "team_id": "uuid-or-short-hash",
  "team_name": "MyTeam",
  "owner": "0xabc...",
  "sport": "football",
  "players": [
    {"handle":"@player1","position":"ST","pfp":"https://..."},
    ...
  ],
  "created_at": "...",
  "design": { /* rendering hints for card generator */ }
}
```

**Flow**

1. Frontend builds metadata JSON, calls IPFS pin endpoint (Pinata/Lighthouse) → get `CID`.
2. Include `CID` in `publishSquad(teamId, metadataCID)` call (on chain) or store CID in DB and call `publishSquad(teamId)` and rely on DB to link; including CID on chain is more auditable.

**Recommendation**: put `metadataCID` in the publish event (string) — minimal cost (writing a small string in tx), maximizes verifiability.

---

# 8. Backend indexer + verification logic (detailed)

**Responsibilities**

* Listen for `VoteCast` and `SquadPublished` events (ethers provider).
* Validate confirmations (wait `CONFIRMATIONS` blocks).
* Insert canonical record into `votes` or `squads` tables.
* Mark pending_tx resolved with success/failure.
* Recompute `leaderboard` (incrementally update affected team record).
* Offer REST APIs for frontend to query leaderboard, squads, user stats, stars metrics.

**Event handling pseudocode**

```js
provider.on('VoteCast', async (teamId, voter, amount, event) => {
  if (event.confirmations < CONFIRMATIONS) return; // or use waitForTransaction
  const txHash = event.transactionHash;
  // upsert vote if not exists
  await db.query('INSERT INTO votes(tx_hash, voter_wallet, team_id, amount_wei, block_number) VALUES (...) ON CONFLICT DO NOTHING');
  // mark pending tx as resolved (if exists)
  await db.query('UPDATE pending_tx SET resolved=true, success=true WHERE tx_hash=$1', [txHash]);
  // update leaderboard incremental: votes_count += 1; recompute score = votes*strength
  await recomputeLeaderboardForTeam(teamId);
});
```

**Pending tx flow**

* When frontend sends tx, call `POST /api/pending_tx` to create record.
* Indexer will eventually mark resolved; frontend polls `GET /api/pending_tx/{txHash}`.

**Reorg handling**

* If an event disappears in reorg: detect via block tracking (store blockNumber and re-check). If missing at depth > N, rollback corresponding DB changes or mark them invalid and notify. Use `provider.on('block')` to drive reconciliation.

---

# 9. Leaderboard & team_strength computation

**Team strength (off-chain)**

* Use simple deterministic formula for MVP so results are transparent.
* Example: `player_score = goals_last_30*2 + assists_last_30*1.5 + minutes_played_norm*0.1`
* `team_strength = average(player_score)` or sum of top 11 player_scores.

**Rank formula**

```
rank_score = votes_count * team_strength
```

**Compute strategy**

* Compute team_strength when squad is saved/published and optionally update periodically if player stats change (cron job).
* Maintain `leaderboard` materialized table updated incrementally on new votes or periodic batch recompute.

**Tie breakers**

* More recent published timestamp or higher team_strength; define deterministic tie-breakers.

---

# 10. Frontend implementation details (publish & vote flows)

**Technical stack assumptions**

* Next.js (pages router) — you already use this
* RainbowKit + wagmi for wallet connect
* ethers.js (or viem) for contract interactions

**Publish flow (full sequence)**

1. User completes squad → click **Publish**.
2. Frontend constructs metadata JSON and pins to IPFS → get CID.
3. Generate `teamId` (UUID or keccak of CID) on frontend/server.
4. Save draft via `/api/squads` with `published=false`, `metadata_cid`.
5. Call contract `publishSquad(teamIdBytes, metadataCID)` with value = `PUBLISH_FEE`. On tx send:

   * create `pending_tx` record `{txHash, wallet, teamId, type:'publish'}`.
6. Wait for confirmation (frontend uses `tx.wait(1..3)`), but do not rely on it.
7. Backend indexer listens for `SquadPublished` event → inserts `published=true`, `published_tx`, stores blockNumber and updates leaderboard. Mark pending record resolved.

**Vote flow (full sequence)**

1. User clicks **Vote** on a published squad.
2. Frontend triggers `vote(teamIdBytes)` with value = `VOTE_FEE`.
3. Create `pending_tx` record for txHash.
4. Indexer listens to `VoteCast` → insert vote row, increment votes_count, update leaderboard, mark pending resolved.

**UX rules**

* Show pending spinner with link to block explorer immediately after tx send.
* Lock UI to prevent double-click until pending tx resolved or until tx receipts indicate failure.
* Show success only when backend signals event verified.
* For speed, you can optimistically show "tx broadcasted" and show expected behaviour, but mark final only after indexer confirmation.

---

# 11. Profile page specifics (functional)

**Data shown**

* Wallet address, shortened with ENS (if available)
* Squads created (query `squads` where owner_wallet)
* Squads published & pending
* Votes received aggregated across squads owned
* Winnings (sum of distributed amounts tied to owner)
* Player count total across user's squads
* Recent transactions (publish txs + vote txs) from DB

**API endpoints**

* `GET /api/user/:wallet/summary` → compiled stats
* `GET /api/user/:wallet/squads` → list of squads (drafts + published)
* `POST /api/user/:wallet/alias` → optional set display name

**Wallet registration flow**

* On wallet connect, call `POST /api/auth/register` with wallet and optional username.
* Backend verifies wallet by non-signed claim? For minimal trust, rely on the connection; for stronger guarantees, require ownership signature (optional):

  * ask client to sign message `"register at {timestamp}"` and send signature to `register` endpoint, which verifies via `ethers.utils.verifyMessage`.

---

# 12. Reward pool & distribution (tradeoffs + recommendation)

**Where funds are stored**

* Contract balance holds everything.

**Distribution options**

* **Admin distribution (MVP)**: Backend computes winners & amounts, admin multisig calls `distributeRewards(recipients, amounts)`. Pros: simple, immediate. Cons: requires trust in admin but acceptable for MVP behind multisig.
* **Claimable distribution (better)**: Admin writes a merkle root of winners/amounts to contract; winners claim individually via `claimProof`. Pros: trustless payouts. Cons: more complex implementation & UX.

**Recommendation for MVP**: Use **Admin distribution**. Make everything transparent (publish calculation results, SQL used, snapshot data) so community sees how winners determined.

**Distribution steps**

1. Indexer computes top N and amounts, stores snapshot and audit.
2. Admin reviews snapshot & executes `distributeRewards` tx.
3. Indexer listens for `RewardsDistributed` event and records `distributions` row with txHash and amount.

---

# 13. Anti-abuse and reputation measures

**On-chain**

* per-team per-wallet vote limit enforced by contract (2 votes).

**Off-chain checks (indexer / moderation)**

* Wallet age heuristic (require wallet to have existed > X days or have non-zero history) — optional and heavier.
* Voting velocity detection (many votes from wallets created same day + same IP patterns) — flag for moderation.
* Duplicate IP checks for frontend origin (helpful but not definitive).
* Reject/flag votes for wallets with suspicious transaction patterns (bot wallets).
* Rate limit API endpoints.
* Use CAPTCHAs on publish or vote web popups? (harder with wallet UX)

**Suspicion handling**

* If indexer flags suspicious behaviour, mark those votes as `flagged=true` and exclude from leaderboard until manual review.
* Maintain a `moderation` table for disputed teams/votes.

---

# 14. Monitoring, metrics & alerts

**Key metrics**

* Contract balance
* Votes per minute
* Publish txs per minute
* Indexer lag (blocks behind head)
* Failed tx rate
* Distribution events
* Pending_tx queue size

**Alerting**

* Alert if indexer falls behind > X blocks
* Alert if votes spike beyond threshold (possible bot/farm)
* Alert if contract balance reaches unusual levels

**Tools**

* Sentry for backend exceptions
* Prometheus/Grafana for metrics or a hosted alternative
* Slack webhook for critical alerts

---

# 15. Testing checklist (must be executed before mainnet)

**Smart contract tests**

* vote() accepts only exact fee, rejects wrong value
* vote() limits per wallet
* publishSquad() only sets published once per team
* distributeRewards() only callable by admin and transfers correct amounts
* reentrancy and safety checks

**Indexer tests**

* simulate event emission and ensure DB inserts
* simulate reorg (drop event) and ensure rollback handling
* pending_tx -> resolved path works

**Frontend E2E**

* create → pin to IPFS → publish tx → confirm backend shows published
* vote → tx → backend increments votes → leaderboard updates

**Security**

* Basic audit of contract (external review for distribution logic)
* Secure admin keys in multisig (Gnosis).

---

# 16. Example code snippets & endpoints

**Contract constants**

```solidity
uint256 public constant VOTE_FEE = 150000000000000; // 0.00015 ETH
uint256 public constant PUBLISH_FEE = 150000000000000;
```

**Next.js API routes (examples)**

* `POST /api/auth/register` — register wallet (optional signature)
* `POST /api/squads` — save draft (body: teamId, teamName, players[], metadataCID)
* `POST /api/pending_tx` — create pending tx (txHash, wallet, teamId, type)
* `GET /api/squads/:teamId` — squad details (published boolean, metadataCID)
* `GET /api/leaderboard` — returns top N (with rank, owner, teamName, score)
* `GET /api/stats/overview` — stars: squadsCount, sportsSupported, playersAdded
* `GET /api/user/:wallet/summary` — profile stats

**Pending tx handler (server side)**

* store record
* attempt `provider.getTransactionReceipt(txHash)` later via indexer reconciliation and mark resolved when receipt.status === 1 and event emitted

---

# 17. Rollout & operational checklist

1. Deploy contract to testnet, test flows end-to-end.
2. Deploy indexer to production RPC (with reliable provider).
3. Deploy backend APIs and enable CORS + rate limits.
4. Deploy frontend to Vercel (production).
5. Set up admin multisig & secure keys.
6. Perform smoke tests: create/publish/vote/distribute on testnet.
7. Enable monitoring & alerts.
8. Start mainnet launch.

---

# 18. Ownership & responsibilities (team roles)

* **Smart contract dev** — writes & tests contract, deploys to testnet/mainnet
* **Backend developer** — indexer, APIs, DB schema, admin scripts
* **Frontend dev** — UI flows for publishing, voting, profile, leaderboard
* **DevOps/infra** — deploy indexer, DB, pinning service, monitoring
* **Security/Audit** — audit contract and indexer logic for vulnerabilities
* **Product owner** — acceptance criteria, launch decisions, distribution policy

---

# 19. Example sequence diagrams (textual)

**Publish flow**

User → Frontend: create metadata → IPFS pin (CID)
Frontend → Backend: save draft (teamId, cid)
Frontend → Wallet: send `publishSquad(teamId, cid)` payable
Blockchain → emit `SquadPublished(teamId, owner, cid)`
Indexer → DB: mark clan published; update leaderboard
Frontend polls `/api/squads/{teamId}` → published true

**Vote flow**

Frontend → Wallet: send `vote(teamId)` payable
Blockchain → emit `VoteCast(teamId, voter)`
Indexer → DB: insert vote row, recompute team votes & score
Frontend poll `/api/leaderboard` → reflects new votes

---

# 20. Implementation priorities (what to do first in code)

1. Smart contract (unit tests) — deploy to testnet.
2. Minimal indexer + DB (able to process events) — ensure it can insert votes/publishes.
3. Frontend basic wallet connect + ability to call contract functions and create pending txs.
4. API endpoints for stats + leaderboard.
5. IPFS uploader & publish metadata flow.
6. Admin distribution script & audits.
7. UX error handling and monitoring.

---

# 21. Final recommendations & safety notes

* **Do not distribute funds with an owner withdraw** — use `distributeRewards` or claimable pattern. For MVP, admin distribution is OK but use a multisig.
* **Log everything** — txHash, blockNumber, CID; these are your audit trail.
* **Require confirmations** — pick a safe number (1–3) factoring Base chain finality. For reorg safety, use 3 confirmations initially.
* **Pin IPFS metadata** — ensure metadata is retrievable even if pin service fails. Consider using two pin services for redundancy.
* **Test extensively** — simulate multiple wallets, reorgs, and failure modes.

---

# 22. What I can produce immediately for you (next deliverables)
