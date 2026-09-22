const { v4: uuidv4 } = require('uuid');
const { ethers } = require('ethers');
const { getDatabase } = require('../config/database.config');
const ProgressionService = require('./ProgressionService');
const BlockchainService = require('./BlockchainService');

function formatOpenSeaUrl(url, contractAddress, guildName) {
  if (url && typeof url === 'string' && url.trim()) {
    let clean = url.trim();
    // Fix broken 'base%20sepolia' or testnet/spaced paths
    clean = clean.replace(/contract\/base%20sepolia\//gi, 'assets/base/');
    clean = clean.replace(/contract\/base\//gi, 'assets/base/');
    clean = clean.replace(/base%20sepolia/gi, 'base');
    if (clean.includes('0x524cAB2ec69124574082676e6F654a18df49A048') || clean.toLowerCase().includes('0x524cab2ec69124574082676e6f654a18df49a048')) {
      return 'https://opensea.io/collection/lilpudgys';
    }
    if (clean.includes('0x16fa56bd08ade1e549b01637e2691bb3d7a046ca') || clean.toLowerCase().includes('0x16fa56bd08ade1e549b01637e2691bb3d7a046ca')) {
      return 'https://opensea.io/collection/dinos-of-wallstreet1';
    }
    if (clean.includes('0x112aabdf4038a93616c4cfd72de4f9ec84754d16') || clean.toLowerCase().includes('0x112aabdf4038a93616c4cfd72de4f9ec84754d16')) {
      return 'https://opensea.io/collection/beyond-hands-by-dhiraj';
    }
    if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
  }
  if (contractAddress && typeof contractAddress === 'string') {
    const c = contractAddress.toLowerCase();
    if (c === '0x16fa56bd08ade1e549b01637e2691bb3d7a046ca') return 'https://opensea.io/collection/dinos-of-wallstreet1';
    if (c === '0x112aabdf4038a93616c4cfd72de4f9ec84754d16') return 'https://opensea.io/collection/beyond-hands-by-dhiraj';
    if (c === '0x524cab2ec69124574082676e6f654a18df49a048') return 'https://opensea.io/collection/lilpudgys';
    if (c === '0xbd3531da5cf5857e7cfaa92426877b022e612cf8') return 'https://opensea.io/collection/pudgypenguins';
    if (c === '0x79fcdef22feed20eddacbb2587640e45491b757f') return 'https://opensea.io/collection/mfers';
    if (c === '0x08e3328e67a783709b1109927dc02e1b10a905be') return 'https://opensea.io/collection/based-fellas';
    if (c === '0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb') return 'https://opensea.io/collection/cryptopunks';
    return `https://opensea.io/assets/base/${contractAddress}`;
  }
  if (guildName && typeof guildName === 'string') {
    const slug = guildName.toLowerCase().replace(/[^a-z0-9]+/g, '');
    return `https://opensea.io/collection/${slug}`;
  }
  return '';
}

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
   * Derive the onchain escrow key (bytes32) for a tournament.
   *
   * This is the single source of truth for that mapping. The studio used to mint its
   * own `keccak256(random entropy)` client-side and never send it to the server, while
   * the settlement cron independently computed `keccak256(toUtf8Bytes(tournament.id))`.
   * Those two values can never be equal, so escrowed prizes were unreachable: funds
   * sat under a key nothing else in the system could name.
   */
  deriveEscrowTournamentId(tournamentId) {
    return ethers.keccak256(ethers.toUtf8Bytes(String(tournamentId)));
  }

  /**
   * Normalize the display/presentation fields shared by create and publish.
   *
   * The tournament pages (list, detail, bracket, tasks) read these keys directly, so
   * they have to be persisted here now that this service is the single writer for the
   * `tournaments` collection. They were previously written by an unauthenticated
   * Next.js API route that also silently discarded escrow data.
   */
  buildDisplayFields(data = {}) {
    const gameKey = String(data.gameKey || data.gameType || 'chess').toLowerCase();
    const gameType = gameKey === 'checkers' ? 'CHECKERS' : gameKey === 'ludo' ? 'LUDO' : 'CHESS';
    const defaultArtwork =
      gameType === 'LUDO'
        ? '/images/ludo_3d.jpg'
        : gameType === 'CHECKERS'
        ? '/images/checkers_3d.jpg'
        : '/images/chess_3d.jpg';

    const title = data.name || data.title || 'Base Championship Open';
    const maxPlayers = Number(data.maxPlayers) || 16;
    const format = data.format || 'Single Elimination';
    const gameLabel = gameType === 'CHESS' ? 'Chess 3D' : gameType === 'CHECKERS' ? 'Checkers 3D' : 'Ludo 3D';

    return {
      name: title,
      title,
      description:
        data.description || `Official sponsored tournament hosted by ${data.organizerName || 'Community DAO'}.`,
      gameType,
      gameKey,
      game: `${gameLabel} • ${format}`,
      mode: 'SINGLE_ELIMINATION',
      maxPlayers,
      minPlayers: Number(data.minPlayers) || (data.tournamentType === 'LEADERBOARD' ? 8 : maxPlayers),
      tournamentType: data.tournamentType || (data.format?.includes('Leaderboard') ? 'LEADERBOARD' : 'BRACKET'),
      prizePool: typeof data.prizePool === 'number' ? `${data.prizePool} USDC` : data.prizePool || '500 USDC',
      entryType: data.entryType || 'FREE',
      entryFee: data.entryFee || 'Free Entry',
      format: `${maxPlayers}-Player ${format}`,
      matchDuration: data.matchDuration || '5m Rapid Blitz',
      bannerImage: data.bannerImage || defaultArtwork,
      image: data.bannerImage || defaultArtwork,
      logo: data.logo || defaultArtwork,
      organizerName: data.organizerName || 'Base Community',
      guildName: data.organizerName || 'Base Community',
      guildBadge: data.guildBadge || '🏆',
      organizerWallet: data.organizerWallet ? String(data.organizerWallet).toLowerCase() : '',
      openSeaUrl: formatOpenSeaUrl(data.openSeaUrl, data.contractAddress, data.organizerName),
      isNftGated: Boolean(data.isNftGated),
      isNft: Boolean(data.isNft),
      contractAddress: data.contractAddress || '',
      isEscrowEnabled: Boolean(data.isEscrowEnabled),
      tokenAddress: data.tokenAddress || '',
      isDiscordGated: Boolean(data.isDiscordGated),
      discordServerId: data.discordServerId || data.accessPasscode || '',
      accessPasscode: data.accessPasscode || data.discordServerId || '',
      socialTasks: Array.isArray(data.socialTasks) ? data.socialTasks : [],
      startTime: data.startTime ? new Date(data.startTime) : new Date(Date.now() + 86400000),
      registrationDeadline: data.registrationDeadline ? new Date(data.registrationDeadline) : null,
      currentRound: 1,
    };
  }

  /**
   * Create a new tournament
   */
  async createTournament(data) {
    const db = getDatabase();
    const tournamentId = data.id || uuidv4();
    const escrowTournamentId = this.deriveEscrowTournamentId(tournamentId);

    const tournamentDoc = {
      id: tournamentId,
      slug: tournamentId,
      ...this.buildDisplayFields(data),
      status: data.status || 'REGISTRATION_OPEN',
      currentPlayers: 0,
      registeredCount: 0,
      participants: [],
      matches: [],
      createdBy: data.createdBy || 'SYSTEM',
      // Persisted so the escrow deposit and the settlement cron address the same key.
      escrowTournamentId,
      escrowTxHash: data.escrowTxHash || null,
      escrowDepositIds: Array.isArray(data.escrowDepositIds) ? data.escrowDepositIds : [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await db.collection('tournaments').insertOne(tournamentDoc);
    db.collection('tournaments').createIndex({ isDiscordGated: 1 }).catch(() => {});
    db.collection('tournaments').createIndex({ discordServerId: 1 }).catch(() => {});
    return tournamentDoc;
  }

  /**
   * Reserve an id + escrow key before any onchain deposit is made.
   *
   * Escrow must be funded against a key the backend already knows, otherwise the
   * deposit is orphaned. Reserving creates the row as DRAFT so it is invisible in
   * listings until the founder publishes it.
   */
  async reserveTournament(createdBy) {
    const db = getDatabase();
    const tournamentId = uuidv4();
    const escrowTournamentId = this.deriveEscrowTournamentId(tournamentId);

    await db.collection('tournaments').insertOne({
      id: tournamentId,
      slug: tournamentId,
      status: 'DRAFT',
      createdBy: createdBy || 'COMMUNITY_FOUNDER',
      escrowTournamentId,
      escrowTxHash: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    return { id: tournamentId, escrowTournamentId };
  }

  /**
   * Publish a previously reserved DRAFT tournament.
   */
  async publishReservedTournament(tournamentId, data) {
    const db = getDatabase();
    const existing = await db.collection('tournaments').findOne({ id: tournamentId });

    if (!existing) return null;
    if (existing.status !== 'DRAFT') {
      throw new Error('TOURNAMENT_ALREADY_PUBLISHED');
    }

    const update = {
      ...this.buildDisplayFields(data),
      status: 'REGISTRATION_OPEN',
      currentPlayers: 0,
      registeredCount: 0,
      participants: [],
      matches: [],
      updatedAt: new Date(),
    };
    if (data.escrowTxHash) update.escrowTxHash = data.escrowTxHash;
    if (data.escrowDepositIds) update.escrowDepositIds = data.escrowDepositIds;
    if (data.isNft !== undefined) update.isNft = Boolean(data.isNft);

    await db.collection('tournaments').updateOne({ id: tournamentId }, { $set: update });
    return { ...existing, ...update };
  }

  /**
   * Register a user for a tournament with atomic concurrency locking
   */
  async registerParticipant(tournamentId, userId, username, avatarUrl = null) {
    const db = getDatabase();

    // 1. Check duplicate registration
    const existing = await db.collection('tournament_participants').findOne({ tournamentId, userId });
    if (existing) throw new Error('User already registered for this tournament');

    // 1.5 NFT Gating Verification
    const tournament = await db.collection('tournaments').findOne({ id: tournamentId });
    if (!tournament) throw new Error('Tournament not found');

    if (tournament.isNftGated && tournament.contractAddress) {
      const user = await db.collection('users').findOne({
        $or: [{ id: userId }, { wallet: String(userId).toLowerCase() }]
      });
      const userWallet = user?.wallet || (String(userId).startsWith('0x') ? userId : null);
      if (!userWallet) {
        throw new Error('NFT_REQUIRED: Wallet connection required to verify NFT collection ownership.');
      }
      const nftBal = await BlockchainService.getNFTBalance(8453, tournament.contractAddress, userWallet);
      if (nftBal <= 0) {
        throw new Error(`NFT_REQUIRED: You must hold at least 1 NFT from collection (${tournament.contractAddress}) to enter this tournament.`);
      }
    }

    // 1.6 Discord Gating Verification
    if (tournament.isDiscordGated && tournament.discordServerId) {
      const user = await db.collection('users').findOne({
        $or: [{ id: userId }, { wallet: String(userId).toLowerCase() }]
      });
      const userIdsToCheck = [userId, user?.id, String(userId).toLowerCase()].filter(Boolean);
      const discordAccount = await db.collection('social_accounts').findOne({
        provider: 'discord',
        userId: { $in: userIdsToCheck }
      });
      if (!discordAccount && !user?.discord) {
        throw new Error('Please connect your Discord account in your profile to join this Discord-gated tournament');
      }
    }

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

    const participantCount = await db.collection('tournament_participants').countDocuments({ tournamentId: tournament.id });
    const totalRounds = Math.ceil(Math.log2(Math.max(2, participantCount)));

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

    // Automatically assign Discord server champion role if configured
    const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || '';
    if (tournamentDoc?.discordServerId && tournamentDoc?.rewardRoleId && DISCORD_BOT_TOKEN && championUser?.userId) {
      try {
        const axios = require('axios');
        const socialDoc = await db.collection('social_accounts').findOne({
          userId: championUser.userId,
          provider: 'discord',
        });
        const discordUserId = socialDoc?.providerUserId;
        if (discordUserId) {
          await axios.put(
            `https://discord.com/api/v10/guilds/${tournamentDoc.discordServerId}/members/${discordUserId}/roles/${tournamentDoc.rewardRoleId}`,
            {},
            {
              headers: {
                Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
                'X-Audit-Log-Reason': `NexPlay Tournament Champion: ${tournamentDoc.name}`,
              },
              timeout: 6000,
            }
          );
          console.log(`[TournamentService] Granted Champion role ${tournamentDoc.rewardRoleId} to Discord user ${discordUserId}`);
        }
      } catch (rErr) {
        console.warn('[TournamentService] Failed to assign champion Discord role:', rErr.message);
      }
    }

    return { tournamentId, champion: championUser, status: 'COMPLETED' };
  }
}

module.exports = new TournamentService();

