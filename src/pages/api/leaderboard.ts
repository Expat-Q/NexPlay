import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method === 'GET') {
        const { limit = 50 } = req.query;

        try {
            const client = await clientPromise;
            const db = client.db("base-miniapp");
            const squadsCollection = db.collection("squads");

            // Sort by score descending
            const leaderboard = await squadsCollection.find({})
                .sort({ score: -1 })
                .limit(Number(limit))
                .toArray();

            // Calculate rank (index + 1)
            const rankedLeaderboard = leaderboard.map((squad, index) => ({
                ...squad,
                rank: index + 1
            }));

            return res.status(200).json({ leaderboard: rankedLeaderboard });
        } catch (error) {
            console.error("Error fetching leaderboard:", error);
            return res.status(500).json({ error: "Failed to fetch leaderboard" });
        }
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
