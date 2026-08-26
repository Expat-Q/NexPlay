import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getSeasonStatus, updateSeasonConfig, SeasonConfig } from '@/lib/season';
import { verifyAdminAuth } from '@/lib/adminAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method === 'GET') {
        const status = await getSeasonStatus();
        return res.status(200).json(status);
    }

    if (req.method === 'POST') {
        if (!verifyAdminAuth(req, res)) {
            return;
        }
        try {
            const updates = req.body as Partial<SeasonConfig>;

            // Validate?
            // If setting currentSeason manually, be careful.

            await updateSeasonConfig(updates);

            // Fetch fresh status
            const status = await getSeasonStatus();
            return res.status(200).json({ success: true, status });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ error: 'Failed' });
        }
    }

    return res.status(405).end();
}
