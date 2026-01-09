import type { NextApiRequest, NextApiResponse } from 'next';
import { findBattle, updateBattle, getBattles } from './_store';
import { BattleStatus } from '../../../types/battle';
import clientPromise from '@/lib/mongodb';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    const { battle_id, player_wallet, player_avatar: rawAvatar } = req.body;

    // Validate Avatar
    const player_avatar = (rawAvatar && (rawAvatar.startsWith('http') || rawAvatar.startsWith('data:')))
        ? rawAvatar
        : undefined;

    console.log(`[API] Join Request - ID: ${battle_id}, Wallet: ${player_wallet}`);

    if (!battle_id || !player_wallet) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    // 1. Check File Store
    let battle = findBattle(battle_id);

    if (!battle) {
        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
            battle = await db.collection("battles").findOne({
                $or: [
                    { id: String(battle_id) },
                    { battle_id: String(battle_id) }
                ]
            }) as any;
        } catch (e) {
            console.warn("MongoDB Fallback failed:", e);
        }
    }

    if (!battle) {
        console.log(`[API] Battle NOT FOUND: ${battle_id}`);
        // Log all current IDs to see what's there
        const allIds = getBattles().map(b => b.id);
        console.log(`[API] Available Battles: ${allIds.join(', ')}`);
        return res.status(404).json({ error: 'Battle not found' });
    }

    if (battle.status !== 'PENDING') {
        return res.status(400).json({ error: 'Battle is not pending' });
    }

    // Update Player 2
    // If player2 was already set (e.g. specific challenge), verify it matches
    if (battle.player2 && battle.player2.address !== 'waiting...' && battle.player2.address !== player_wallet) {
        // Strict private battle check could go here, but for now we allow claiming open spots if name matches or if it was just a placeholder
    }

    // Verify User Profile for better name display
    let opponentName = 'Player 2';
    try {
        const client = await clientPromise;
        const db = client.db("baseminiappv2");
        const user = await db.collection("users").findOne({ wallet: player_wallet.toLowerCase() });

        if (user) {
            opponentName = user.x_handle || user.farcaster_id || user.username || 'Player 2';
        }
    } catch (e) {
        console.warn("Could not fetch user profile for join name resolution", e);
    }

    const updates = {
        status: 'ACTIVE' as BattleStatus,
        startTime: Date.now(),
        player2: {
            ...(battle.player2 || { score: 0 }),
            address: player_wallet,
            avatar: player_avatar,
            twitterHandle: opponentName // Update handle with real name
        }
    };

    const updatedBattle = updateBattle(battle_id, updates);

    // Sync to MongoDB
    try {
        const client = await clientPromise;
        const db = client.db("baseminiappv2");
        const battlesCollection = db.collection("battles");

        await battlesCollection.updateOne(
            { battle_id: battle_id },
            {
                $set: {
                    status: 'active',
                    opponent_wallet: player_wallet.toLowerCase(),
                    opponent_username: opponentName, // Sync name to Mongo
                    started_at: new Date()
                }
            }
        );
    } catch (error) {
        console.error("Failed to sync join to MongoDB:", error);
    }

    res.status(200).json({ battle: updatedBattle });
}
