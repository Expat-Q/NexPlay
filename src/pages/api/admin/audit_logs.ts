import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");

        const logs = await db.collection('audit_logs')
            .find({})
            .sort({ timestamp: -1 })
            .limit(100)
            .toArray();

        return res.status(200).json({ success: true, logs });

    } catch (e: any) {
        return res.status(500).json({ error: e.message });
    }
}
