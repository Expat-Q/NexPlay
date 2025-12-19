import { NextApiRequest, NextApiResponse } from 'next';
import { squadsStore } from './mock_squads_store';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method === 'GET') {
        const { limit = 50 } = req.query;

        // Sort by rank/score descending
        const sortedSquads = [...squadsStore.squads].sort((a, b) => b.score - a.score);

        // Slice based on limit
        const leaderboard = sortedSquads.slice(0, Number(limit));

        return res.status(200).json({ leaderboard });
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
