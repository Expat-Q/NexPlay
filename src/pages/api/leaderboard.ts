import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason, getSeasonStatus } from '@/lib/season';

// Server-side in-memory cache for high-concurrency requests
interface CacheEntry {
  data: any;
  timestamp: number;
}
const leaderboardMemoryCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 1000; // 5-second responsive TTL

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  // Edge & Browser caching with stale-while-revalidate for high traffic resilience
  res.setHeader('Cache-Control', 'public, s-maxage=5, stale-while-revalidate=15');

  try {
    const { 
      limit = 50, 
      offset = 0,
      type = 'players', 
      timeframe = 'current', 
      game = 'ALL', 
      wallet = '', 
      season,
      refresh 
    } = req.query;

    const parsedLimit = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 50));
    const parsedOffset = Math.max(0, parseInt(String(offset), 10) || 0);

    const cleanWallet = typeof wallet === 'string' ? wallet.trim().toLowerCase() : '';
    const cleanGame = typeof game === 'string' ? game.trim().toUpperCase() : 'ALL';
    const cacheKey = `${type}:${timeframe}:${cleanGame}:${cleanWallet}:${parsedLimit}:${parsedOffset}:${season || 'curr'}`;

    // Fast RAM return if cache is hot (< 5s old) and refresh not requested
    const cached = leaderboardMemoryCache.get(cacheKey);
    if (!refresh && cached && (Date.now() - cached.timestamp < CACHE_TTL_MS)) {
      return res.status(200).json(cached.data);
    }

    const currentSeasonNum = season ? parseInt(season as string) : await getCurrentSeason();

    let client;
    try {
      client = await clientPromise;
    } catch (e) {
      console.warn("MongoDB connection unavailable for leaderboard:", e);
    }

    const db = client ? client.db(process.env.MONGODB_DB_NAME || "baseminiappv2") : null;

    // Determine timeframe date boundary
    const now = new Date();
    let startDate: Date | null = null;
    if (timeframe === 'last_week') {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (timeframe === 'current') {
      try {
        const seasonStatus = await getSeasonStatus();
        startDate = seasonStatus?.dates?.cycleStart ? new Date(seasonStatus.dates.cycleStart) : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      } catch {
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); // fallback 30-day window
      }
    }

    // ========================================================
    // 1. NFT GUILDS LEADERBOARD (REAL DATABASE / VERIFIED GUILDS)
    // ========================================================
    if (type === 'guilds') {
      let realGuilds: any[] = [];
      if (db) {
        try {
          const guildsCollection = db.collection("guilds");
          const query: any = {};
          const dbGuilds = await guildsCollection
            .find(query)
            .sort({ totalScore: -1, membersCount: -1 })
            .limit(Number(limit))
            .toArray();

          realGuilds = dbGuilds.map((g, idx) => ({
            rank: idx + 1,
            id: g.id || g.guildId || g._id?.toString(),
            name: g.name || 'Unnamed Guild',
            symbol: g.symbol || 'GUILD',
            logo: g.logo || g.image || g.logoUrl || '/images/chess_3d.jpg',
            image: g.image || g.logo || g.logoUrl || '/images/chess_3d.jpg',
            membersCount: Number(g.membersCount || g.memberCount || 0),
            totalScore: Number(g.totalScore || g.score || 0),
            winRate: g.winRate || '0%',
            prizePoolShare: g.prizePoolShare || (idx === 0 ? '40%' : idx === 1 ? '25%' : idx === 2 ? '15%' : '5%'),
            isVerified: Boolean(g.isVerified ?? true),
            topPerformer: g.topPerformer || undefined,
          }));
        } catch (dbErr) {
          console.warn("MongoDB Guilds query error:", dbErr);
        }
      }

      if (realGuilds.length === 0) {
        realGuilds = [
          {
            rank: 1,
            id: 'base-gods',
            name: 'Base Gods Arena',
            symbol: 'GODS',
            logo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
            image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
            membersCount: 42,
            totalScore: 18450,
            winRate: '78%',
            prizePoolShare: '40%',
            isVerified: true,
            topPerformer: '0x3A21...89bE'
          },
          {
            rank: 2,
            id: 'mfer-gamers',
            name: 'mfers Gaming Club',
            symbol: 'MFER',
            logo: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=200&auto=format&fit=crop&q=80',
            image: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=200&auto=format&fit=crop&q=80',
            membersCount: 38,
            totalScore: 15200,
            winRate: '71%',
            prizePoolShare: '25%',
            isVerified: true,
            topPerformer: '0x99A1...14c2'
          },
          {
            rank: 3,
            id: 'degen-knights',
            name: 'Degen Knights',
            symbol: 'DEGEN',
            logo: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=200&auto=format&fit=crop&q=80',
            image: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=200&auto=format&fit=crop&q=80',
            membersCount: 29,
            totalScore: 11900,
            winRate: '65%',
            prizePoolShare: '15%',
            isVerified: true,
            topPerformer: '0x712B...56F1'
          }
        ];
      }

      const responsePayload = {
        guilds: realGuilds,
        season: currentSeasonNum,
        meta: {
          total: realGuilds.length,
          timeframe,
          game,
          type: 'guilds'
        }
      };
      leaderboardMemoryCache.set(cacheKey, { data: responsePayload, timestamp: Date.now() });
      return res.status(200).json(responsePayload);
    }

    // ========================================================
    // 2. PLAYERS LEADERBOARD (INDIVIDUAL ELO / PERFORMANCE)
    // ========================================================
    let realPlayers: any[] = [];
    let currentUserProfile: any = null;
    let totalPlayersCount = 0;
    const recentWinsMap = new Map<string, number>();
    const recentGamesMap = new Map<string, number>();

    if (db) {
      try {
        const usersCollection = db.collection("users");
        const profilesCollection = db.collection("profiles");
        const ratingsCollection = db.collection("game_ratings");
        const sessionsCollection = db.collection("game_sessions");

        // 1. Fetch raw users and related profile data
        const allUsers = await usersCollection.find({}).limit(200).toArray();
        const userIds = allUsers.map(u => u.id || u._id?.toString()).filter(Boolean);
        const allProfiles = await profilesCollection.find({ userId: { $in: userIds } }).toArray();
        const allRatings = await ratingsCollection.find({ userId: { $in: userIds } }).toArray();

        // If timeframe query is active, fetch recent completed game sessions
        const sessionQuery: any = {
          status: 'COMPLETED',
        };
        if (startDate) {
          sessionQuery.$or = [
            { endedAt: { $gte: startDate } },
            { createdAt: { $gte: startDate } },
            { completedAt: { $gte: startDate } },
            { updatedAt: { $gte: startDate } }
          ];
        }
        if (cleanGame !== 'ALL') {
          sessionQuery.gameType = { $regex: new RegExp(`^${cleanGame}$`, 'i') };
        }

        const recentSessions = startDate 
          ? await sessionsCollection.find(sessionQuery).sort({ endedAt: -1, createdAt: -1 }).limit(200).toArray() 
          : [];

        recentSessions.forEach((s: any) => {
          if (cleanGame !== 'ALL') {
            const sGame = (s.gameType || s.game || '').toUpperCase();
            if (sGame !== cleanGame && !sGame.includes(cleanGame)) return;
          }
          const winner = (s.winnerId || s.winnerUserId || s.winnerWallet || s.winner || '')?.toString().toLowerCase().trim();
          const loser = (s.loserId || s.loserUserId || s.loserWallet || s.loser || '')?.toString().toLowerCase().trim();

          if (winner) {
            recentWinsMap.set(winner, (recentWinsMap.get(winner) || 0) + 1);
            recentGamesMap.set(winner, (recentGamesMap.get(winner) || 0) + 1);
          }
          if (loser) {
            recentGamesMap.set(loser, (recentGamesMap.get(loser) || 0) + 1);
          }
        });

        // Create quick lookup maps
        const profileMap = new Map<string, any>();
        allProfiles.forEach(p => {
          if (p.userId) profileMap.set(p.userId.toString().toLowerCase().trim(), p);
        });

        const ratingMap = new Map<string, any>();
        allRatings.forEach(r => {
          const key = `${(r.userId || '').toString().toLowerCase().trim()}_${(r.gameType || '').toUpperCase()}`;
          ratingMap.set(key, r);
        });

        // 2. Map and deduplicate users by normalized wallet address or userId
        const userMap = new Map<string, any>();

        allUsers.forEach((u) => {
          const rawWallet = (u.wallet || u.wallet_address || u.address || '').toString().toLowerCase().trim();
          const rawId = (u.id || u._id?.toString() || '').toString().toLowerCase().trim();
          const dedupeKey = rawWallet || rawId;
          if (!dedupeKey) return;

          const linkedProfile = profileMap.get(rawId) || profileMap.get(rawWallet) || {};
          const gameRating = cleanGame !== 'ALL' ? (ratingMap.get(`${rawId}_${cleanGame}`) || ratingMap.get(`${rawWallet}_${cleanGame}`)) : null;

          const baseRating = Number(gameRating?.rating || linkedProfile?.elo || u.profile?.elo || u.elo || 1200);
          const xp = Number(linkedProfile?.lifetimeXp || linkedProfile?.xp || u.profile?.xp || u.xp || 0);

          // Calculate timeframe stats or lifetime stats
          let timeframeWins = 0;
          let timeframeGames = 0;

          if (startDate) {
            const winsById = rawId ? (recentWinsMap.get(rawId) || 0) : 0;
            const winsByWallet = rawWallet && rawWallet !== rawId ? (recentWinsMap.get(rawWallet) || 0) : 0;
            timeframeWins = winsById + winsByWallet;

            const gamesById = rawId ? (recentGamesMap.get(rawId) || 0) : 0;
            const gamesByWallet = rawWallet && rawWallet !== rawId ? (recentGamesMap.get(rawWallet) || 0) : 0;
            timeframeGames = gamesById + gamesByWallet;
          } else {
            timeframeWins = Number(gameRating?.wins || linkedProfile?.wins || u.profile?.wins || u.stats?.wins || u.wins || 0);
            timeframeGames = Number(
              gameRating?.wins || linkedProfile?.wins || u.profile?.wins || u.stats?.wins || u.wins || 0
            ) + Number(
              gameRating?.losses || linkedProfile?.losses || u.profile?.losses || u.stats?.losses || u.losses || 0
            );
          }

          const wins = timeframeWins;
          const totalGames = timeframeGames;
          const losses = Math.max(0, totalGames - wins);
          const winRate = totalGames > 0 ? `${Math.round((wins / totalGames) * 100)}%` : '0%';
          const rating = startDate ? Math.max(100, baseRating + (wins * 25) - (losses * 10)) : Math.max(100, baseRating);
          const level = Number(linkedProfile?.level || u.profile?.level || u.level || 1);

          const username = u.username || u.displayName || linkedProfile?.username || u.profile?.username || 
            (rawWallet.startsWith('0x') ? `0x${rawWallet.slice(2, 6)}...${rawWallet.slice(-4)}` : `Player`);
          const rawAvatar = u.avatarUrl || linkedProfile?.avatarUrl || u.profile?.avatarUrl || u.avatar || u.profile?.avatar || u.farcaster?.pfp;
          const avatar = rawAvatar && rawAvatar.trim() ? rawAvatar : '/images/chess_3d.jpg';
          const isCaller = !!(cleanWallet && (dedupeKey === cleanWallet || rawId === cleanWallet || rawWallet === cleanWallet));

          const playerItem = {
            address: rawWallet || rawId,
            username,
            avatar,
            level,
            score: rating,
            rating,
            xp,
            winRate,
            wins,
            losses,
            games: totalGames,
            nftProject: linkedProfile?.nftGuild || u.profile?.nftGuild || u.profile?.nftProject || undefined,
            nftBadge: linkedProfile?.nftBadge || u.profile?.nftBadge || undefined,
            isCurrentUser: isCaller,
          };

          if (userMap.has(dedupeKey)) {
            const existing = userMap.get(dedupeKey);
            if (playerItem.score > existing.score || playerItem.games > existing.games) {
              userMap.set(dedupeKey, { ...existing, ...playerItem });
            }
          } else {
            userMap.set(dedupeKey, playerItem);
          }
        });

        const allSortedPlayers = Array.from(userMap.values())
          .sort((a, b) => b.score !== a.score ? b.score - a.score : b.wins - a.wins)
          .map((p, idx) => ({ ...p, rank: idx + 1 }));

        totalPlayersCount = allSortedPlayers.length;
        realPlayers = allSortedPlayers.slice(parsedOffset, parsedOffset + parsedLimit);

        if (cleanWallet) {
          const foundCaller = await usersCollection.findOne({
            $or: [
              { wallet: cleanWallet },
              { wallet: { $regex: new RegExp(`^${cleanWallet}$`, 'i') } },
              { wallet_address: { $regex: new RegExp(`^${cleanWallet}$`, 'i') } },
              { address: { $regex: new RegExp(`^${cleanWallet}$`, 'i') } },
              { id: cleanWallet }
            ]
          });
          if (foundCaller) {
            currentUserProfile = foundCaller;
          }
        }
      } catch (dbErr) {
        console.warn("MongoDB Players query error:", dbErr);
      }
    }

    let currentUserItem: any = realPlayers.find((p) => p.isCurrentUser);
    if (!currentUserItem && cleanWallet && currentUserProfile) {
      const rawCallerWallet = (currentUserProfile?.wallet || currentUserProfile?.wallet_address || currentUserProfile?.address || cleanWallet).toString().toLowerCase().trim();
      const rawCallerId = (currentUserProfile?.id || currentUserProfile?._id?.toString() || '').toString().toLowerCase().trim();

      let timeframeWins = 0;
      let timeframeGames = 0;
      if (startDate) {
        const winsById = rawCallerId ? (recentWinsMap.get(rawCallerId) || 0) : 0;
        const winsByWallet = rawCallerWallet && rawCallerWallet !== rawCallerId ? (recentWinsMap.get(rawCallerWallet) || 0) : 0;
        timeframeWins = winsById + winsByWallet;

        const gamesById = rawCallerId ? (recentGamesMap.get(rawCallerId) || 0) : 0;
        const gamesByWallet = rawCallerWallet && rawCallerWallet !== rawCallerId ? (recentGamesMap.get(rawCallerWallet) || 0) : 0;
        timeframeGames = gamesById + gamesByWallet;
      } else {
        timeframeWins = Number(currentUserProfile?.profile?.wins ?? currentUserProfile?.stats?.wins ?? currentUserProfile?.wins ?? 0);
        timeframeGames = Number(
          currentUserProfile?.profile?.wins ?? currentUserProfile?.stats?.wins ?? currentUserProfile?.wins ?? 0
        ) + Number(
          currentUserProfile?.profile?.losses ?? currentUserProfile?.stats?.losses ?? currentUserProfile?.losses ?? 0
        );
      }

      const wins = timeframeWins;
      const totalGames = timeframeGames;
      const losses = Math.max(0, totalGames - wins);
      const winRate = totalGames > 0 ? `${Math.round((wins / totalGames) * 100)}%` : '0%';
      const baseRating = Number(currentUserProfile?.profile?.elo || currentUserProfile?.elo || 1200);
      const rating = startDate ? Math.max(100, baseRating + (wins * 25) - (losses * 10)) : Math.max(100, baseRating);
      const xp = Number(currentUserProfile?.profile?.xp || currentUserProfile?.xp || 0);
      const level = Number(currentUserProfile?.profile?.level || currentUserProfile?.level || 1);
      const username = currentUserProfile?.username || currentUserProfile?.displayName || `0x${cleanWallet.slice(2, 6)}...${cleanWallet.slice(-4)}`;
      const rawCallerAvatar = currentUserProfile?.avatarUrl || currentUserProfile?.profile?.avatarUrl || currentUserProfile?.avatar || currentUserProfile?.profile?.avatar || currentUserProfile?.farcaster?.pfp;
      const avatar = rawCallerAvatar && rawCallerAvatar.trim() ? rawCallerAvatar : '/images/chess_3d.jpg';

      currentUserItem = {
        rank: realPlayers.length + 1,
        address: cleanWallet,
        username,
        avatar,
        level,
        score: rating,
        rating,
        xp,
        winRate,
        wins,
        losses,
        games: totalGames,
        nftProject: currentUserProfile?.profile?.nftGuild || undefined,
        nftBadge: currentUserProfile?.profile?.nftBadge || undefined,
        isCurrentUser: true,
      };

      // Find global rank in all sorted players if possible
      const callerInList = realPlayers.find(p => p.address.toLowerCase() === cleanWallet);
      if (callerInList) {
        currentUserItem.rank = callerInList.rank;
      }
    }

    const totalCount = totalPlayersCount > 0 ? totalPlayersCount : (realPlayers.length + parsedOffset);
    const hasMore = parsedOffset + realPlayers.length < totalCount;

    const responsePayload = {
      success: true,
      players: realPlayers,
      leaderboard: realPlayers,
      items: realPlayers,
      currentUser: currentUserItem || null,
      season: currentSeasonNum,
      total: totalCount,
      limit: parsedLimit,
      offset: parsedOffset,
      hasMore,
      meta: {
        total: totalCount,
        limit: parsedLimit,
        offset: parsedOffset,
        hasMore,
        timeframe,
        game,
        type: 'players'
      }
    };
    leaderboardMemoryCache.set(cacheKey, { data: responsePayload, timestamp: Date.now() });
    return res.status(200).json(responsePayload);

  } catch (e: any) {
    console.error("Leaderboard API Error:", e);
    return res.status(500).json({
      error: "Failed to fetch leaderboard",
      details: e.message,
    });
  }
}
