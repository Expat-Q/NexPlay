import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { isAuthorizedWallet } from '@/lib/serverAuth';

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
    const matchIndex = matches.findIndex((m: any) => m.id === matchId);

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

    // 1. Record Check-In
    const now = new Date();
    const updateFields: any = {};
    if (isPlayer1) {
      updateFields[`matches.${matchIndex}.player1CheckedIn`] = true;
      updateFields[`matches.${matchIndex}.player1CheckInTime`] = now.toISOString();
    } else {
      updateFields[`matches.${matchIndex}.player2CheckedIn`] = true;
      updateFields[`matches.${matchIndex}.player2CheckInTime`] = now.toISOString();
    }

    const otherCheckedIn = isPlayer1 ? match.player2CheckedIn : match.player1CheckedIn;
    if (otherCheckedIn) {
      updateFields[`matches.${matchIndex}.status`] = 'live';
    }

    await tournamentsCollection.updateOne({ _id: tournament._id }, { $set: updateFields });

    // 2. Auto-Forfeit Check (5-Minute Window Evaluation)
    const opponent = isPlayer1 ? match.player2 : match.player1;
    const isOpponentBye = !opponent || opponent.username === 'BYE' || !opponent.wallet;
    
      // Check if opponent is a no-show
      const roundNumber = Number(match.round || 1);
      const tournamentStart = tournament.startTime ? new Date(tournament.startTime).getTime() : Date.now();
      // Estimate round start time: Round 1 = start, Round 2 = start + 15m, Round 3 = start + 30m
      const estimatedRoundStart = tournamentStart + (roundNumber - 1) * 15 * 60 * 1000;
      const elapsedSinceRoundStart = Date.now() - estimatedRoundStart;
      const fiveMinutesMs = 5 * 60 * 1000;

      // Handle Double No-Show Auto-Resolution across round matches
      for (let i = 0; i < matches.length; i++) {
        const m = matches[i];
        if (m.id !== match.id && Number(m.round) === roundNumber && m.status !== 'COMPLETED' && !m.player1CheckedIn && !m.player2CheckedIn && elapsedSinceRoundStart >= fiveMinutesMs) {
          // Find lucky loser from finished matches in this round
          const finishedInRound = matches.filter((fm: any) => Number(fm.round) === roundNumber && fm.status === 'COMPLETED' && !fm.doubleForfeited);
          let luckyLoser = null;
          if (finishedInRound.length > 0) {
            const losers = finishedInRound.map((fm: any) => {
              const isWinnerP1 = fm.winner_wallet === fm.player1?.wallet || fm.winner === fm.player1?.username;
              const loserObj = isWinnerP1 ? fm.player2 : fm.player1;
              return { ...loserObj, score: loserObj?.score || 0 };
            }).filter((l: any) => l && (l.wallet || l.username));
            losers.sort((a: any, b: any) => (b.score || 0) - (a.score || 0));
            if (losers.length > 0) luckyLoser = losers[0];
          }

          const mNum = parseInt(String(m.id).split('-M')[1] || '1', 10) || 1;
          const nextRound = roundNumber + 1;
          const nextMNum = Math.ceil(mNum / 2);
          const nextMId = `R${nextRound}-M${nextMNum}`;
          const isNextP1 = (mNum % 2 !== 0);

          await tournamentsCollection.updateOne({ _id: tournament._id }, {
            $set: {
              [`matches.${i}.status`]: 'COMPLETED',
              [`matches.${i}.doubleForfeited`]: true,
              [`matches.${i}.winner`]: luckyLoser ? `${luckyLoser.username} (Lucky Loser)` : 'Double Forfeit',
              [`matches.${i}.winner_wallet`]: luckyLoser?.wallet || '0x0000000000000000000000000000000000000000',
            }
          });

          if (luckyLoser) {
            const nextIdx = matches.findIndex((nm: any) => nm.id === nextMId);
            if (nextIdx !== -1) {
              const slotField = isNextP1 ? `matches.${nextIdx}.player1` : `matches.${nextIdx}.player2`;
              await tournamentsCollection.updateOne({ _id: tournament._id }, {
                $set: {
                  [slotField]: {
                    wallet: luckyLoser.wallet,
                    username: `${luckyLoser.username} (Lucky Loser)`,
                    avatar: luckyLoser.avatar,
                    score: 0
                  }
                }
              });
            }
          }
        }
      }

      const shouldAutoForfeit = (autoForfeitCheck || elapsedSinceRoundStart >= fiveMinutesMs || isOpponentBye) && !otherCheckedIn && match.status !== 'COMPLETED';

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
      const nextRound = roundNumber + 1;
      const matchNum = parseInt(String(match.id).split('-M')[1] || '1', 10) || 1;
      const nextMatchNum = Math.ceil(matchNum / 2);
      const nextMatchId = `R${nextRound}-M${nextMatchNum}`;
      const isNextPlayer1 = (matchNum % 2 !== 0);

      const nextMatchIndex = matches.findIndex((m: any) => m.id === nextMatchId);
      if (nextMatchIndex !== -1) {
        const slotField = isNextPlayer1 ? `matches.${nextMatchIndex}.player1` : `matches.${nextMatchIndex}.player2`;
        const otherSlot = isNextPlayer1 ? matches[nextMatchIndex]?.player2 : matches[nextMatchIndex]?.player1;
        const isBothFilled = Boolean(otherSlot && (otherSlot.wallet || otherSlot.username));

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
      } else if (roundNumber >= totalRounds || roundNumber >= 3) {
        // Championship Concluded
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
