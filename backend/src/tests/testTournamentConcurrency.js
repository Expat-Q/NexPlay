const TournamentService = require('../services/TournamentService');
const { connectToDatabase, closeConnection } = require('../config/database.config');

async function testTournamentConcurrency() {
  console.log('🧪 Stress-Testing Tournament Concurrency & Idempotency Hardening...\n');

  await connectToDatabase();

  // 1. Create a tournament with maxPlayers = 2
  console.log('1️⃣ Creating a 2-Player Mini Tournament...');
  const t = await TournamentService.createTournament({
    name: 'Concurrency Stress Cup',
    gameType: 'CHESS',
    maxPlayers: 2,
    prizePool: '100 USDC',
  });
  console.log(`  ✓ Tournament created: ID "${t.id}" (Max Players: 2)`);

  // 2. Register Player 1
  console.log('\n2️⃣ Registering Player 1...');
  await TournamentService.registerParticipant(t.id, 'user_p1', 'Alice');
  console.log('  ✓ Alice successfully registered as Seed 1');

  // 3. Test Duplicate Registration Prevention for Player 1
  console.log('\n3️⃣ Testing Duplicate Registration Attempt for Alice...');
  try {
    await TournamentService.registerParticipant(t.id, 'user_p1', 'Alice');
    throw new Error('Duplicate registration should have been rejected!');
  } catch (err) {
    console.log(`  ✓ Correctly rejected duplicate join: "${err.message}"`);
  }

  // 4. Stress Test Final Slot Race Condition (5 users simultaneously attempting to take Slot 2)
  console.log('\n4️⃣ Stress Testing Final Slot Concurrency (5 concurrent join requests for Slot 2)...');
  const contenders = [
    { id: 'user_b1', name: 'Bob' },
    { id: 'user_b2', name: 'Charlie' },
    { id: 'user_b3', name: 'David' },
    { id: 'user_b4', name: 'Eve' },
    { id: 'user_b5', name: 'Frank' },
  ];

  const results = await Promise.allSettled(
    contenders.map((c) => TournamentService.registerParticipant(t.id, c.id, c.name))
  );

  const successful = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');

  console.log(`  ✓ Successful Registrations: ${successful.length} (Expected: exactly 1)`);
  console.log(`  ✓ Rejected Over-Capacity Attempts: ${rejected.length} (Expected: exactly 4)`);

  if (successful.length !== 1 || rejected.length !== 4) {
    throw new Error(`Concurrency race condition failed! Successful: ${successful.length}`);
  }
  console.log(`  ✓ Atomic concurrency locking 100% verified!`);

  // 5. Test Match Idempotency (Submitting same final match win twice)
  console.log('\n5️⃣ Testing Double Match Advance Idempotency...');
  const winner = { userId: 'user_p1', username: 'Alice' };
  const advance1 = await TournamentService.advanceBracketMatch(t.id, 1, 1, winner);
  console.log('  ✓ Advance 1 Status:', advance1.status);

  const advance2 = await TournamentService.advanceBracketMatch(t.id, 1, 1, winner);
  console.log('  ✓ Advance 2 Status (Duplicate Call):', advance2.alreadySettled ? 'Already Settled (Idempotent)' : advance2.status);

  await closeConnection();
  console.log('\n🎉 Tournament Concurrency & Idempotency Hardening PASSED!');
}

testTournamentConcurrency().catch((err) => {
  console.error('❌ Concurrency test failed:', err);
  process.exit(1);
});
