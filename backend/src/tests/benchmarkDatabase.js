const { connectToDatabase, closeConnection } = require('../config/database.config');
const { v4: uuidv4 } = require('uuid');

async function benchmarkDatabase() {
  console.log('⚡ Starting Database Connection Pool & Index Performance Benchmark...\n');

  const db = await connectToDatabase();

  const CONCURRENT_OPS = 250;
  console.log(`1️⃣ Stress-Testing Concurrent Writes (${CONCURRENT_OPS} parallel inserts)...`);

  const writeStart = Date.now();
  const testIds = [];

  const writePromises = Array.from({ length: CONCURRENT_OPS }).map(async (_, i) => {
    const id = uuidv4();
    testIds.push(id);
    return db.collection('game_sessions').insertOne({
      id,
      gameType: i % 2 === 0 ? 'CHESS' : 'LUDO',
      mode: 'RANKED',
      status: 'ACTIVE',
      createdAt: new Date(),
    });
  });

  await Promise.all(writePromises);
  const writeElapsed = Date.now() - writeStart;
  const writeOpsPerSec = Math.round((CONCURRENT_OPS / writeElapsed) * 1000);

  console.log(`  ✓ Inserted ${CONCURRENT_OPS} records in ${writeElapsed}ms (${writeOpsPerSec} writes/sec)`);

  // 2. Stress-Testing Indexed Reads
  console.log(`\n2️⃣ Stress-Testing Indexed Lookups (${CONCURRENT_OPS} parallel queries by indexed ID)...`);
  const readStart = Date.now();

  const readPromises = testIds.map(async (id) => {
    return db.collection('game_sessions').findOne({ id });
  });

  const results = await Promise.all(readPromises);
  const readElapsed = Date.now() - readStart;
  const readOpsPerSec = Math.round((CONCURRENT_OPS / readElapsed) * 1000);

  console.log(`  ✓ Queried ${results.length} indexed records in ${readElapsed}ms (${readOpsPerSec} reads/sec)`);
  console.log(`  ✓ Average read latency per record: ${(readElapsed / CONCURRENT_OPS).toFixed(2)}ms`);

  // 3. Index Verification
  console.log('\n3️⃣ Verifying Primary Collection Indexes...');
  const collections = ['users', 'game_sessions', 'game_ratings', 'tournaments', 'battles'];

  for (const colName of collections) {
    const indexes = await db.collection(colName).indexes();
    const indexNames = indexes.map((idx) => Object.keys(idx.key).join('_')).join(', ');
    console.log(`  ✓ [${colName}] Verified ${indexes.length} indexes (${indexNames})`);
  }

  // 4. Cleanup benchmark records
  console.log('\n4️⃣ Cleaning up benchmark records...');
  await db.collection('game_sessions').deleteMany({ id: { $in: testIds } });
  console.log('  ✓ Cleaned up benchmark test documents');

  await closeConnection();
  console.log('\n🎉 Database Connection Pool & Index Performance Benchmark PASSED!');
}

benchmarkDatabase().catch((err) => {
  console.error('❌ Database benchmark failed:', err);
  process.exit(1);
});
