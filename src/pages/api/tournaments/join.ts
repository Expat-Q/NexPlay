import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Force No-Cache
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  try {
    const { tournamentId, id, userWallet, userId, username, avatar, avatarUrl } = req.body;

    const targetId = String(tournamentId || id || '').trim();
    const targetWallet = String(userWallet || userId || '').trim().toLowerCase();
    const targetUsername = username || (targetWallet ? `Player_${targetWallet.slice(2, 6)}` : 'Challenger');
    const targetAvatar = avatar || avatarUrl || 'https://api.dicebear.com/7.x/bottts/svg?seed=' + targetWallet;

    if (!targetId || !targetWallet) {
      return res.status(400).json({ error: 'Missing required fields: tournamentId and userWallet' });
    }

    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
    const tournamentsCollection = db.collection('tournaments');

    let query: any = {
      $or: [
        { id: targetId },
        { slug: targetId },
      ]
    };
    if (ObjectId.isValid(targetId)) {
      query.$or.push({ _id: new ObjectId(targetId) });
    }

    // 1. Fetch Tournament
    const tournament = await tournamentsCollection.findOne(query);

    if (!tournament) {
      return res.status(404).json({ error: 'Tournament not found' });
    }

    // 1.5. Status and Capacity Checks
    if (tournament.status && ['COMPLETED', 'CANCELLED'].includes(tournament.status)) {
      return res.status(400).json({ error: 'Registration is closed: tournament has ended.' });
    }

    const initialParticipants = tournament.participants || [];
    const limitPlayers = Number(tournament.maxPlayers) || 8;
    const isLeaderboardMode = tournament.tournamentType === 'LEADERBOARD';

    if (!isLeaderboardMode && initialParticipants.length >= limitPlayers) {
      return res.status(400).json({ error: 'Tournament is already full (maximum capacity reached).' });
    }

    // 2. Check if already joined
    const alreadyJoined = initialParticipants.some(
      (p: any) => p.wallet?.toLowerCase() === targetWallet || p.userId?.toLowerCase() === targetWallet
    );
    if (alreadyJoined) {
      return res.status(200).json({
        success: true,
        alreadyJoined: true,
        message: 'Already registered in this tournament!',
        tournament
      });
    }

    // 2.5. NFT Gating Verification
    if (tournament.isNftGated && tournament.contractAddress) {
      const { verifyNftHolding } = await import('@/lib/nftGating');
      const ownsNft = await verifyNftHolding(targetWallet, tournament.contractAddress);
      if (!ownsNft) {
        return res.status(403).json({
          error: `NFT Gating Failed: You must own at least 1 NFT from collection (${tournament.contractAddress}) to enter and participate in this tournament.`
        });
      }
    }

    // 2.6. Discord Gating Verification
    if (tournament.isDiscordGated && tournament.discordServerId) {
      let hasDiscord = Boolean(
        req.body.discord ||
        req.body.discordUsername ||
        req.body.discordHandle ||
        req.body.privyUser?.discord?.username ||
        req.body.privyUser?.discord ||
        (Array.isArray(req.body.privyUser?.linkedAccounts) &&
          req.body.privyUser.linkedAccounts.some((a: any) => a.type === 'discord_oauth' || a.type === 'discord'))
      );

      if (!hasDiscord) {
        const userDoc = await db.collection('users').findOne({
          $or: [
            { id: targetWallet },
            { id: userId },
            { wallet: targetWallet },
            { wallet: { $regex: new RegExp(`^${targetWallet}$`, 'i') } }
          ]
        });

        if (userDoc?.discord || (Array.isArray(userDoc?.socialAccounts) && userDoc.socialAccounts.some((s: any) => s.provider === 'discord'))) {
          hasDiscord = true;
        }

        if (!hasDiscord) {
          const userIdsToCheck = [targetWallet, userId, userDoc?.id].filter(Boolean);
          const socialDoc = await db.collection('social_accounts').findOne({
            provider: 'discord',
            userId: { $in: userIdsToCheck }
          });
          if (socialDoc) {
            hasDiscord = true;
          }
        }

        if (!hasDiscord) {
          const userIdsToCheck = [targetWallet, userId, userDoc?.id].filter(Boolean);
          const profileDoc = await db.collection('profiles').findOne({
            userId: { $in: userIdsToCheck }
          });
          if (profileDoc?.discord) {
            hasDiscord = true;
          }
        }
      }

      if (!hasDiscord) {
        return res.status(403).json({
          error: "Please connect your Discord account in your profile to join this Discord-gated tournament"
        });
      }
    }

    // 3. Prepare Participant
    const newParticipant = {
      wallet: targetWallet,
      userId: targetWallet,
      username: targetUsername,
      avatar: targetAvatar,
      joinedAt: new Date().toISOString(),
      seed: ((tournament.participants || []).length) + 1,
      socialsVerified: true,
    };

    const currentParticipants = tournament.participants || [];
    const allParticipants = [...currentParticipants, newParticipant];
    const newRegisteredCount = allParticipants.length;
    const maxPlayers = Number(tournament.maxPlayers) || 8;
    const isLeaderboard = tournament.tournamentType === 'LEADERBOARD';
    const isNowFull = !isLeaderboard && newRegisteredCount >= maxPlayers;

    let updateFields: any = {
      participants: allParticipants,
      currentPlayers: newRegisteredCount,
      registeredCount: newRegisteredCount,
      updatedAt: new Date().toISOString(),
    };

    // If bracket tournament is now 100% filled, immediately generate bracket with 100% real players (0 BYEs)
    if (isNowFull) {
      const shuffled = [...allParticipants].sort(() => Math.random() - 0.5);
      const N = maxPlayers;
      const totalRounds = Math.ceil(Math.log2(N));
      const matches = [];

      const generateMatchId = (r: number, m: number) => `R${r}-M${m}`;

      // Round 1: N/2 matches with strictly real players
      const round1Count = N / 2;
      for (let i = 0; i < round1Count; i++) {
        matches.push({
          id: generateMatchId(1, i + 1),
          round: 1,
          player1: shuffled[i * 2],
          player2: shuffled[i * 2 + 1],
          winner_wallet: null,
          status: 'PENDING',
          nextMatchId: generateMatchId(2, Math.floor(i / 2) + 1),
        });
      }

      // Subsequent Rounds
      let currentRoundMatchCount = round1Count / 2;
      for (let r = 2; r <= totalRounds; r++) {
        for (let i = 0; i < currentRoundMatchCount; i++) {
          matches.push({
            id: generateMatchId(r, i + 1),
            round: r,
            player1: { placeholder: true },
            player2: { placeholder: true },
            winner_wallet: null,
            status: 'SCHEDULED',
            ...(r < totalRounds ? { nextMatchId: generateMatchId(r + 1, Math.floor(i / 2) + 1) } : {}),
          });
        }
        currentRoundMatchCount = currentRoundMatchCount / 2;
      }

      updateFields.status = 'LIVE';
      updateFields.matches = matches;
      updateFields.startedAt = new Date().toISOString();
      updateFields.startTime = new Date().toISOString();
    }

    // 4. Update tournament in database
    await tournamentsCollection.updateOne(
      { _id: tournament._id },
      { $set: updateFields }
    );

    // 5. Fetch updated tournament
    const updatedTournament = await tournamentsCollection.findOne({ _id: tournament._id });

    return res.status(200).json({
      success: true,
      message: isNowFull
        ? 'Tournament is now 100% full! Bracket generated and competition is LIVE!'
        : 'Successfully registered for tournament!',
      tournament: {
        ...updatedTournament,
        id: updatedTournament?.id || updatedTournament?._id.toString(),
      }
    });

  } catch (error: any) {
    console.error('Error joining tournament:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
}
