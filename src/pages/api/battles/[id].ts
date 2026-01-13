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
        let battleRaw;
        let fallbackError;
        let queryUsed;
        const cleanId = String(id).trim();
        // ALWAYS fetch from MongoDB first (Vercel Stateless Fix)
        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

            queryUsed = {
                $or: [
                    { id: cleanId },
                    { battle_id: cleanId }
                ]
            };

            const dbBattle = await db.collection("battles").findOne(queryUsed) as any;
            if (dbBattle) {
                battleRaw = dbBattle;
            } else {
                // Only use memory validity if DB fails/missing
                battleRaw = findBattle(cleanId);
            }
        } catch (e) {
            console.error("MongoDB Fetch Error:", e);
            fallbackError = e instanceof Error ? e.message : String(e);
            // Fallback to memory
            battleRaw = findBattle(cleanId);
        }

        if (!battleRaw) {
            const debugMsg = fallbackError ? ` (Fallb: ${fallbackError})` : ` (checked DB: ${process.env.MONGODB_DB_NAME || "baseminiappv2"}, ID: '${cleanId}')`;
            return res.status(404).json({
                error: 'Battle not found',
                details: debugMsg,
                debug: {
                    searchedId: cleanId,
                    query: queryUsed,
                    mongoDb: process.env.MONGODB_DB_NAME || "baseminiappv2",
                    fallbackError
                }
            });
        }

        const battle = mapBattle(battleRaw);

        res.status(200).json(battle);
    } else {
        res.setHeader('Allow', ['GET']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
