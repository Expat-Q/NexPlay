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

        // 1. Generate 4 Participants
        const participants = Array.from({ length: 4 }).map((_, i) => ({
            wallet: `0xUser${i + 1}WalletAddress`,
            username: `Player${i + 1}`,
            avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=user${i}`,
            joinedAt: new Date(),
            seed: i + 1,
            socialsVerified: true
        }));

        // 2. Generate 4-Player Bracket (2 Rounds)
        // Round 1 (Semis) - 2 Matches
        const matches = [];
        const timestamp = new Date();

        for (let i = 0; i < 2; i++) {
            matches.push({
                id: `R1-M${i + 1}`,
                round: 1,
                player1: participants[i * 2],
                player2: participants[i * 2 + 1],
                winner_wallet: null,
                status: 'PENDING',
                createdAt: timestamp,
                nextMatchId: `R2-M1`
            });
        }

        // Round 2 (Final) - 1 Match
        matches.push({
            id: `R2-M1`,
            round: 2,
            player1: { placeholder: true }, // Waiting for winners
            player2: { placeholder: true },
            winner_wallet: null,
            status: 'SCHEDULED',
            createdAt: timestamp
        });

        const tournament = {
            name: "Quad Blitz Arena",
            description: "Fast-paced 4-player tournament.",
            bannerImage: "https://i.imgur.com/7J6f3jD.jpeg",
            gameType: 'word-connect',
            status: 'LIVE',
            startTime: new Date(),
            commencementDate: new Date(),
            maxPlayers: 4,
            currentPlayers: 4,
            entryFee: 0,
            prizePool: "200 USDC",
            socialTasks: [],
            participants: participants,
            matches: matches,
            currentRound: 1,
            createdAt: new Date(),
        };

        const result = await tournaments.insertOne(tournament);

        res.status(200).json({ success: true, id: result.insertedId, message: "Seeded 4-Player LIVE Tournament" });
    } catch (e) {
        res.status(500).json({ error: e });
    }
}
