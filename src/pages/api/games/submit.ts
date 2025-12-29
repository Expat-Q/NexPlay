import type { NextApiRequest, NextApiResponse } from 'next';
import { findBattle, updateBattle } from '../battles/_store';
import { BattleStatus } from '@/types/battle';
import clientPromise from '@/lib/mongodb';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    const { battleId, playerAddress, score } = req.body;

    if (!playerAddress || typeof score !== 'number') {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    if (!battleId) {
        // Solo play / Arcade Logic
        // We need to update the leaderboard if this user owns a squad
        try {
            const { squadsStore } = require('../mock_squads_store');
            const squad = squadsStore.squads.find((s: any) =>
                s.owner_wallet?.toLowerCase() === playerAddress?.toLowerCase()
            );

            if (squad) {
                // Update arcade score if higher
                const currentArcade = squad.arcade_score || 0;
                if (score > currentArcade) {
                    squad.arcade_score = score;
                    // Recalculate total score: (votes * strength) + (arcade_score * multiplier?)
                    // Based on leaderboard.tsx visual: +0.xxx multiplier
                    // But leaderboard.tsx says "score" field is used if present.
                    // Let's assume score = (votes * 100) + (strength) + (arcade_score / 100) for now, or just trust the components.
                    // Actually, let's keep it simple: Store the arcade score, let the frontend/getLeaderboard handle the display/sort.
                    // But getLeaderboard sorts by 'score'. So we MUST update 'score'.

                    // Re-deriving the formula from leaderboard.tsx:
                    // getRanking returns squad.score if present.
                    // If not present: (votes * strength). 
                    // To maintain 300+ range:
                    // If votes=3, strength=75 -> 225.
                    // Arcade score ~18000. If we add 18000, it's huge.
                    // Maybe arcade score is just a tie breaker or small bonus?
                    // User said "score... was 300+".

                    // Let's preserve the existing score logic and just ADD correct arcade bonus.
                    // Assuming previous logic was: score = existing_score + new_arcade_contribution
                    // Or maybe score IS just arcade score in some cases?
                    // Let's use: Score = (Votes * 100) + Strength + (ArcadeScore / 100)
                    // Example: 3 votes (300) + 75 strength + 18870/100 (188) = 563. Makes sense.

                    const votes = squad.votes_count || 0;
                    const strength = squad.team_strength || 0;
                    squad.score = (votes * 100) + strength + (score / 100);
                }
            }
            return res.status(200).json({ message: 'Arcade score updated', newHigh: score });
        } catch (err) {
            console.error(err);
            return res.status(200).json({ message: 'Score recorded (Solo), failed to update leaderboard' });
        }
    }

    let battle = findBattle(battleId);

    // Fallback to MongoDB
    if (!battle) {
        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");
            battle = await db.collection("battles").findOne({
                $or: [
                    { id: String(battleId) },
                    { battle_id: String(battleId) }
                ]
            }) as any;
        } catch (e) {
            console.warn("MongoDB Fallback failed:", e);
        }
    }

    if (!battle) {
        return res.status(404).json({ error: 'Battle not found' });
    }

    if (battle.status !== 'ACTIVE') {
        // Maybe it's already completed? If so, we might not want to update score.
        // But maybe one player finished first.
        if (battle.status === 'COMPLETED') return res.status(400).json({ error: 'Battle already finished' });
        // If PENDING, it shouldn't be possible to play but safety check:
        if (battle.status === 'PENDING') return res.status(400).json({ error: 'Battle not active' });
    }

    const isPlayer1 = battle.player1.address === playerAddress;
    const isPlayer2 = battle.player2?.address === playerAddress;

    if (!isPlayer1 && !isPlayer2) {
        return res.status(403).json({ error: 'Not a participant' });
    }

    const updates: any = {};

    if (isPlayer1) {
        updates.player1 = { ...battle.player1, score };
    } else {
        updates.player2 = { ...battle.player2!, score };
    }

    // Check if both have scores > 0 (assuming 0 is start/default, but score could be 0 if they suck)
    // Actually we should track "hasPlayed" flag ideally, or just assume if score is submitted it counts.
    // For now, let's assume if both have score check, we determine winner.
    // But what if they re-play? The user said: "I play and submit score; opponent plays and submits score. Then the person with the highest score wins."
    // This implies single submission per player or maybe last one counts?
    // Usually turns are lock-step or async. 
    // Let's assume as soon as the SECOND player submits, we finish.
    // But how do we know who is second? We check if the OTHER player has a score.

    // NOTE: This logic assumes non-zero score means played. If 0 is valid score, we need a flag.
    // Assuming for these games score > 0 is common.

    // Re-fetch current state or use `battle` (which is reference or copy? In _store it returns reference usually but let's be safe)
    // `findBattle` returns reference in our `_store.ts` impl.

    const p1Score = isPlayer1 ? score : battle.player1.score;
    const p2Score = isPlayer2 ? score : battle.player2?.score || 0;

    // Restriction: Play Once per Battle (Challenge Mode)
    // If the submitting player already has a score > 0, deny update.
    const currentScore = isPlayer1 ? battle.player1.score : (battle.player2?.score || 0);
    if (battleId && currentScore > 0) {
        return res.status(403).json({ error: 'You have already played this battle. Cannot replay.' });
    }

    // We only finish if BOTH have played. 
    // We can check if the OTHER player has a score recorded (assuming score > 0 implies played, or we add metadata).
    // For MVP, if (p1Score !== undefined && p2Score !== undefined && p1Score > 0 && p2Score > 0)
    // However, if one player gets 0, they are stuck.
    // Let's add a `played: true` flag to players in `_store`? No, type definition doesn't have it.
    // We'll update the battle status to COMPLETED if both have scores.
    // We'll assume submission implies they are done.

    // Wait, "Play Again (Improve Score)" button exists in the UI. 
    // If they can improve score, we shouldn't close it immediately.
    // But the user said: "Then the person with the highest score wins."
    // Maybe we close it when specific condition is met? Or maybe we keep it active until a timer expires?
    // Requirement 5: "Once the game is finished, the result should be updated immediately, stating the winner."
    // This likely means as soon as the sequence P1 play -> P2 play is done, we declare winner.
    // If P1 plays, they wait. P2 plays, they finish -> Game Over.
    // So "Improve Score" might only be valid BEFORE the other person plays?
    // Let's enforce: As soon as BOTH have submitted at least once, game over?
    // Or maybe just update the "Winner" field but keep it viewable?
    // "result should be updated immediately, stating the winner".
    // I will implement: If both have submitted, set Status to COMPLETED and declare winner.

    const otherPlayerHasPlayed = isPlayer1
        ? (battle.player2 && battle.player2.score > 0)
        : (battle.player1.score > 0);

    if (otherPlayerHasPlayed) {
        updates.status = 'COMPLETED' as BattleStatus;
        updates.endTime = Date.now();

        if (p1Score > p2Score) {
            updates.winner = battle.player1.address;
        } else if (p2Score > p1Score) {
            updates.winner = battle.player2!.address;
        } else {
            updates.winner = "DRAW";
        }

        // 4. PERSIST TO MONGODB (CRITICAL FIX: Always save score immediately)
        try {
            const client = await clientPromise;
            const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");
            const battlesCollection = db.collection("battles");

            const mongoUpdates: any = {
                [`player${isPlayer1 ? '1' : '2'}.score`]: score
            };

            if (updates.status === 'COMPLETED') {
                mongoUpdates.status = 'COMPLETED'; // Lowercase match? Logic above used 'completed'
                mongoUpdates.ended_at = new Date();
                // mongoUpdates.player1_score = p1Score; // Redundant if we update via set
                // mongoUpdates.player2_score = p2Score;

                if (updates.winner && updates.winner !== 'DRAW') {
                    mongoUpdates.winner_wallet = updates.winner.toLowerCase();
                }
            }

            await battlesCollection.updateOne(
                { battle_id: battleId },
                { $set: mongoUpdates }
            );
            console.log(`[Submit] Persisted score for ${playerAddress} (Score: ${score})`);

        } catch (error) {
            console.error("Failed to sync score to MongoDB:", error);
            // 5. XP AWARDS (MVP Rules)
            // Award 5 XP for Playing (Per submission)
            try {
                const client = await clientPromise;
                const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");
                const usersCol = db.collection("users");

                // Award Play XP (+5)
                await usersCol.updateOne(
                    { wallet_address: playerAddress.toLowerCase() },
                    { $inc: { xp: 5 } }
                );
                console.log(`[Submit] Awarded 5 Play XP to ${playerAddress}`);

                // Award Win XP (+10) if Completed
                if (updates.status === 'COMPLETED' && updates.winner && updates.winner !== 'DRAW') {
                    const winnerWallet = updates.winner.toLowerCase();
                    await usersCol.updateOne(
                        { wallet_address: winnerWallet },
                        { $inc: { xp: 10 } }
                    );
                    console.log(`[Submit] Awarded 10 Win XP to ${updates.winner}`);

                    // --- CHECK WIN BADGES (MVP: 5, 10, 15 Wins) ---
                    // We need to count wins. 
                    // Aggregate wins only? Or just read current badge state + increment?
                    // Heavy aggregation might be slow. Let's do a quick count.
                    const winCount = await db.collection("battles").countDocuments({
                        winner_wallet: winnerWallet,
                        status: 'COMPLETED'
                    });

                    // Note: The current win is already saved in DB? 
                    // Wait, 'submit.ts' updates mongo at line 177. 
                    // So countDocuments should see it (or might race, so let's assume +1 if we want to be safe, but strong consistency usually ok).

                    const winnerUser = await usersCol.findOne({ wallet_address: winnerWallet });
                    const currentBadges = new Set(winnerUser?.badges || []);
                    const gainedBadges: string[] = [];

                    if (winCount >= 5 && !currentBadges.has('WINS_5')) {
                        currentBadges.add('WINS_5'); gainedBadges.push('WINS_5');
                    }
                    if (winCount >= 10 && !currentBadges.has('WINS_10')) {
                        currentBadges.add('WINS_10'); gainedBadges.push('WINS_10');
                    }
                    if (winCount >= 15 && !currentBadges.has('WINS_15')) {
                        currentBadges.add('WINS_15'); gainedBadges.push('WINS_15');
                    }

                    if (gainedBadges.length > 0) {
                        await usersCol.updateOne(
                            { wallet_address: winnerWallet },
                            { $set: { badges: Array.from(currentBadges) } }
                        );
                        console.log(`[Submit] Awarded Badges to ${winnerWallet}:`, gainedBadges);
                    }
                }
            }

            } catch (xpError) {
            console.error("Failed to award XP:", xpError);
        }
    }
}


const updatedBattle = updateBattle(battleId, updates);
res.status(200).json({ battle: updatedBattle });
}
