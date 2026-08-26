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

        // 1. Generate 8 Participants
        const participants = Array.from({ length: 8 }).map((_, i) => ({
            wallet: `0xUser${i + 1}WalletAddress`,
            username: `CyberWarrior${i + 1}`,
            avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${i}`,
            joinedAt: new Date(),
            seed: i + 1,
            socialsVerified: true
        }));

        // 2. Generate Round 1 Matches
        const matches = [];
        const timestamp = new Date();
        const totalMatches = 4; // 8 players / 2

        for (let i = 0; i < totalMatches; i++) {
            const p1 = participants[i];
            const p2 = participants[7 - i]; // 1 vs 8, 2 vs 7...

            matches.push({
                id: `R1-M${i + 1}`,
                round: 1,
                player1: { wallet: p1.wallet, username: p1.username, avatar: p1.avatar, score: 0 },
                player2: { wallet: p2.wallet, username: p2.username, avatar: p2.avatar, score: 0 },
                winner_wallet: null,
                status: 'LIVE', // Matches are live immediately in this seed
                createdAt: timestamp
            });
        }

        // Generate Round 2 (Semi-Finals)
        for (let i = 0; i < 2; i++) {
            matches.push({
                id: `R2-M${i + 1}`,
                round: 2,
                player1: { placeholder: true },
                player2: { placeholder: true },
                winner_wallet: null,
                status: 'SCHEDULED',
                createdAt: timestamp
            });
        }

        // Generate Round 3 (Final)
        matches.push({
            id: `R3-M1`,
            round: 3,
            player1: { placeholder: true },
            player2: { placeholder: true },
            winner_wallet: null,
            status: 'SCHEDULED',
            createdAt: timestamp
        });

        const dummyTournament = {
            name: "Galactic Championship (LIVE)",
            description: "Top 8 battle for the galaxy title. LIVE NOW.",
            bannerImage: "https://i.imgur.com/7J6f3jD.jpeg",
            gameType: 'word-connect',
            status: 'LIVE', // Directly LIVE

            startTime: new Date(),
            commencementDate: new Date(),

            maxPlayers: 8,
            currentPlayers: 8,

            entryFee: 0,
            prizePool: "1000 USDC",

            socialTasks: [], // No tasks for this demo

            participants: participants,
            matches: matches,
            currentRound: 1,
            createdAt: new Date(),
        };

        const result = await tournaments.insertOne(dummyTournament);

        res.status(200).json({ success: true, id: result.insertedId, message: "Seeded LIVE Tournament with Bracket" });
    } catch (e) {
        res.status(500).json({ error: e });
    }
}
