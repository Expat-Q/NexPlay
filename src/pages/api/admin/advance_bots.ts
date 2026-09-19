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

        // Find the most recent LIVE tournament (or by ID if provided)
        let query: any = { status: 'LIVE' };
        if (req.query.id) {
            const tournamentId = String(req.query.id);
            query = { $or: [{ id: tournamentId }, { slug: tournamentId }] };
            if (ObjectId.isValid(tournamentId)) {
                query.$or.push({ _id: new ObjectId(tournamentId) });
            }
        }
        const tournament = await tournaments.findOne(query, { sort: { createdAt: -1 } });

        if (!tournament) {
            return res.status(404).json({ error: "No matches found to advance." });
        }

        let updates = 0;
        const matches = tournament.matches || [];

        for (let i = 0; i < matches.length; i++) {
            const m = matches[i];

            // Only modify LIVE/active matches in the current bracket logic
            if (m.winner_wallet) continue; // Already done

            // Check P1 & P2 safely
            const isP1Bot = Boolean(m.player1?.username?.includes('Bot') || m.player1?.wallet?.includes('0xBot'));
            const isP2Bot = Boolean(m.player2?.username?.includes('Bot') || m.player2?.wallet?.includes('0xBot'));

            // If Bot hasn't played (score 0), FORCE PLAY
            let p1Score = m.player1?.score || 0;
            let p2Score = m.player2?.score || 0;

            if (isP1Bot && p1Score === 0 && m.player1) {
                p1Score = Math.floor(Math.random() * 5000) + 1000;
                matches[i].player1.score = p1Score;
                updates++;
            }
            if (isP2Bot && p2Score === 0 && m.player2) {
                p2Score = Math.floor(Math.random() * 5000) + 1000;
                matches[i].player2.score = p2Score;
                updates++;
            }

            // EVALUATE WINNER (Copy logic from submit_score, simplified)
            if (p1Score > 0 && p2Score > 0) {
                let winnerWallet = null;
                let winnerObj = null;

                if (p1Score >= p2Score) { // P1 wins tie
                    winnerWallet = m.player1.wallet;
                    winnerObj = m.player1;
                } else {
                    winnerWallet = m.player2.wallet;
                    winnerObj = m.player2;
                }

                matches[i].winner_wallet = winnerWallet;
                matches[i].status = 'COMPLETED';

                // Advance to Next Round
                const nextRound = m.round + 1;
                const matchNum = parseInt(m.id.split('-M')[1]);
                const nextMatchNum = Math.ceil(matchNum / 2);
                const nextMatchId = `R${nextRound}-M${nextMatchNum}`;
                const isNextPlayer1 = (matchNum % 2 !== 0);

                const nextMatchIndex = matches.findIndex((nm: any) => nm.id === nextMatchId);
                if (nextMatchIndex !== -1) {
                    const slot = isNextPlayer1 ? 'player1' : 'player2';
                    matches[nextMatchIndex][slot] = {
                        wallet: winnerObj.wallet,
                        username: winnerObj.username,
                        avatar: winnerObj.avatar,
                        score: 0
                    };
                } else if (m.round === 3) { // Final
                    // Tournament Winner
                    await tournaments.updateOne(
                        { _id: tournament._id },
                        { $set: { status: 'COMPLETED', winner_wallet: winnerWallet } }
                    );
                }
                updates++;
            }
        }

        if (updates > 0) {
            await tournaments.updateOne(
                { _id: tournament._id },
                { $set: { matches: matches } } // Save full matches array
            );
            return res.status(200).json({ success: true, message: `Advanced ${updates} interactions.` });
        }

        return res.status(200).json({ success: true, message: "No bots needed advancing." });

    } catch (e: any) {
        return res.status(500).json({ error: e.message });
    }
}
