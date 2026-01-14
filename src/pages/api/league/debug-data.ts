import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        const currentSeason = await getCurrentSeason();

        const registrations = await db.collection("league_registrations").find({ season_id: currentSeason }).toArray();
        const fixtures = await db.collection("league_fixtures").find({ season_id: currentSeason }).limit(50).toArray();
        const botCount = await db.collection("league_registrations").countDocuments({ season_id: currentSeason, is_bot: true });

        // Check raw collections (ignoring season) to see if data exists anywhere
        const totalRegs = await db.collection("league_registrations").countDocuments({});
        const totalFixtures = await db.collection("league_fixtures").countDocuments({});

        return res.status(200).json({
            success: true,
            info: "Debug Data",
            currentSeason,
            counts: {
                currentSeasonRegistrations: registrations.length,
                currentSeasonFixtures: fixtures.length,
                currentSeasonBots: botCount,
                totalRegistrationsInDB: totalRegs,
                totalFixturesInDB: totalFixtures
            },
            sampleRegistrations: registrations.slice(0, 5),
            sampleFixtures: fixtures.slice(0, 5)
        });

    } catch (error: any) {
        return res.status(500).json({ error: error.message });
    }
}
