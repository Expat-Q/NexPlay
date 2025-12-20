import { NextApiRequest, NextApiResponse } from 'next';
import { squadsStore } from '../mock_squads_store';
import { resetBattles } from '../battles/_store';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
    // Verify that the request is authorized (Vercel Cron)
    // Vercel automatically adds `Authorization: Bearer <CRON_SECRET>`
    // You should check this in production. For MVP/Demo we skip strict check or assume secret.

    // const authHeader = req.headers.authorization;
    // if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    //   return res.status(401).json({ error: 'Unauthorized' });
    // }

    if (req.method === 'GET') {
        console.log('[CRON] Starting Leaderboard Reset...');

        try {
            // 1. Snapshot / Archive (Mock)
            const seasonId = `season_${Date.now()}`;
            console.log(`[CRON] Archiving current season: ${seasonId}`);
            // storage.save(seasonId, squadsStore.squads); // Pseudo-code

            // 2. Reset Scores
            const squadCount = squadsStore.squads.length;

            squadsStore.squads.forEach(squad => {
                squad.vote_count = 0;
                squad.score = 0;
                squad.rank = 0;
                // calculated strength stays, votes reset
            });

            // 3. Reset Battles
            resetBattles();

            console.log(`[CRON] Reset accomplished for ${squadCount} squads and all battles.`);

            return res.status(200).json({
                success: true,
                message: `Leaderboard reset successful. ${squadCount} squads processed.`
            });
        } catch (error) {
            console.error('[CRON] Error during reset:', error);
            return res.status(500).json({ error: 'Internal Server Error during reset' });
        }
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
