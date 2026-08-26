import { NextApiRequest, NextApiResponse } from 'next';
import { incrementSeason } from '@/lib/season';
import clientPromise from '@/lib/mongodb';
import { verifyAdminAuth } from '@/lib/adminAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const authHeader = req.headers.authorization;
    const isCronAuthorized = process.env.CRON_SECRET && authHeader === `Bearer ${process.env.CRON_SECRET}`;

    if (!isCronAuthorized && !verifyAdminAuth(req, res)) {
        return;
    }

    if (req.method === 'GET' || req.method === 'POST') {
        try {
            console.log('[CRON] Starting Season Reset...');

            // 1. Increment Season (This effectively archives the old leaderboard)
            const newSeason = await incrementSeason();

            console.log(`[CRON] Season incremented to ${newSeason}. Old squads are now archived.`);

            return res.status(200).json({
                success: true,
                message: `Season reset successful. Now in Season ${newSeason}.`,
                season: newSeason
            });

        } catch (error) {
            console.error('[CRON] Error during reset:', error);
            return res.status(500).json({ error: 'Internal Server Error during reset' });
        }
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
