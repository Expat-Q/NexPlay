import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Force No-Cache
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  try {
    const { tournamentId, id, userWallet, userId, username, avatar, avatarUrl } = req.body;

    const targetId = String(tournamentId || id || '').trim();
    const targetWallet = String(userWallet || userId || '').trim().toLowerCase();
    const targetUsername = username || (targetWallet ? `Player_${targetWallet.slice(2, 6)}` : 'Challenger');
    const targetAvatar = avatar || avatarUrl || 'https://api.dicebear.com/7.x/bottts/svg?seed=' + targetWallet;

    if (!targetId || !targetWallet) {
      return res.status(400).json({ error: 'Missing required fields: tournamentId and userWallet' });
    }

    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
    const tournamentsCollection = db.collection('tournaments');

    let query: any = {
      $or: [
        { id: targetId },
        { slug: targetId },
      ]
    };
    if (ObjectId.isValid(targetId)) {
      query.$or.push({ _id: new ObjectId(targetId) });
    }

    // 1. Fetch Tournament
    const tournament = await tournamentsCollection.findOne(query);

    if (!tournament) {
      return res.status(404).json({ error: 'Tournament not found' });
    }

    // 2. Check if already joined
    const alreadyJoined = (tournament.participants || []).some(
      (p: any) => p.wallet?.toLowerCase() === targetWallet || p.userId?.toLowerCase() === targetWallet
    );
    if (alreadyJoined) {
      return res.status(200).json({
        success: true,
        alreadyJoined: true,
        message: 'Already registered in this tournament!',
        tournament
      });
    }

    // 3. Prepare Participant
    const newParticipant = {
      wallet: targetWallet,
      userId: targetWallet,
      username: targetUsername,
      avatar: targetAvatar,
      joinedAt: new Date().toISOString(),
      seed: ((tournament.participants || []).length) + 1,
      socialsVerified: true,
    };

    // 4. Update tournament with new participant
    const updateResult = await tournamentsCollection.updateOne(
      { _id: tournament._id },
      {
        $push: { participants: newParticipant } as any,
        $inc: { currentPlayers: 1, registeredCount: 1 },
        $set: { updatedAt: new Date().toISOString() }
      }
    );

    // 5. Fetch updated tournament
    const updatedTournament = await tournamentsCollection.findOne({ _id: tournament._id });

    return res.status(200).json({
      success: true,
      message: 'Successfully registered for tournament!',
      tournament: {
        ...updatedTournament,
        id: updatedTournament?.id || updatedTournament?._id.toString(),
      }
    });

  } catch (error: any) {
    console.error('Error joining tournament:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
}
