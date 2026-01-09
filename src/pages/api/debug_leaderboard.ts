
import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
    const battlesCollection = db.collection("battles");

    const raw = await battlesCollection.aggregate([
        {
            $match: {
                status: { $in: ['completed', 'COMPLETED'] },
                winner_wallet: { $exists: true, $ne: 'draw' }
            }
        },
        {
            $addFields: {
                winner_wallet_lower: { $toLower: "$winner_wallet" }
            }
        },
        {
            $group: {
                _id: "$winner_wallet_lower",
                wins: { $sum: 1 },
                lastBattle: { $first: "$$ROOT" }
            }
        },
        {
            $project: {
                _id: 1,
                "lastBattle.player1.address": 1,
                "lastBattle.player1.username": 1,
                "lastBattle.player1.twitterHandle": 1,
                "lastBattle.player2.address": 1,
                "lastBattle.player2.username": 1,
                "lastBattle.player2.twitterHandle": 1,
                comparison: { $eq: [{ $toLower: "$lastBattle.player1.address" }, "$_id"] }
            }
        },
        { $limit: 5 }
    ]).toArray();

    res.status(200).json({ debug: raw });
}
