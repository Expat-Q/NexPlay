import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  // Force No-Cache for live real-time updates
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  try {
    const { 
      limit = 50, 
      type = 'players', 
      timeframe = 'current', 
      game = 'ALL', 
      wallet = '', 
      season 
    } = req.query;

    const currentSeasonNum = season ? parseInt(season as string) : await getCurrentSeason();
    const cleanWallet = typeof wallet === 'string' ? wallet.trim().toLowerCase() : '';
    const cleanGame = typeof game === 'string' ? game.trim().toUpperCase() : 'ALL';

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
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000); // 30-day season window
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
          if (startDate) {
            query.updatedAt = { $gte: startDate };
          }
          const dbGuilds = await guildsCollection
            .find(query)
            .sort({ totalScore: -1, membersCount: -1 })
            .limit(Number(limit))
            .toArray();

          if (dbGuilds && dbGuilds.length > 0) {
            realGuilds = dbGuilds.map((g, idx) => ({
              rank: idx + 1,
              id: g.id || g._id?.toString(),
              name: g.name || 'Unnamed Guild',
              symbol: g.symbol || 'GUILD',
              logo: g.logo || '/images/chess_3d.jpg',
              membersCount: Number(g.membersCount || 1),
              totalScore: Number(g.totalScore || 0),
              winRate: g.winRate || '0%',
              prizePoolShare: g.prizePoolShare || '0 ETH',
              floorPrice: g.floorPrice || '0 ETH',
              topPlayer: g.topPlayer || '',
            }));
          }
        } catch (dbErr) {
          console.warn("MongoDB Guilds query error:", dbErr);
        }
      }

      return res.status(200).json({
        guilds: realGuilds,
        season: currentSeasonNum,
        meta: { total: realGuilds.length, timeframe, type: 'guilds' }
      });
    }

    // ========================================================
    // 2. REAL INDIVIDUAL PLAYERS LEADERBOARD (FROM USERS / BATTLES)
    // ========================================================
    let realPlayers: any[] = [];
    let currentUserProfile: any = null;

    if (db) {
      try {
        const usersCollection = db.collection("users");
        const profilesCollection = db.collection("profiles");
        const ratingsCollection = db.collection("game_ratings");

        // 1. Fetch raw users and related profile data
        const allUsers = await usersCollection.find({}).limit(200).toArray();
        const userIds = allUsers.map(u => u.id || u._id?.toString()).filter(Boolean);
        const allProfiles = await profilesCollection.find({ userId: { $in: userIds } }).toArray();
        const allRatings = await ratingsCollection.find({ userId: { $in: userIds } }).toArray();

        // Create quick lookup maps
        const profileMap = new Map<string, any>();
        allProfiles.forEach(p => {
          if (p.userId) profileMap.set(p.userId, p);
        });

        const ratingMap = new Map<string, any>();
        allRatings.forEach(r => {
          const key = `${r.userId}_${(r.gameType || '').toUpperCase()}`;
          ratingMap.set(key, r);
        });

        // 2. Map and deduplicate users by normalized wallet address or userId
        const userMap = new Map<string, any>();

        allUsers.forEach((u) => {
          const rawWallet = u.wallet || u.wallet_address || u.address || '';
          const rawId = u.id || u._id?.toString() || '';
          const dedupeKey = (rawWallet ? rawWallet.toLowerCase() : rawId).trim();
          if (!dedupeKey) return;

          const linkedProfile = profileMap.get(rawId) || profileMap.get(rawWallet) || {};
          const gameRating = cleanGame !== 'ALL' ? ratingMap.get(`${rawId}_${cleanGame}`) : null;

          const rating = Number(gameRating?.rating || linkedProfile?.elo || u.profile?.elo || u.elo || 1200);
          const xp = Number(linkedProfile?.lifetimeXp || linkedProfile?.xp || u.profile?.xp || u.xp || 0);
          const wins = Number(gameRating?.wins || linkedProfile?.wins || u.profile?.wins || u.stats?.wins || u.wins || 0);
          const losses = Number(gameRating?.losses || linkedProfile?.losses || u.profile?.losses || u.stats?.losses || u.losses || 0);
          const totalGames = wins + losses;
          const winRate = totalGames > 0 ? `${Math.round((wins / totalGames) * 100)}%` : '0%';
          const level = Number(linkedProfile?.level || u.profile?.level || u.level || 1);

          const username = u.username || u.displayName || linkedProfile?.username || u.profile?.username || 
            (rawWallet.startsWith('0x') ? `0x${rawWallet.slice(2, 6)}...${rawWallet.slice(-4)}` : `Player`);
          const rawAvatar = u.avatarUrl || linkedProfile?.avatarUrl || u.profile?.avatarUrl || u.avatar || u.profile?.avatar || u.farcaster?.pfp;
          const avatar = rawAvatar && rawAvatar.trim() ? rawAvatar : '/images/chess_3d.jpg';
          const isCaller = !!(cleanWallet && (dedupeKey === cleanWallet || rawId === cleanWallet));

          const playerItem = {
            address: rawWallet || rawId,
            username,
            avatar,
            level,
            score: rating, // Rating is the primary ranked leaderboard metric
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

          // If entry exists, merge with higher rating/xp
          if (userMap.has(dedupeKey)) {
            const existing = userMap.get(dedupeKey);
            if (playerItem.score > existing.score || playerItem.games > existing.games) {
              userMap.set(dedupeKey, { ...existing, ...playerItem });
            }
          } else {
            userMap.set(dedupeKey, playerItem);
          }
        });

        // 3. Sort by rating score descending, secondary on wins
        realPlayers = Array.from(userMap.values())
          .sort((a, b) => b.score !== a.score ? b.score - a.score : b.wins - a.wins)
          .slice(0, Number(limit))
          .map((p, idx) => ({ ...p, rank: idx + 1 }));

        // 4. Fetch caller's specific user record if provided and not yet found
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

    // Determine current user standing
    let currentUserItem: any = realPlayers.find((p) => p.isCurrentUser);
    if (!currentUserItem && cleanWallet && currentUserProfile) {
      const wins = Number(currentUserProfile?.profile?.wins ?? currentUserProfile?.stats?.wins ?? currentUserProfile?.wins ?? 0);
      const losses = Number(currentUserProfile?.profile?.losses ?? currentUserProfile?.stats?.losses ?? currentUserProfile?.losses ?? 0);
      const totalGames = wins + losses;
      const winRate = totalGames > 0 ? `${Math.round((wins / totalGames) * 100)}%` : '0%';
      const rating = Number(currentUserProfile?.profile?.elo || currentUserProfile?.elo || 1200);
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

      // Add caller to leaderboard list if not already included
      realPlayers.push(currentUserItem);
      // Re-sort realPlayers by score descending
      realPlayers.sort((a, b) => b.score - a.score);
      realPlayers.forEach((p, i) => { p.rank = i + 1; });
      currentUserItem.rank = realPlayers.findIndex(p => p.address.toLowerCase() === cleanWallet) + 1;
    }

    return res.status(200).json({
      players: realPlayers,
      currentUser: currentUserItem || null,
      season: currentSeasonNum,
      meta: {
        total: realPlayers.length,
        timeframe,
        game,
        type: 'players'
      }
    });

  } catch (e: any) {
    console.error("Leaderboard API Error:", e);
    return res.status(500).json({
      error: "Failed to fetch leaderboard",
      details: e.message,
    });
  }
}
