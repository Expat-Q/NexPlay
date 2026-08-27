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
        const battlesCollection = db.collection("battles");

        // Build user query with timeframe if battles exist
        const battleMatchFilter: any = {
          status: { $in: ['completed', 'COMPLETED'] },
          winner_wallet: { $exists: true, $not: { $regex: /^draw$/i } },
        };
        if (startDate) {
          battleMatchFilter.createdAt = { $gte: startDate };
        }
        if (game && game !== 'ALL') {
          battleMatchFilter.game_type = { $regex: new RegExp(`^${game}$`, 'i') };
        }

        // Query all registered users sorted by ELO / Wins / Score
        const allUsers = await usersCollection
          .find({})
          .sort({ 
            "profile.elo": -1, 
            "profile.wins": -1, 
            "stats.wins": -1, 
            "xp": -1,
            "_id": -1 
          })
          .limit(Number(limit))
          .toArray();

        if (allUsers && allUsers.length > 0) {
          realPlayers = allUsers.map((u, idx) => {
            const userAddr = (u.wallet || u.wallet_address || u.address || u.id || '').toLowerCase();
            const wins = Number(u.profile?.wins ?? u.stats?.wins ?? u.wins ?? 0);
            const losses = Number(u.profile?.losses ?? u.stats?.losses ?? u.losses ?? 0);
            const totalGames = wins + losses;
            const winRate = totalGames > 0 ? `${Math.round((wins / totalGames) * 100)}%` : '0%';
            const score = Number(u.profile?.xp || u.xp || u.profile?.elo || u.score || 0);
            const level = Number(u.profile?.level || u.level || 1);
            
            // Prioritize user's custom username and real profile avatar
            const username = u.username || u.displayName || u.profile?.username || (userAddr.startsWith('0x') ? `0x${userAddr.slice(2, 6)}...${userAddr.slice(-4)}` : `Player #${idx + 1}`);
            const rawAvatar = u.avatarUrl || u.profile?.avatarUrl || u.avatar || u.profile?.avatar || u.farcaster?.pfp || u.twitter?.profilePictureUrl;
            const avatar = rawAvatar && rawAvatar.trim() ? rawAvatar : '/images/chess_3d.jpg';
            const isCaller = !!(cleanWallet && (userAddr === cleanWallet || u.id === cleanWallet));

            return {
              rank: idx + 1,
              address: u.wallet || u.wallet_address || u.address || u.id || '',
              username,
              avatar,
              level,
              score,
              winRate,
              wins,
              losses,
              games: totalGames,
              nftProject: u.profile?.nftGuild || u.profile?.nftProject || undefined,
              nftBadge: u.profile?.nftBadge || undefined,
              isCurrentUser: isCaller,
            };
          });
        }

        // Fetch caller's specific user record if provided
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
      const score = Number(currentUserProfile?.profile?.xp || currentUserProfile?.xp || currentUserProfile?.profile?.elo || 0);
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
        score,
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
