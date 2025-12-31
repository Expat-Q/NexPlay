import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");
        const tournamentsCollection = db.collection('tournaments');

        // Optional filter: status
        const { status } = req.query;
        let query: any = {};

        if (status) {
            query.status = status;
        } else {
            // Default: Show Upcoming, Live, and Locked. Hide Completed/Cancelled unless asked?
            // actually, frontend usually wants active ones.
            query.status = { $in: ['UPCOMING', 'LOCKED', 'LIVE', 'COMPLETED'] };
        }

        const tournaments = await tournamentsCollection.find(query)
            .sort({ startTime: 1 }) // Closest first
            .toArray();

        return res.status(200).json({
            success: true,
            tournaments
        });

    } catch (error) {
        console.error('Error fetching tournaments:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
