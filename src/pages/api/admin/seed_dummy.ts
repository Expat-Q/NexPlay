import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { verifyAdminAuth } from '@/lib/adminAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (!verifyAdminAuth(req, res)) {
        return;
    }

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const tournaments = db.collection('tournaments');

        // Dummy Data matches the "Lobby" view style user wants
        const dummyTournament = {
            name: "Neon City Showdown",
            description: "The ultimate word-connect battle for the crown. Top 8 players fight for glory.",
            bannerImage: "https://i.imgur.com/7J6f3jD.jpeg", // Placeholder cool cyberpunk image or similar
            gameType: 'word-connect',
            status: 'UPCOMING',

            startTime: new Date(Date.now() + 86400000 * 2), // 2 days from now
            commencementDate: new Date(Date.now() + 86400000 * 2),

            maxPlayers: 8,
            currentPlayers: 0,

            entryFee: 0,
            prizePool: "500 USDC",

            socialTasks: [
                {
                    id: "task_1",
                    type: "FOLLOW_X",
                    targetId: "base",
                    targetUrl: "https://twitter.com/base",
                    isRequired: true
                },
                {
                    id: "task_2",
                    type: "LIKE_X",
                    targetId: "Pinned Tweet",
                    targetUrl: "https://twitter.com/base/status/123456",
                    isRequired: false
                }
            ],

            participants: [], // Empty for now
            matches: [],
            currentRound: 1,
            createdAt: new Date(),
        };

        const result = await tournaments.insertOne(dummyTournament);

        res.status(200).json({ success: true, id: result.insertedId, message: "Seeded Neon Showdown" });
    } catch (e) {
        res.status(500).json({ error: e });
    }
}
