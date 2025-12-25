import type { NextApiRequest, NextApiResponse } from 'next';
import { updateBattle, findBattle } from './_store';
import clientPromise from '@/lib/mongodb';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    try {
        const { battleId, userAddress } = req.body;

        if (!battleId || !userAddress) {
            return res.status(400).json({ error: 'Missing battleId or userAddress' });
        }

        // 1. Check File Store
        const battle = findBattle(battleId);
        if (!battle) {
            return res.status(404).json({ error: 'Battle not found' });
        }

        // 2. Verify Ownership
        if (battle.player1.address.toLowerCase() !== userAddress.toLowerCase()) {
            return res.status(403).json({ error: 'Unauthorized: Only the creator can cancel this battle' });
        }

        // 3. Verify Status
        if (battle.status !== 'PENDING') {
            return res.status(400).json({ error: 'Only pending battles can be cancelled' });
        }

        // 4. Update File Store
        updateBattle(battleId, { status: 'CANCELLED' });

        // 5. Update MongoDB
        try {
            const client = await clientPromise;
            const db = client.db("base-miniapp");
            const collection = db.collection("battles");
            await collection.updateOne(
                { id: battleId }, // Match by ID
                { $set: { status: 'CANCELLED' } }
            );
        } catch (dbError) {
            console.error("Failed to update MongoDB:", dbError);
            // Continue since file store is updated
        }

        return res.status(200).json({ success: true, message: 'Battle cancelled' });

    } catch (error) {
        console.error("Cancel API Error:", error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
