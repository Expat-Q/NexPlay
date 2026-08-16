const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../config/database.config');
const ProgressionService = require('./ProgressionService');

class TournamentService {
  /**
   * Generate initial single-elimination bracket tree
   */
  generateBracket(participants = []) {
    const total = participants.length;
    const rounds = Math.ceil(Math.log2(Math.max(2, total)));
    const matches = [];

    // Round 1
    const round1MatchCount = total / 2;
    for (let i = 0; i < round1MatchCount; i++) {
      matches.push({
        id: uuidv4(),
        round: 1,
        matchNumber: i + 1,
        playerOne: participants[i * 2] || null,
        playerTwo: participants[i * 2 + 1] || null,
        winner: null,
        status: 'PENDING',
      });
    }

    return {
      totalRounds: rounds,
      currentRound: 1,
      matches,
    };
  }

  /**
   * Create a new tournament
   */
  async createTournament(data) {
    const db = getDatabase();
    const tournamentId = data.id || uuidv4();

    const tournamentDoc = {
      id: tournamentId,
      name: data.name || 'Base Championship Open',
      description: data.description || 'Community single-elimination cup on Base.',
      gameType: (data.gameType || 'CHESS').toUpperCase(),
      mode: 'SINGLE_ELIMINATION',
      status: 'REGISTRATION_OPEN',
      maxPlayers: data.maxPlayers || 8,
      currentPlayers: 0,
      prizePool: data.prizePool || '500 USDC',
      entryType: data.entryType || 'FREE',
      createdBy: data.createdBy || 'SYSTEM',
      startTime: data.startTime ? new Date(data.startTime) : new Date(Date.now() + 86400000),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await db.collection('tournaments').insertOne(tournamentDoc);
    return tournamentDoc;
  }

  /**
   * Register a user for a tournament with atomic concurrency locking
   */
  async registerParticipant(tournamentId, userId, username, avatarUrl = null) {
    const db = getDatabase();

    // 1. Check duplicate registration
    const existing = await db.collection('tournament_participants').findOne({ tournamentId, userId });
    if (existing) throw new Error('User already registered for this tournament');

    // 2. Atomic Slot Reservation (Prevents Race Condition on Final Slot)
    const updatedTournament = await db.collection('tournaments').findOneAndUpdate(
      {
        id: tournamentId,
        status: { $in: ['REGISTRATION_OPEN', 'UPCOMING'] },
        $expr: { $lt: ['$currentPlayers', '$maxPlayers'] }
      },
      {
        $inc: { currentPlayers: 1 },
        $set: { updatedAt: new Date() }
      },
      { returnDocument: 'after' }
    );

    if (!updatedTournament) {
      const t = await db.collection('tournaments').findOne({ id: tournamentId });
      if (!t) throw new Error('Tournament not found');
      if (t.currentPlayers >= t.maxPlayers) throw new Error('Tournament is full');
      throw new Error('Tournament registration is closed');
    }

    const seed = updatedTournament.currentPlayers;
    const isNowFull = updatedTournament.currentPlayers >= updatedTournament.maxPlayers;

    if (isNowFull) {
      await db.collection('tournaments').updateOne({ id: tournamentId }, { $set: { status: 'FULL' } });
    }

    const participantDoc = {
      id: uuidv4(),
      tournamentId,
      userId,
      username,
      avatarUrl: avatarUrl || '/images/chess_3d.jpg',
      seed,
      status: 'REGISTERED',
      wins: 0,
      losses: 0,
      joinedAt: new Date(),
    };

    await db.collection('tournament_participants').insertOne(participantDoc);
    return participantDoc;
  }

  /**
   * Advance bracket round after match conclusion and seed next round (Idempotent)
   */
  async advanceBracketMatch(tournamentId, round, matchNumber, winnerUser) {
    const db = getDatabase();
    const tournament = await db.collection('tournaments').findOne({ id: tournamentId });
    if (!tournament) throw new Error('Tournament not found');

    const totalRounds = Math.ceil(Math.log2(Math.max(2, tournament.maxPlayers || 8)));

    // Idempotency: verify if match was already settled
    const existingMatch = await db.collection('tournament_matches').findOne({
      tournamentId,
      round: Number(round),
      matchNumber: Number(matchNumber),
    });

    if (existingMatch && existingMatch.status === 'COMPLETED' && existingMatch.winner?.userId === winnerUser?.userId) {
      return { success: true, alreadySettled: true, tournamentId, winnerUser };
    }

    // 1. Mark current match record as completed
    await db.collection('tournament_matches').updateOne(
      { tournamentId, round: Number(round), matchNumber: Number(matchNumber) },
      {
        $set: {
          winner: winnerUser,
          status: 'COMPLETED',
          completedAt: new Date(),
        },
      },
      { upsert: true }
    );

    // 2. Award tournament win match XP (+100 XP)
    if (winnerUser?.userId) {
      await ProgressionService.awardXp(winnerUser.userId, 100, 'TOURNAMENT_WIN', 'TOURNAMENT', tournamentId);
    }

    // 3. If this was the Final round, declare Champion!
    if (Number(round) >= totalRounds) {
      return this.settleTournament(tournamentId, winnerUser);
    }

    // 4. Otherwise, seed the advancing player into the next round
    const nextRound = Number(round) + 1;
    const nextMatchNumber = Math.ceil(Number(matchNumber) / 2);
    const isPlayerOne = Number(matchNumber) % 2 === 1;

    const nextMatchKey = { tournamentId, round: nextRound, matchNumber: nextMatchNumber };
    const existingNextMatch = await db.collection('tournament_matches').findOne(nextMatchKey);

    const updateFields = {};
    if (isPlayerOne) {
      updateFields.playerOne = winnerUser;
    } else {
      updateFields.playerTwo = winnerUser;
    }

    const p1 = isPlayerOne ? winnerUser : existingNextMatch?.playerOne;
    const p2 = isPlayerOne ? existingNextMatch?.playerTwo : winnerUser;

    if (p1 && p2) {
      updateFields.status = 'READY';
    } else {
      updateFields.status = 'WAITING_FOR_OPPONENT';
    }
    updateFields.updatedAt = new Date();

    await db.collection('tournament_matches').updateOne(
      nextMatchKey,
      { $set: updateFields },
      { upsert: true }
    );

    return {
      success: true,
      tournamentId,
      advancedTo: { round: nextRound, matchNumber: nextMatchNumber, slot: isPlayerOne ? 'playerOne' : 'playerTwo' },
      winnerUser,
    };
  }

  /**
   * Settle tournament champion and distribute trophy XP
   */
  async settleTournament(tournamentId, championUser) {
    const db = getDatabase();

    await db.collection('tournaments').updateOne(
      { id: tournamentId },
      {
        $set: {
          status: 'COMPLETED',
          champion: championUser,
          championId: championUser?.userId,
          settledAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    // Award Champion Trophy (+500 XP)
    if (championUser?.userId) {
      await ProgressionService.awardXp(championUser.userId, 500, 'TOURNAMENT_WIN', 'CHAMPION', tournamentId);
    }

    // Broadcast winner announcement to Discord and Telegram community channels
    const NotificationService = require('./NotificationService');
    const tournamentDoc = await db.collection('tournaments').findOne({ id: tournamentId });
    NotificationService.dispatchTournamentWinner(
      tournamentDoc?.name || 'Tournament Championship',
      championUser?.username || 'Champion',
      tournamentDoc?.prizePool || '500 USDC'
    ).catch(() => {});

    return { tournamentId, champion: championUser, status: 'COMPLETED' };
  }
}

module.exports = new TournamentService();

