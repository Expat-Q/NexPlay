import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { verifyAdminAuth } from '@/lib/adminAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const configCollection = db.collection("config");

        if (req.method === 'GET') {
            const config = await configCollection.findOne({ type: 'app_config' });
            // Return default if not found
            const responseConfig = config || {
                prizePool: {
                    total: "0.25 ETH",
                    first: "0.1 ETH",
                    second: "0.075 ETH",
                    third: "0.05 ETH",
                    others: "0.025 ETH"
                },
                isActive: true,
                seasonId: 'season_1'
            };
            return res.status(200).json({ config: responseConfig });
        }

        if (req.method === 'POST') {
            if (!verifyAdminAuth(req, res)) {
                return;
            }
            const { prizePool, seasonId, isActive } = req.body;

            const updateData: any = {};
            if (prizePool) updateData.prizePool = prizePool;
            if (seasonId) updateData.seasonId = seasonId;
            if (typeof isActive === 'boolean') updateData.isActive = isActive;
            updateData.type = 'app_config';

            // Upsert the config
            await configCollection.updateOne(
                { type: 'app_config' },
                { $set: updateData },
                { upsert: true }
            );

            const updatedConfig = await configCollection.findOne({ type: 'app_config' });

            return res.status(200).json({
                success: true,
                config: updatedConfig,
                message: 'Configuration updated successfully'
            });
        }

        return res.status(405).json({ error: 'Method not allowed' });
    } catch (error) {
        console.error("Error in admin/config API:", error);
        return res.status(500).json({
            error: "Internal server error",
            details: error instanceof Error ? error.message : "Unknown error"
        });
    }
}
