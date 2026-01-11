import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') return res.status(405).end();

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        const currentSeason = await getCurrentSeason();
        const seasonId = (typeof currentSeason === 'number') ? currentSeason : currentSeason.id;

        const standings = await db.collection("league_registrations")
            .find({ season_id: seasonId })
            .sort({ league_points: -1, wins: -1, goals_for: -1 }) // Tie breakers
            .limit(100)
            .toArray();

        // Add Rank
        const ranked = standings.map((s, i) => ({ ...s, rank: i + 1 }));

        return res.status(200).json(ranked);

    } catch (error) {
        console.error("League Standings Error:", error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
