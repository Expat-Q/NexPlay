import type { NextApiRequest, NextApiResponse } from 'next';
import { findTournament, updateTournament } from './_store';
import { addBattle } from '../battles/_store';
import { Battle } from '../../../types/battle';
import { TournamentMatch } from '../../../types/tournament';

export default function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'POST') {
        const { tournamentId, matchId } = req.body;

        if (!tournamentId || !matchId) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const tournament = findTournament(tournamentId);
        if (!tournament) return res.status(404).json({ error: 'Tournament not found' });

        // Find Match
        let match: TournamentMatch | undefined;
        for (const round of tournament.rounds) {
            match = round.matches.find(m => m.id === matchId);
            if (match) break;
        }

        if (!match) return res.status(404).json({ error: 'Match not found' });

        if (!match.player1 || !match.player2) {
            return res.status(400).json({ error: 'Match does not have two players yet' });
        }

        if (match.battleId) {
            return res.status(200).json({ battleId: match.battleId, message: "Battle already exists" });
        }

        // Create Battle with Tournament Link
        const newBattle: Battle = {
            id: `battle_${Date.now()}_${matchId}`,
            sport: tournament.sport,
            status: 'ACTIVE',
            createdAt: Date.now(),
            rulesAccepted: true,
            player1: {
                address: match.player1.address,
                twitterHandle: match.player1.twitterHandle || 'Player 1',
                score: 0
            },
            player2: {
                address: match.player2.address,
                twitterHandle: match.player2.twitterHandle || 'Player 2',
                score: 0
            },
            tournamentId, // LINKED
            matchId       // LINKED
        };

        addBattle(newBattle);

        // Update Match
        match.battleId = newBattle.id;
        match.status = 'IN_PROGRESS';

        // Persist
        updateTournament(tournamentId, { rounds: tournament.rounds });

        return res.status(200).json({ battleId: newBattle.id });

    } else {
        res.setHeader('Allow', ['POST']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
