import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  try {
    const { tournamentId, walletAddress, txHash } = req.body || {};
    if (!tournamentId) {
      return res.status(400).json({ success: false, error: 'tournamentId is required' });
    }

    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
    const tournamentsCollection = db.collection('tournaments');

    const cleanId = String(tournamentId).trim();
    let query: any = {
      $or: [{ id: cleanId }, { slug: cleanId }]
    };
    if (ObjectId.isValid(cleanId)) {
      query.$or.push({ _id: new ObjectId(cleanId) });
    }

    const tournament = await tournamentsCollection.findOne(query);
    if (!tournament) {
      return res.status(404).json({ success: false, error: 'Tournament not found' });
    }

    // Verify claimer is champion / winner if walletAddress provided
    if (walletAddress) {
      const w = walletAddress.toLowerCase();
      const champWallet = (tournament.winner_wallet || tournament.champion?.userId || tournament.championId || '').toLowerCase();
      if (champWallet && champWallet !== w) {
        return res.status(403).json({ success: false, error: 'Only the crowned champion can claim this prize' });
      }
    }

    // Mark tournament as claimed
    const updateDoc: any = {
      isClaimed: true,
      claimed: true,
      claimedAt: new Date(),
      claimedBy: walletAddress || tournament.winner_wallet || 'CHAMPION',
    };
    if (txHash) {
      updateDoc.claimTxHash = txHash;
    }

    await tournamentsCollection.updateOne({ _id: tournament._id }, { $set: updateDoc });

    // Award +1,500 XP to user
    const userWallet = walletAddress || tournament.winner_wallet;
    if (userWallet) {
      const usersCollection = db.collection('users');
      await usersCollection.updateOne(
        { $or: [{ wallet: userWallet.toLowerCase() }, { id: userWallet }] },
        {
          $inc: { xp: 1500, 'stats.tournamentsWon': 1 },
          $set: { updatedAt: new Date() }
        }
      );
    }

    return res.status(200).json({
      success: true,
      message: 'Tournament prize claimed successfully',
      claimedAt: updateDoc.claimedAt,
      xpAwarded: 1500,
    });
  } catch (error: any) {
    console.error('Error claiming tournament prize:', error);
    return res.status(500).json({ success: false, error: error.message || 'Internal server error' });
  }
}
