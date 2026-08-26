import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { logAdminAction } from '@/lib/audit';
import { verifyAdminAuth } from '@/lib/adminAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (!verifyAdminAuth(req, res)) {
        return;
    }

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");

        // Delete ALL tournaments
        const result = await db.collection('tournaments').deleteMany({});

        await logAdminAction('RESET_TOURNAMENTS', {
            deletedCount: result.deletedCount,
            user: 'admin' // In prod, get from session
        });

        return res.status(200).json({
            success: true,
            message: `Deleted ${result.deletedCount} tournaments. System Clean.`
        });

    } catch (e: any) {
        return res.status(500).json({ error: e.message });
    }
}
