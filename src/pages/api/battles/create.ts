import type { NextApiRequest, NextApiResponse } from 'next';
import { addBattle } from './_store';
import { Battle } from '../../../types/battle';
import clientPromise from '@/lib/mongodb';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'POST') {
        const { playerAddress, creator_wallet, myHandle, creator_username, opponentHandle, opponent_username, sport, game_type, creator_avatar: raw_c_avatar, opponent_avatar: raw_o_avatar } = req.body;

        // Validation Helper
        const validateAvatar = (url?: string) => {
            if (!url) return undefined;
            if (url.startsWith('http') || url.startsWith('data:')) return url;
            return undefined; // Invalid URL, fallback to auto-gen
        };

        const creator_avatar = validateAvatar(raw_c_avatar);
        const opponent_avatar = validateAvatar(raw_o_avatar);

        // Normalize keys
        const pAddress = playerAddress || creator_wallet;
        const pHandle = myHandle || creator_username;
        const pSport = sport || game_type;
        const oppHandle = opponentHandle || opponent_username;

        if (!pAddress || !pHandle || !pSport) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const newBattle: Battle = {
            id: `battle_${Date.now()}`,
            sport: pSport,
            status: 'PENDING',
            createdAt: Date.now(),
            rulesAccepted: true,
            player1: {
                address: pAddress,
                twitterHandle: pHandle,
                score: 0,
                avatar: creator_avatar
            },
            player2: oppHandle ? {
                address: 'waiting...',
                twitterHandle: oppHandle,
                score: 0,
                avatar: opponent_avatar
            } : undefined
        };

        // Persist to JSON Store (Legacy/UI)
        addBattle(newBattle);

        // Persist to MongoDB (Leaderboard Source)
        try {
            const client = await clientPromise;
            const db = client.db("base-miniapp");
            const battlesCollection = db.collection("battles");

            // Map 'id' to 'battle_id' for consistency with Express/Mongo schema if needed
            // But let's check strict compatibility. The Express schema used 'battle_id'.
            // The JSON schema uses 'id'.
            // Leaderboard aggregation groups by 'winner_wallet'.
            // Let's store BOTH 'id' and 'battle_id' to be safe, or just use one.
            // Express uses 'battle_id'. I should align.

            const mongoBattle = {
                ...newBattle,
                battle_id: newBattle.id, // Alias id to battle_id
                creator_wallet: newBattle.player1.address.toLowerCase(),
                opponent_wallet: newBattle.player2?.twitterHandle ? null : (newBattle.player2?.address || null), // Logic check
                // Fixing fields to match Mongo Schema expectation in backend/api/mongo/battles.js
                // status: newBattle.status (PENDING)
                created_at: new Date(newBattle.createdAt),
                // winner_wallet: null
            };

            await battlesCollection.insertOne(mongoBattle);
        } catch (error) {
            console.error("Failed to save battle to MongoDB:", error);
            // Don't fail the request, just log. 
        }

        res.status(201).json(newBattle);
    } else {
        res.setHeader('Allow', ['POST']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
