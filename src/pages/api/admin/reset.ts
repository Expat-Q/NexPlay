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
            // 3. Clear Game Sessions & Tournaments
            const sessionsRes = await db.collection("game_sessions").deleteMany({});
            // 4. Reset Season
            await db.collection("system_metadata").updateOne({ id: "season_counter" }, { $set: { currentSeason: 1 } }, { upsert: true });

            console.log(`[ADMIN] FULL WIPE: Deleted ${usersRes.deletedCount} users, ${battlesRes.deletedCount} battles, ${sessionsRes.deletedCount} sessions.`);

            return res.status(200).json({
                success: true,
                message: `FULL WIPE COMPLETED. Users: ${usersRes.deletedCount}, Battles: ${battlesRes.deletedCount}, Sessions: ${sessionsRes.deletedCount}`
            });
        }

        // Default: Reset weekly / seasonal leaderboards
        const sessionsCollection = db.collection("game_sessions");
        const result = await sessionsCollection.updateMany(
            {},
            { $set: { archived: true } }
        );

        console.log(`[ADMIN] Leaderboard Reset. ${result.modifiedCount} game sessions archived.`);

        return res.status(200).json({
            success: true,
            message: 'Leaderboard reset successfully. All sessions archived.'
        });

    } catch (error) {
        console.error("Error resetting leaderboard:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
}
