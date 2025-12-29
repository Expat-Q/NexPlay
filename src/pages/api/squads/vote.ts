import { NextApiRequest, NextApiResponse } from 'next';
import { squadsStore } from '../../api/mock_squads_store';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { team_id, voter_wallet, amount_wei, tx_hash, block_number } = req.body;

        if (!team_id || !voter_wallet || !tx_hash) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        // Get fresh data
        const currentSquads = squadsStore.squads;
        const squadIndex = currentSquads.findIndex((s: any) => s.team_id === team_id);

        if (squadIndex === -1) {
            return res.status(404).json({ error: 'Squad not found' });
        }

        // Check if user has already voted for ANY squad this season (Strict 1 vote per season)
        const hasVotedAlready = currentSquads.some((s: any) =>
            s.voters && s.voters.includes(voter_wallet)
        );

        if (hasVotedAlready) {
            return res.status(403).json({ error: 'You have already used your 1 vote for this season.' });
        }

        // Update squad stats
        const squad = currentSquads[squadIndex];

        // Increment vote count
        squad.vote_count = (squad.vote_count || 0) + 1;

        // Add to voters list
        if (!squad.voters) squad.voters = [];
        squad.voters.push(voter_wallet);

        // Add score (+100 for a vote)
        squad.score = (squad.score || 0) + 100;

        // Update the store
        currentSquads[squadIndex] = squad;
        squadsStore.squads = currentSquads; // TRIGGER SAVE

        console.log(`[VOTE] Vote recorded for squad ${team_id}. New Score: ${squad.score}, Votes: ${squad.vote_count}`);

        return res.status(200).json({
            success: true,
            squad: squad,
            message: 'Vote recorded successfully'
        });

    } catch (error) {
        console.error('Error processing vote:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
