import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Force No-Cache for live real-time updates
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  try {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');
    const tournamentsCollection = db.collection('tournaments');

    const { status, gameType, gameKey, search } = req.query;
    let query: any = {};

    if (status && status !== 'all') {
      query.status = { $regex: new RegExp(`^${status}$`, 'i') };
    }

    if (gameType && gameType !== 'ALL') {
      query.gameType = { $regex: new RegExp(`^${gameType}$`, 'i') };
    } else if (gameKey && gameKey !== 'all') {
      query.gameKey = { $regex: new RegExp(`^${gameKey}$`, 'i') };
    }

    if (search && typeof search === 'string') {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { title: { $regex: search, $options: 'i' } },
        { guildName: { $regex: search, $options: 'i' } },
        { organizerName: { $regex: search, $options: 'i' } },
      ];
    }

    const tournaments = await tournamentsCollection
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();

    // Map fields for client consumption
    const mapped = tournaments.map((t: any) => ({
      ...t,
      id: t.id || t._id.toString(),
      _id: t._id.toString(),
      registeredCount: Array.isArray(t.participants) ? t.participants.length : (t.registeredCount || 0),
    }));

    return res.status(200).json({
      success: true,
      tournaments: mapped,
      total: mapped.length,
    });

  } catch (error: any) {
    console.error('Error fetching tournaments:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
}
