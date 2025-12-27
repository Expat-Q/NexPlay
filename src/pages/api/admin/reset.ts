import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");
        const squadsCollection = db.collection("squads");

        // Reset logic: clear scores and votes for all squads
        const result = await squadsCollection.updateMany(
            {},
            { $set: { score: 0, vote_count: 0 } }
        );

        console.log(`[ADMIN] Leaderboard Reset. ${result.modifiedCount} squads updated.`);

        return res.status(200).json({
            success: true,
            message: 'Leaderboard reset successfully. All scores zeroed.'
        });

    } catch (error) {
        console.error("Error resetting leaderboard:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
}
