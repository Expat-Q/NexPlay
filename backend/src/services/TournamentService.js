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
    if (clean.includes('0x9615b40941ebccd5d4f8f03941c85a2fb03e7160') || clean.toLowerCase().includes('0x9615b40941ebccd5d4f8f03941c85a2fb03e7160')) {
      return 'https://opensea.io/collection/starlight-by-nygilia';
    }
    if (clean.includes('0x387c41b0b2f1128de44db1bcf8baad085f26392c') || clean.toLowerCase().includes('0x387c41b0b2f1128de44db1bcf8baad085f26392c')) {
      return 'https://opensea.io/collection/argonauts';
    }
    if (clean.includes('0x86ffb7988913e85a5a07d459a5165ab1273cfe62') || clean.toLowerCase().includes('0x86ffb7988913e85a5a07d459a5165ab1273cfe62')) {
      return 'https://opensea.io/collection/blokyz';
    }
    if (clean.includes('0x524cAB2ec69124574082676e6F654a18df49A048') || clean.toLowerCase().includes('0x524cab2ec69124574082676e6f654a18df49a048')) {
      return 'https://opensea.io/collection/lilpudgys';
    }
    if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
  }
  if (contractAddress && typeof contractAddress === 'string') {
    const c = contractAddress.toLowerCase();
    if (c === '0x9615b40941ebccd5d4f8f03941c85a2fb03e7160') return 'https://opensea.io/collection/starlight-by-nygilia';
    if (c === '0x387c41b0b2f1128de44db1bcf8baad085f26392c') return 'https://opensea.io/collection/argonauts';
    if (c === '0x86ffb7988913e85a5a07d459a5165ab1273cfe62') return 'https://opensea.io/collection/blokyz';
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
   * Generate Round-Robin League Fixtures (every player plays against all other players)
   */
  generateLeaderboardFixtures(participants = [], startDate = null, endDate = null) {
    const list = [...participants];
    if (list.length < 2) return { matches: [], totalRounds: 0 };

    // If odd number of participants, add a dummy BYE slot
    const isOdd = list.length % 2 !== 0;
    if (isOdd) {
      list.push({ isBye: true, username: 'BYE', wallet: 'BYE' });
    }

    const n = list.length;
    const totalRounds = n - 1;
    const matchesPerRound = n / 2;
    const matches = [];

    const startMs = startDate ? new Date(startDate).getTime() : Date.now();
    const endMs = endDate ? new Date(endDate).getTime() : startMs + 7 * 24 * 3600 * 1000;
    const roundDurationMs = Math.max(3600 * 1000, (endMs - startMs) / totalRounds);

    // Berger Circle Pairing algorithm
    const players = [...list];
    for (let round = 1; round <= totalRounds; round++) {
      const roundStart = new Date(startMs + (round - 1) * roundDurationMs).toISOString();
      const roundEnd = new Date(startMs + round * roundDurationMs).toISOString();

      for (let i = 0; i < matchesPerRound; i++) {
        const p1 = players[i];
        const p2 = players[n - 1 - i];

        if (!p1.isBye && !p2.isBye) {
          matches.push({
            id: `L-R${round}-M${i + 1}`,
            round,
            matchNumber: i + 1,
            player1: {
              wallet: p1.wallet || p1.userId,
              userId: p1.userId || p1.wallet,
              username: p1.username || 'Player',
              avatar: p1.avatar || null,
              score: 0,
            },
            player2: {
              wallet: p2.wallet || p2.userId,
              userId: p2.userId || p2.wallet,
              username: p2.username || 'Player',
              avatar: p2.avatar || null,
              score: 0,
            },
            scheduledStart: roundStart,
            scheduledEnd: roundEnd,
            winner_wallet: null,
            winner: null,
            status: 'live', // open for play within the season window
            mode: 'LEADERBOARD',
          });
        }
      }

      // Rotate players keeping index 0 fixed
      const fixed = players[0];
      const rest = players.slice(1);
      rest.unshift(rest.pop());
      players[0] = fixed;
      for (let k = 0; k < rest.length; k++) {
        players[k + 1] = rest[k];
      }
    }

    return {
      totalRounds,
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

    const requiredRoleId = data.requiredRoleId || data.discordRoleRequirement || data.roleId || null;
    const isDiscordGated = Boolean(data.isDiscordGated || requiredRoleId || data.accessPolicy === 'ROLE_GATED' || data.accessPolicy === 'ROLE_AND_NFT_GATED');
    const isNftGated = Boolean(data.isNftGated || data.isNft || data.contractAddress || data.nftContractAddress || data.accessPolicy === 'NFT_GATED' || data.accessPolicy === 'ROLE_AND_NFT_GATED');
    const scope = data.scope || (data.isGlobal || !data.discordServerId ? 'GLOBAL' : 'SERVER');
    const startMode = data.startMode || 'AUTO_WHEN_FULL';

    let accessPolicy = data.accessPolicy || 'PUBLIC';
    if (!data.accessPolicy) {
      if (isDiscordGated && isNftGated) accessPolicy = 'ROLE_AND_NFT_GATED';
      else if (isDiscordGated) accessPolicy = 'ROLE_GATED';
      else if (isNftGated) accessPolicy = 'NFT_GATED';
      else accessPolicy = 'PUBLIC';
    }

    const now = Date.now();
    const registrationOpenAt = data.registrationOpenAt ? new Date(data.registrationOpenAt) : new Date(now);
    const registrationCloseAt = data.registrationCloseAt
      ? new Date(data.registrationCloseAt)
      : data.registrationDeadline
      ? new Date(data.registrationDeadline)
      : new Date(now + 86400000);
    const tournamentStartAt = data.tournamentStartAt
      ? new Date(data.tournamentStartAt)
      : data.startTime
      ? new Date(data.startTime)
      : new Date(now + 90000000);

    return {
      name: title,
      title,
      description:
        data.description || `Official tournament hosted by ${data.organizerName || 'Community'}.`,
      gameType,
      gameKey,
      game: `${gameLabel} • ${format}`,
      mode: 'SINGLE_ELIMINATION',
      format: `${maxPlayers}-Player ${format}`,
      maxPlayers,
      minPlayers: Number(data.minPlayers) || (data.tournamentType === 'LEADERBOARD' ? 8 : maxPlayers),
      tournamentType: data.tournamentType || (data.format?.includes('Leaderboard') ? 'LEADERBOARD' : 'BRACKET'),
      prizePool: typeof data.prizePool === 'number' ? `${data.prizePool} USDC` : data.prizePool || 'Free (XP & Role Rewards)',
      entryType: data.entryType || 'FREE',
      entryFee: data.entryFee || 'Free Entry',
      matchDuration: data.matchDuration || '10m Rapid',
      bannerImage: data.bannerImage || defaultArtwork,
      image: data.bannerImage || defaultArtwork,
      logo: data.logo || defaultArtwork,
      organizerName: data.organizerName || 'Base Community',
      guildName: data.organizerName || 'Base Community',
      guildBadge: data.guildBadge || '',
      organizerWallet: data.organizerWallet ? String(data.organizerWallet).toLowerCase() : '',
      openSeaUrl: formatOpenSeaUrl(data.openSeaUrl, data.contractAddress, data.organizerName),
      isNftGated,
      contractAddress: data.contractAddress || data.nftContractAddress || '',
      nftContractAddress: data.nftContractAddress || data.contractAddress || '',
      isEscrowEnabled: Boolean(data.isEscrowEnabled),
      tokenAddress: data.tokenAddress || '',
      isDiscordGated,
      discordServerId: data.discordServerId || data.accessPasscode || '',
      discordChannelId: data.discordChannelId || null,
      requiredRoleId,
      requiredRoleName: data.requiredRoleName || null,
      rewardRoleId: data.rewardRoleId || null,
      accessPolicy,
      scope,
      startMode,
      registrationOpenAt,
      registrationCloseAt,
      tournamentStartAt,
      startTime: tournamentStartAt,
      registrationDeadline: registrationCloseAt,
      accessPasscode: data.accessPasscode || data.discordServerId || '',
      socialTasks: Array.isArray(data.socialTasks) ? data.socialTasks : [],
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
      escrowTournamentId,
      escrowTxHash: data.escrowTxHash || null,
      escrowDepositIds: Array.isArray(data.escrowDepositIds) ? data.escrowDepositIds : [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    await db.collection('tournaments').insertOne(tournamentDoc);
    db.collection('tournaments').createIndex({ isDiscordGated: 1 }).catch(() => {});
    db.collection('tournaments').createIndex({ discordServerId: 1 }).catch(() => {});
    db.collection('tournaments').createIndex({ scope: 1 }).catch(() => {});
    db.collection('tournaments').createIndex({ status: 1 }).catch(() => {});
    return tournamentDoc;
  }

  /**
   * Reserve an id + escrow key before any onchain deposit is made.
   */
  async reserveTournament(createdBy) {
    const { connectToDatabase } = require('../config/database.config');
    const db = getDatabase() || await connectToDatabase().catch(() => null);
    const tournamentId = uuidv4();
    const escrowTournamentId = this.deriveEscrowTournamentId(tournamentId);

    if (db) {
      try {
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
      } catch (insertErr) {
        console.warn('[TournamentService] Draft insert notice:', insertErr.message);
      }
    }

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
   * Register a user for a tournament with atomic concurrency locking & gating validation
   */
  async registerParticipant(tournamentId, userId, username, avatarUrl = null, options = {}) {
    const db = getDatabase();

    const tournament = await db.collection('tournaments').findOne({ id: tournamentId });
    if (!tournament) throw new Error('Tournament not found');

    // 1. Status & Registration Window Lifecycle Checks
    const now = new Date();
    if (tournament.status === 'CANCELLED') {
      throw new Error('Tournament has been cancelled.');
    }
    if (tournament.status === 'COMPLETED') {
      throw new Error('Tournament has already concluded.');
    }
    if (tournament.status === 'IN_PROGRESS' || tournament.status === 'LIVE') {
      throw new Error('Tournament has already started.');
    }
    if (tournament.status === 'FULL') {
      throw new Error('Tournament is full.');
    }

    if (tournament.registrationOpenAt && now < new Date(tournament.registrationOpenAt)) {
      throw new Error(`Registration has not opened yet. Opens on ${new Date(tournament.registrationOpenAt).toUTCString()}.`);
    }
    if (tournament.registrationCloseAt && now > new Date(tournament.registrationCloseAt)) {
      throw new Error(`Registration deadline has passed. Registration closed on ${new Date(tournament.registrationCloseAt).toUTCString()}.`);
    }
    if (tournament.tournamentStartAt && now >= new Date(tournament.tournamentStartAt)) {
      throw new Error('Tournament has already started.');
    }

    // 2. Check Duplicate Registration
    const existing = await db.collection('tournament_participants').findOne({
      tournamentId,
      $or: [{ userId }, { username: String(username).trim() }],
    });
    if (existing) throw new Error('You are already registered for this tournament.');

    // 3. NFT Gating Verification
    if ((tournament.isNftGated || tournament.accessPolicy === 'NFT_GATED' || tournament.accessPolicy === 'ROLE_AND_NFT_GATED') && (tournament.contractAddress || tournament.nftContractAddress)) {
      const contractAddr = tournament.contractAddress || tournament.nftContractAddress;
      let nftBal = 0;
      if (options.nftBalance !== undefined) {
        nftBal = options.nftBalance;
      } else {
        const user = await db.collection('users').findOne({
          $or: [{ id: userId }, { wallet: String(userId).toLowerCase() }],
        });
        const userWallet = options.userWallet || user?.wallet || (String(userId).startsWith('0x') ? userId : null);
        if (!userWallet) {
          throw new Error('NFT_REQUIRED: Web3 wallet connection required to verify NFT collection ownership.');
        }
        const BlockchainService = require('./BlockchainService');
        nftBal = await BlockchainService.getNFTBalance(8453, contractAddr, userWallet);
      }
      if (nftBal <= 0) {
        throw new Error(`NFT_REQUIRED: You do not meet the NFT requirement for collection (${contractAddr}).`);
      }
    }

    // 4. Discord Role Gating Verification
    if (tournament.isDiscordGated || tournament.requiredRoleId || tournament.accessPolicy === 'ROLE_GATED' || tournament.accessPolicy === 'ROLE_AND_NFT_GATED') {
      const user = await db.collection('users').findOne({
        $or: [{ id: userId }, { wallet: String(userId).toLowerCase() }],
      });
      const userIdsToCheck = [userId, user?.id, String(userId).toLowerCase()].filter(Boolean);
      const discordAccount = await db.collection('social_accounts').findOne({
        provider: 'discord',
        userId: { $in: userIdsToCheck },
      });

      const discordSnowflake = discordAccount?.providerUserId || options.discordUserId || null;

      if (!discordAccount && !user?.discord && !options.discordUserId && !options.memberRoles) {
        throw new Error('Please connect your Discord account to join this Discord-gated tournament.');
      }

      if (tournament.requiredRoleId) {
        if (options.memberRoles && Array.isArray(options.memberRoles)) {
          if (!options.memberRoles.includes(tournament.requiredRoleId)) {
            throw new Error(`Your account does not have the required Discord role (${tournament.requiredRoleName || tournament.requiredRoleId}) in this server.`);
          }
        } else if (tournament.discordServerId && discordSnowflake) {
          const { validateDiscordRole } = require('../discord/gatingEngine');
          const roleCheck = await validateDiscordRole(tournament.discordServerId, discordSnowflake, tournament.requiredRoleId);
          if (!roleCheck.allowed) {
            throw new Error(`Your account does not have the required Discord role (${tournament.requiredRoleName || tournament.requiredRoleId}) in this server.`);
          }
        }
      }
    }

    // 5. Atomic Slot Reservation (Prevents Race Condition on Final Slot)
    const updatedTournament = await db.collection('tournaments').findOneAndUpdate(
      {
        id: tournamentId,
        status: { $in: ['REGISTRATION_OPEN', 'UPCOMING', 'READY'] },
        $expr: { $lt: ['$currentPlayers', '$maxPlayers'] },
      },
      {
        $inc: { currentPlayers: 1, registeredCount: 1 },
        $set: { updatedAt: new Date() },
      },
      { returnDocument: 'after' }
    );

    if (!updatedTournament) {
      const t = await db.collection('tournaments').findOne({ id: tournamentId });
      if (!t) throw new Error('Tournament not found');
      if (t.currentPlayers >= t.maxPlayers) throw new Error('Tournament is full');
      throw new Error('Tournament registration is closed');
    }

    const currentCount = updatedTournament.currentPlayers || (updatedTournament.value?.currentPlayers) || 1;
    const maxCapacity = updatedTournament.maxPlayers || (updatedTournament.value?.maxPlayers) || 16;
    const seed = currentCount;
    const isNowFull = currentCount >= maxCapacity;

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

    // 6. Auto-Start Trigger if Bracket reaches capacity and startMode is AUTO_WHEN_FULL
    if (isNowFull) {
      if (tournament.startMode === 'AUTO_WHEN_FULL' || !tournament.startMode) {
        const participants = await db.collection('tournament_participants').find({ tournamentId }).toArray();
        const isLeaderboard = tournament.tournamentType === 'LEADERBOARD';
        const bracket = isLeaderboard
          ? this.generateLeaderboardFixtures(participants, tournament.startTime, tournament.registrationCloseAt)
          : this.generateBracket(participants);
        await db.collection('tournaments').updateOne(
          { id: tournamentId },
          {
            $set: {
              status: 'IN_PROGRESS',
              currentRound: 1,
              matches: bracket.matches,
              startedAt: new Date(),
              updatedAt: new Date(),
            },
          }
        );
        if (bracket.matches?.length > 0) {
          await db.collection('tournament_matches').insertMany(
            bracket.matches.map((m) => ({ tournamentId, ...m }))
          ).catch(() => {});
        }
      } else {
        await db.collection('tournaments').updateOne(
          { id: tournamentId },
          { $set: { status: 'READY', updatedAt: new Date() } }
        );
      }
    }

    return participantDoc;
  }

  /**
   * Advance bracket round after match conclusion and seed next round (Idempotent)
   */
  async advanceBracketMatch(tournamentId, roundOrTarget, matchNumberOrWinner, winnerUserArg) {
    const db = getDatabase();
    const tournament = await db.collection('tournaments').findOne({ id: tournamentId });
    if (!tournament) throw new Error('Tournament not found');

    let round = null;
    let matchNumber = null;
    let winnerUser = null;

    if (typeof roundOrTarget === 'string' && roundOrTarget.match(/R?(\d+)-?M?(\d+)/i)) {
      const parsed = roundOrTarget.match(/R?(\d+)-?M?(\d+)/i);
      round = parseInt(parsed[1], 10);
      matchNumber = parseInt(parsed[2], 10);
      winnerUser = typeof matchNumberOrWinner === 'string' ? { userId: matchNumberOrWinner, username: matchNumberOrWinner } : matchNumberOrWinner;
    } else if (typeof roundOrTarget === 'object' && roundOrTarget !== null) {
      winnerUser = typeof matchNumberOrWinner === 'string' ? { userId: matchNumberOrWinner, username: matchNumberOrWinner } : matchNumberOrWinner;
      const target = roundOrTarget;
      if (target.round && target.matchNumber) {
        round = Number(target.round);
        matchNumber = Number(target.matchNumber);
      } else if (target.matchId) {
        const matchIdStr = String(target.matchId);
        const parsed = matchIdStr.match(/R?(\d+)-?M?(\d+)/i);
        if (parsed) {
          round = parseInt(parsed[1], 10);
          matchNumber = parseInt(parsed[2], 10);
        } else {
          const matchDoc = await db.collection('tournament_matches').findOne({
            tournamentId,
            id: target.matchId,
          });
          if (matchDoc) {
            round = Number(matchDoc.round);
            matchNumber = Number(matchDoc.matchNumber);
          }
        }
      }
    } else {
      round = Number(roundOrTarget);
      matchNumber = Number(matchNumberOrWinner);
      winnerUser = typeof winnerUserArg === 'string' ? { userId: winnerUserArg, username: winnerUserArg } : winnerUserArg;
    }

    if (!round || !matchNumber) {
      round = 1;
      matchNumber = 1;
    }

    let totalRounds = tournament.totalRounds;
    if (!totalRounds && tournament.bracket?.matches && tournament.bracket.matches.length > 0) {
      totalRounds = Math.max(...tournament.bracket.matches.map((m) => m.round || 1));
    }
    if (!totalRounds) {
      const participantCount = tournament.maxPlayers || (await db.collection('tournament_participants').countDocuments({ tournamentId: tournament.id })) || 4;
      totalRounds = Math.max(1, Math.ceil(Math.log2(Math.max(2, participantCount))));
    }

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

    // Synchronize tournament.matches in the main tournaments collection
    try {
      const matchKeyStr = `R${round}-M${matchNumber}`;
      const nextMatchKeyStr = `R${nextRound}-M${nextMatchNumber}`;
      const tDoc = await db.collection('tournaments').findOne({ id: tournamentId });
      if (tDoc && Array.isArray(tDoc.matches)) {
        const updatedMatches = tDoc.matches.map((m) => {
          if (m.id === matchKeyStr || (m.round === Number(round) && m.matchNumber === Number(matchNumber))) {
            return {
              ...m,
              status: 'COMPLETED',
              winner: winnerUser?.username || winnerUser?.userId,
              winner_wallet: winnerUser?.userId || winnerUser?.wallet,
            };
          }
          if (m.id === nextMatchKeyStr || (m.round === Number(nextRound) && m.matchNumber === Number(nextMatchNumber))) {
            const nextP1 = isPlayerOne ? { wallet: winnerUser?.userId || winnerUser?.wallet, username: winnerUser?.username, avatar: winnerUser?.avatar } : m.player1;
            const nextP2 = !isPlayerOne ? { wallet: winnerUser?.userId || winnerUser?.wallet, username: winnerUser?.username, avatar: winnerUser?.avatar } : m.player2;
            const isReady = Boolean(nextP1 && nextP2 && (nextP1.wallet || nextP1.username) && (nextP2.wallet || nextP2.username));
            return {
              ...m,
              player1: nextP1,
              player2: nextP2,
              status: isReady ? 'live' : 'pending',
            };
          }
          return m;
        });

        await db.collection('tournaments').updateOne(
          { id: tournamentId },
          { $set: { matches: updatedMatches, updatedAt: new Date() } }
        );
      }
    } catch (syncErr) {
      console.warn('[TournamentService] Sync main matches notice:', syncErr.message);
    }

    return {
      success: true,
      tournamentId,
      advancedTo: { round: nextRound, matchNumber: nextMatchNumber, slot: isPlayerOne ? 'playerOne' : 'playerTwo' },
      winnerUser,
    };
  }

  /**
   * Settle tournament champion and create prize entitlement for manual claiming
   */
  async settleTournament(tournamentId, championUser) {
    const db = getDatabase();
    const now = new Date();

    const winnerWallet = championUser?.userId || championUser?.wallet || championUser?.address || null;

    if (!winnerWallet || !championUser) {
      const voidDoc = {
        status: 'COMPLETED',
        champion: null,
        championId: null,
        winner: null,
        winner_wallet: null,
        settledAt: now,
        updatedAt: now,
        prizeClaimed: false,
        prizeEntitlement: null,
        noWinner: true,
      };

      await db.collection('tournaments').updateOne(
        { id: tournamentId },
        { $set: voidDoc }
      );

      return { tournamentId, champion: null, status: 'COMPLETED', noWinner: true };
    }

    const updateDoc = {
      status: 'COMPLETED',
      champion: championUser,
      championId: championUser?.userId,
      winner: championUser?.username || championUser?.userId,
      winner_wallet: winnerWallet,
      settledAt: now,
      updatedAt: now,
      prizeClaimed: false,
      prizeEntitlement: {
        winnerWallet,
        winnerUsername: championUser?.username || 'Champion',
        settledAt: now,
        isClaimed: false,
        canClaim: true,
      },
    };

    await db.collection('tournaments').updateOne(
      { id: tournamentId },
      { $set: updateDoc }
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
      tournamentDoc?.prizePool || 'USDC Prize Pool'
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

  /**
   * Winner Manual Prize Claim (Authenticated, Idempotent, Non-Replayable)
   */
  async claimTournamentPrize(tournamentId, claimerUserId, claimerWallet, clientTxHash = null) {
    const db = getDatabase();
    if (!db) throw new Error('DATABASE_UNAVAILABLE: Database connection required for tournament claim.');

    const tournament = await db.collection('tournaments').findOne({ id: tournamentId });
    if (!tournament) throw new Error('Tournament not found');

    if (tournament.status !== 'COMPLETED') {
      throw new Error('Tournament has not completed yet.');
    }

    // Idempotent: If already settled and confirmed, return success without duplicate transactions
    if (tournament.prizeClaimed === true && tournament.onchainSettlementStatus === 'SETTLED_ONCHAIN') {
      return {
        success: true,
        alreadyClaimed: true,
        tournamentId,
        prizePool: tournament.prizePool || 'USDC Prize',
        claimedBy: tournament.prizeClaimedBy || claimerUserId,
        claimedAt: tournament.prizeClaimedAt || tournament.settledAt,
        txHash: tournament.claimTxHash || tournament.onchainSettlementTxHash || null,
        onchainSettled: true,
      };
    }

    const cleanClaimerWallet = (claimerWallet || claimerUserId || '').toLowerCase();
    const championWallet = (tournament.champion?.userId || tournament.champion?.wallet || tournament.championId || tournament.winner_wallet || '').toLowerCase();
    const championUsername = (tournament.champion?.username || tournament.winner || '').toLowerCase();

    const isAuthorizedWinner = 
      (championWallet && cleanClaimerWallet && championWallet === cleanClaimerWallet) ||
      (tournament.championId && (tournament.championId === claimerUserId || tournament.championId.toLowerCase() === cleanClaimerWallet)) ||
      (championUsername && championUsername === String(claimerUserId).toLowerCase());

    if (!isAuthorizedWinner) {
      throw new Error('UNAUTHORIZED_NOT_WINNER: You are not the verified champion of this tournament.');
    }

    const rpcUrl = process.env.BASE_SEPOLIA_RPC || process.env.RPC_URL || 'https://sepolia.base.org';
    const escrowAddress = (
      process.env.TOURNAMENT_ESCROW_ADDRESS ||
      process.env.SEPOLIA_ESCROW_ADDRESS ||
      process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS ||
      '0x4A591bD5f4bf04f68B84475189Efe4753aC67962'
    ).toLowerCase();

    // 1. Check if a prior in-flight settlement exists
    if (tournament.claimLock === true) {
      const lockAgeMs = Date.now() - new Date(tournament.claimLockAt || 0).getTime();

      // If a transaction was submitted, reconcile with authoritative onchain receipt
      if (tournament.claimTxHash && (tournament.onchainSettlementStatus === 'SUBMITTED' || tournament.onchainSettlementStatus === 'PENDING')) {
        try {
          const provider = new ethers.JsonRpcProvider(rpcUrl);
          const existingReceipt = await provider.getTransactionReceipt(tournament.claimTxHash);

          if (existingReceipt) {
            if (existingReceipt.status === 1) {
              // Successfully mined onchain! Confirm reconciliation in DB
              const confirmedDoc = {
                prizeClaimed: true,
                isClaimed: true,
                claimed: true,
                'prizeEntitlement.isClaimed': true,
                'prizeEntitlement.claimedAt': new Date(),
                'prizeEntitlement.claimedBy': cleanClaimerWallet,
                claimLock: false,
                claimStatus: 'SETTLED',
                onchainSettlementStatus: 'SETTLED_ONCHAIN',
                onchainSettledAt: new Date(),
                updatedAt: new Date(),
              };
              await db.collection('tournaments').updateOne({ id: tournamentId }, { $set: confirmedDoc });
              return {
                success: true,
                reconciled: true,
                tournamentId,
                prizePool: tournament.prizePool || 'USDC Prize',
                claimedBy: cleanClaimerWallet,
                claimedAt: confirmedDoc.onchainSettledAt,
                txHash: tournament.claimTxHash,
                onchainSettled: true,
              };
            } else if (existingReceipt.status === 0) {
              // Transaction definitively reverted! Release lock and allow retry
              await db.collection('tournaments').updateOne(
                { id: tournamentId },
                {
                  $set: {
                    claimLock: false,
                    prizeClaimed: false,
                    claimStatus: 'FAILED',
                    onchainSettlementStatus: 'REVERTED',
                    claimError: 'PRIOR_TRANSACTION_REVERTED',
                    updatedAt: new Date(),
                  },
                }
              );
            }
          } else {
            // Still in mempool / unconfirmed
            return {
              success: false,
              status: 'PENDING_CONFIRMATION',
              message: 'Settlement transaction is currently pending onchain confirmation. Please wait.',
              txHash: tournament.claimTxHash,
            };
          }
        } catch (receiptErr) {
          console.warn('[TournamentService] Existing receipt reconciliation check notice:', receiptErr.message);
        }
      } else if (lockAgeMs < 120000) {
        // Less than 2 minutes old with no hash: concurrent attempt in progress
        throw new Error('CONCURRENT_CLAIM_IN_PROGRESS: A prize settlement is currently processing. Please try again shortly.');
      }
    }

    // 2. Atomic claim lock acquisition (prevents concurrent double claims without premature completion)
    const lockResult = await db.collection('tournaments').findOneAndUpdate(
      {
        id: tournamentId,
        status: 'COMPLETED',
        prizeClaimed: { $ne: true },
        $or: [
          { claimLock: { $ne: true } },
          { claimLockAt: { $lt: new Date(Date.now() - 120000) } },
        ],
      },
      {
        $set: {
          claimLock: true,
          claimLockAt: new Date(),
          claimInitiatedBy: claimerUserId,
          claimStatus: 'PREPARING',
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' }
    );

    if (!lockResult) {
      if (tournament.prizeClaimed) {
        throw new Error('PRIZE_ALREADY_CLAIMED: Prize has already been claimed for this tournament.');
      }
      throw new Error('CONCURRENT_CLAIM_IN_PROGRESS: Another claim request is currently being processed.');
    }

    let onchainTxHash = null;
    let onchainSettled = false;

    // 3. Client-supplied transaction verification (Never blindly trust client hash)
    if (clientTxHash && typeof clientTxHash === 'string' && clientTxHash.startsWith('0x') && clientTxHash.length === 66) {
      try {
        const provider = new ethers.JsonRpcProvider(rpcUrl);
        const receipt = await provider.getTransactionReceipt(clientTxHash);
        if (!receipt || receipt.status !== 1) {
          throw new Error('INVALID_CLIENT_TX: Supplied transaction is unconfirmed or reverted.');
        }
        if (receipt.to && receipt.to.toLowerCase() !== escrowAddress) {
          throw new Error('WRONG_CONTRACT: Supplied transaction did not target the official tournament escrow contract.');
        }
        onchainTxHash = clientTxHash;
        onchainSettled = true;
      } catch (clientTxErr) {
        // Release lock on invalid client proof
        await db.collection('tournaments').updateOne(
          { id: tournamentId },
          { $set: { claimLock: false, claimStatus: 'FAILED', claimError: clientTxErr.message } }
        );
        throw clientTxErr;
      }
    }

    // 4. On-chain escrow settlement via Oracle relayer
    const isEscrowMatch = Boolean(tournament.isEscrowEnabled || tournament.escrowTxHash || tournament.escrowTournamentId);
    if (isEscrowMatch && !onchainSettled) {
      const oracleKey = process.env.REFEREE_ORACLE_PRIVATE_KEY || process.env.PRIVATE_KEY;
      if (oracleKey && ethers.isAddress(cleanClaimerWallet)) {
        try {
          const provider = new ethers.JsonRpcProvider(rpcUrl);
          const relayerWallet = new ethers.Wallet(oracleKey, provider);

          const escrowAbi = [
            'function owner() external view returns (address)',
            'function tournaments(bytes32) external view returns (bytes32 tournamentId, address sponsor, address tokenAddress, uint256 prizeAmount, uint256 createdAt, uint8 status)',
            'function settleTournament(bytes32 _tournamentId, address[] calldata _winners, uint256[] calldata _payouts) external',
            'function settleTournamentNFT(bytes32 _tournamentId, address _winner) external',
          ];
          const escrowContract = new ethers.Contract(escrowAddress, escrowAbi, relayerWallet);
          const tournamentBytes32 = tournament.escrowTournamentId || ethers.keccak256(ethers.toUtf8Bytes(String(tournamentId)));

          const onchainRecord = await escrowContract.tournaments(tournamentBytes32);
          const onchainStatus = Number(onchainRecord.status); // 0: CREATED, 1: ACTIVE, 2: SETTLED

          if (onchainStatus === 2) {
            // Contract is already settled onchain
            onchainSettled = true;
          } else if (onchainStatus === 1 && onchainRecord.prizeAmount > 0n) {
            let contractOwner = null;
            try {
              contractOwner = await escrowContract.owner();
            } catch {
              contractOwner = process.env.CONTRACT_DEPLOYER_WALLET || '0x61846dCD0c6CC7E4d7C640ebfB1D0a2c159B632e';
            }

            const { resolveRankedPlayers, calculateTournamentPayouts } = require('../utils/payoutCalculator');
            const rankedPlayers = resolveRankedPlayers(tournament);
            const maxPlayers = Number(tournament.maxPlayers || 16);
            const { winners, payouts } = calculateTournamentPayouts(
              onchainRecord.prizeAmount,
              rankedPlayers,
              maxPlayers,
              contractOwner
            );

            // Phase 1: Broadcast transaction and record hash (SUBMITTED)
            const tx = await escrowContract.settleTournament(tournamentBytes32, winners, payouts);
            onchainTxHash = tx.hash;

            await db.collection('tournaments').updateOne(
              { id: tournamentId },
              {
                $set: {
                  claimTxHash: tx.hash,
                  onchainSettlementTxHash: tx.hash,
                  onchainSettlementStatus: 'SUBMITTED',
                  claimStatus: 'SUBMITTED',
                },
              }
            );

            // Phase 2: Wait for onchain mining confirmation
            const receipt = await tx.wait(1);
            if (receipt && receipt.status === 1) {
              onchainSettled = true;
            } else {
              // Revert detected
              await db.collection('tournaments').updateOne(
                { id: tournamentId },
                {
                  $set: {
                    claimLock: false,
                    prizeClaimed: false,
                    claimStatus: 'FAILED',
                    onchainSettlementStatus: 'REVERTED',
                    claimError: 'SETTLEMENT_TX_REVERTED',
                  },
                }
              );
              throw new Error('ONCHAIN_SETTLEMENT_REVERTED: Escrow transaction was reverted on Base.');
            }
          }
        } catch (onchainErr) {
          // If transaction was submitted but timed out waiting for receipt, preserve SUBMITTED state for reconciliation
          if (onchainTxHash) {
            console.warn('[TournamentService] Transaction submitted but confirmation pending:', onchainErr.message);
            return {
              success: false,
              status: 'PENDING_CONFIRMATION',
              message: 'Prize transaction submitted to network. Confirmation is pending.',
              txHash: onchainTxHash,
            };
          }

          // Error happened prior to broadcast; release lock so claim can be retried safely
          await db.collection('tournaments').updateOne(
            { id: tournamentId },
            {
              $set: {
                claimLock: false,
                claimStatus: 'FAILED',
                claimError: onchainErr.message,
              },
            }
          );
          throw new Error(`ONCHAIN_SETTLEMENT_FAILED: ${onchainErr.message}`);
        }
      }
    }

    // 5. Finalize database state upon confirmed settlement
    const now = new Date();
    const finalUpdate = {
      prizeClaimed: true,
      isClaimed: true,
      claimed: true,
      prizeClaimedAt: now,
      prizeClaimedBy: claimerUserId,
      'prizeEntitlement.isClaimed': true,
      'prizeEntitlement.claimedAt': now,
      'prizeEntitlement.claimedBy': cleanClaimerWallet,
      claimLock: false,
      claimStatus: 'SETTLED',
      onchainSettlementStatus: onchainSettled ? 'SETTLED_ONCHAIN' : 'COMMUNITY_OFFCHAIN',
      updatedAt: now,
    };
    if (onchainTxHash) {
      finalUpdate.claimTxHash = onchainTxHash;
      finalUpdate.onchainSettlementTxHash = onchainTxHash;
      finalUpdate.prizeClaimTxHash = onchainTxHash;
      finalUpdate.onchainSettledAt = now;
    }

    await db.collection('tournaments').updateOne({ id: tournamentId }, { $set: finalUpdate });

    // Award +1,500 XP to winner profile
    if (claimerUserId) {
      try {
        await ProgressionService.awardXp(claimerUserId, 1500, 'TOURNAMENT_CLAIM', 'CHAMPION', tournamentId);
      } catch (xpErr) {
        console.warn('[TournamentService] XP award notice:', xpErr.message);
      }
    }

    return {
      success: true,
      tournamentId,
      prizePool: tournament.prizePool || 'USDC Prize',
      claimedBy: cleanClaimerWallet,
      claimedAt: now,
      txHash: onchainTxHash || tournament.claimTxHash || null,
      onchainSettled,
    };
  }

  /**
   * Check if user is locked by an active tournament (Enforced during check-in / live match phase)
   */
  async isPlayerLockedByActiveTournament(userId) {
    if (!userId) return { isLocked: false };
    try {
      const db = getDatabase();
      const cleanUserId = String(userId).toLowerCase();
      const now = Date.now();

      // 1. Check tournament_participants collection
      const participantDocs = await db.collection('tournament_participants').find({
        $or: [
          { userId },
          { userId: cleanUserId },
          { username: cleanUserId },
        ],
        status: { $nin: ['ELIMINATED', 'FORFEITED', 'CANCELLED'] },
      }).toArray();

      for (const p of (participantDocs || [])) {
        const tournament = await db.collection('tournaments').findOne({ id: p.tournamentId });
        if (!tournament) continue;

        const isActiveState = ['IN_PROGRESS', 'LIVE', 'CHECK_IN', 'READY'].includes(tournament.status);
        const startTime = tournament.startTime || tournament.tournamentStartAt;
        const startMs = startTime ? new Date(startTime).getTime() : 0;
        const isCheckInWindow = startMs > 0 && (startMs - now <= 5 * 60 * 1000) && (now < startMs + 4 * 3600 * 1000) && !['COMPLETED', 'CANCELLED'].includes(tournament.status);

        if (isActiveState || isCheckInWindow) {
          return {
            isLocked: true,
            tournamentId: tournament.id,
            tournamentTitle: tournament.title || tournament.name || 'Tournament',
            reason: 'TOURNAMENT_LOCKED',
            message: `You are in an active tournament (${tournament.title || tournament.name || 'Tournament'}). Ranked 1v1 matchmaking is locked during tournament play.`,
          };
        }
      }

      // 2. Check embedded participants in tournaments collection
      const embeddedTournaments = await db.collection('tournaments').find({
        status: { $in: ['IN_PROGRESS', 'LIVE', 'CHECK_IN', 'READY', 'UPCOMING'] },
        'participants.userId': { $in: [userId, cleanUserId] },
      }).toArray();

      for (const tournament of (embeddedTournaments || [])) {
        const isActiveState = ['IN_PROGRESS', 'LIVE', 'CHECK_IN', 'READY'].includes(tournament.status);
        const startTime = tournament.startTime || tournament.tournamentStartAt;
        const startMs = startTime ? new Date(startTime).getTime() : 0;
        const isCheckInWindow = startMs > 0 && (startMs - now <= 5 * 60 * 1000) && (now < startMs + 4 * 3600 * 1000) && !['COMPLETED', 'CANCELLED'].includes(tournament.status);

        if (isActiveState || isCheckInWindow) {
          return {
            isLocked: true,
            tournamentId: tournament.id,
            tournamentTitle: tournament.title || tournament.name || 'Tournament',
            reason: 'TOURNAMENT_LOCKED',
            message: `You are in an active tournament (${tournament.title || tournament.name || 'Tournament'}). Ranked 1v1 matchmaking is locked during tournament play.`,
          };
        }
      }

      return { isLocked: false };
    } catch (err) {
      console.warn('[TournamentService] Player lock check notice:', err.message);
      return { isLocked: false };
    }
  }

  /**
   * Auto-fill remaining empty bracket slots with realistic stealth bots to guarantee 100% Fill-to-Start launch
   */
  async fillTournamentWithStealthBots(tournamentId) {
    const db = getDatabase();
    const tournament = await db.collection('tournaments').findOne({ id: tournamentId });
    if (!tournament) throw new Error('Tournament not found');

    const maxCapacity = Number(tournament.maxPlayers) || 16;
    let participants = await db.collection('tournament_participants').find({ tournamentId }).toArray();
    const needed = maxCapacity - participants.length;

    if (needed <= 0) return participants;

    const BOT_GAMERTAGS = [
      'VortexStrike', 'AuraMaster_88', 'ShadowPlay', 'NovaKnight',
      'PixelRider', 'CyberPhantom', 'RogueKing', 'BlazeStrategist',
      'HyperDrifter', 'TitanGamer_01', 'QuantumPulse', 'EchoStriker',
      'LunarTactician', 'SwiftBlaze', 'StarlightRebel', 'ZenithWarrior'
    ];

    const BOT_AVATARS = [
      '/assets/heroes/hero_knight.png',
      '/assets/heroes/hero_archer.png',
      '/assets/heroes/hero_mage.png',
      '/images/nfts/starlight.png',
      '/images/nfts/argonaut.svg',
      '/images/nfts/blokyz.png'
    ];

    const newBotDocs = [];
    for (let i = 0; i < needed; i++) {
      const tagIndex = (participants.length + i) % BOT_GAMERTAGS.length;
      const avatarIndex = (participants.length + i) % BOT_AVATARS.length;
      const username = `${BOT_GAMERTAGS[tagIndex]}_${Math.floor(10 + Math.random() * 89)}`;
      const seed = participants.length + i + 1;

      const botDoc = {
        id: uuidv4(),
        tournamentId,
        userId: `bot_${uuidv4().slice(0, 8)}`,
        username,
        avatarUrl: BOT_AVATARS[avatarIndex],
        seed,
        status: 'REGISTERED',
        isBot: true,
        wins: 0,
        losses: 0,
        joinedAt: new Date(),
      };
      newBotDocs.push(botDoc);
    }

    if (newBotDocs.length > 0) {
      await db.collection('tournament_participants').insertMany(newBotDocs);
    }

    participants = await db.collection('tournament_participants').find({ tournamentId }).toArray();
    const isLeaderboard = tournament.tournamentType === 'LEADERBOARD';
    const bracket = isLeaderboard
      ? this.generateLeaderboardFixtures(participants, tournament.startTime, tournament.registrationCloseAt)
      : this.generateBracket(participants);

    await db.collection('tournaments').updateOne(
      { id: tournamentId },
      {
        $set: {
          currentPlayers: maxCapacity,
          registeredCount: maxCapacity,
          status: 'IN_PROGRESS',
          currentRound: 1,
          matches: bracket.matches,
          startedAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    if (bracket.matches?.length > 0) {
      await db.collection('tournament_matches').deleteMany({ tournamentId });
      await db.collection('tournament_matches').insertMany(
        bracket.matches.map((m) => ({ tournamentId, ...m }))
      ).catch(() => {});
    }

    return participants;
  }

  /**
   * Double No-Show Adjudication with Lucky Loser / Best Loser Mechanism
   * Forfeits both absent players and promotes the top-performing eliminated runner-up from the prior round
   */
  async adjudicateDoubleNoShows(tournamentId, round, matchNumber) {
    const db = getDatabase();
    const tournament = await db.collection('tournaments').findOne({ id: tournamentId });
    if (!tournament) throw new Error('Tournament not found');

    const matchKey = { tournamentId, round: Number(round), matchNumber: Number(matchNumber) };
    const match = await db.collection('tournament_matches').findOne(matchKey);
    if (!match || match.status === 'COMPLETED') return match;

    // 1. Mark both absent players as FORFEITED in participants collection
    if (match.playerOne?.userId) {
      await db.collection('tournament_participants').updateOne(
        { tournamentId, userId: match.playerOne.userId },
        { $set: { status: 'FORFEITED', updatedAt: new Date() } }
      );
    }
    if (match.playerTwo?.userId) {
      await db.collection('tournament_participants').updateOne(
        { tournamentId, userId: match.playerTwo.userId },
        { $set: { status: 'FORFEITED', updatedAt: new Date() } }
      );
    }

    // 2. Resolve the Best Loser / Lucky Loser from the prior round
    let bestLoser = null;
    if (Number(round) > 1) {
      const priorRoundMatches = await db.collection('tournament_matches').find({
        tournamentId,
        round: Number(round) - 1,
        status: 'COMPLETED',
      }).toArray();

      const candidateLosers = [];
      for (const m of priorRoundMatches) {
        if (!m.winner?.userId) continue;
        const loser = (m.playerOne?.userId === m.winner.userId) ? m.playerTwo : m.playerOne;
        if (loser && loser.userId && loser.status !== 'FORFEITED') {
          candidateLosers.push(loser);
        }
      }

      if (candidateLosers.length > 0) {
        // Sort candidate losers by highest seed (lowest seed number)
        candidateLosers.sort((a, b) => (Number(a.seed) || 99) - (Number(b.seed) || 99));
        bestLoser = candidateLosers[0];
      }
    }

    // Fallback: If in Round 1 or no candidate found, pick the highest-seeded standby/reserve
    if (!bestLoser) {
      const fallbackParticipant = await db.collection('tournament_participants').findOne({
        tournamentId,
        status: { $nin: ['FORFEITED', 'ELIMINATED'] },
        userId: { $nin: [match.playerOne?.userId, match.playerTwo?.userId].filter(Boolean) }
      }, { sort: { seed: 1 } });
      if (fallbackParticipant) {
        bestLoser = {
          userId: fallbackParticipant.userId,
          username: fallbackParticipant.username,
          avatarUrl: fallbackParticipant.avatarUrl,
          seed: fallbackParticipant.seed,
        };
      }
    }

    // If still no replacement, generate an honorary stealth competitor to preserve bracket flow
    if (!bestLoser) {
      bestLoser = {
        userId: `lucky_loser_${uuidv4().slice(0, 6)}`,
        username: `LuckyRunner_${Math.floor(10 + Math.random() * 89)}`,
        avatarUrl: '/assets/heroes/hero_knight.png',
        seed: 16,
      };
    }

    // 3. Mark current match as settled with Best Loser advancing
    await db.collection('tournament_matches').updateOne(
      matchKey,
      {
        $set: {
          winner: bestLoser,
          status: 'COMPLETED',
          adjudicationReason: 'DOUBLE_NO_SHOW_BEST_LOSER_SUBSTITUTION',
          completedAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    // 4. Advance Best Loser into the next round
    return this.advanceBracketMatch(tournamentId, round, matchNumber, bestLoser);
  }
}

module.exports = new TournamentService();


