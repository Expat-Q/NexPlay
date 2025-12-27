import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'GET') {
        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");
            const battles = await db.collection("battles").find({}).sort({ startTime: -1 }).limit(50).toArray();

            // Transform _id to id if needed, though frontend likely uses id
            const transformedBattles = battles.map(b => ({
                ...b,
                _id: undefined // Remove Mongo ID to avoid confusion if frontend expects string id
            }));

            res.status(200).json({ battles: transformedBattles });
        } catch (error) {
            console.error("Failed to fetch battles:", error);
            res.status(500).json({ error: "Internal Server Error" });
        }
    } else {
        res.setHeader('Allow', ['GET']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
