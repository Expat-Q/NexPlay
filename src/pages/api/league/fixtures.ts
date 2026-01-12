import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') return res.status(405).end();

    try {
        const { wallet } = req.query;
        // if (!wallet) return res.status(400).json({ error: 'Missing wallet' });

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        const currentSeason = await getCurrentSeason();
        const seasonId = currentSeason;

        const query: any = { season_id: seasonId };

        // If wallet provided, filter by it. Otherwise return all (limit 50).
        if (wallet) {
            query.$or = [
                { home_owner: (wallet as string).toLowerCase() },
                { away_owner: (wallet as string).toLowerCase() }
            ];
        }

        const fixtures = await db.collection("league_fixtures")
            .find(query)
            .sort({ week_num: 1 })
            .limit(wallet ? 0 : 50) // Limit global fetch
            .toArray();

        return res.status(200).json({ fixtures });

    } catch (error) {
        console.error("League Fixtures Error:", error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
