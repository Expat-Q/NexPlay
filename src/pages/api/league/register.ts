import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') return res.status(405).end();

    try {
        const { wallet, sport, team_name, players, influencers } = req.body;

        if (!wallet || !team_name) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        const currentSeason = await getCurrentSeason();
        const seasonId = (typeof currentSeason === 'number') ? currentSeason : currentSeason.id;

        // Check if already registered
        const existing = await db.collection("league_registrations").findOne({
            wallet: wallet.toLowerCase(),
            season_id: seasonId
        });

        if (existing) {
            return res.status(400).json({ error: 'Already registered for this season' });
        }

        const newRegistration = {
            wallet: wallet.toLowerCase(),
            sport: sport || 'football',
            team_name,
            players: players || [],
            influencers: influencers || [],
            season_id: seasonId,
            joined_at: new Date(),
            league_points: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            goals_for: 0,
            goals_against: 0,
            matches_played: 0
        };

        await db.collection("league_registrations").insertOne(newRegistration);

        // Generate Fixtures (Simple Initial Generation)
        // Note: Real fixture generation usually happens in batch via Admin, 
        // but for MVP we might generate them on the fly or just rely on the Seeder.
        // For this task, we will rely on the Seeder to generate fixtures for everyone.

        return res.status(201).json({ success: true, registration: newRegistration });

    } catch (error) {
        console.error("League Register Error:", error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
