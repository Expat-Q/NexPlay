import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { verifyAdminAuth } from '@/lib/adminAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (!verifyAdminAuth(req, res)) {
        return;
    }

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const tournaments = db.collection('tournaments');

        // Find matches that need fixing
        // Assuming we are fixing the latest LIVE/LOCKED one
        const tournament = await tournaments.findOne({ status: { $in: ['LIVE', 'LOCKED'] } }, { sort: { createdAt: -1 } });

        if (!tournament) {
            return res.status(404).json({ error: "No active tournament found" });
        }

        let matches = tournament.matches || [];
        let modified = false;

        // 1. Ensure Structure Exists (For 8 Players: 4 QF, 2 SF, 1 F)
        // IDs: R1-M1..4, R2-M1..2, R3-M1
        const requiredIds = ['R2-M1', 'R2-M2', 'R3-M1'];

        requiredIds.forEach(id => {
            const exists = matches.find((m: any) => m.id === id);
            if (!exists) {
                const round = parseInt(id.charAt(1));
                matches.push({
                    id: id,
                    round: round,
                    player1: { wallet: null, username: 'TBD', score: 0, avatar: null },
                    player2: { wallet: null, username: 'TBD', score: 0, avatar: null },
                    winner_wallet: null,
                    status: 'PENDING',
                    createdAt: new Date()
                });
                modified = true;
                console.log(`[Fix] Created missing match ${id}`);
            }
        });

        // 2. Re-Run Advancement Logic
        // Determine advancement for ALL completed matches
        for (const m of matches) {
            if (m.winner_wallet) {
                // Determine next slot
                const nextRound = m.round + 1;
                // Only advance if next round <= 3 (Final is 3)
                if (nextRound > 3) continue;

                const matchNum = parseInt(m.id.split('-M')[1]);
                const nextMatchNum = Math.ceil(matchNum / 2);
                const nextMatchId = `R${nextRound}-M${nextMatchNum}`;
                const isNextPlayer1 = (matchNum % 2 !== 0);

                const nextMatchIndex = matches.findIndex((nm: any) => nm.id === nextMatchId);

                if (nextMatchIndex !== -1) {
                    const nextMatch = matches[nextMatchIndex];
                    const slot = isNextPlayer1 ? 'player1' : 'player2';
                    const winnerObj = m.winner_wallet === m.player1.wallet ? m.player1 : m.player2;

                    // Only update if empty or different (prevent overwriting active score if already advanced?)
                    // Actually, if advanced, we should ensure it matches this winner. 
                    // But for "Fix", let's overwrite to ensure consistency.
                    // Preserve score if it was already set? 
                    // If TBD, overwrite.

                    if (nextMatch[slot].wallet !== winnerObj.wallet) {
                        matches[nextMatchIndex][slot] = {
                            wallet: winnerObj.wallet,
                            username: winnerObj.username,
                            avatar: winnerObj.avatar,
                            score: matches[nextMatchIndex][slot].score || 0 // Keep score if they started playing ?? Unlikely if wallet mismatch
                        };
                        modified = true;
                        console.log(`[Fix] Advanced ${winnerObj.username} to ${nextMatchId}`);
                    }
                }
            }
        }

        if (modified) {
            await tournaments.updateOne(
                { _id: tournament._id },
                { $set: { matches: matches } }
            );
            return res.status(200).json({ success: true, message: "Bracket structure repaired and winners advanced." });
        } else {
            return res.status(200).json({ success: true, message: "Bracket structure appears correct." });
        }

    } catch (e: any) {
        return res.status(500).json({ error: e.message });
    }
}
