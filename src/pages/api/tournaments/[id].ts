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

  // Realtime live state: prevent browser / edge stale caching
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const cleanId = String(id || '').trim();
  if (!cleanId) return res.status(400).json({ error: 'Missing tournament id' });

  // Fast RAM return if cache is hot (< 2s old)
  const cached = tournamentDetailMemoryCache.get(cleanId);
  if (cached && (Date.now() - cached.timestamp < 2000)) {
    return res.status(200).json(cached.data);
  }

  try {
    const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('DB_TIMEOUT')), 8000));
    const client = await Promise.race([clientPromise, timeoutPromise]) as any;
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

    let tournament = await tournamentsCollection.findOne(query);

    if (!tournament) {
      // Check snapshot cache
      try {
        const fs = require('fs');
        const path = require('path');
        const cacheFile = path.resolve(process.cwd(), 'src/pages/api/tournaments/tournaments_cache.json');
        if (fs.existsSync(cacheFile)) {
          const list = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
          tournament = list.find((t: any) => t.id === cleanId || t.slug === cleanId || t._id === cleanId);
        }
      } catch (fErr) {}
    }

    if (!tournament) {
      try {
      const fs = require('fs');
      const path = require('path');
      const cacheFile = path.resolve(process.cwd(), 'src/pages/api/tournaments/tournaments_cache.json');
      if (fs.existsSync(cacheFile)) {
        const list = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
        const match = list.find((t: any) => t.id === cleanId || t.slug === cleanId || t._id === cleanId);
        if (match) {
          return res.status(200).json({ tournament: match, participants: match.participants || [] });
        }
      }
    } catch (fErr) {}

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

    // Auto-fill & Auto-start Bracket Tournaments with Bots once start time arrives (0 BYEs)
    const tourneyStartStr = tournament.startTime || tournament.tournamentStartAt || tournament.startDate;
    const tourneyStartMs = tourneyStartStr ? new Date(tourneyStartStr).getTime() : 0;
    const isStartTimePassed = tourneyStartMs > 0 && Date.now() >= tourneyStartMs;

    if (!isLeaderboard && isStartTimePassed && ['REGISTRATION_OPEN', 'UPCOMING', 'OPEN'].includes(tournament.status)) {
      const maxPlayers = Number(tournament.maxPlayers) || 4;
      const participants = Array.isArray(tournament.participants) ? [...tournament.participants] : [];
      const needed = maxPlayers - participants.length;

      if (participants.length > 0 && needed > 0) {
        const BOT_NAMES = [
          'VortexStrike', 'AuraMaster_88', 'ShadowPlay', 'NovaKnight',
          'PixelRider', 'CyberPhantom', 'RogueKing', 'BlazeStrategist',
          'HyperDrifter', 'TitanGamer_01', 'QuantumPulse', 'EchoStriker'
        ];
        const BOT_AVATARS = [
          '/assets/heroes/hero_knight.png',
          '/assets/heroes/hero_archer.png',
          '/assets/heroes/hero_mage.png',
          '/images/nfts/starlight.png',
          '/images/nfts/argonaut.svg',
          '/images/nfts/blokyz.png'
        ];

        for (let i = 0; i < needed; i++) {
          const idx = (participants.length + i) % BOT_NAMES.length;
          const avIdx = (participants.length + i) % BOT_AVATARS.length;
          const botUsername = `${BOT_NAMES[idx]}_${Math.floor(10 + Math.random() * 89)}`;
          const botWallet = `0xBot_${Math.random().toString(36).substring(2, 10)}`;

          participants.push({
            wallet: botWallet,
            userId: botWallet,
            username: botUsername,
            avatar: BOT_AVATARS[avIdx],
            seed: participants.length + 1,
            isBot: true,
            joinedAt: new Date().toISOString(),
            socialsVerified: true,
          });
        }

        const shuffled = [...participants].sort(() => Math.random() - 0.5);
        const totalRounds = Math.ceil(Math.log2(maxPlayers));
        const matches: any[] = [];
        const generateMatchId = (r: number, m: number) => `R${r}-M${m}`;

        const round1Count = maxPlayers / 2;
        for (let i = 0; i < round1Count; i++) {
          const p1 = shuffled[i * 2];
          const p2 = shuffled[i * 2 + 1];
          matches.push({
            id: generateMatchId(1, i + 1),
            round: 1,
            player1: p1,
            player2: p2,
            winner_wallet: null,
            status: 'PENDING',
            player1CheckedIn: Boolean(p1?.isBot),
            player2CheckedIn: Boolean(p2?.isBot),
            player1CheckInTime: p1?.isBot ? new Date().toISOString() : null,
            player2CheckInTime: p2?.isBot ? new Date().toISOString() : null,
            nextMatchId: generateMatchId(2, Math.floor(i / 2) + 1),
          });
        }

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

        const nowIso = new Date().toISOString();
        await tournamentsCollection.updateOne(
          { _id: tournament._id },
          {
            $set: {
              participants,
              registeredCount: maxPlayers,
              matches,
              status: 'LIVE',
              startedAt: nowIso,
              startTime: nowIso,
            }
          }
        );
        tournament.participants = participants;
        tournament.registeredCount = maxPlayers;
        tournament.matches = matches;
        tournament.status = 'LIVE';
        tournament.startedAt = nowIso;
        tournament.startTime = nowIso;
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
    try {
      const fs = require('fs');
      const path = require('path');
      const cacheFile = path.resolve(process.cwd(), 'src/pages/api/tournaments/tournaments_cache.json');
      if (fs.existsSync(cacheFile)) {
        const list = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
        const match = list.find((t: any) => t.id === cleanId || t.slug === cleanId || t._id === cleanId);
        if (match) {
          return res.status(200).json({ tournament: match, participants: match.participants || [] });
        }
      }
    } catch (fErr) {}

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
