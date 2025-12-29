import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const { id } = req.query;
    try {
        const client = await clientPromise;
        const dbName = process.env.MONGODB_DB_NAME || "base_miniapp";
        const db = client.db(dbName);

        const battle = await db.collection("battles").findOne({
            $or: [
                { id: String(id) },
                { battle_id: String(id) }
            ]
        });

        // Also check "base-miniapp" (hyphen) just in case
        const dbHyphen = client.db("base-miniapp");
        const battleHyphen = await dbHyphen.collection("battles").findOne({
            $or: [
                { id: String(id) },
                { battle_id: String(id) }
            ]
        });

        res.status(200).json({
            queryId: id,
            targetDb: dbName,
            foundInTarget: !!battle,
            foundInHyphen: !!battleHyphen,
            dataTarget: battle,
            dataHyphen: battleHyphen
        });
    } catch (e: any) {
        res.status(500).json({ error: e.message });
    }
}
