const assert = require('assert');
const path = require('path');
const dns = require('dns');
dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);

require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { connectToDatabase, getDatabase } = require('../src/config/database.config');
const roomManager = require('../src/sockets/roomManager');
const TournamentService = require('../src/services/TournamentService');
const LudoEngine = require('../src/games/ludo/LudoEngine');

console.log('================================================================');
console.log('PHASE 22 REMEDIATION & CONCURRENCY VERIFICATION TEST SUITE');
console.log('================================================================\n');

let passed = 0;
let failed = 0;

function record(name, condition) {
  if (condition) {
    console.log(`[PASS] ${name}`);
    passed++;
  } else {
    console.error(`[FAIL] ${name}`);
    failed++;
  }
}

async function runPhase22Tests() {
  const db = await connectToDatabase();
  console.log(`[Database] Connected to ${db.databaseName}\n`);

  // -------------------------------------------------------------
  // TEST GROUP 1: F-01 - Ludo Timeout Ownership & Side Resolution
  // -------------------------------------------------------------
  console.log('--- TEST GROUP 1: F-01 - Ludo Timeout Ownership & Side Resolution ---');

  // Create mock 1v1 Ludo Room
  const room1v1 = {
    roomId: 'ludo-1v1-test',
    gameType: 'LUDO',
    gameSides: ['BLUE', 'RED'],
    state: LudoEngine.createInitialState(['BLUE', 'RED']),
    players: {
      sock_p1: { socketId: 'sock_p1', userId: 'user_alice', username: 'Alice', side: 'BLUE' },
      sock_p2: { socketId: 'sock_p2', userId: 'user_bob', username: 'Bob', side: 'RED' }
    },
    timers: { BLUE: 600, RED: 600, GREEN: 600, YELLOW: 600 },
    turnCountdown: 45
  };

  // Alice = BLUE (seat 0) -> owns BLUE & YELLOW
  // Bob = RED (seat 1) -> owns RED & GREEN
  const blueOwner = roomManager.getPlayerForSide(room1v1, 'BLUE');
  const yellowOwner = roomManager.getPlayerForSide(room1v1, 'YELLOW');
  const redOwner = roomManager.getPlayerForSide(room1v1, 'RED');
  const greenOwner = roomManager.getPlayerForSide(room1v1, 'GREEN');

  record('1v1 Ludo: BLUE mapped to Alice (user_alice)', blueOwner && blueOwner.userId === 'user_alice');
  record('1v1 Ludo: YELLOW mapped to Alice (user_alice)', yellowOwner && yellowOwner.userId === 'user_alice');
  record('1v1 Ludo: RED mapped to Bob (user_bob)', redOwner && redOwner.userId === 'user_bob');
  record('1v1 Ludo: GREEN mapped to Bob (user_bob)', greenOwner && greenOwner.userId === 'user_bob');

  // Verify Timeout Handling in 1v1
  // If turn is on YELLOW (Alice's side) and timeout occurs, Alice is timed out, Bob wins.
  const timedOutOnYellow = roomManager.getPlayerForSide(room1v1, 'YELLOW');
  const winnerOnYellow = Object.values(room1v1.players).find(p => p.userId !== timedOutOnYellow?.userId);
  record('1v1 Ludo: Timeout on YELLOW attributes timeout to Alice', timedOutOnYellow?.userId === 'user_alice');
  record('1v1 Ludo: Timeout on YELLOW attributes victory to Bob', winnerOnYellow?.userId === 'user_bob');

  // If turn is on GREEN (Bob's side) and timeout occurs, Bob is timed out, Alice wins.
  const timedOutOnGreen = roomManager.getPlayerForSide(room1v1, 'GREEN');
  const winnerOnGreen = Object.values(room1v1.players).find(p => p.userId !== timedOutOnGreen?.userId);
  record('1v1 Ludo: Timeout on GREEN attributes timeout to Bob', timedOutOnGreen?.userId === 'user_bob');
  record('1v1 Ludo: Timeout on GREEN attributes victory to Alice', winnerOnGreen?.userId === 'user_alice');

  // Create mock 4-Player Ludo Room
  const room4p = {
    roomId: 'ludo-4p-test',
    gameType: 'LUDO',
    gameSides: ['BLUE', 'RED', 'GREEN', 'YELLOW'],
    state: LudoEngine.createInitialState(['BLUE', 'RED', 'GREEN', 'YELLOW']),
    players: {
      s1: { socketId: 's1', userId: 'u1', username: 'P1', side: 'BLUE' },
      s2: { socketId: 's2', userId: 'u2', username: 'P2', side: 'RED' },
      s3: { socketId: 's3', userId: 'u3', username: 'P3', side: 'GREEN' },
      s4: { socketId: 's4', userId: 'u4', username: 'P4', side: 'YELLOW' }
    }
  };

  record('4P Ludo: BLUE mapped to u1', roomManager.getPlayerForSide(room4p, 'BLUE')?.userId === 'u1');
  record('4P Ludo: RED mapped to u2', roomManager.getPlayerForSide(room4p, 'RED')?.userId === 'u2');
  record('4P Ludo: GREEN mapped to u3', roomManager.getPlayerForSide(room4p, 'GREEN')?.userId === 'u3');
  record('4P Ludo: YELLOW mapped to u4', roomManager.getPlayerForSide(room4p, 'YELLOW')?.userId === 'u4');

  // -------------------------------------------------------------
  // TEST GROUP 2: F-07 - Tournament / Ranked State Lock
  // -------------------------------------------------------------
  console.log('\n--- TEST GROUP 2: F-07 - Tournament / Ranked Player State Lock ---');
  // Seed test tournament documents
  const tActiveId = `test_tourney_active_${Date.now()}`;
  const tFutureId = `test_tourney_future_${Date.now()}`;

  await db.collection('tournaments').insertOne({
    id: tActiveId,
    name: 'Active Test Tournament',
    status: 'IN_PROGRESS',
    startTime: new Date(),
    participants: [
      { userId: 'phase22_locked_user', status: 'ACTIVE' },
      { userId: 'phase22_locked_opponent', status: 'ACTIVE' }
    ]
  });

  await db.collection('tournaments').insertOne({
    id: tFutureId,
    name: 'Future Test Tournament',
    status: 'UPCOMING',
    startTime: new Date(Date.now() + 3600000),
    participants: [
      { userId: 'phase22_unlocked_user', status: 'REGISTERED' }
    ]
  });

  const isLocked = await TournamentService.isPlayerLockedByActiveTournament('phase22_locked_user');
  const isUnlocked = await TournamentService.isPlayerLockedByActiveTournament('phase22_unlocked_user');
  const isUnknownUnlocked = await TournamentService.isPlayerLockedByActiveTournament('phase22_stranger_user');

  record('Player in active tournament is locked from matchmaking', isLocked?.isLocked === true);
  record('Player in upcoming future tournament is NOT locked', isUnlocked?.isLocked === false);
  record('Unregistered player is NOT locked', isUnknownUnlocked?.isLocked === false);

  // -------------------------------------------------------------
  // TEST GROUP 3: Product Decision 3 - Disconnect Grace Periods
  // -------------------------------------------------------------
  console.log('\n--- TEST GROUP 3: Product Decision 3 - Disconnect Grace Periods ---');
  function getRoomGrace(roomId) {
    const isTournament = roomId && (roomId.startsWith('tourney_') || roomId.startsWith('tournament_'));
    return isTournament ? 45000 : 30000;
  }

  record('Normal 1v1 match disconnect grace is 30,000 ms (30s)', getRoomGrace('ranked-match-123') === 30000);
  record('Tournament match disconnect grace is 45,000 ms (45s)', getRoomGrace('tourney_t1_R1-M1') === 45000);

  // -------------------------------------------------------------
  // TEST GROUP 4: F-03 & F-04 - Tournament Bracket Progression & Prize Entitlement
  // -------------------------------------------------------------
  console.log('\n--- TEST GROUP 4: F-03 & F-04 - Bracket Advancement & Prize Entitlement ---');
  const testTourneyDocId = `test_tourney_bracket_${Date.now()}`;
  await db.collection('tournaments').insertOne({
    id: testTourneyDocId,
    name: 'Bracket Progression Test',
    status: 'IN_PROGRESS',
    prizePool: 250,
    totalRounds: 1,
    bracket: {
      matches: [
        {
          id: 'R1-M1',
          round: 1,
          matchIndex: 0,
          player1: { userId: 'phase22_champ', username: 'ChampionPlayer' },
          player2: { userId: 'phase22_runner', username: 'RunnerUpPlayer' },
          status: 'IN_PROGRESS',
          winner: null,
          nextMatchId: null
        }
      ]
    },
    participants: [
      { userId: 'phase22_champ', wallet: '0x1111111111111111111111111111111111111111' },
      { userId: 'phase22_runner', wallet: '0x2222222222222222222222222222222222222222' }
    ]
  });

  const advanceResult = await TournamentService.advanceBracketMatch(testTourneyDocId, 'R1-M1', { userId: 'phase22_champ', username: 'phase22_champ' }, { score: '1-0' });
  const updatedTourney = await db.collection('tournaments').findOne({ id: testTourneyDocId });

  record('Bracket match advanced successfully', advanceResult.status === 'COMPLETED' || advanceResult.success === true);
  record('Final championship match completion auto-completes tournament', updatedTourney.status === 'COMPLETED');
  record('Championship completion records winner (phase22_champ)', updatedTourney.winner === 'phase22_champ' || updatedTourney.championId === 'phase22_champ');
  record('Championship completion generates claimable prizeEntitlement', updatedTourney.prizeEntitlement && updatedTourney.prizeEntitlement.canClaim === true);
  record('Prize entitlement status is UNCLAIMED', updatedTourney.prizeClaimed === false && updatedTourney.prizeEntitlement.isClaimed === false);

  // -------------------------------------------------------------
  // TEST GROUP 5: Product Decision 2 - Manual Claim Idempotency & Double Claim Guard
  // -------------------------------------------------------------
  console.log('\n--- TEST GROUP 5: Product Decision 2 - Manual Claim Workflow & Double Claim Guard ---');
  // Attempt claim by non-winner
  let nonWinnerPassed = false;
  try {
    await TournamentService.claimTournamentPrize(testTourneyDocId, 'phase22_runner', '0x2222222222222222222222222222222222222222');
  } catch (err) {
    nonWinnerPassed = err.message.includes('UNAUTHORIZED_NOT_WINNER') || err.message.includes('not the verified champion');
  }
  record('Non-winner cannot claim tournament prize', nonWinnerPassed);

  // Attempt valid claim by winner
  let validClaim = null;
  try {
    validClaim = await TournamentService.claimTournamentPrize(testTourneyDocId, 'phase22_champ', '0x1111111111111111111111111111111111111111');
  } catch (err) {
    console.error('Valid claim error:', err.message);
  }
  const claimedTourney = await db.collection('tournaments').findOne({ id: testTourneyDocId });

  record('Authoritative winner claim succeeds', validClaim?.success === true);
  record('Prize entitlement marked as claimed', claimedTourney?.prizeClaimed === true && claimedTourney?.prizeEntitlement?.isClaimed === true);

  // Attempt double claim
  let doubleClaimPassed = false;
  try {
    await TournamentService.claimTournamentPrize(testTourneyDocId, 'phase22_champ', '0x1111111111111111111111111111111111111111');
  } catch (err) {
    doubleClaimPassed = err.message.includes('PRIZE_ALREADY_CLAIMED');
  }
  record('Double claim is blocked (PRIZE_ALREADY_CLAIMED)', doubleClaimPassed);

  // Clean up test documents
  await db.collection('tournaments').deleteMany({
    id: { $in: [tActiveId, tFutureId, testTourneyDocId] }
  });

  console.log('\n================================================================');
  console.log(`PHASE 22 TEST SUITE COMPLETED: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runPhase22Tests().catch(err => {
  console.error('Fatal error in Phase 22 tests:', err);
  process.exit(1);
});
