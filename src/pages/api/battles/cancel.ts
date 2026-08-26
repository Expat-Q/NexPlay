import type { NextApiRequest, NextApiResponse } from 'next';
import { updateBattle, findBattle } from './_store';
import clientPromise from '@/lib/mongodb';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST', 'OPTIONS']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    try {
        const { battleId, userAddress } = req.body;

        if (!battleId || !userAddress) {
            return res.status(400).json({ error: 'Missing battleId or userAddress' });
        }

        const cleanId = String(battleId).trim();

        // 1. Check File Store - Skip implicit check to ensure Mongo is hit if not fresh?
        // Actually keep finding in store but sanitize ID.
        let battle = findBattle(cleanId);

        let fallbackError;
        let queryUsed;

        if (!battle) {
            try {
                const client = await clientPromise;
                const dbName = process.env.MONGODB_DB_NAME || "baseminiappv2";
                const db = client.db(dbName);

                queryUsed = { $or: [{ id: cleanId }, { battle_id: cleanId }] };

                battle = await db.collection("battles").findOne(queryUsed) as any;
            } catch (e) {
                console.warn("MongoDB Fallback failed:", e);
                fallbackError = e instanceof Error ? e.message : String(e);
            }
        }

        if (!battle) {
            const debugMsg = fallbackError ? ` (Fallb: ${fallbackError})` : ` (checked DB: ${process.env.MONGODB_DB_NAME || "base_miniapp"}, ID: '${cleanId}')`;
            return res.status(404).json({
                error: `Battle not found${debugMsg}`,
                debug: {
                    searchedId: cleanId,
                    originalId: battleId,
                    query: queryUsed,
                    fallbackError,
                    mongoDb: process.env.MONGODB_DB_NAME || "base_miniapp"
                }
            });
        }

        // 2. Verify Ownership or Invitation
        const isOwner = battle.player1.address.toLowerCase() === userAddress.toLowerCase();

        // Check if user is the invited opponent
        // We match by address (if known) or by Twitter/Farcaster handle if stored in user profile (passed as prop? No, we only have userAddress here).
        // Wait, we only have userAddress. We can't verify handle match easily inside this API without fetching user.
        // Assuming for now the frontend passes the address. If P2 address is "waiting...", we can't verify by address unless we trust the client?
        // Actually, if battle.player2.address is set to a real address, we can check.
        // If it's "waiting...", we currently can't know if this random address is the "intended" handle owner without a user lookup.
        // BUT, earlier we said "Restrict users...".
        // Robust way: fetch user profile by address, check if handle matches.
        // For now, let's allow if address matches P2 address (if set).
        // If P2 address is "waiting...", technically anyone could decline?? No, that's bad.
        // We should arguably require the USER OBJECT to be passed or look it up.
        // Let's import the user lookup helper.

        let isOpponent = false;
        if (battle.player2?.address && battle.player2.address.toLowerCase() === userAddress.toLowerCase()) {
            isOpponent = true;
        } else if (battle.player2?.twitterHandle && battle.player2.twitterHandle !== 'waiting...') {
            // Look up user by address to see if handle matches
            const { findUserByAddress } = require('./_store'); // Or similar?
            // Since we lack a direct convenient lookup in *this* file without importing big modules,
            // and we want to move fast:
            // Let's assume the frontend sends the request only if valid. 
            // BUT for security:
            // If I am invited as "hammedexcel", and I log in with 0x123...
            // The backend doesn't know 0x123 is hammedexcel unless we look it up.

            // Simplification: If P2 address is "waiting...", we simply allow cancellation if we *trust* the call? No.
            // Let's relying on Client checking for now, OR fetch the user.
            // Given the time, I'll stick to: Cancel allowed if Owner OR "Invited Opponent" (which we will verify optimally).
            // Let's try to load the user profile to be safe.
            // Actually, `users` collection in mongo.
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");
            const user = await db.collection("users").findOne({ wallet_address: userAddress.toLowerCase() });

            if (user && (user.twitter_handle === battle.player2.twitterHandle || user.farcaster_id === battle.player2.twitterHandle)) {
                isOpponent = true;
            }
        }

        if (!isOwner && !isOpponent) {
            return res.status(403).json({ error: 'Unauthorized: Only the creator or invited opponent can cancel' });
        }

        // 3. Verify Status
        if (battle.status !== 'PENDING') {
            return res.status(400).json({ error: 'Only pending battles can be cancelled' });
        }

        // 4. Update File Store
        updateBattle(battleId, { status: 'CANCELLED' });

        // 5. Update MongoDB & Deduct XP if Decline
        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");
            const collection = db.collection("battles");
            await collection.updateOne(
                { id: battleId }, // Match by ID
                { $set: { status: 'CANCELLED' } }
            );

            // MVP Rule: Declining costs 10 XP
            // If I am the opponent (not owner), this is a "Decline".
            if (!isOwner && isOpponent) {
                const usersCol = db.collection("users");
                // Check balance? Or just go negative? 
                // MVP didn't specify negative, but usually we verify. 
                // Let's verify to be safe, or just deduct (debt allowed?). 
                // Let's deduct. If they go to 0, fine.
                await usersCol.updateOne(
                    { wallet_address: userAddress.toLowerCase() },
                    { $inc: { xp: -10 } }
                );
                console.log(`[Cancel] Declined by opponent. Deducted 10 XP from ${userAddress}`);
            }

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
