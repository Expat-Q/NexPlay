import type { NextApiRequest, NextApiResponse } from 'next';
import { findBattle } from './_store';

import clientPromise from '@/lib/mongodb';

// Helper to map Mongo Schema (snake_case) to App Schema (camelCase)
const mapBattle = (b: any) => {
    if (!b) return null;
    // If it already has the new schema, return as is 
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
        rulesAccepted: true,
        // Preserve original for debugging
        _originalId: b.id
    };
};

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    const { id } = req.query;

    if (req.method === 'GET') {
        let battleRaw = findBattle(id as string);

        // Fallback to MongoDB (Vercel Support)
        if (!battleRaw) {
            try {
                const client = await clientPromise;
                const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");
                const collection = db.collection("battles");
                // Try finding by id or battle_id
                battleRaw = await db.collection("battles").findOne({
                    $or: [
                        { id: String(id) },
                        { battle_id: String(id) }
                    ]
                }) as any;
            } catch (e) {
                console.error("MongoDB Fetch Error:", e);
            }
        }

        if (!battleRaw) {
            return res.status(404).json({ error: 'Battle not found' });
        }

        const battle = mapBattle(battleRaw);

        res.status(200).json(battle);
    } else {
        res.setHeader('Allow', ['GET']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
