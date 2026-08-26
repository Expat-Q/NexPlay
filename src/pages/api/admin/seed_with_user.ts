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

        const userWallet = req.query.wallet || req.body.wallet;

        if (!userWallet) {
            return res.status(400).json({ error: "Please provide 'wallet' query parameter" });
        }

        // 1. Generate 8 Participants
        const participants = Array.from({ length: 8 }).map((_, i) => {
            if (i === 0) {
                // The User
                return {
                    wallet: userWallet,
                    username: "YOU (Hero)", // Distinct name
                    avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=hero",
                    joinedAt: new Date(),
                    seed: 1,
                    socialsVerified: true
                };
            }
            return {
                wallet: `0xBot${i + 1}Address`,
                username: `Bot Player ${i + 1}`,
                avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${i}`,
                joinedAt: new Date(),
                seed: i + 1,
                socialsVerified: true
            };
        });

        // 2. Generate Round 1 Matches
        const matches = [];
        const timestamp = new Date();
        const totalMatches = 4;

        for (let i = 0; i < totalMatches; i++) {
            const p1 = participants[i];
            const p2 = participants[7 - i]; // 1 vs 8, 2 vs 7...

            matches.push({
                id: `R1-M${i + 1}`,
                round: 1,
                player1: { wallet: p1.wallet, username: p1.username, avatar: p1.avatar, score: 0 },
                player2: { wallet: p2.wallet, username: p2.username, avatar: p2.avatar, score: 0 },
                winner_wallet: null,
                status: 'LIVE',
                createdAt: timestamp
            });
        }

        const tournamentName = `Hero's Journey #${Math.floor(Math.random() * 1000)}`;

        const dummyTournament = {
            name: tournamentName,
            description: "A seeded tournament waiting for your victory.",
            bannerImage: "https://i.imgur.com/7J6f3jD.jpeg", // Cyberpunk city
            gameType: 'word-connect',
            status: 'LIVE',

            startTime: new Date(),
            commencementDate: new Date(),

            maxPlayers: 8,
            currentPlayers: 8,

            entryFee: 0,
            prizePool: "5000 USDC",

            socialTasks: [],

            participants: participants,
            matches: matches,
            currentRound: 1,
            createdAt: new Date(),
        };

        const result = await tournaments.insertOne(dummyTournament);

        res.status(200).json({
            success: true,
            id: result.insertedId,
            message: `Seeded Tournament '${tournamentName}' with YOU as Player 1.`
        });
    } catch (e) {
        res.status(500).json({ error: e });
    }
}
