import { NextApiRequest, NextApiResponse } from 'next';
import { addBattle } from './_store';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ message: 'Method not allowed' });
    }

    const {
        creator_wallet,
        creator_username,
        opponent_username,
        game_type,
        creator_avatar,
        opponent_avatar
    } = req.body;

    if (!creator_wallet || !game_type) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
        const currentSeason = await getCurrentSeason();

        const newBattle = {
            id: Date.now().toString(),
            battle_id: Date.now().toString(), // Redundant but safe
            sport: game_type,
            player1: {
                address: creator_wallet.toLowerCase(),
                score: 0,
                username: creator_username || 'Player 1',
                avatar: creator_avatar,
                twitterHandle: creator_username  // Mapping for frontend consistency
            },
            player2: opponent_username ? {
                address: 'waiting...', // Placeholder if specific opponent
                score: 0,
                username: opponent_username,
                avatar: opponent_avatar,
                twitterHandle: opponent_username
            } : null,
            status: 'PENDING' as any,
            startTime: Date.now(),
            createdAt: Date.now(),
            rulesAccepted: true,
            season: currentSeason
        };

        // 1. Save to in-memory store (for legacy compatibility if needed)
        addBattle(newBattle);

        // 2. Save to MongoDB (Source of Truth)
        // 2. Save to MongoDB (Source of Truth)
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        // --- XP DEDUCTION (MVP Rule: Create = 5 XP) ---
        const usersCol = db.collection("users");
        // Robust user lookup (check both fields)
        const user = await usersCol.findOne({
            $or: [
                { wallet_address: { $regex: new RegExp(`^${creator_wallet}$`, 'i') } },
                { wallet: { $regex: new RegExp(`^${creator_wallet}$`, 'i') } }
            ]
        });
        const currentXp = user?.xp !== undefined ? user.xp : 0;

        // Auto-register if missing? Or fail? 
        // MVP says "Auto registration on connecting wallet". 
        // If they are creating a battle, they must be registered. 
        // If ghost user, they strictly have 0 XP (unless we give 100 on auto-reg there too, but let's assume register flow handled it).
        // Actually, if we want to be nice, we can auto-reg here too, but they need 5 XP.
        // If they are new, they might have 0 XP if they didn't get a welcome bonus? 
        // User said: "wallet connect... auto registration...". 
        // Let's assume they have XP. If not, error.

        if (currentXp < 5) {
            return res.status(400).json({ error: 'Insufficient XP. You need 5 XP to create a battle.' });
        }

        // Deduct XP
        // Deduct XP
        if (user?._id) {
            await usersCol.updateOne(
                { _id: user._id },
                { $inc: { xp: -5 } }
            );
        } else {
            // Fallback if user somehow not found (though prompt checked)
            await usersCol.updateOne(
                { wallet_address: creator_wallet.toLowerCase() },
                { $inc: { xp: -5 } }
            );
        }
        // -----------------------------------------------

        const battlesCollection = db.collection("battles");
        await battlesCollection.insertOne(newBattle);

        console.log(`Battle created: ${newBattle.id} (Season: ${currentSeason})`);

        return res.status(201).json(newBattle);
    } catch (error) {
        console.error("Error creating battle:", error);
        return res.status(500).json({ message: 'Internal server error' });
    }
}
