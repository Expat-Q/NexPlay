
import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    // Basic protection (optional, but good for safety)
    // if (req.query.secret !== 'admin_secret') return res.status(403).json({error: 'Forbidden'});

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");
        const users = db.collection("users");

        // 1. Rename xp_balance to xp where it exists
        const result = await users.updateMany(
            { xp_balance: { $exists: true } },
            { $rename: { "xp_balance": "xp" } }
        );

        // 2. Initialize xp for anyone who likely has neither (optional, sets to 0)
        // const initResult = await users.updateMany(
        //     { xp: { $exists: false }, xp_balance: { $exists: false } },
        //     { $set: { xp: 0 } }
        // );

        return res.status(200).json({
            success: true,
            migrated_count: result.modifiedCount,
            matched_count: result.matchedCount,
            message: "Migrated xp_balance to xp successfully."
        });

    } catch (error: any) {
        console.error("Migration error:", error);
        return res.status(500).json({ error: error.message });
    }
}
