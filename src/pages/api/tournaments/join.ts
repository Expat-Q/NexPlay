import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { tournamentId, userWallet, username, avatar } = req.body;

        if (!tournamentId || !userWallet || !username) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");
        const tournamentsCollection = db.collection('tournaments');

        // 1. Fetch Tournament
        const tournament = await tournamentsCollection.findOne({
            _id: new ObjectId(tournamentId)
        });

        if (!tournament) {
            return res.status(404).json({ error: 'Tournament not found' });
        }

        // 3. Check if already joined (Optimistic Check, DB will also enforce unique constraint if we added it, but for now logic checks)
        const alreadyJoined = tournament.participants?.some((p: any) => p.wallet?.toLowerCase() === userWallet.toLowerCase());
        if (alreadyJoined) {
            return res.status(400).json({ error: 'Already joined this tournament' });
        }

        // 4. Prepare Participant
        const newParticipant = {
            wallet: userWallet.toLowerCase(),
            username,
            avatar,
            joinedAt: new Date(),
            seed: (tournament.currentPlayers || 0) + 1,
            socialsVerified: true
        };

        // 5. ATOMIC JOIN (Concurrency Fix)
        // We attempt to push to participants ONLY if array length < maxPlayers
        const joinResult = await tournamentsCollection.updateOne(
            {
                _id: new ObjectId(tournamentId),
                status: 'UPCOMING',
                $expr: { $lt: [{ $size: "$participants" }, "$maxPlayers"] }
            },
            {
                $push: { participants: newParticipant } as any,
                $inc: { currentPlayers: 1 }
            }
        );

        if (joinResult.modifiedCount === 0) {
            // Check why it failed
            const updatedT = await tournamentsCollection.findOne({ _id: new ObjectId(tournamentId) });
            if (!updatedT) return res.status(404).json({ error: 'Tournament not found' });
            if (updatedT.participants.length >= updatedT.maxPlayers) return res.status(400).json({ error: 'Tournament just filled up!' });
            if (updatedT.status !== 'UPCOMING') return res.status(400).json({ error: 'Tournament no longer upcoming' });
            return res.status(500).json({ error: 'Join failed due to race condition. Try again.' });
        }

        // 6. AUTO-LOCK & MATCH GENERATION Logic
        // We just successfully added a player. Now check if we hit the cap.
        // We need to fetch again to get the full list for seeding.
        // (Optimally we could use findOneAndUpdate but sticking to this flow for readability)
        const finalTournament = await tournamentsCollection.findOne({ _id: new ObjectId(tournamentId) });

        if (finalTournament && finalTournament.participants.length >= finalTournament.maxPlayers) {

            const allParticipants = finalTournament.participants;
            // Sort by seed
            allParticipants.sort((a: any, b: any) => a.seed - b.seed);

            const matches: any[] = [];
            const timestamp = new Date();
            const totalPlayers = finalTournament.maxPlayers;
            const totalRounds = Math.log2(totalPlayers); // e.g., 3 for 8 players

            // Helper: Create empty player placeholder
            const emptyPlayer = { wallet: null, username: null, avatar: null, score: 0 };

            // GENERATE ALL ROUNDS
            for (let r = 1; r <= totalRounds; r++) {
                const matchesInRound = totalPlayers / Math.pow(2, r);

                for (let m = 1; m <= matchesInRound; m++) {
                    const matchId = `R${r}-M${m}`;

                    let p1 = emptyPlayer;
                    let p2 = emptyPlayer;

                    // Round 1: Populate with actual players
                    if (r === 1) {
                        // Seeding Logic: 
                        // Match 1: Seed 1 vs Seed 8
                        // Match 2: Seed 2 vs Seed 7
                        // ... generic: Seed k vs Seed (N+1-k)
                        const seed1 = m;
                        const seed2 = totalPlayers - m + 1;

                        // Find players with these seeds
                        // Note: seed property was added 1-indexed in step 5
                        const player1Obj = allParticipants.find((p: any) => p.seed === seed1);
                        const player2Obj = allParticipants.find((p: any) => p.seed === seed2);

                        if (player1Obj) p1 = { ...player1Obj, score: 0 };
                        if (player2Obj) p2 = { ...player2Obj, score: 0 };
                    }

                    matches.push({
                        id: matchId,
                        round: r,
                        player1: p1,
                        player2: p2,
                        winner_wallet: null,
                        status: r === 1 ? 'PENDING' : 'SCHEDULED', // R1 is ready, others wait
                        createdAt: timestamp
                    });
                }
            }

            await tournamentsCollection.updateOne(
                { _id: new ObjectId(tournamentId) },
                {
                    $set: {
                        status: 'LIVE', // AUTO-START: Immediately Go Live
                        matches: matches
                    }
                }
            );
            console.log(`[Tournament] ${tournamentId} AUTO-STARTED (LIVE) & Generated ${matches.length} matches.`);
        }

        // Return success for the join
        // If we just locked it, the user will see 'LOCKED' on next refresh
        return res.status(200).json({
            success: true,
            message: 'Joined successfully',
            participant: newParticipant
        });

    } catch (error) {
        console.error('Error joining tournament:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
