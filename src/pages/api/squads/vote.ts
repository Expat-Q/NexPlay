import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { team_id, voter_wallet, amount_wei, tx_hash, block_number } = req.body;

        if (!team_id || !voter_wallet || !tx_hash) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");
        const votesCollection = db.collection('votes');
        const squadsCollection = db.collection('squads');
        const pendingTxCollection = db.collection('pending_tx');

        // Check for duplicate vote
        const existingVote = await votesCollection.findOne({
            voter_wallet: voter_wallet.toLowerCase(),
            team_id: team_id
        });

        if (existingVote) {
            return res.status(403).json({ error: 'You have already voted for this squad.' });
        }

        // Insert Vote
        const voteData = {
            tx_hash,
            voter_wallet: voter_wallet.toLowerCase(),
            team_id,
            amount_wei,
            block_number,
            timestamp: new Date()
        };

        await votesCollection.insertOne(voteData);

        // Mark pending transaction as resolved
        await pendingTxCollection.updateOne(
            { tx_hash, resolved: false },
            { $set: { resolved: true, success: true } }
        );

        // 0. Cache Control
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

        // IMPORTANT: Update Squad Score and Vote Count
        // Score Rule: (Strength + Cumulative Arcade) * Multiplier
        // Multiplier = 1.0 + (Votes * 0.1)

        // 1. Fetch current squad
        const currentSquad = await squadsCollection.findOne({ team_id: team_id });
        if (!currentSquad) {
            return res.status(404).json({ error: 'Squad not found' });
        }

        const newVoteCount = (currentSquad.vote_count || 0) + 1;
        const strength = currentSquad.team_strength || 50;
        const arcade = currentSquad.arcade_score || 0;

        const multiplier = 1.0 + (newVoteCount * 0.1);
        const newScore = Math.round((strength + arcade) * multiplier);

        const updateResult = await squadsCollection.findOneAndUpdate(
            { team_id: team_id },
            {
                $set: {
                    vote_count: newVoteCount,
                    score: newScore
                }
            },
            { returnDocument: 'after' }
        );

        let squad = updateResult?.value || updateResult; // Handle different driver versions

        if (!squad) {
            // Fallback fetch if returnDocument fails
            squad = await squadsCollection.findOne({ team_id: team_id });
        }

        console.log(`[VOTE] Vote recorded for squad ${team_id}. New Score: ${squad?.score}, Votes: ${squad?.vote_count}`);

        return res.status(200).json({
            success: true,
            squad: squad,
            message: 'Vote recorded successfully'
        });

    } catch (error: any) {
        console.error('Error processing vote:', error);
        // Handle unique constraint violation just in case
        if (error.code === 11000) {
            return res.status(403).json({ error: 'You have already voted for this squad.' });
        }
        return res.status(500).json({ error: 'Internal server error' });
    }
}
