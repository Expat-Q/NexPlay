import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Force no-cache
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  try {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');

    const tournamentsCollection = db.collection('tournaments');
    const usersCollection = db.collection('users');
    const matchesCollection = db.collection('matches');

    const [tournamentsCount, usersCount, matchesCount, tournamentsList] = await Promise.all([
      tournamentsCollection.countDocuments({}),
      usersCollection.countDocuments({}),
      matchesCollection.countDocuments({ status: { $in: ['FINISHED', 'COMPLETED'] } }),
      tournamentsCollection.find({}).sort({ createdAt: -1 }).limit(10).toArray(),
    ]);

    // Calculate prize volume
    let totalPrizeEth = 0;
    let totalPrizeUsdc = 0;

    tournamentsList.forEach((t: any) => {
      const prizeStr = String(t.prizePool || '');
      const ethMatch = prizeStr.match(/([\d.]+)\s*ETH/i);
      const usdcMatch = prizeStr.match(/([\d.]+)\s*USDC/i);
      if (ethMatch) {
        totalPrizeEth += parseFloat(ethMatch[1]) || 0;
      } else if (usdcMatch) {
        totalPrizeUsdc += parseFloat(usdcMatch[1]) || 0;
      }
    });

    const formattedPrizeVolume = totalPrizeEth > 0
      ? `${totalPrizeEth.toFixed(2)} ETH`
      : totalPrizeUsdc > 0
      ? `${totalPrizeUsdc.toFixed(0)} USDC`
      : '0.0 ETH';

    return res.status(200).json({
      success: true,
      analytics: {
        activePlayers: usersCount || tournamentsList.reduce((acc: number, t: any) => acc + (t.registeredCount || t.currentPlayers || 0), 0),
        matchesPlayed: matchesCount || tournamentsList.reduce((acc: number, t: any) => acc + (t.matches?.length || 0), 0),
        prizeVolume: formattedPrizeVolume,
        tournamentCups: tournamentsCount,
        recentTournaments: tournamentsList.map((t: any) => ({
          id: t.id || t._id,
          name: t.name || t.title,
          game: t.game,
          prizePool: t.prizePool,
          status: t.status,
          maxPlayers: t.maxPlayers,
          registeredCount: t.registeredCount || t.currentPlayers || 0,
          createdAt: t.createdAt,
        })),
      },
    });
  } catch (error: any) {
    console.error('Error fetching studio analytics:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Internal server error',
      analytics: {
        activePlayers: 0,
        matchesPlayed: 0,
        prizeVolume: '0.0 ETH',
        tournamentCups: 0,
        recentTournaments: [],
      },
    });
  }
}
