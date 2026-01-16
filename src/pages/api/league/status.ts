import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') return res.status(405).end();

    try {
        const { wallet } = req.query;
        if (!wallet) return res.status(400).json({ error: 'Missing wallet' });

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        // 1. Get Current Season
        const currentSeason = await getCurrentSeason(); // Assume returns { id: 1, active: true, ... } or number

        // 2. Check Registration
        const registration = await db.collection("league_registrations").findOne({
            wallet: (wallet as string).toLowerCase(),
            season_id: currentSeason
        });

        // 3. Return Status
        return res.status(200).json({
            active: true,
            version: "v2-simulation-fix-" + Date.now(),
            season: { id: currentSeason, current_week: 1 },
            registration: registration || null
        });

    } catch (error) {
        console.error("League Status Error:", error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
