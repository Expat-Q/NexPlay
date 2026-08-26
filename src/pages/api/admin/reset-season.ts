import { NextApiRequest, NextApiResponse } from 'next';
import { incrementSeason } from '@/lib/season';
import { verifyAdminAuth } from '@/lib/adminAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    if (!verifyAdminAuth(req, res)) {
        return;
    }

    try {

        const newSeason = await incrementSeason();
        console.log(`[ADMIN] Season incremented to ${newSeason}`);

        return res.status(200).json({
            success: true,
            message: `Season reset successful. Now entering Season ${newSeason}.`,
            currentSeason: newSeason
        });

    } catch (error) {
        console.error("Error resetting season:", error);
        return res.status(500).json({ error: "Internal server error" });
    }
}
