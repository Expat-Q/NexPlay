import type { NextApiRequest, NextApiResponse } from 'next';
import { updateBattle, findBattle } from './_store';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    const { battleId, userAddress, userHandle, userAvatar } = req.body;

    if (!battleId || !userAddress) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    try {
        let battle = findBattle(battleId);

        // Fallback to MongoDB
        let fallbackError;
        if (!battle) {
            try {
                const client = await clientPromise;
                const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
                battle = await db.collection("battles").findOne({
                    $or: [
                        { id: String(battleId) },
                        { battle_id: String(battleId) }
                    ]
                }) as any;
            } catch (e) {
                console.warn("MongoDB Fallback failed:", e);
                fallbackError = e instanceof Error ? e.message : String(e);
            }
        }

        if (!battle) {
            const debugMsg = (fallbackError ? ` (Fallb: ${fallbackError})` : ` (No Res - URI: ${process.env.MONGODB_URI ? 'Set' : 'Miss'})`);
            return res.status(404).json({
                error: `Battle not found${debugMsg}`,
                debug: {
                    searchedId: battleId,
                    fallbackError,
                    mongoDb: process.env.MONGODB_DB_NAME || "base_miniapp",
                    envUri: process.env.MONGODB_URI ? "Set" : "Missing"
                }
            });
        }

        if (battle.status !== 'PENDING') {
            return res.status(400).json({ error: 'Battle is not pending' });
        }

        // Validate Opponent (REMOVED: Any user can accept if they have the link)
        /*
        if (battle.player2?.twitterHandle &&
            battle.player2.twitterHandle !== 'waiting...' &&
            battle.player2.twitterHandle.toLowerCase() !== (userHandle || '').toLowerCase()) {
            
            console.warn(`Accept mismatch: Wanted '${battle.player2.twitterHandle}', Got '${userHandle}'`);
            return res.status(403).json({
                error: 'You are not the invited opponent',
                debug: { expected: battle.player2.twitterHandle, actual: userHandle }
            });
        }
        */

        // --- XP DEDUCTION LOGIC (Player 2) ---
        // 5 XP Cost

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const battlesCollection = db.collection('battles');
        const usersCol = db.collection("users");

        // Check balance
        // Check balance
        let user = await usersCol.findOne({
            $or: [
                { wallet_address: { $regex: new RegExp(`^${userAddress}$`, 'i') } },
                { wallet: { $regex: new RegExp(`^${userAddress}$`, 'i') } }
            ]
        });

        // Auto-Register if user missing (Fix for Ghost Users)
        if (!user) {
            console.log(`[Accept] User ${userAddress} not found. Auto-registering...`);
            const newUser = {
                wallet_address: userAddress.toLowerCase(),
                wallet: userAddress.toLowerCase(), // Ensure 'wallet' field is populated for legacy index
                username: userHandle || `User ${userAddress.slice(0, 6)}`,
                avatar: userAvatar || '',
                xp: 100, // Grant starting XP (e.g. 100 free XP)
                created_at: new Date(),
                streak: 0,
                badges: []
            };
            const result = await usersCol.insertOne(newUser);
            user = { ...newUser, _id: result.insertedId };
        }

        const currentXp = user?.xp !== undefined ? user.xp : 0;

        if (currentXp < 5) {
            return res.status(400).json({
                error: 'Insufficient XP. You need 5 XP to join.',
                debug: {
                    addressQueried: userAddress.toLowerCase(),
                    userFound: !!user,
                    xpValue: user?.xp,
                    xpType: typeof user?.xp,
                    db: process.env.MONGODB_DB_NAME || "base_miniapp"
                }
            });
        }

        // Deduct XP
        await usersCol.updateOne(
            { wallet_address: userAddress.toLowerCase() },
            { $inc: { xp: -5 } }
        );

        // --- UPDATE BATTLE ---
        // 1. Update In-Memory Store
        let p2Updates = {};
        if (battle.player2) {
            p2Updates = {
                player2: {
                    ...battle.player2,
                    address: userAddress.toLowerCase(),
                    twitterHandle: userHandle || battle.player2.twitterHandle,
                    avatar: userAvatar || battle.player2.avatar
                }
            };
        }

        updateBattle(battleId, { status: 'ACTIVE', ...p2Updates });

        // 2. Update MongoDB
        const battlesCol = db.collection("battles");
        await battlesCol.updateOne(
            { battle_id: battleId },
            {
                $set: {
                    status: 'ACTIVE',
                    'player2.address': userAddress.toLowerCase(),
                    'player2.twitterHandle': userHandle || battle.player2?.twitterHandle,
                    'player2.avatar': userAvatar || battle.player2?.avatar,
                    started_at: new Date()
                }
            }
        );

        return res.status(200).json({ success: true, battle: findBattle(battleId) });

    } catch (error: any) {
        console.error("Accept battle error:", error);
        return res.status(500).json({ error: error.message || 'Internal Server Error' });
    }
}
