import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        res.setHeader('Allow', ['GET']);
        return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
    }

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");
        const squadsCollection = db.collection("squads");

        // Count total squads
        const totalSquads = await squadsCollection.countDocuments();

        // Get total unique players in rosters (optional estimate or we could just return a fixed number/count all players)
        // For simplicity/performance, let's just sum the roster lengths or return a placeholder if too heavy.
        // Actually, let's just count total documents and maybe some unique users count?

        // Let's iterate efficiently or use an aggregation if needed. 
        // For MVP, just returning total squads is good. 
        // The frontend expects: { totalSquads, totalPlayers }

        // Let's do a quick aggregation to sum player counts
        const stats = await squadsCollection.aggregate([
            {
                $group: {
                    _id: null,
                    totalSquads: { $sum: 1 },
                    // Assuming 'players' field is an array
                    totalPlayers: { $sum: { $size: { $ifNull: ["$players", []] } } }
                }
            }
        ]).toArray();

        const result = stats[0] || { totalSquads: 0, totalPlayers: 0 };

        return res.status(200).json({
            totalSquads: result.totalSquads,
            totalPlayers: result.totalPlayers
        });

    } catch (error) {
        console.error("Error fetching squad stats:", error);
        return res.status(500).json({ error: "Failed to fetch stats" });
    }
}
