# Game Layer Audit — Errors, Missing Endpoints, Mock Data, Simulated Features, False Logic

**Date:** 2026-08-24
**Scope:** the three games (Chess, Checkers, Ludo) end to end — engines, socket protocol,
matchmaking, persistence, progression, and every button on every game screen.
**Method:** read every file in the game path; verified callers by import/reference grep;
ran the three engine rule suites.

Companion to `PRODUCTION_READINESS.md` (security/ops) and `MOCK_DATA_AND_STALE_CODE.md`
(fake data). This report is only about the game.

---

## The headline

The games themselves work — the engines are real, the boards are real, the dice is real,
voice chat is real WebRTC. What is broken is everything around them:

1. **No match is ever recorded.** The socket path calls `SessionManager.concludeMatch`,
   which looks up a `game_sessions` row that is never created — because its only creator,
   `MatchmakingService`, has zero callers. Every conclusion silently returns.
2. **The ranking system is a client-declared HTTP POST with no auth.** `POST
   /api/v1/games/matches/settle` takes `userId`, `outcome` and `opponentElo` from the
   request body, validates only that `userId` is present, and writes Elo/XP. Anyone can
   grant themselves any rating, or destroy anyone else's.
3. **Players can move each other's pieces.** No handler compares the sender's assigned
   side to whose turn it is.
4. **Draws are recorded as wins, and resignations are displayed as draws.**
5. **4-player Ludo does not exist server-side**, though the UI offers four seats.
6. **"Play with a friend", room codes, "Rematch" and "Undo" are non-functional buttons.**

All 32 engine unit tests pass and catch none of this, because none of them test the socket
layer, ownership, or persistence.

---

# 1 · Errors

## E-1 · Every multiplayer result is silently discarded ⚠️ fatal

The chain, verified end to end:

| Step | Code | Effect |
|---|---|---|
| 1 | `MatchmakingService.js:85-89` is the **only** caller of `SessionManager.createSession` | — |
| 2 | `MatchmakingService` / `joinQueue` have **zero references** anywhere in `backend/src` or `src` | **no `game_sessions` row is ever created** |
| 3 | `battleHandler.js:369` invents `battle-${uuidv4()}` and never inserts a DB row (no `insertOne` anywhere in the file) | room id matches nothing |
| 4 | `roomManager.js:34` `findOne({ id: roomId })` returns null → `:52-53` fabricates an in-memory room with a fresh state and `status: 'LIVE'` | game is playable |
| 5 | `SessionManager.js:102-103` `if (!session \|\| session.status === 'COMPLETED') return;` | **early return** |

Net effect: no `game_results` row, no `game_sessions` update, no XP, no Elo, no
`game_events` — from the socket path. This is why `src/pages/api/leaderboard.ts` needs
`DEFAULT_PLAYERS`: there has never been real match data behind it.

**Fix.** Create the session at match time. `battleHandler.attemptMatchmaking` should call
`SessionManager.createSession` + `addPlayer` + `startMatch` and use the returned
`session.id` as the room id, replacing `battle-${uuidv4()}`. Then `getOrCreateRoom` finds a
real row and `concludeMatch` has something to conclude. Make `getOrCreateRoom` **refuse** to
fabricate a room for an unknown id rather than inventing a LIVE one (see E-9).

## E-2 · The ranking system is unauthenticated and client-declared ⚠️ fatal

`backend/src/api/v1/gameRoutes.js:83-105` is the entire ranking system:

```js
router.post('/matches/settle', async (req, res, next) => {
  const { userId, gameType = 'CHESS', mode = 'RANKED', outcome = 1,
          opponentId = null, opponentElo = 1200 } = req.body;
  if (!userId) return res.status(400).json(errorResponse('INVALID_INPUT', 'userId is required', 400));
  const settlement = await ProgressionService.settleMatchResult({ userId, gameType, mode, outcome, opponentId, opponentElo });
  return res.json(successResponse(settlement));
});
```

There is no auth, no signature, no session id, no `gameId`, no idempotency key, and no
check that a match happened. `outcome` and `opponentElo` are attacker-controlled.

- `{"userId":"<me>","outcome":1,"opponentElo":3000}` in a loop → arbitrary Elo, level 100,
  top of the leaderboard.
- `{"userId":"<victim>","outcome":0,"opponentElo":3000}` in a loop → destroy anyone's
  rating. `userId` is a wallet address, so every player is targetable by address.

**Fix.** Settlement must be server-initiated from the socket conclusion, not a client
route. Delete this endpoint and move the call into `SessionManager.concludeMatch` (which
already knows both userIds and the real outcome). If a REST route must exist, it takes a
`gameId`, requires the JWT from P0-3, verifies the caller is a participant of that session,
verifies the session is `COMPLETED`, derives `outcome` from the stored `game_results` row
rather than the body, and holds a unique index on `gameId` to make it replay-proof.

## E-3 · Double settlement — two POSTs per match

`play.tsx` has no guard (`hasSettled`/`settledRef` do not exist) and `handleGameEnd` is
reachable from two independent sources in a live match:

- the server: `socket.on('game:finished')` → `:462/467/469/471`
- the local board: `onGameEnd` is passed **unconditionally** at `:890, 923, 944, 1045,
  1076, 1097`, and `LandscapeChessBoard` fires `onGameEndRef.current?.(…)` from six sites
  (`:132,135,195,201,250,256,360,366`) using its own `chess.js` game-over detection

`isBotMatch={mode === 'practice'}` gates the *bot*, not the game-over callback. So a live
checkmate fires `handleGameEnd` twice → two `settleMatch` POSTs → **double Elo and double
XP for one match**.

**Fix.** A `settledRef` guard in `handleGameEnd`, and gate the boards' `onGameEnd` on
`isPractice` so the server is the only authority in live mode. (Both, not either — the
guard alone still lets whichever fires first win the race.)

## E-4 · Elo is not zero-sum, and the opponent is never updated

`play.tsx:563-570` — each client settles **only itself**:

```ts
const settlement = await api.games.settleMatch({
  userId: address.toLowerCase(),
  …
  opponentId: opponentData?.username || 'bot',      // a USERNAME, not a userId
  opponentElo: typeof opponentData?.rating === 'number' ? opponentData.rating : 0,
});
```

`ProgressionService.settleMatchResult` (`:205`) accepts `opponentId` and **never uses it** —
there is no write for the opponent anywhere in the method. Two clients each updating
themselves means:

- Rating is not conserved. Both players can gain.
- Combined with E-11 (resignation shown as a draw), both clients post `outcome: 0.5` and
  **both gain 50 XP** for a game one of them resigned.
- If one client crashes or closes the tab before settling, only one side's rating moves.

**`opponentElo: … : 0`** is its own bug. When the opponent's rating hasn't loaded, `0` is
passed, and with K=32:

```
expected = 1 / (1 + 10^((0 - 1200)/400)) ≈ 0.999
win  → round(32 × (1 − 0.999)) =   0    ← beating them gains nothing
loss → round(32 × (0 − 0.999)) = −32    ← losing costs the maximum
```

So an unloaded opponent rating means you can only lose points. Note `1200` is the declared
default in both the route and the service — the client overrides it with `0`.

**Fix.** Settle both players once, server-side, in `concludeMatch` via
`updateEloRatings(gameType, winnerId, loserId, outcome)`, which already computes a proper
zero-sum pair (`:95-103`). Delete the client-side settle entirely.

## E-5 · Two progression paths that write different collections

| Path | Caller | Writes |
|---|---|---|
| `awardXp` + `updateEloRatings` | `SessionManager.js:145,147,151,157,160` | `xp_transactions`, `profiles` (**no** wins/losses), `users`, `game_ratings` (wins/losses) |
| `settleMatchResult` | `gameRoutes.js:92` (client POST) | `xp_history`, `profiles` (**with** wins/losses/draws/totalGames), `users`, `game_ratings` |

Two XP audit ledgers (`xp_transactions` vs `xp_history`) and two Elo writers. The socket
path never increments `profiles.wins` — which is exactly the field
`api/leaderboard.ts:295` compensates for with `const wins = entry.wins || 1`.

Also `awardXp:45-60` and `settleMatchResult:254-280` both do a **non-atomic
read-modify-write** on `lifetimeXp`: read the profile, then `$set: { lifetimeXp: currentXp }`.
A concurrent daily check-in and match settle lose one of the two awards.

**Fix.** One settlement function. `$inc` for cumulative counters, `$set` only for derived
values like `level`. One audit collection.

## E-6 · Practice games move ranked rating

`ProgressionService.js:220-226` — practice mode awards `+8` Elo for a win and `-4` for a
loss, written to the same `game_ratings.rating` used by the ranked ladder and
`/api/v1/leaderboards/:gameType`. Bot farming raises your ranked rating to the 1300 soft
cap.

**Fix.** Practice awards XP only, or writes to a separate `practiceRating` field.

## E-7 · Players can move out of turn and move each other's pieces ⚠️ fatal

`gameGateway.js:143-159` — the move handler checks that the room is LIVE and that the
socket is *a* player, then hands off to the engine:

```js
const player = room.players[socket.id];
if (!player) return socket.emit('game:error', { message: 'You are not in this game' });
const validation = engine.validateMove(room.state, player?.userId, move);
```

**`player.side` is never compared to `room.state.turn`.** Contrast `game:roll-dice`
(`:215-219`), which does it correctly:

```js
const playerSide = player.side;
if (room.state.turn !== playerSide) return socket.emit('game:error', { message: 'Not your turn to roll the dice!' });
```

And every engine ignores the `playerId` it is handed:

- **`ChessEngine.js:62-81`** — `playerId` unused. The turn check is tautological:
  `const chess = new Chess(state.fen)` then `currentTurn = chess.turn()`, compared against
  `state.turn`. Both derive from the same FEN, so it can only fail on internal corruption.
  **Nothing stops Black from playing White's move.**
- **`CheckersEngine.js:168,205`** — `playerId` unused. `piece.color !== state.turn`
  prevents moving the *other colour*, so it accidentally blocks the worst case, but the
  wrong player can still submit the current player's move for them.
- **`LudoEngine.js:206,224`** — `playerId` unused, and the side comes from the
  **client-supplied payload**: `const { side, tokenId } = move` then
  `if (state.turn !== side)`. Sending `{side: 'RED', tokenId: 2}` on RED's turn is accepted
  from the BLUE socket. **Any player can play any other player's tokens.**

**Fix.** One line in `gameGateway` before validation:

```js
const moveSide = room.gameType === 'LUDO' ? move.side : undefined;
if (room.state.turn !== player.side) return socket.emit('game:move-rejected', { reason: 'NOT_YOUR_TURN' });
if (moveSide && moveSide !== player.side) return socket.emit('game:move-rejected', { reason: 'NOT_YOUR_PIECE' });
```

Then make the engines' `playerId` parameter meaningful (or drop it, so its uselessness
isn't disguised as a check).

## E-8 · Any socket in a room can end anyone's match

`gameGateway.js:247-266` (`game:resign`) and `:276-287` (`game:accept-draw`):

```js
socket.on('game:resign', async (data) => {
  const room = RoomManager.getRoom(roomId);
  if (!room) return;
  const player = room.players[socket.id];       // may be undefined
  room.status = 'COMPLETED';
  …
  const winnerPlayer = Object.values(room.players).find(p => p.userId !== player?.userId);
  SessionManager.concludeMatch(roomId, winnerPlayer?.userId || null, player?.userId || null, 'WIN', 'RESIGNATION')
```

No participant check, no `room.status === 'LIVE'` check. If a non-player emits it, `player`
is `undefined`, `winnerPlayer` resolves to an arbitrary player, and a live match is ended
and settled. Room ids are guessable (`ARENA-` + 6 chars, or `battle-<uuid>` leaked to both
clients in the URL).

`game:accept-draw` is worse: **it never checks that a draw was offered.** A losing player
emits `game:accept-draw` and unilaterally forces a draw at any moment.

`game:offer-draw` (`:271-274`) has no room or player check either.

**Fix.** Every handler: resolve `room.players[socket.id]`, return if absent, return unless
`room.status === 'LIVE'`. Track `room.drawOfferedBy` and require it to be the *other*
player before accepting.

## E-9 · An unknown room id creates a live match against nobody

`roomManager.js:34-53`:

```js
const session = await db.collection('game_sessions').findOne({ id: roomId });
…
const roomState = {
  state: session?.state || engine.createInitialState(),
  status: session?.status || 'LIVE',        // invented rooms are immediately LIVE
  timers: { WHITE:600, BLACK:600, LIGHT:600, DARK:600, BLUE:600, RED:600, GREEN:600, YELLOW:600 },
```

Any string becomes a live game with a running clock. This is what makes E-1 invisible in
testing — the game plays fine, it just isn't real.

**Fix.** Return null for an unknown id; `game:join` emits `game:error`. Rooms are created
by matchmaking, not by joining.

## E-10 · Refreshing the page steals your opponent's side

`play.tsx:293-301` emits `game:join` on every mount — including a refresh mid-match — and
`gameGateway.js:26-33` assigns the side:

```js
const existingPlayers = Object.values(room.players).filter((p) => p.socketId !== socket.id);
const takenSides = existingPlayers.map((p) => p.side);
let assignedSide = side ? side.toUpperCase() : null;
if (!assignedSide || !gameSides.includes(assignedSide) || takenSides.includes(assignedSide)) {
  assignedSide = gameSides.find((s) => !takenSides.includes(s)) || gameSides[0];
}
```

The disconnect handler marks players `isDisconnected` but never removes them from
`room.players`. So on refresh you get a new `socket.id`, your **own stale entry still holds
your side**, both sides are "taken", and `|| gameSides[0]` assigns you `WHITE` / `LIGHT` /
`BLUE` — duplicating your opponent's side. The room now holds three player entries. With
E-7 in place you can then move your opponent's pieces.

`game:reconnect` exists for this (`:85-125`) and `play.tsx` never uses it. It has its own
hole: `:98` `Object.values(room.players).find(p => p.userId === userId)` with a
client-supplied `userId` — send the opponent's address and take their seat.

**Fix.** `play.tsx` emits `game:reconnect` when it has a prior room, `game:join` only on
first entry. Key players by `userId`, not `socket.id`, so a rejoin replaces the entry
instead of adding one. Derive `userId` from the JWT (P0-3), never from the payload.

## E-11 · Draws are recorded as wins; resignations are displayed as draws

**Draw → win.** `gameGateway.js:179-190`:

```js
const gameOver = engine.isGameOver(newState);
if (gameOver && gameOver.isOver) {
  room.status = 'COMPLETED';
  io.to(roomId).emit('game:finished', { winnerSide: gameOver.winnerSide, reason: gameOver.reason });
  const loserPlayer = Object.values(room.players).find(p => p.userId !== player?.userId);
  SessionManager.concludeMatch(roomId, player?.userId, loserPlayer?.userId || null, 'WIN', gameOver.reason);
}
```

When `winnerSide` is `null` — stalemate, threefold, insufficient material, 50-move, or
Checkers' `40_MOVE_RULE_DRAW` (`CheckersEngine.js:353`) — it still passes `'WIN'` with **the
last mover as the winner**. The client correctly shows a draw (`play.tsx:460` treats
`!winnerSide` as a draw), so the screen and the database disagree on every drawn game.

`SessionManager.js:153`'s `else if (resultType === 'DRAW')` branch is therefore unreachable
from the move handler, and `updateEloRatings` is only ever called with `outcome = 1`
(`:151`) — the `0.5` path at `:160` never runs from live play.

**Resignation → draw.** `gameGateway.js:255-258` omits `winnerSide` entirely:

```js
io.to(roomId).emit('game:finished', { forfeitedUser: player?.userId, reason: 'RESIGNATION' });
```

`play.tsx:460` `if (data.reason === 'DRAW_ACCEPTED' || !data.winnerSide)` → `undefined` is
falsy → **both players see "🤝 Match ended in a Draw!"** while the server persists a WIN for
the opponent. Then each client POSTs `outcome: 0.5` (E-4) and both gain draw XP.

**Fix.** One payload shape for `game:finished`: `{ winnerSide, loserSide, reason,
resultType: 'WIN' | 'DRAW' }`. Derive `resultType` from `gameOver.winnerSide` instead of
hardcoding `'WIN'`. Include `winnerSide` on resignation.

## E-12 · Three incompatible `game:finished` payloads, and a forfeit that tells everyone they won

| Emitter | Payload |
|---|---|
| `gameGateway.js:182` (move → game over) | `{ winnerSide, reason }` |
| `gameGateway.js:255` (resign) | `{ forfeitedUser, reason }` — no `winnerSide` |
| `gameGateway.js:281` (draw accepted) | `{ winnerSide: null, reason }` |
| `roomManager.js:104` (timeout) | `{ winnerSide, reason }` |

Separately, `roomManager.js:130` emits `game:forfeit` to the **whole room** and
`play.tsx:476-484` ignores the `forfeitedUser` field it receives:

```ts
socket.on('game:forfeit', (data: { forfeitedUser: string; reason: string }) => {
  toast.success('Opponent abandoned match! You win by forfeit!');
  handleGameEnd(chessPlayerColor);        // "I win" — for every recipient
```

Every socket in the room is told it won, including spectators and a player who reconnects
after their own grace period expired.

**Fix.** Single payload shape; the client compares `winnerSide`/`forfeitedUser` against its
own identity before deciding the outcome.

## E-13 · Chess engine defects

`backend/src/games/chess/ChessEngine.js`:

- **`:33` promises threefold-repetition detection that can never fire.** Every method
  constructs `new Chess(state.fen)`. A FEN-only instance has no move history, so
  `chess.isThreefoldRepetition()` is permanently `false`.
- **`:136` mislabels draws** — `else if (isDraw) drawReason = '50_MOVE_RULE'`. Any
  unclassified draw (including insufficient material) is reported as the fifty-move rule.
- **`:40-57` vs `:171-192`** — `createInitialState` returns `halfmoveClock` and
  `fullmoveNumber`; `applyMove` never returns them, so both fields vanish after move 1.
  Nothing else can implement the 50-move rule without them.
- **`:174`** `moveNumber: Math.floor(newHistory.length / 2) + 1` recomputes what chess.js
  already tracks as `fullmoveNumber`, and `newHistory` is per-session, so it is wrong for
  any position loaded mid-game.
- **`:29`** promises timeout wins; the engine has no clock (timeouts live in
  `roomManager`). Winner attribution at `:160-164` is correct.

**Fix.** Hold a persistent `Chess` instance per room, or replay `state.history` into it, so
repetition works. Classify draws from the specific chess.js predicates. Return the clock
fields from `applyMove` and drop the hand-rolled `moveNumber`.

## E-14 · Clock defects

- **The clock starts before an opponent arrives.** `roomManager.js:53` sets `status: 'LIVE'`
  on room creation and `ensureTicker` (`:78-145`) begins decrementing immediately. You can
  lose on time waiting for someone to join.
- **`roomManager.js:102`** `sideOpposites = { …, RED:'BLUE', BLUE:'RED', GREEN:'YELLOW',
  YELLOW:'GREEN' }` — meaningless for 4-player Ludo. A timeout awards the win to a side
  that may not be in the match.
- **The opponent's clock is wrong for half of all players.** `play.tsx:307`:

  ```ts
  const oppSide = playerSide === 'WHITE' ? 'BLACK' : playerSide === 'LIGHT' ? 'DARK' : 'RED';
  ```

  For `playerSide === 'BLACK'` this yields `'RED'`, not `'WHITE'`; for `'DARK'` it yields
  `'RED'`, not `'LIGHT'`. Both read the unused RED timer, frozen at 600. **If you are Black
  or Dark, your opponent's clock sits at 10:00 for the whole game.**
- **`roomManager.js:151`** `isDuplicateEvent(clientEventId)` → `if (!clientEventId) return
  false`. Clients that omit the id get no replay protection, and `play.tsx` never sends one.

**Fix.** Start the clock when the second player joins (`status: 'WAITING'` until then).
Build `oppSide` from the room's side list, not a ternary chain. Compute the timeout winner
from `turnOrder` minus the timed-out side. Reject moves with no `clientEventId`.

## E-15 · Two whole game systems are live on every socket

`backend/src/index.js:189-194`:

```js
const battleHandler = require('./sockets/battleHandler');
const setupGameGateway = require('./sockets/gameGateway');
io.on('connection', (socket) => {
  battleHandler(io, socket);
  setupGameGateway(io, socket);
```

| | System A | System B |
|---|---|---|
| File | `gameGateway.js` + `roomManager.js` + engines | `battleHandler.js` |
| State | `activeRooms`, `game_sessions` | `activeBattles`, `battles` |
| Sides | WHITE/BLACK, LIGHT/DARK, BLUE/RED/GREEN/YELLOW | `'red'`/`'black'`, `1`/`2` |
| Turn key | side string | **`socket.id`** (changes on reconnect) |
| Clock | 600 s per side | 300 s per socket |
| Events | `game:*` | `join_lobby`, `join_battle_room`, `make_move`, `game_over`, `game_end`, `game_update`, `timer_update` |

`play.tsx` speaks **only** System A. It never emits `join_battle_room`, `make_move` or
`game_over`, and never listens for `game_end`, `game_update` or `timer_update`. System B is
used for exactly one thing — the lobby queue (`join_lobby` → `match_found`) — and
everything else in it is unreachable from the app but still live on the wire:

- **`battleHandler.js:288-325` `game_over` is a client-declared result** with the check
  left in as a comment: `// Verify sender is a participant?`. It writes
  `winner_wallet` and hardcoded scores (`player1_score: 1000`, `player2_score: 100`) into
  `battles` — the same collection `src/pages/api/leaderboard.ts` reads. Any socket can emit
  it for any `roomId`.
- **`:210-286` `make_move`** validates only `battle.turn !== socket.id` and then applies
  moves with no rules at all (`:222` *"Server trusts but verifies basic turn"*, `:255-261`
  chess accepts whatever FEN the client sends).
- **`:20-63` a second ticker** runs for every matchmade room. Because `make_move` is never
  called, `battle.turn` never advances, so it drains P1's 300 s clock and then emits a
  phantom `game_end` declaring P2 the winner ~5 minutes into every match. Nothing listens,
  so it is currently harmless — and `activeBattles` entries are only deleted on timeout or
  forfeit, so this is also a memory leak.
- **`:134-136, 227-240`** carry `connect4` state for a game that isn't in the app.
- **`:10-11`** `SEARCH_TIMEOUT_MS` and `MOVE_TIMEOUT_MS` are declared and never used.
- **`attemptMatchmaking` never inserts a `battles` row**, so System B's own persistence
  (`:281`, `:316`) targets a document that doesn't exist — `updateOne` matches nothing.

**Fix.** Keep the lobby queue, delete the rest of `battleHandler`. Move `join_lobby` /
`leave_lobby` into `gameGateway`, have it create a real session (E-1), and delete
`make_move`, `game_over`, `join_battle_room`, the second ticker, and the connect4 branches.

## E-16 · The matchmaking countdown UI is dead, and two handlers race

`match_found` is handled in **two** places:

- `SocketProvider.tsx:89-109` — navigates immediately via `routerRef.current.push`
- `matchmaking.tsx:69-83` — sets `matchState='found'`, runs a 3-2-1 countdown
  (`:115-129`), then navigates at `:137` after an 800 ms delay

The provider wins, unmounting the page mid-countdown. So the "Opponent Found" reveal and
countdown never render, and **two toasts fire** ("Opponent Found! Starting Battle..." and
"Opponent Found: @x!").

The provider also drops the opponent name for chess and checkers — it only passes
`&opponent=` on the ludo branch (`:107`), while the matchmaking page passes it for all
three (`:137`).

Minor: `matchmaking.tsx:53-61` has `playerName` in its dependency array, so when
`liveUser` resolves the effect re-runs — `leaveLobby()` then `joinLobby()`, churning the
queue.

**Fix.** One handler. Since the provider is global and must handle matches found from any
screen, keep it there and delete the page's listener — or gate the provider's navigation on
`router.pathname` not already being the matchmaking page.

---

# 2 · Missing endpoints

Verified by enumerating every registered route under `backend/src/api/v1/` against every
path in `src/lib/api.ts`.

| Client method | Path it calls | Backend | Callers |
|---|---|---|---|
| `api.games.getSessionEvents` (`api.ts:~199`) | `GET /api/v1/games/sessions/:id/events` | **does not exist** → 404 | zero |
| `api.nft.getUserLoadout` (`api.ts:203`) | `GET /api/v1/nft/user/:userId/loadout` | **does not exist** → 404 | zero |

`gameRoutes.js` registers only three routes: `/catalogue` (`:11`), `/sessions/:id` (`:60`),
`/matches/settle` (`:83`).

`game_events` **is** written (`SessionManager.updateState`), so the data for move history
and replay exists with no way to read it. `nftRoutes.js` has `/user/:address/nfts` (`:128`)
but no `/loadout`.

Also absent, and needed by the fixes above:

- **`POST /api/v1/games/sessions`** — nothing can create a session over HTTP. Combined with
  E-1, sessions are uncreatable by any live code path.
- **Match history** — no route reads `game_results`. A player cannot see their own games.
- **`game:undo`** — the Undo button exists (F-11) with no server event behind it.
- **`game:rematch`** — the Rematch button exists (F-12) with nothing behind it.
- **Room-code join** — no `game:join-by-code`; the room-code UI (F-13) has no backend.

And one endpoint that exists but is never called: **`POST /api/v1/nft/assets/equip`**
(`nftRoutes.js:47`) — the in-game customization drawer writes to `localStorage` instead
(F-10).

---

# 3 · Hardcoded / mock data in the game layer

## M-1 · The result screen defaults to a victory

`src/pages/game/[id]/result.tsx:24`:

```ts
const { id, status = 'win', opponent = 'Opponent', rating = '16', xp = '100',
        streak = '1', oldElo = '1200', newElo = '1216' } = router.query;
```

Every default describes a win. Opening `/game/chess/result` with no query renders
**VICTORY, +100 XP, +16 Elo, WIN STREAK: 1** — and the whole screen is driven by the URL, so
any of it can be typed by hand.

## M-2 · Rewards shown that were never awarded

`play.tsx:555-559` sets fallbacks *before* the settle call:

```ts
let ratingDelta = isWin ? 16 : isDraw ? 0 : 16;
let xpGained = isWin ? (isPractice ? 30 : 100) : isDraw ? 50 : 25;
let streak = isWin ? 1 : 0;
let oldElo = 1200;
let newElo = 1200;
```

If there's no wallet (`:561 if (address)`) or the call throws (`:579` `catch` →
`console.warn` only), these hardcoded numbers are passed to the result screen as if real.
The user is told "+16 Elo, +100 XP" when nothing was written.

`oldElo`/`newElo` are threaded into the query string and **never rendered** — only used in
the share text (`result.tsx:44`). So the screen shows a delta with no before/after, and the
delta's sign comes from `status` in the URL (`:171`), not from the server.

## M-3 · Ludo renders two phantom players

`play.tsx:938-939` hardcodes the third and fourth seats to game thumbnails:

```tsx
greenAvatar="/images/checkers_3d.jpg"
yellowAvatar="/images/ludo_3d.jpg"
```

The board draws four seats; two of them are decoration (see L-1).

## M-4 · Opponent placeholders that read as real

`play.tsx:364, 374` and `matchmaking.tsx:74` fall back to `avatar:
'/images/chess_3d.jpg'` — a game thumbnail presented as a player's profile picture.
`rating: data.opponent.rating || 0` renders as "0 Elo" in the HUD (`play.tsx:868`).

## M-5 · Real rating data exists and is never displayed

`settleMatchResult` writes `profiles` and `game_ratings`. Those are exactly what
`backend/src/api/v1/leaderboardRoutes.js` reads (`:14` `profiles`, `:51` `game_ratings`).
But the leaderboard page calls the **Next** route instead — `src/pages/leaderboard.tsx:101`
`fetch('/api/leaderboard?…')` — which queries the `battles` collection and falls back to
`DEFAULT_PLAYERS` (documented as A-1). So the only real progression data in the system is
written, exposed on a working endpoint, and then ignored in favour of mock data.

**Fix.** Point `leaderboard.tsx` at `api.leaderboards.*`. This is a one-line change that
turns the leaderboard real, and it is blocked only by E-1/E-2 producing trustworthy rows.

---

# 4 · Simulated features (not real data)

| Feature | Status | Evidence |
|---|---|---|
| Ludo dice | **real** — server-authoritative | `crypto.randomInt` in `LudoEngine.js:120`; `play.tsx:706` emits `game:roll-dice` in live mode, client RNG only in practice |
| Voice chat | **real** WebRTC | `src/hooks/useWebRTCVoice.ts` — `RTCPeerConnection`, offer/answer, ICE via `game:voice-signal` |
| Chess rules | **real** — `chess.js` | but see E-13 |
| Checkers rules | **real** — custom engine, 10/10 tests | but see E-7 |
| Move relay & board sync | **real** | `game:state` broadcast, `play.tsx:314-367` applies server state |
| Disconnect grace period | **real** — 45 s, enforced | `roomManager.js:113-135` |
| Server clocks | **real** but wrong (E-14) | `roomManager.js:78-145` |
| Elo / XP | **simulated** | client-declared POST (E-2), not zero-sum (E-4), double-counted (E-3), never persisted from the socket path (E-1) |
| Match history / replay | **simulated** | `game_events` written, no endpoint to read it; the in-game move list is built client-side from `game:state` (`play.tsx:339-356`) and lost on refresh |
| 4-player Ludo | **simulated** | two of four seats cannot play (L-1) |
| Cosmetics on the board | **local only** | `localStorage`, never sent to the server (F-10) |
| Room codes / friend matches | **non-functional** | `?room=` never read (F-13) |
| Voice signalling `target` | **ignored** | `gameGateway.js:319-321` destructures `target` and broadcasts to the whole room — fine for 2 peers, breaks with 3+ |

---

# 5 · Every button and feature

## In-game (`play.tsx`, `InGameRightControls`, drawers)

| # | Control | Wired to | Status |
|---|---|---|---|
| F-1 | Roll dice | `game:roll-dice` | ✅ real, turn-checked |
| F-2 | Move a piece | `game:move` | ⚠️ real but no ownership check (E-7) |
| F-3 | Resign | `game:resign` | ⚠️ real; outcome shown as a draw (E-11); no participant check (E-8) |
| F-4 | Offer draw | `game:offer-draw` | ⚠️ real; no state tracked, no checks |
| F-5 | Accept draw | `game:accept-draw` | ❌ exploitable — no offer required (E-8) |
| F-6 | Reject draw | `game:reject-draw` | ✅ real |
| F-7 | Emote | `game:send-emote` | ⚠️ real relay; `sender` is client-supplied; no rate limit |
| F-8 | Chat | `game:send-chat` | ⚠️ real relay; `sender` is client-supplied (`gameGateway.js:306`); no rate limit |
| F-9 | Voice chat | `useWebRTCVoice` | ✅ real; `target` ignored server-side |
| F-10 | Customization "Apply all" | `localStorage` only | ❌ toast says *"Custom loadout & settings deployed to live board!"* (`InGameCustomizationDrawer.tsx:197`) — nothing is sent to the server and the opponent never sees it, though `POST /api/v1/nft/assets/equip` exists |
| F-11 | Undo | nothing | ❌ `play.tsx:1111` `onUndo={() => toast('Undo requested')}` — no server event exists |
| F-12 | Exit match | local nav / resign modal | ✅ real |
| F-13 | Rules modal, emotes tray, kill toast | static | ✅ presentational, correct |

## Entry points

| # | Control | Status |
|---|---|---|
| F-14 | Pre-lobby → **Ranked** | ✅ `GamePreLobbyModal.tsx:86` → `/matchmaking` → real queue |
| F-15 | Pre-lobby → **Practice** | ✅ `:88` → `?mode=practice`, real bot |
| F-16 | Pre-lobby → **Play with friend** | ❌ **broken** — `:91,94` navigate to `?room=CODE&host=true`, and `play.tsx:91` reads only `matchId`/`roomId`. `room` is never read anywhere in the file, so both host and joiner fall through to `ARENA-${Math.random()…}` (`:96`) and land in **separate empty rooms**. The 6-character room code is decorative. |
| F-17 | Pre-lobby → **Wager** | ✅ honest — disabled, "Coming Soon" (`:245-255`); but `:99`'s fallthrough pushes `/play` with no `mode`, which settles as RANKED |
| F-18 | Matchmaking: cancel / retry / switch to practice | ✅ real |
| F-19 | Matchmaking: "Opponent found" countdown | ❌ dead UI — the provider navigates first (E-16) |
| F-20 | Game detail: Share (`[id].tsx:163`) | ❌ `onClick={() => {}}` — no-op |
| F-21 | Game detail: Start match (`:296`) | ✅ real; `:138` passes `?mode=` which `matchmaking.tsx` ignores |

## Result screen

| # | Control | Status |
|---|---|---|
| F-22 | "Play Again" / "Try Again" | ❌ **broken** — `result.tsx:56` pushes `/game/${gameKey}/play?mode=live` with **no `matchId`**, so `play.tsx:96` invents a fresh `ARENA-*` room. You land alone in an empty room with a running clock. |
| F-23 | Return home | ✅ real |
| F-24 | Share result (×2) | ⚠️ clipboard only; silently does nothing if `navigator.clipboard` is unavailable (`:47`); not a Farcaster cast despite this being a miniapp |
| F-25 | Rewards display | ❌ mock-defaulted (M-1, M-2) |

---

# 6 · False game logic

## L-1 · 4-player Ludo does not exist ⚠️

The UI offers it; the server cannot run it.

- `roomManager.js:52` calls `engine.createInitialState()` **with no arguments**, and
  `LudoEngine.js:62` is `createInitialState(sides = ['BLUE', 'RED'])`. So `state.players`
  always has exactly two keys and `turnOrder` is always `['BLUE','RED']`.
- `gameGateway.js:21-22` assigns sides from `['BLUE','RED','GREEN','YELLOW']`, so a third
  or fourth player is given GREEN or YELLOW.
- Those players are then permanently locked out:
  `getAvailableMoves:180-181` → `state.players['GREEN']` is undefined → `return []`;
  `rollDice:111` → `state.turn` can never equal GREEN because GREEN isn't in `turnOrder`.

They join, see the board, and can never roll or move.

- `isGameOver:371-373` ends the **whole match** for the first player to finish all four
  tokens, and `applyMove:359` picks the loser as `state.turnOrder.find(s => s !== winner)` —
  an arbitrary side. There is no 2nd/3rd/4th placing.
- `SessionManager.concludeMatch(gameId, winnerUserId, loserUserId)` is strictly 1v1, so a
  4-player result is unrepresentable even if the engine produced one.
- `SessionManager.js:58` `const requiredPlayers = 2; // Default 1v1` — a 4-player session
  would flip to READY at two players.
- `LandscapeLudoBoard.tsx:26` types `onGameEnd?: (winner: 'blue' | 'red') => void`, and
  `play.tsx:944` collapses any winner to `'blue' : 'red'`.

**Fix.** Either pass the real side list into `createInitialState` and make
sessions/`concludeMatch`/placement 4-player aware, or **cap Ludo at 2 players** everywhere
(catalogue `maxPlayers`, `gameSides`, the board's four seats) and remove GREEN/YELLOW from
the UI. The second is a day's work; the first is a feature.

## L-2 · Ludo has no blocking rule, and tokens stack

`validateMove` (`:246-251`) permits any advance where `position + roll <= 57`. There is no
check for a destination occupied by your **own** token, and no blockade concept — so two or
more of your tokens can sit on one tile, and an opponent's token can pass a stack freely.
Standard Ludo treats two tokens on a tile as a block that cannot be passed. The engine's
docstring doesn't claim blocking, so this is a missing rule rather than a broken one — but
it changes the game materially, and captures ignore stacks too (`:296-307` sends every
co-located opponent token home in one landing, which *is* generous to the capturer).

**Fix.** Decide the ruleset and implement it: either no-stacking (reject moves onto your own
token) or blockades (reject passing a tile with 2+ enemy tokens). Document whichever.

## L-3 · Checkers deliberately drops mandatory capture

`CheckersEngine.js:10`:

> *4. Free Choice of Moves: Players are FREE to choose between regular steps or captures
> (Mandatory capture removed as requested).*

This is a deliberate divergence from standard draughts, introduced in commit `b2121a9be`.
It is internally consistent — `getAvailableMoves:130-160` returns captures *and* steps, and
the immobilization check uses the same function. Two things to confirm:

1. The client agrees. If `LandscapeCheckersBoard` still highlights captures as forced, the
   two disagree about what is legal.
2. Players are told. A checkers player who knows the rules will read a legal non-capture as
   a bug.

**Fix.** No engine change needed if this is intended — surface it in `GameRulesModal` so
the ruleset is stated. If it wasn't intended, restore mandatory capture by returning
`allCaptures` alone when non-empty.

## L-4 · Multi-jump ends on promotion

`CheckersEngine.js:299` `if (isCapture && !crownedThisTurn)` — a piece crowned mid-sequence
stops. That matches English draughts and contradicts nothing in the docstring. **Correct as
written** — listed here so it isn't "fixed" by mistake.

## L-5 · Correct, for contrast — don't change these

- **Dice is server-authoritative.** `crypto.randomInt(1, 7)` in `LudoEngine.js:120`, and
  `play.tsx:699-714` uses client RNG *only* in practice mode.
- **Three-sixes penalty** (`:124-139`) and **auto-pass on zero legal moves** (`:150-166`)
  are both implemented and correct.
- **Exact-finish** (`:247`) and the **private home stretch** (`:289` gates captures to
  `position <= 51`, and `getGlobalTrackTile:96` returns null above 51) are correct.
- **Safe squares** `{1,9,14,22,27,35,40,48}` correctly correspond to the four start tiles
  plus the four stars, and are compared on *global* tiles (`:290-299`), which is the subtle
  part and it's right.
- **Checkers 40-move draw** and **elimination/immobilization** win conditions are correct.
- **Chess winner attribution** (`ChessEngine.js:160-164`) is correct.
- **45-second disconnect grace** with per-second ticks is real and enforced
  (`roomManager.js:113-135`).

## L-6 · The test suites pass and prove nothing

```
Chess:    12 passed, 0 failed
Checkers: 10 passed, 0 failed
Ludo:     10 passed, 0 failed
```

All 32 pass, and they catch **none** of E-7 through E-14, because they call the engines
directly with well-formed input. No test passes a mismatched `playerId`. No test exercises
`gameGateway`, `roomManager`, `SessionManager`, or the settle route. The suites validate the
part of the system that is already correct.

**Fix.** Add socket-level tests: a move from the wrong player must be rejected; a stalemate
must persist `resultType: 'DRAW'`; a resignation must report a winner to both clients; a
rejoin must not duplicate a side; `/matches/settle` must reject an unauthenticated caller.

---

# Suggested order

**Fix these five before anything else — they are the difference between a real game and a
demo:**

1. **E-7 turn/side ownership** — three lines in `gameGateway.js`. Without it, every ranked
   match is cheatable by anyone who opens a console.
2. **E-2 delete the client settle route** and move settlement into `concludeMatch`. Until
   this is done, the leaderboard is meaningless and any player's rating can be destroyed by
   a stranger.
3. **E-1 create real sessions in matchmaking** — this single change makes E-11's fix
   observable, gives `game_results` rows, and is the precondition for M-5 (a real
   leaderboard).
4. **E-11 draw/resignation reporting** — one payload shape, `resultType` derived rather
   than hardcoded. Currently the server and the client disagree about who won.
5. **E-8 participant checks on resign / draw** — a losing player can currently force a
   draw, and a stranger can end your match.

**Then the cheap, visible correctness wins:**

6. **E-3 double-settle guard**, **E-4 zero-sum settlement**, **E-14 the `oppSide` ternary**
   (a one-line fix that repairs the opponent clock for half of all players).
7. **F-16 / F-22 / F-11 / F-20** — read `?room=`, thread `matchId` through Rematch, and
   either implement Undo or remove the button. Four broken buttons, all small.
8. **M-1 / M-2** — `result.tsx` renders `—` for unknown values instead of defaulting to a
   victory, and `play.tsx` stops passing hardcoded rewards when settlement fails.
9. **M-5** — point `leaderboard.tsx` at `/api/v1/leaderboards/*`. One line, and the
   leaderboard becomes real (once 1–3 are done).

**Then the structural cleanup:**

10. **E-15** — delete everything in `battleHandler.js` except the lobby queue. It removes a
    phantom `game_end`, a memory leak, an unauthenticated `game_over` writer, and ~350
    lines.
11. **L-1** — decide: cap Ludo at 2 players (a day) or make it genuinely 4-player (a
    feature). Shipping the current state means two players per Ludo match can join and never
    move.
12. **E-5 / E-6 / E-13 / E-9 / E-10 / E-16**, and the two missing endpoints in §2.

Items 1–5 are correctness-critical and together are perhaps two days' work. Item 3 is the
keystone: it is what makes the game's own history exist.
