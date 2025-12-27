import { NextApiRequest, NextApiResponse } from 'next';
import { addBattle } from './_store';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ message: 'Method not allowed' });
    }

    const { sport, player1, player1_squad_id } = req.body;

    if (!sport || !player1 || !player1_squad_id) {
        return res.status(400).json({ message: 'Missing required fields' });
    }

    try {
        const currentSeason = await getCurrentSeason();

        const newBattle = {
            id: Date.now().toString(),
            battle_id: Date.now().toString(),
            sport,
            player1: {
                ...player1,
                squadId: player1_squad_id
            },
            player2: null,
            status: 'PENDING' as any,
            startTime: Date.now(),
            createdAt: Date.now(),
            rulesAccepted: true,
            season: currentSeason
        };

        // 1. Save to in-memory store (for legacy compatibility if needed)
        addBattle(newBattle);

        // 2. Save to MongoDB (Source of Truth)
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");
        const battlesCollection = db.collection("battles");

        await battlesCollection.insertOne(newBattle);

        console.log(`Battle created: ${newBattle.id} (Season: ${currentSeason})`);

        return res.status(201).json(newBattle);
    } catch (error) {
        console.error("Error creating battle:", error);
        return res.status(500).json({ message: 'Internal server error' });
    }
}
