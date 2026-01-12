
import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { getCurrentSeason } from '@/lib/season';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    try {
        const client = await clientPromise;
        const seasonId = await getCurrentSeason();
        const envDbName = process.env.MONGODB_DB_NAME;

        // Check "baseminiappv2" (Used by Code)
        const dbV2 = client.db("baseminiappv2");
        const countV2 = await dbV2.collection("league_registrations").countDocuments({ season_id: seasonId });
        const allV2 = await dbV2.collection("league_registrations").countDocuments({});

        // Check "base-miniapp" (Used by Legacy/Season)
        const dbLegacy = client.db("base-miniapp");
        const countLegacy = await dbLegacy.collection("league_registrations").countDocuments({ season_id: seasonId });

        // Check "test" or default
        const dbDefault = client.db();
        const defaultName = dbDefault.databaseName;
        const countDefault = await dbDefault.collection("league_registrations").countDocuments({});

        return res.status(200).json({
            seasonId,
            envDbName,
            v2: {
                name: "baseminiappv2",
                count_season: countV2,
                count_total: allV2
            },
            legacy: {
                name: "base-miniapp",
                count_season: countLegacy
            },
            default: {
                name: defaultName,
                count: countDefault
            }
        });

    } catch (error: any) {
        return res.status(500).json({ error: error.message });
    }
}
