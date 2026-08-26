import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  // Force No-Cache for live real-time updates
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  try {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
    const tournamentsCollection = db.collection('tournaments');

    const cleanId = String(id).trim();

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
      return res.status(404).json({ error: 'Tournament not found' });
    }

    const resolved = {
      ...tournament,
      id: tournament.id || tournament._id.toString(),
      _id: tournament._id.toString(),
      registeredCount: Array.isArray(tournament.participants) ? tournament.participants.length : (tournament.registeredCount || 0),
    };

    return res.status(200).json({
      success: true,
      tournament: resolved,
    });

  } catch (e: any) {
    console.error("Tournament query error:", e);
    return res.status(500).json({ error: e.message || 'Internal server error' });
  }
}
