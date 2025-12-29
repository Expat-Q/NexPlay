import type { NextApiRequest, NextApiResponse } from 'next';
import { findBattle } from './_store';

import clientPromise from '@/lib/mongodb';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    const { id } = req.query;

    if (req.method === 'GET') {
        let battle = findBattle(id as string);

        // Fallback to MongoDB (Vercel Support)
        if (!battle) {
            try {
                const client = await clientPromise;
                const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");
                const collection = db.collection("battles");
                // Try finding by id or battle_id
                battle = await db.collection("battles").findOne({
                    $or: [
                        { id: String(id) },
                        { battle_id: String(id) }
                    ]
                }) as any;
            } catch (e) {
                console.error("MongoDB Fetch Error:", e);
            }
        }

        if (!battle) {
            return res.status(404).json({ error: 'Battle not found' });
        }

        res.status(200).json(battle);
    } else {
        res.setHeader('Allow', ['GET']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
