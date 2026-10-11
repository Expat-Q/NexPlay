import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { isAuthorizedWallet } from '@/lib/serverAuth';
import { findTournamentMatchIndex, resolveMatchRound } from '@/lib/tournamentUtils';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Force no-cache
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  try {
    const { tournamentId, matchId, userWallet, autoForfeitCheck } = req.body;

    if (!tournamentId || !matchId || !userWallet) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    if (!isAuthorizedWallet(req, userWallet)) {
      return res.status(401).json({ error: 'Unauthorized: Cryptographic session verification failed for this wallet' });
    }

    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');
    const tournamentsCollection = db.collection('tournaments');

    let query: any = {
      $or: [
        { id: String(tournamentId) },
        { slug: String(tournamentId) },
      ]
    };
    if (ObjectId.isValid(String(tournamentId))) {
      query.$or.push({ _id: new ObjectId(String(tournamentId)) });
    }

    const tournament = await tournamentsCollection.findOne(query);
    if (!tournament) {
      return res.status(404).json({ error: 'Tournament not found' });
    }

    const matches = Array.isArray(tournament.matches) ? tournament.matches : [];
    const matchIndex = findTournamentMatchIndex(matches, matchId);

    if (matchIndex === -1) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const match = matches[matchIndex];
    const cleanWallet = String(userWallet).toLowerCase();

    const participants = Array.isArray(tournament.participants) ? tournament.participants : [];
    const userParticipant = participants.find((p: any) => 
      p.wallet?.toLowerCase() === cleanWallet ||
      p.userId?.toLowerCase() === cleanWallet ||
      p.username?.toLowerCase() === cleanWallet ||
      p.address?.toLowerCase() === cleanWallet
    );
    const userUsername = userParticipant?.username?.toLowerCase() || '';

    const isPlayer1 = 
      match.player1?.wallet?.toLowerCase() === cleanWallet ||
      match.player1?.userId?.toLowerCase() === cleanWallet ||
      match.player1?.address?.toLowerCase() === cleanWallet ||
      (userUsername && match.player1?.username?.toLowerCase() === userUsername) ||
      match.player1?.username?.toLowerCase() === cleanWallet;

    const isPlayer2 = 
      match.player2?.wallet?.toLowerCase() === cleanWallet ||
      match.player2?.userId?.toLowerCase() === cleanWallet ||
      match.player2?.address?.toLowerCase() === cleanWallet ||
      (userUsername && match.player2?.username?.toLowerCase() === userUsername) ||
      match.player2?.username?.toLowerCase() === cleanWallet;

    if (!isPlayer1 && !isPlayer2) {
      return res.status(403).json({ error: 'You are not a participant in this match' });
    }

    // 1. Check Tournament Start Time Gate
    const now = new Date();
    const nowMs = now.getTime();
    const tourneyStartStr = tournament.startedAt || tournament.startTime || tournament.tournamentStartAt || tournament.startDate;
    const tourneyStartMs = tourneyStartStr ? new Date(tourneyStartStr).getTime() : 0;

    if (tourneyStartMs > 0 && nowMs < tourneyStartMs) {
      return res.status(400).json({
        error: `CHECK_IN_NOT_OPEN: Check-in opens when the tournament starts (${new Date(tourneyStartMs).toUTCString()}).`
      });
    }

    if (tournament.status === 'COMPLETED' || tournament.status === 'CANCELLED') {
      return res.status(400).json({
        error: `Tournament has already concluded or been cancelled.`
      });
    }

    if (match.status === 'COMPLETED' || match.doubleForfeited) {
      return res.status(400).json({
        error: `This match has already completed or been forfeited.`
      });
    }

    // Continuous NFT Holding Verification Throughout Tournament
    if (tournament.isNftGated && tournament.contractAddress) {
      const { verifyNftHolding } = await import('@/lib/nftGating');
      const holdsNft = await verifyNftHolding(cleanWallet, tournament.contractAddress);
      if (!holdsNft) {
        return res.status(403).json({
          error: `NFT Holding Required: You must hold at least 1 NFT from (${tournament.contractAddress}) throughout the tournament to check in and compete.`
        });
      }
    }

    // 2. Record Check-In
    const opponent = isPlayer1 ? match.player2 : match.player1;
    const isOpponentBot = Boolean(opponent?.isBot || opponent?.wallet?.startsWith('0xBot_') || opponent?.userId?.startsWith('bot_'));
    const updateFields: any = {};

    if (isPlayer1) {
      updateFields[`matches.${matchIndex}.player1CheckedIn`] = true;
      updateFields[`matches.${matchIndex}.player1CheckInTime`] = now.toISOString();
      if (isOpponentBot) {
        updateFields[`matches.${matchIndex}.player2CheckedIn`] = true;
        updateFields[`matches.${matchIndex}.player2CheckInTime`] = now.toISOString();
        updateFields[`matches.${matchIndex}.status`] = 'live';
      }
    } else {
      updateFields[`matches.${matchIndex}.player2CheckedIn`] = true;
      updateFields[`matches.${matchIndex}.player2CheckInTime`] = now.toISOString();
      if (isOpponentBot) {
        updateFields[`matches.${matchIndex}.player1CheckedIn`] = true;
        updateFields[`matches.${matchIndex}.player1CheckInTime`] = now.toISOString();
        updateFields[`matches.${matchIndex}.status`] = 'live';
      }
    }

    const otherCheckedIn = isPlayer1 ? (match.player2CheckedIn || isOpponentBot) : (match.player1CheckedIn || isOpponentBot);
    if (otherCheckedIn) {
      updateFields[`matches.${matchIndex}.status`] = 'live';
    }

    await tournamentsCollection.updateOne({ _id: tournament._id }, { $set: updateFields });

    // 3. Auto-Forfeit Check (Strict 5-Minute Window AFTER opponent had checked in)
    const otherCheckInTimeStr = isPlayer1 ? match.player2CheckInTime : match.player1CheckInTime;
    const otherCheckInTimeMs = otherCheckInTimeStr ? new Date(otherCheckInTimeStr).getTime() : 0;
    const fiveMinutesMs = 5 * 60 * 1000;
    
    // An auto-forfeit can ONLY be claimed if:
    // 1) The opponent checked in more than 5 minutes ago and you never showed up (not the case here), OR
    // 2) explicit autoForfeitCheck flag passed AND at least 5 minutes elapsed since round start time
    const roundNumber = Number(match.round || 1);
    const roundStartMs = tourneyStartMs + (roundNumber - 1) * 15 * 60 * 1000;
    const elapsedSinceRoundStart = nowMs - roundStartMs;
    const shouldAutoForfeit = Boolean(autoForfeitCheck && elapsedSinceRoundStart >= fiveMinutesMs && !otherCheckedIn && match.status !== 'COMPLETED' && !isOpponentBot);

    if (shouldAutoForfeit) {
      const winnerObj = isPlayer1 ? match.player1 : match.player2;
      const winnerWallet = winnerObj?.wallet || userWallet;
      const winnerUsername = winnerObj?.username || 'Challenger';

      // Forfeit opponent & complete match
      const forfeitUpdate: any = {
        [`matches.${matchIndex}.winner_wallet`]: winnerWallet,
        [`matches.${matchIndex}.winner`]: winnerUsername,
        [`matches.${matchIndex}.status`]: 'COMPLETED',
        [`matches.${matchIndex}.forfeited`]: true,
        [`matches.${matchIndex}.forfeitedPlayer`]: opponent?.username || 'Opponent (No-Show)'
      };

      await tournamentsCollection.updateOne({ _id: tournament._id }, { $set: forfeitUpdate });

      // Advance winner to next round
      const maxPlayers = Number(tournament.maxPlayers || 16);
      const totalRounds = Math.max(1, Math.ceil(Math.log2(maxPlayers)));
      const currentRound = resolveMatchRound(match);
      const nextRound = currentRound + 1;
      const matchNum = Number(match.matchNumber) || parseInt(String(match.id).match(/M(\d+)/i)?.[1] || '1', 10);
      const nextMatchNum = Math.ceil(matchNum / 2);
      const nextMatchId = `R${nextRound}-M${nextMatchNum}`;
      const isNextPlayer1 = (matchNum % 2 !== 0);

      const nextMatchIndex = findTournamentMatchIndex(matches, nextMatchId);
      if (nextMatchIndex !== -1) {
        const slotField = isNextPlayer1 ? `matches.${nextMatchIndex}.player1` : `matches.${nextMatchIndex}.player2`;
        const otherSlot = isNextPlayer1 ? matches[nextMatchIndex]?.player2 : matches[nextMatchIndex]?.player1;
        const isBothFilled = Boolean(otherSlot && (otherSlot.wallet || otherSlot.username) && !otherSlot.isBye);

        const nextUpdate: any = {
          [slotField]: {
            wallet: winnerObj?.wallet,
            username: winnerObj?.username,
            avatar: winnerObj?.avatar,
            score: 0
          }
        };
        if (isBothFilled) nextUpdate[`matches.${nextMatchIndex}.status`] = 'live';

        await tournamentsCollection.updateOne({ _id: tournament._id }, { $set: nextUpdate });
      } else if (roundNumber >= totalRounds) {
        // Championship Concluded with legitimate winner
        await tournamentsCollection.updateOne(
          { _id: tournament._id },
          {
            $set: {
              status: 'COMPLETED',
              winner_wallet: winnerWallet,
              winner_username: winnerUsername,
              champion: { userId: winnerWallet, username: winnerUsername },
              championId: winnerWallet,
              onchainSettlementStatus: 'PENDING_RETRY',
              completedAt: new Date()
            }
          }
        );
      }

      return res.status(200).json({
        success: true,
        checkedIn: true,
        forfeited: true,
        message: `Opponent timed out (5-min no-show). You advance to the next round by default!`,
        winner: winnerWallet
      });
    }

    return res.status(200).json({
      success: true,
      checkedIn: true,
      otherCheckedIn: Boolean(otherCheckedIn),
      message: otherCheckedIn 
        ? 'Both players checked in! Match arena is live.' 
        : 'Checked in successfully. Waiting for opponent (5-minute window active)...'
    });

  } catch (error: any) {
    console.error('Error in tournament check-in:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
}
