const assert = require('assert');

/**
 * Phase 31 Regression Test Suite: Match Finalization Resilience & Idempotency
 */
async function runMatchFinalizerTests() {
  console.log('⚡ Running Phase 31 Match Finalizer Resilience Tests...\n');
  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✓ PASSED: ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAILED: ${name}`);
      console.error(`     Error: ${err.message}`);
      console.error(err.stack);
      failed++;
    }
  }

  // In-Memory Database Mock Store
  const mockDbStore = {
    game_sessions: new Map(),
    game_results: [],
    game_ratings: new Map(),
    game_events: [],
    users: new Map(),
    pending_finalizations: new Map(),
  };

  const createMockDb = (shouldFail = false) => ({
    collection: (name) => {
      if (shouldFail) {
        throw new Error('SIMULATED_DATABASE_CONNECTION_LOSS');
      }

      return {
        findOne: async (query) => {
          if (name === 'game_sessions') {
            const found = mockDbStore.game_sessions.get(query.id);
            return found ? JSON.parse(JSON.stringify(found)) : null;
          }
          if (name === 'battles') return null;
          return null;
        },
        findOneAndUpdate: async (filter, update) => {
          if (name === 'game_sessions') {
            const doc = mockDbStore.game_sessions.get(filter.id);
            if (!doc) return null;
            if (filter.status && filter.status.$ne && doc.status === filter.status.$ne) {
              return null; // Condition not met (already COMPLETED)
            }
            if (update.$set) {
              Object.assign(doc, update.$set);
            }
            mockDbStore.game_sessions.set(filter.id, doc);
            return JSON.parse(JSON.stringify(doc));
          }
          if (name === 'game_event_counters') {
            return { seq: 1 };
          }
          return null;
        },
        updateOne: async (filter, update, options) => {
          if (name === 'game_sessions') {
            let doc = mockDbStore.game_sessions.get(filter.id);
            if (!doc && options && options.upsert) {
              doc = { id: filter.id, ...(update.$setOnInsert || {}) };
            }
            if (doc && update.$set) {
              Object.assign(doc, update.$set);
            }
            if (doc) mockDbStore.game_sessions.set(filter.id, doc);
            return { acknowledged: true, modifiedCount: 1 };
          }
          if (name === 'pending_finalizations') {
            mockDbStore.pending_finalizations.set(filter.roomId, update.$set);
            return { acknowledged: true, upsertedCount: 1 };
          }
          return { acknowledged: true };
        },
        insertOne: async (doc) => {
          if (name === 'game_results') mockDbStore.game_results.push(doc);
          if (name === 'game_events') mockDbStore.game_events.push(doc);
          return { acknowledged: true, insertedId: doc.id };
        },
        find: (query) => ({
          toArray: async () => [],
        }),
      };
    },
  });

  let currentMockDb = createMockDb(false);

  // Intercept database.config in require cache
  const dbConfigPath = require.resolve('../src/config/database.config');
  require.cache[dbConfigPath] = {
    id: dbConfigPath,
    filename: dbConfigPath,
    loaded: true,
    exports: {
      getDatabase: () => currentMockDb,
      connectToDatabase: async () => currentMockDb,
    },
  };

  // Fresh load of modules with mock database injected
  delete require.cache[require.resolve('../src/games/core/SessionManager')];
  delete require.cache[require.resolve('../src/games/core/EventLogger')];
  delete require.cache[require.resolve('../src/sockets/matchFinalizer')];

  const SessionManager = require('../src/games/core/SessionManager');
  const { finalizeMatch } = require('../src/sockets/matchFinalizer');

  // 1. Standard 1v1 Completion
  await test('1. Standard 1v1 completion settles match, transitions session, and records result', async () => {
    const roomId = 'test-room-1v1-std';
    mockDbStore.game_sessions.set(roomId, {
      id: roomId,
      gameType: 'CHESS',
      mode: 'RANKED',
      status: 'LIVE',
      startedAt: new Date(),
    });

    const mockIo = {
      emitted: [],
      to: function (socketId) {
        const self = this;
        return {
          emit: (event, payload) => {
            self.emitted.push({ socketId, event, payload });
          },
        };
      },
    };

    const mockRoom = {
      roomId,
      gameType: 'CHESS',
      players: {
        'sock-p1': { userId: 'player_alpha', username: 'Alpha', rating: 1200, side: 'WHITE' },
        'sock-p2': { userId: 'player_beta', username: 'Beta', rating: 1200, side: 'BLACK' },
      },
    };

    const result = await finalizeMatch(mockIo, roomId, mockRoom, {
      winnerUserId: 'player_alpha',
      loserUserId: 'player_beta',
      resultType: 'WIN',
      reason: 'CHECKMATE',
    });

    assert.strictEqual(mockRoom.status, 'COMPLETED');
    assert.strictEqual(mockRoom.isFinalized, true);
    assert.strictEqual(result.winnerId, 'player_alpha');
    assert.strictEqual(result.loserId, 'player_beta');

    const savedSession = mockDbStore.game_sessions.get(roomId);
    assert.strictEqual(savedSession.status, 'COMPLETED');
    assert.strictEqual(savedSession.winnerId, 'player_alpha');
    assert.strictEqual(mockDbStore.game_results.length, 1);
  });

  // 2. Tournament Match Finalization
  await test('2. Tournament match finalization derives tournamentId and calls bracket advancement', async () => {
    const roomId = 'tourney_cup99_R1-M1';
    mockDbStore.game_sessions.set(roomId, {
      id: roomId,
      tournamentId: 'cup99',
      matchId: 'R1-M1',
      gameType: 'CHESS',
      status: 'LIVE',
    });

    const mockIo = { to: () => ({ emit: () => {} }) };
    const mockRoom = {
      roomId,
      tournamentId: 'cup99',
      matchId: 'R1-M1',
      gameType: 'CHESS',
      players: {
        'sock-t1': { userId: 'winner_tourney', username: 'TourneyKing', side: 'WHITE' },
        'sock-t2': { userId: 'loser_tourney', username: 'Challenger', side: 'BLACK' },
      },
    };

    const TournamentService = require('../src/services/TournamentService');
    let advancedCalled = false;
    const origAdvance = TournamentService.advanceBracketMatch;
    TournamentService.advanceBracketMatch = async (tId, matchSpec, winner) => {
      assert.strictEqual(tId, 'cup99');
      assert.strictEqual(winner.userId, 'winner_tourney');
      advancedCalled = true;
      return { success: true };
    };

    try {
      await finalizeMatch(mockIo, roomId, mockRoom, {
        winnerUserId: 'winner_tourney',
        loserUserId: 'loser_tourney',
        resultType: 'WIN',
        reason: 'RESIGNATION',
      });
      assert.strictEqual(advancedCalled, true);
    } finally {
      TournamentService.advanceBracketMatch = origAdvance;
    }
  });

  // 3. Duplicate Finalization Events
  await test('3. Duplicate finalization events return null via in-memory latch and do not double settle', async () => {
    const roomId = 'test-room-dup-1';
    mockDbStore.game_sessions.set(roomId, {
      id: roomId,
      gameType: 'CHECKERS',
      status: 'LIVE',
    });

    const mockIo = { to: () => ({ emit: () => {} }) };
    const mockRoom = {
      roomId,
      gameType: 'CHECKERS',
      players: {
        'sock-1': { userId: 'u1', username: 'U1', side: 'LIGHT' },
        'sock-2': { userId: 'u2', username: 'U2', side: 'DARK' },
      },
    };

    const initialCount = mockDbStore.game_results.length;
    const res1 = await finalizeMatch(mockIo, roomId, mockRoom, { winnerUserId: 'u1', loserUserId: 'u2' });
    assert.notStrictEqual(res1, null);

    const res2 = await finalizeMatch(mockIo, roomId, mockRoom, { winnerUserId: 'u1', loserUserId: 'u2' });
    assert.strictEqual(res2, null);
    assert.strictEqual(mockDbStore.game_results.length, initialCount + 1);
  });

  // 4. Concurrent Finalization Attempts
  await test('4. Concurrent calls across distinct references are safely handled by SessionManager atomic CAS', async () => {
    const roomId = 'test-room-concurrent';
    mockDbStore.game_sessions.set(roomId, {
      id: roomId,
      gameType: 'CHESS',
      status: 'LIVE',
    });

    const initialResults = mockDbStore.game_results.length;

    const [resA, resB] = await Promise.all([
      SessionManager.concludeMatch(roomId, 'user_a', 'user_b', 'WIN', 'TIMEOUT'),
      SessionManager.concludeMatch(roomId, 'user_a', 'user_b', 'WIN', 'CHECKMATE'),
    ]);

    const hasCompletedA = Boolean(resA.alreadyCompleted);
    const hasCompletedB = Boolean(resB.alreadyCompleted);
    assert.strictEqual(hasCompletedA !== hasCompletedB, true, 'Exactly one concurrent call must win the CAS lock');
    assert.strictEqual(mockDbStore.game_results.length, initialResults + 1, 'Only one game_result record inserted');
  });

  // 5. Missing Session Data Auto-Recovery
  await test('5. Missing session document in database is gracefully auto-created without crashing', async () => {
    const roomId = 'brand-new-unsaved-room-ludo';
    const result = await SessionManager.concludeMatch(roomId, 'ludo_p1', 'ludo_p2', 'WIN', 'ALL_TOKENS_HOME');
    assert.notStrictEqual(result, null);
    assert.strictEqual(result.gameId, roomId);

    const created = mockDbStore.game_sessions.get(roomId);
    assert.notStrictEqual(created, null);
    assert.strictEqual(created.gameType, 'LUDO');
    assert.strictEqual(created.status, 'COMPLETED');
  });

  // 6. Observable Persistence Failure Handling
  await test('6. Database lookup/write failures log observable error and emit PERSISTENCE_FAILED to client', async () => {
    const roomId = 'room-db-crash';
    const mockIo = {
      emitted: [],
      to: function (socketId) {
        const self = this;
        return {
          emit: (event, payload) => {
            self.emitted.push({ socketId, event, payload });
          },
        };
      },
    };

    const mockRoom = {
      roomId,
      gameType: 'CHESS',
      players: {
        'sock-err-1': { userId: 'p_alpha', username: 'Alpha' },
      },
    };

    currentMockDb = createMockDb(true); // Forces database failure

    try {
      const result = await finalizeMatch(mockIo, roomId, mockRoom, {
        winnerUserId: 'p_alpha',
        resultType: 'WIN',
      });

      assert.strictEqual(result, null);
      assert.strictEqual(mockIo.emitted.length > 0, true);
      const settledEvent = mockIo.emitted.find((e) => e.event === 'game:settled');
      assert.notStrictEqual(settledEvent, undefined);
      assert.strictEqual(settledEvent.payload.status, 'PERSISTENCE_FAILED');
      assert.strictEqual(settledEvent.payload.recoverable, true);
    } finally {
      currentMockDb = createMockDb(false);
    }
  });

  console.log(`\n==============================================`);
  console.log(`🎉 Match Finalizer Resilience Tests: ${passed} Passed, ${failed} Failed`);
  console.log(`==============================================\n`);

  if (failed > 0) process.exit(1);
}

runMatchFinalizerTests();
