import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const {
            name,
            description,
            bannerImage,
            gameType,
            maxPlayers,
            entryFee,
            prizePool,
            startTime,
            socialTasks
        } = req.body;

        if (!name || !maxPlayers || !startTime) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");
        const tournamentsCollection = db.collection('tournaments');

        const newTournament = {
            name,
            description: description || '',
            bannerImage: bannerImage || '/images/tournament-placeholder.jpg',
            gameType: gameType || 'word-connect',
            status: 'UPCOMING', // Default status

            startTime: new Date(startTime),
            commencementDate: new Date(startTime), // Can be different if needed

            maxPlayers: Number(maxPlayers),
            currentPlayers: 0,

            entryFee: Number(entryFee || 0),
            prizePool: prizePool || "0 USDC",

            socialTasks: socialTasks || [], // Array of { id, type, targetId, isRequired }

            participants: [],
            matches: [],
            currentRound: 1,

            createdAt: new Date(),
        };

        const result = await tournamentsCollection.insertOne(newTournament);

        return res.status(201).json({
            success: true,
            tournament: { _id: result.insertedId, ...newTournament },
            message: 'Tournament created successfully'
        });

    } catch (error) {
        console.error('Error creating tournament:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
