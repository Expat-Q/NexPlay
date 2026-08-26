import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

// Helper to map Mongo Schema (snake_case) to App Schema (camelCase)
const mapBattle = (b: any) => {
    // If it already has the new schema, return as is (with ID fix)
    if (b.player1 && b.sport) {
        return {
            ...b,
            id: b.id || b._id.toString(),
            status: b.status.toUpperCase()
        };
    }

    // Map Legacy/External Schema
    return {
        id: b.battle_id || b.id || b._id.toString(),
        sport: b.game_type || b.sport || 'unknown',
        status: (b.status || 'PENDING').toUpperCase(),
        player1: {
            address: b.creator_wallet || '',
            username: b.creator_username || 'Unknown',
            avatar: b.creator_avatar || '',
            twitterHandle: b.creator_username || 'Unknown',
            score: b.player1_score || 0
        },
        player2: b.opponent_wallet ? {
            address: b.opponent_wallet,
            username: b.opponent_username || 'Opponent',
            avatar: b.opponent_avatar || '',
            twitterHandle: b.opponent_username || 'Opponent',
            score: b.player2_score || 0
        } : null,
        startTime: b.created_at ? new Date(b.created_at).getTime() : Date.now(),
        createdAt: b.created_at ? new Date(b.created_at).getTime() : Date.now(),
        rulesAccepted: true
    };
};

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'GET') {
        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

            // Fetch battles
            const battles = await db.collection("battles")
                .find({})
                .sort({ created_at: -1, startTime: -1 }) // Sort by both possible date fields
                .limit(50)
                .toArray();

            // Map each battle to the unified schema
            const transformedBattles = battles.map(mapBattle);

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
