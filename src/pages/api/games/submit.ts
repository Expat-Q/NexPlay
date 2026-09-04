import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { isAuthorizedWallet } from '@/lib/serverAuth';

// Define Battle Interface locally to avoid import issues
interface Battle {
    id: string;
    battle_id?: string;
    player1: {
        address: string;
        score: number;
        username?: string;
    };
    player2?: {
        address: string;
        score: number;
        username?: string;
    };
    status: 'PENDING' | 'ACTIVE' | 'COMPLETED';
    winner_wallet?: string;
}

const MAX_PERMISSIBLE_SCORE = 50000;

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    const { battleId, playerAddress: pAddress, player_wallet, score } = req.body;
    // Normalize address
    const rawPlayerAddress = pAddress || player_wallet;

    if (!rawPlayerAddress || typeof score !== 'number' || !Number.isFinite(score) || score < 0 || score > MAX_PERMISSIBLE_SCORE) {
        return res.status(400).json({ error: 'Invalid request: Valid address and score (0 - 50,000) are required' });
    }

    if (!isAuthorizedWallet(req, rawPlayerAddress)) {
        return res.status(401).json({ error: 'Unauthorized: Cryptographic session verification failed for this player' });
    }

    // ---------------------------------------------------------
    // ARCADE / SOLO MODE
    // ---------------------------------------------------------
    if (!battleId) {
        const playerAddress = rawPlayerAddress.toLowerCase();

        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
            const squadsCollection = db.collection("squads");
            const usersCol = db.collection("users");

            // Find user's squad (assuming 1 active squad per sport, or just find the main one)
            // The payload might have 'team_id' if sent from game.
            let query: any = { owner_wallet: playerAddress };
            if (req.body.team_id && req.body.team_id !== 'pvp_battle_mode') {
                query = { team_id: req.body.team_id };
            }

            const squad = await squadsCollection.findOne(query);

            if (squad) {
                const currentArcade = squad.arcade_score || 0;

                // ACCUMULATIVE LOGIC: Always add score (Grinding)
                // currentArcade already defined at line 60
                const newArcadeTotal = currentArcade + score;

                // Formula: Score = (Strength + CumulativeArcade) * Multiplier
                const currentVotes = squad.vote_count || 0;
                const strength = squad.team_strength || 50;
                const multiplier = 1.0 + (currentVotes * 0.1);

                const newTotalScore = Math.round((strength + newArcadeTotal) * multiplier);

                // Update Squad
                await squadsCollection.updateOne(
                    { _id: squad._id },
                    {
                        $set: {
                            arcade_score: newArcadeTotal,
                            score: newTotalScore
                        }
                    }
                );
                console.log(`[Arcade] Accumulated Score for ${playerAddress}: +${score}. Total Arcade: ${newArcadeTotal}. New Squad Score: ${newTotalScore}`);
            } // Close if(squad)

            // Award Play XP (+5)
            await usersCol.updateOne(
                { wallet_address: playerAddress },
                { $inc: { xp: 5 } }
            );

            return res.status(200).json({ message: 'Arcade score processed', score });

        } catch (error: any) {
            console.error("Arcade submit error:", error);
            return res.status(500).json({ error: 'Internal Server Error (Arcade)' });
        }
    }

    // ---------------------------------------------------------
    // BATTLE MODE
    // ---------------------------------------------------------

    if (!battleId || !rawPlayerAddress || typeof score !== 'number') {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    const playerAddress = rawPlayerAddress.toLowerCase();

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const battlesCollection = db.collection("battles");
        const usersCol = db.collection("users");

        // 1. Fetch Battle directly from MongoDB
        const battle = await battlesCollection.findOne({
            $or: [
                { id: String(battleId) },
                { battle_id: String(battleId) }
            ]
        }) as unknown as Battle;

        if (!battle) {
            return res.status(404).json({ error: 'Battle not found' });
        }

        if (battle.status === 'COMPLETED') {
            return res.status(400).json({ error: 'Battle already finished' });
        }

        // 2. Identify Player
        const p1Addr = battle.player1.address.toLowerCase();
        const p2Addr = battle.player2?.address.toLowerCase();

        const isPlayer1 = p1Addr === playerAddress;
        const isPlayer2 = p2Addr === playerAddress;

        if (!isPlayer1 && !isPlayer2) {
            return res.status(403).json({ error: 'Not a participant in this battle' });
        }

        // 3. Update Score in MongoDB
        const scoreField = isPlayer1 ? 'player1.score' : 'player2.score';

        // Prevent duplicate play if score already exists (simple check)
        // If we want to allow "retry" we would remove this. 
        // User rules: "play... highest score wins". Usually implies best effort.
        // But if they play turn-based, usually one shot. 
        // Let's allow updating score for now IF battle is not completed? 
        // Actually, preventing spam is good. Let's assume one submission per battle for safety, unless it's 0.
        const currentScore = isPlayer1 ? battle.player1.score : (battle.player2?.score || 0);
        if (currentScore > 0) {
            // Optional: Allow overwrite? For now, strict.
            // return res.status(403).json({ error: 'Score already submitted' });
        }

        await battlesCollection.updateOne(
            { _id: (battle as any)._id },
            { $set: { [scoreField]: score } }
        );

        console.log(`[Submit] Updated score for ${playerAddress}: ${score}`);

        // 4. Check for Completion (Both players have played)
        // We need the *latest* state. We know the current user just submitted `score`.
        // We need to check the *other* user.
        const otherPlayerScore = isPlayer1
            ? (battle.player2?.score || 0)
            : battle.player1.score;

        if (otherPlayerScore > 0) {
            // BOTH PLAYERS HAVE SCORES! FINISH HIM!
            const p1Final = isPlayer1 ? score : battle.player1.score;
            const p2Final = isPlayer1 ? (battle.player2?.score || 0) : score;

            let winner = "DRAW";
            if (p1Final > p2Final) winner = p1Addr;
            if (p2Final > p1Final) winner = p2Addr || ""; // Should exist if score > 0

            await battlesCollection.updateOne(
                { _id: (battle as any)._id },
                {
                    $set: {
                        status: 'COMPLETED',
                        winner_wallet: winner,
                        ended_at: new Date()
                    }
                }
            );

            // 5. Award Win XP
            if (winner !== "DRAW") {
                await usersCol.updateOne(
                    { wallet_address: winner },
                    { $inc: { xp: 10 } }
                );
                console.log(`[Submit] Battle Completed. Winner: ${winner}`);
            }
        }

        // 6. Award Play XP (Always +5 for playing)
        await usersCol.updateOne(
            { wallet_address: playerAddress },
            { $inc: { xp: 5 } }
        );

        return res.status(200).json({ message: 'Score submitted successfully', score });

    } catch (error: any) {
        console.error("Score submission error:", error);
        return res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
}
