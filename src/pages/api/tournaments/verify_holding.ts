import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { verifyNftHolding } from '@/lib/nftGating';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const tournamentId = req.query.tournamentId || req.body?.tournamentId;
    const walletAddress = req.query.walletAddress || req.body?.walletAddress;

    if (!tournamentId || !walletAddress) {
      return res.status(400).json({ error: 'tournamentId and walletAddress are required' });
    }

    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');
    const tournamentsCollection = db.collection('tournaments');

    let query: any = {
      $or: [
        { id: String(tournamentId) },
        { slug: String(tournamentId) },
      ]
    };
    if (ObjectId.isValid(String(tournamentId))) {
      query.$or.push({ _id: new ObjectId(String(tournamentId)) });
    }

    const tournament = await tournamentsCollection.findOne(query);
    if (!tournament) {
      return res.status(404).json({ error: 'Tournament not found' });
    }

    if (!tournament.isNftGated || !tournament.contractAddress) {
      return res.status(200).json({
        isNftGated: false,
        isHoldingValid: true,
        message: 'Tournament is open (not NFT-gated)'
      });
    }

    const isHoldingValid = await verifyNftHolding(String(walletAddress), tournament.contractAddress);

    return res.status(200).json({
      isNftGated: true,
      contractAddress: tournament.contractAddress,
      walletAddress: String(walletAddress),
      isHoldingValid,
      message: isHoldingValid
        ? 'Active: NFT holding verified successfully'
        : 'Disqualified: You do not currently hold an NFT from the required collection'
    });
  } catch (error: any) {
    return res.status(500).json({ error: 'Internal Server Error', details: error.message });
  }
}
