import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

interface CacheEntry {
  data: any;
  timestamp: number;
}
const tournamentDetailMemoryCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 6 * 1000; // 6-second memory cache

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  // Edge & browser caching for high-concurrency lobby polling
  res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=10');

  const cleanId = String(id || '').trim();
  if (!cleanId) return res.status(400).json({ error: 'Missing tournament id' });

  // Fast RAM return if cache is hot (< 6s old)
  const cached = tournamentDetailMemoryCache.get(cleanId);
  if (cached && (Date.now() - cached.timestamp < CACHE_TTL_MS)) {
    return res.status(200).json(cached.data);
  }

  try {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
    const tournamentsCollection = db.collection('tournaments');

    // Query by string id / slug or ObjectId
    let query: any = {
      $or: [
        { id: cleanId },
        { slug: cleanId },
      ]
    };

    if (ObjectId.isValid(cleanId)) {
      query.$or.push({ _id: new ObjectId(cleanId) });
    }

    const tournament = await tournamentsCollection.findOne(query);

    if (!tournament) {
      if (cleanId === 'tourney_lil_pudgys_16' || cleanId.toLowerCase().includes('pudgy')) {
        const defaultDoc = {
          _id: 'tourney_lil_pudgys_16',
          id: 'tourney_lil_pudgys_16',
          slug: 'tourney_lil_pudgys_16',
          title: 'LILPUDGYS',
          name: 'LILPUDGYS',
          description: 'Official community cup hosted by LilPudgys on Base. Battle in 3D Chess 16-player single elimination brackets to earn $500 USDC and exclusive honors.',
          game: 'Chess 3D • 16-Player Single Elimination',
          gameKey: 'chess',
          gameType: 'CHESS',
          status: 'UPCOMING',
          registeredCount: 1,
          maxPlayers: 16,
          entryFee: 'Free for NFT Holders',
          prizePool: '500 USDC',
          startTime: new Date(Date.now() + 3600 * 1000).toISOString(),
          image: '/images/nfts/lil_pudgy.png',
          bannerImage: '/images/nfts/lil_pudgy.png',
          format: '16-Player Single Elimination',
          guildName: 'LilPudgys',
          guildBadge: '🏆',
          contractAddress: '0x524cAB2ec69124574082676e6F654a18df49A048',
          openSeaUrl: 'https://opensea.io/collection/lilpudgys',
          isNftGated: true,
          participants: [
            { id: 'p1', username: 'ExpatQ', avatar: '/images/nfts/lil_pudgy.png', address: '0xE090...efD5', joinedAt: new Date().toISOString() }
          ],
          matches: [],
          rules: ['Single Elimination 16-Player Format', 'Rapid 5-minute timed blitz moves', 'NFT verification required for entry']
        };
        return res.status(200).json({ tournament: defaultDoc, participants: defaultDoc.participants });
      }
      return res.status(404).json({ error: 'Tournament not found' });
    }

    // Auto-settle expired leaderboard tournaments
    const isLeaderboard = tournament.tournamentType === 'LEADERBOARD';
    const isExpired = tournament.endTime && new Date(tournament.endTime).getTime() <= Date.now();
    if (isLeaderboard && isExpired && tournament.status !== 'COMPLETED' && tournament.status !== 'CANCELLED') {
      const participants = Array.isArray(tournament.participants) ? tournament.participants : [];
      const minPlayersCap = Number(tournament.minPlayers) || 8;

      if (participants.length < minPlayersCap) {
        await tournamentsCollection.updateOne(
          { _id: tournament._id },
          {
            $set: {
              status: 'CANCELLED',
              completedAt: new Date(),
              cancelledAt: new Date(),
              canRefund: true,
              cancellationReason: `Minimum participant threshold not met (${participants.length}/${minPlayersCap} players registered). Prize pool available for 100% refund.`,
              notes: `Cancelled: Minimum player requirement of ${minPlayersCap} not reached (${participants.length} joined).`
            }
          }
        );
        tournament.status = 'CANCELLED';
        tournament.canRefund = true;
        tournament.cancellationReason = `Minimum participant threshold not met (${participants.length}/${minPlayersCap} players registered). Prize pool available for 100% refund.`;
      } else if (participants.length > 0) {
        const sorted = [...participants].sort((a: any, b: any) => {
          const ptsA = (a.points !== undefined) ? Number(a.points) : ((a.wins || 0) * 3 + (a.draws || 0));
          const ptsB = (b.points !== undefined) ? Number(b.points) : ((b.wins || 0) * 3 + (b.draws || 0));
          return ptsB - ptsA || (b.wins || 0) - (a.wins || 0);
        });
        const champion = sorted[0];
        const champWallet = champion.wallet || champion.userId || '0x0';
        const champUsername = champion.username || 'Champion';

        await tournamentsCollection.updateOne(
          { _id: tournament._id },
          {
            $set: {
              status: 'COMPLETED',
              champion: { userId: champWallet, username: champUsername },
              championId: champWallet,
              winner_wallet: champWallet,
              winner_username: champUsername,
              completedAt: new Date(),
              onchainSettlementStatus: 'PENDING_RETRY'
            }
          }
        );

        tournament.status = 'COMPLETED';
        tournament.champion = { userId: champWallet, username: champUsername };
        tournament.championId = champWallet;
        tournament.winner_wallet = champWallet;
        tournament.winner_username = champUsername;
      }
    }

    // Auto-resolve 5-Minute No-Show Check-in forfeits for Bracket Tournaments
    if (!isLeaderboard && Array.isArray(tournament.matches) && tournament.status !== 'COMPLETED' && tournament.status !== 'CANCELLED') {
      let tournamentChanged = false;
      const matches = tournament.matches;
      const maxPlayers = Number(tournament.maxPlayers || 16);
      const totalRounds = Math.max(1, Math.ceil(Math.log2(maxPlayers)));
      const fiveMinutesMs = 5 * 60 * 1000;

      for (let i = 0; i < matches.length; i++) {
        const m = matches[i];
        if (m.status === 'COMPLETED') continue;

        const p1Checked = Boolean(m.player1CheckedIn);
        const p2Checked = Boolean(m.player2CheckedIn);

        // If one player is checked in and the opponent is NOT
        if ((p1Checked && !p2Checked) || (p2Checked && !p1Checked)) {
          const checkInTimeStr = p1Checked ? m.player1CheckInTime : m.player2CheckInTime;
          const checkInTime = checkInTimeStr ? new Date(checkInTimeStr).getTime() : 0;
          const elapsed = checkInTime > 0 ? (Date.now() - checkInTime) : 0;

          if (elapsed >= fiveMinutesMs) {
            const winnerObj = p1Checked ? m.player1 : m.player2;
            const loserObj = p1Checked ? m.player2 : m.player1;
            const winnerWallet = winnerObj?.wallet || winnerObj?.userId;
            const winnerUsername = winnerObj?.username || 'Challenger';
            const loserUsername = loserObj?.username || 'Opponent (No-Show)';

            if (winnerWallet) {
              m.winner_wallet = winnerWallet;
              m.winner = winnerUsername;
              m.status = 'COMPLETED';
              m.forfeited = true;
              m.forfeitedPlayer = loserUsername;
              tournamentChanged = true;

              // Advance winner to next round
              const roundNumber = Number(m.round || 1);
              const nextRound = roundNumber + 1;
              const matchNum = parseInt(String(m.id).split('-M')[1] || '1', 10) || 1;
              const nextMatchNum = Math.ceil(matchNum / 2);
              const nextMatchId = `R${nextRound}-M${nextMatchNum}`;
              const isNextPlayer1 = (matchNum % 2 !== 0);

              const nextMatchIndex = matches.findIndex((matchItem: any) => matchItem.id === nextMatchId);
              if (nextMatchIndex !== -1) {
                if (isNextPlayer1) {
                  matches[nextMatchIndex].player1 = {
                    wallet: winnerWallet,
                    username: winnerUsername,
                    avatar: winnerObj?.avatar,
                    score: 0
                  };
                } else {
                  matches[nextMatchIndex].player2 = {
                    wallet: winnerWallet,
                    username: winnerUsername,
                    avatar: winnerObj?.avatar,
                    score: 0
                  };
                }
                const otherSlot = isNextPlayer1 ? matches[nextMatchIndex].player2 : matches[nextMatchIndex].player1;
                if (otherSlot && (otherSlot.wallet || otherSlot.username)) {
                  matches[nextMatchIndex].status = 'live';
                }
              } else if (roundNumber >= totalRounds) {
                tournament.status = 'COMPLETED';
                tournament.winner_wallet = winnerWallet;
                tournament.winner_username = winnerUsername;
                tournament.champion = { userId: winnerWallet, username: winnerUsername };
                tournament.championId = winnerWallet;
                tournament.onchainSettlementStatus = 'PENDING_RETRY';
                tournament.completedAt = new Date();
              }
            }
          }
        }
      }

      if (tournamentChanged) {
        await tournamentsCollection.updateOne(
          { _id: tournament._id },
          {
            $set: {
              matches: tournament.matches,
              status: tournament.status,
              winner_wallet: tournament.winner_wallet,
              winner_username: tournament.winner_username,
              champion: tournament.champion,
              championId: tournament.championId,
              onchainSettlementStatus: tournament.onchainSettlementStatus,
              completedAt: tournament.completedAt
            }
          }
        );
      }
    }

    const resolved = {
      ...tournament,
      id: tournament.id || tournament._id.toString(),
      _id: tournament._id.toString(),
      registeredCount: Array.isArray(tournament.participants) ? tournament.participants.length : (tournament.registeredCount || 0),
    };

    const responsePayload = {
      success: true,
      tournament: resolved,
    };
    tournamentDetailMemoryCache.set(cleanId, { data: responsePayload, timestamp: Date.now() });
    return res.status(200).json(responsePayload);

  } catch (e: any) {
    console.error("Tournament query error:", e);
    const cleanId = String(id).trim();
    if (cleanId === 'tourney_lil_pudgys_16' || cleanId.toLowerCase().includes('pudgy')) {
      const defaultDoc = {
        _id: 'tourney_lil_pudgys_16',
        id: 'tourney_lil_pudgys_16',
        slug: 'tourney_lil_pudgys_16',
        title: 'LILPUDGYS',
        name: 'LILPUDGYS',
        description: 'Official community cup hosted by LilPudgys on Base. Battle in 3D Chess 16-player single elimination brackets to earn $500 USDC and exclusive honors.',
        game: 'Chess 3D • 16-Player Single Elimination',
        gameKey: 'chess',
        gameType: 'CHESS',
        status: 'UPCOMING',
        registeredCount: 1,
        maxPlayers: 16,
        entryFee: 'Free for NFT Holders',
        prizePool: '500 USDC',
        startTime: new Date(Date.now() + 3600 * 1000).toISOString(),
        image: '/images/nfts/lil_pudgy.png',
        bannerImage: '/images/nfts/lil_pudgy.png',
        format: '16-Player Single Elimination',
        guildName: 'LilPudgys',
        guildBadge: '🏆',
        contractAddress: '0x524cAB2ec69124574082676e6F654a18df49A048',
        openSeaUrl: 'https://opensea.io/collection/lilpudgys',
        isNftGated: true,
        participants: [
          { id: 'p1', username: 'ExpatQ', avatar: '/images/nfts/lil_pudgy.png', address: '0xE090...efD5', joinedAt: new Date().toISOString() }
        ],
        matches: [],
        rules: ['Single Elimination 16-Player Format', 'Rapid 5-minute timed blitz moves', 'NFT verification required for entry']
      };
      return res.status(200).json({ tournament: defaultDoc, participants: defaultDoc.participants });
    }
    return res.status(500).json({ error: e.message || 'Internal server error' });
  }
}
