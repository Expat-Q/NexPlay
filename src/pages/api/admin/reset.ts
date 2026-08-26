import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { verifyAdminAuth } from '@/lib/adminAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    // Require valid x-admin-key header
    if (!verifyAdminAuth(req, res)) {
        return;
    }

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        const { action } = req.body;

        if (action === 'FULL_WIPE') {
            // 1. Clear Users
            const usersRes = await db.collection("users").deleteMany({});
            // 2. Clear Battles
            const battlesRes = await db.collection("battles").deleteMany({});
            // 3. Clear Squads (or keep them if they are shared, but user asked for clear)
            // Let's clear squads too as per "clear all datas"
            const squadsRes = await db.collection("squads").deleteMany({});
            // 4. Reset Season
            await db.collection("system_metadata").updateOne({ id: "season_counter" }, { $set: { currentSeason: 1 } }, { upsert: true });

            console.log(`[ADMIN] FULL WIPE: Deleted ${usersRes.deletedCount} users, ${battlesRes.deletedCount} battles, ${squadsRes.deletedCount} squads.`);

            return res.status(200).json({
                success: true,
                message: `FULL WIPE COMPLETED. Users: ${usersRes.deletedCount}, Battles: ${battlesRes.deletedCount}`
            });
        }

        const squadsCollection = db.collection("squads");

        // Default: Reset logic: clear scores and votes for all squads
        const result = await squadsCollection.updateMany(
            {},
            { $set: { score: 0, vote_count: 0 } }
        );

        console.log(`[ADMIN] Leaderboard Reset. ${result.modifiedCount} squads updated.`);

        return res.status(200).json({
            success: true,
            message: 'Leaderboard reset successfully. All scores zeroed.'
        });

    } catch (error) {
        console.error("Error resetting leaderboard:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
}
