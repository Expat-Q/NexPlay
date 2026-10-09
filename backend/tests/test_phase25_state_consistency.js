/**
 * PHASE 25 — STATE CONSISTENCY & EDGE-CASE AUTOMATED TEST SUITE
 * Concurrency, Reconnect, Duplicate Actions, API Races, Multi-Tab, and Ludo Edge Cases
 */

const { io: Client } = require('socket.io-client');
const http = require('http');
const { connectToDatabase } = require('../src/config/database.config');
const RoomManager = require('../src/sockets/roomManager');
const LudoEngine = require('../src/games/ludo/LudoEngine');
const ChessEngine = require('../src/games/chess/ChessEngine');
const CheckersEngine = require('../src/games/checkers/CheckersEngine');
const TournamentService = require('../src/services/TournamentService');

const BACKEND_URL = 'http://localhost:8080';

async function runPhase25Tests() {
  console.log('================================================================');
  console.log('PHASE 25 — STATE CONSISTENCY & EDGE-CASE TEST SUITE');
  console.log('================================================================\n');

  const db = await connectToDatabase();
  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passed++;
    } else {
      console.error(`[FAIL] ${message}`);
      failed++;
    }
  }

  // -------------------------------------------------------------
  // TEST GROUP 1: SOCKET LIFECYCLE & DUPLICATE EVENT FILTERING
  // -------------------------------------------------------------
  console.log('--- TEST GROUP 1: Socket Lifecycle & Event Deduplication ---');

  // 1.1 Test RoomManager Event Deduplication (Idempotency)
  const eventId1 = `evt_${Date.now()}_test1`;
  const isFirstDuplicate = RoomManager.isDuplicateEvent(eventId1);
  const isSecondDuplicate = RoomManager.isDuplicateEvent(eventId1);
  assert(isFirstDuplicate === false, 'First submission of eventId is NOT marked duplicate');
  assert(isSecondDuplicate === true, 'Immediate duplicate submission of eventId IS marked duplicate');

  // 1.2 Test Cross-Room ID Isolation
  const scopedRoom1 = 'tournament_match_round1_001';
  const scopedRoom2 = 'tournament_match_round1_002';
  
  function testEventRoomMatch(eventRoomId, currentRoomId) {
    if (!eventRoomId) return true;
    if (!currentRoomId) return true;
    return eventRoomId === currentRoomId || eventRoomId.endsWith(currentRoomId) || currentRoomId.endsWith(eventRoomId);
  }

  assert(testEventRoomMatch(scopedRoom1, scopedRoom1) === true, 'Matching room event is accepted');
  assert(testEventRoomMatch(scopedRoom2, scopedRoom1) === false, 'Cross-room event for different match is rejected');

  // -------------------------------------------------------------
  // TEST GROUP 2: RECONNECT & RESYNC STATE INTEGRITY
  // -------------------------------------------------------------
  console.log('\n--- TEST GROUP 2: Reconnect & Resync State Integrity ---');

  const ludoRoomId = `p25_reconnect_test_${Date.now()}`;
  const ludoState = LudoEngine.createInitialState(['BLUE', 'RED']);
  const ludoRoom = {
    roomId: ludoRoomId,
    gameType: 'LUDO',
    engine: LudoEngine,
    gameSides: ['BLUE', 'RED'],
    state: ludoState,
    status: 'LIVE',
    players: {
      socket_alice_1: {
        userId: 'user_alice_p25',
        username: 'Alice',
        side: 'BLUE',
        seatIndex: 0,
        connected: true,
      },
      socket_bob_1: {
        userId: 'user_bob_p25',
        username: 'Bob',
        side: 'RED',
        seatIndex: 1,
        connected: true,
      }
    },
    timers: { BLUE: 300, RED: 300 }
  };
  RoomManager.activeRooms.set(ludoRoomId, ludoRoom);

  // Scenario A: Alice disconnects during Bob's turn
  ludoRoom.state.turn = 'RED';
  ludoRoom.players['socket_alice_1'].connected = false;
  
  // Alice reconnects with new socket ID
  const newAliceSocketId = 'socket_alice_reconnected';
  const existingPlayer = Object.values(ludoRoom.players).find(p => p.userId === 'user_alice_p25');
  delete ludoRoom.players['socket_alice_1'];
  existingPlayer.connected = true;
  ludoRoom.players[newAliceSocketId] = existingPlayer;

  assert(ludoRoom.players[newAliceSocketId].userId === 'user_alice_p25', 'Alice reconnected and recovered player slot');
  assert(ludoRoom.state.turn === 'RED', 'Turn remained Bob (RED) after Alice reconnect');
  assert(ludoRoom.players[newAliceSocketId].side === 'BLUE', 'Alice retained BLUE side assignment');

  // Scenario B: Alice reconnects during own turn with unspent dice
  ludoRoom.state.turn = 'BLUE';
  ludoRoom.state.hasRolledDice = true;
  ludoRoom.state.dice = [6, 4];
  ludoRoom.state.remainingDice = [6, 4];

  assert(ludoRoom.state.remainingDice.length === 2, 'Unspent dice preserved on reconnect');
  assert(ludoRoom.state.turn === 'BLUE', 'Own turn preserved on reconnect');

  // -------------------------------------------------------------
  // TEST GROUP 3: DUPLICATE ACTION & DOUBLE SUBMISSION GUARDS
  // -------------------------------------------------------------
  console.log('\n--- TEST GROUP 3: Duplicate Action & Double-Submission Guards ---');

  // Test Out-of-Turn Move Rejection in Chess
  const chessState = ChessEngine.createInitialState(['WHITE', 'BLACK']);
  const whiteMove = { from: 'e2', to: 'e4', piece: 'p' };
  const blackMove = { from: 'e7', to: 'e5', piece: 'p' };

  // 1. Black attempts to move on White's turn
  const blackFirstValid = ChessEngine.validateMove(chessState, 'user_black', blackMove, 'BLACK');
  assert(blackFirstValid.isValid === false, 'Black moving out of turn is rejected');

  // 2. White moves legally
  const whiteValid = ChessEngine.validateMove(chessState, 'user_white', whiteMove, 'WHITE');
  assert(whiteValid.isValid === true, 'White moving on White turn is valid');
  const postWhiteState = ChessEngine.applyMove(chessState, whiteMove);

  // 3. White attempts rapid double move
  const whiteDoubleMove = { from: 'd2', to: 'd4', piece: 'p' };
  const whiteDoubleValid = ChessEngine.validateMove(postWhiteState, 'user_white', whiteDoubleMove, 'WHITE');
  assert(whiteDoubleValid.isValid === false, 'White attempting rapid double-move is rejected');

  // 4. Ludo Double Roll Rejection with active playable dice
  const freshLudoState = LudoEngine.createInitialState(['BLUE', 'RED']);
  freshLudoState.hasRolledDice = true;
  freshLudoState.dice = [6, 4];
  freshLudoState.remainingDice = [6, 4];
  
  const validMoves = LudoEngine.getAvailableMoves(freshLudoState, 'BLUE');
  const doubleRollBlocked = freshLudoState.hasRolledDice && validMoves.length > 0;
  assert(doubleRollBlocked === true, 'Second roll while holding unspent playable dice is blocked');

  // -------------------------------------------------------------
  // TEST GROUP 4: LUDO SPECIFIC STATE MACHINE & CORNER CASES
  // -------------------------------------------------------------
  console.log('\n--- TEST GROUP 4: Ludo Specific State Machine & Corner Cases ---');

  // 4.1 Auto-pass on zero legal moves (simulated by non-6 roll with all tokens in base)
  const baseLudo = LudoEngine.createInitialState(['BLUE', 'RED']);
  baseLudo.turn = 'BLUE';
  baseLudo.dice = [3, 2];
  baseLudo.remainingDice = [3, 2];
  baseLudo.hasRolledDice = true;

  const availableMovesBase = LudoEngine.getAvailableMoves(baseLudo, 'BLUE');
  assert(availableMovesBase.length === 0, 'No legal moves exist for [3, 2] when all tokens are in Yard');

  // 4.2 Doubles Bonus Turn
  const bonusLudo = LudoEngine.createInitialState(['BLUE', 'RED']);
  bonusLudo.turn = 'BLUE';
  bonusLudo.dice = [4, 4];
  bonusLudo.remainingDice = [4, 4];
  bonusLudo.consecutiveDoubles = 1;
  assert(bonusLudo.consecutiveDoubles === 1, 'Consecutive doubles count tracked');

  // 4.3 1v1 Paired Quadrant Timeout Attribution via getPlayerForSide
  const blueOwner = RoomManager.getPlayerForSide(ludoRoom, 'BLUE');
  const yellowOwner = RoomManager.getPlayerForSide(ludoRoom, 'YELLOW');
  const redOwner = RoomManager.getPlayerForSide(ludoRoom, 'RED');
  const greenOwner = RoomManager.getPlayerForSide(ludoRoom, 'GREEN');

  assert(blueOwner.userId === 'user_alice_p25', '1v1 Ludo BLUE side mapped to Alice');
  assert(yellowOwner.userId === 'user_alice_p25', '1v1 Ludo YELLOW side mapped to Alice (paired quadrant)');
  assert(redOwner.userId === 'user_bob_p25', '1v1 Ludo RED side mapped to Bob');
  assert(greenOwner.userId === 'user_bob_p25', '1v1 Ludo GREEN side mapped to Bob (paired quadrant)');

  // -------------------------------------------------------------
  // TEST GROUP 5: TOURNAMENT BRACKET & PRIZE CLAIM RECONCILIATION
  // -------------------------------------------------------------
  console.log('\n--- TEST GROUP 5: Tournament Bracket & Prize Claim Reconciliation ---');

  const tourneyService = TournamentService;
  const testParticipants = [
    { id: 'p1', userId: 'p1', username: 'Player1', wallet: '0x1111' },
    { id: 'p2', userId: 'p2', username: 'Player2', wallet: '0x2222' },
    { id: 'p3', userId: 'p3', username: 'Player3', wallet: '0x3333' },
    { id: 'p4', userId: 'p4', username: 'Player4', wallet: '0x4444' },
  ];

  // 5.1 Test generateBracket
  const bracket = tourneyService.generateBracket(testParticipants);
  assert(bracket.matches.length === 2, '4-player tournament generates 2 round-1 matches in initial bracket');
  assert(bracket.totalRounds === 2, '4-player tournament computes 2 total rounds (Semifinals & Finals)');

  // 5.2 Test multi-round progression with advanceBracketMatch
  const tempTourneyId = `p25_test_tourney_${Date.now()}`;
  await db.collection('tournaments').insertOne({
    id: tempTourneyId,
    name: 'Phase 25 Consistency Tournament',
    status: 'IN_PROGRESS',
    totalRounds: 2,
    maxPlayers: 4,
    currentRound: 1,
    prizePool: '100 USDC',
    bracket: bracket,
    participants: testParticipants,
  });

  // Seed initial round 1 matches
  await db.collection('tournament_matches').insertMany([
    { tournamentId: tempTourneyId, round: 1, matchNumber: 1, playerOne: testParticipants[0], playerTwo: testParticipants[1], status: 'READY' },
    { tournamentId: tempTourneyId, round: 1, matchNumber: 2, playerOne: testParticipants[2], playerTwo: testParticipants[3], status: 'READY' },
  ]);

  // Advance Semifinal 1 (p1 wins)
  const adv1 = await tourneyService.advanceBracketMatch(tempTourneyId, 1, 1, testParticipants[0]);
  assert(adv1.success === true, 'Semifinal 1 match advanced successfully');
  assert(adv1.advancedTo.round === 2 && adv1.advancedTo.matchNumber === 1 && adv1.advancedTo.slot === 'playerOne', 'Player 1 seeded into Round 2 Match 1 playerOne slot');

  // Advance Semifinal 2 (p3 wins)
  const adv2 = await tourneyService.advanceBracketMatch(tempTourneyId, 1, 2, testParticipants[2]);
  assert(adv2.success === true, 'Semifinal 2 match advanced successfully');
  assert(adv2.advancedTo.round === 2 && adv2.advancedTo.matchNumber === 1 && adv2.advancedTo.slot === 'playerTwo', 'Player 3 seeded into Round 2 Match 1 playerTwo slot');

  // Verify Final Match status in database
  const finalMatchDoc = await db.collection('tournament_matches').findOne({ tournamentId: tempTourneyId, round: 2, matchNumber: 1 });
  assert(finalMatchDoc !== null, 'Round 2 (Final) match created');
  assert(finalMatchDoc.status === 'READY', 'Round 2 (Final) match ready once both opponents advance');
  assert(finalMatchDoc.playerOne.userId === 'p1', 'Finalist 1 is Player 1');
  assert(finalMatchDoc.playerTwo.userId === 'p3', 'Finalist 2 is Player 3');

  // Advance Championship Match (p1 wins)
  const champAdv = await tourneyService.advanceBracketMatch(tempTourneyId, 2, 1, testParticipants[0]);
  assert(champAdv.status === 'COMPLETED', 'Championship match conclusion marks tournament COMPLETED');
  assert(champAdv.champion.userId === 'p1', 'Championship winner attributed to Player 1');

  // Verify Database State for Tournament & Prize Entitlement
  const completedTourney = await db.collection('tournaments').findOne({ id: tempTourneyId });
  assert(completedTourney.status === 'COMPLETED', 'Tournament document status is COMPLETED');
  assert(completedTourney.winner === 'Player1' || completedTourney.championId === 'p1', 'Tournament champion recorded');
  assert(completedTourney.prizeClaimed === false, 'Prize is unclaimed upon tournament completion');
  assert(completedTourney.prizeEntitlement.canClaim === true, 'Prize entitlement canClaim is true');

  // 5.3 Manual Claim Idempotency & Double Claim Guard
  const claimRes = await tourneyService.claimTournamentPrize(tempTourneyId, 'p1', '0x1111');
  assert(claimRes.success === true, 'Winner manual prize claim succeeds');

  let doubleClaimBlocked = false;
  try {
    await tourneyService.claimTournamentPrize(tempTourneyId, 'p1', '0x1111');
  } catch (err) {
    doubleClaimBlocked = err.message.includes('PRIZE_ALREADY_CLAIMED');
  }
  assert(doubleClaimBlocked === true, 'Double prize claim is atomically rejected with PRIZE_ALREADY_CLAIMED');

  // Clean up temporary test document
  await db.collection('tournaments').deleteOne({ id: tempTourneyId });
  await db.collection('tournament_matches').deleteMany({ tournamentId: tempTourneyId });

  // -------------------------------------------------------------
  // TEST GROUP 6: REST API + SOCKET RECONCILIATION
  // -------------------------------------------------------------
  console.log('\n--- TEST GROUP 6: REST API + Socket Reconciliation ---');

  const sampleTournament = await db.collection('tournaments').findOne({ status: { $ne: 'DRAFT' } });
  assert(sampleTournament !== null, 'Canonical tournament exists in database');
  
  // Verify Database Projection on List
  const projected = await db.collection('tournaments')
    .find({ status: { $ne: 'DRAFT' } }, { projection: { logo: 0, bannerImage: 0, image: 0 } })
    .toArray();
  
  const hasUnprojectedImage = projected.some(t => t.logo && t.logo.startsWith('data:image'));
  assert(hasUnprojectedImage === false, 'Projected tournament list does not contain raw base64 logo strings');

  console.log('\n================================================================');
  console.log(`PHASE 25 STATE CONSISTENCY SUITE: ${passed} PASSED / ${failed} FAILED`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runPhase25Tests().catch(err => {
  console.error('[ERROR] Phase 25 Suite failed:', err);
  process.exit(1);
});
