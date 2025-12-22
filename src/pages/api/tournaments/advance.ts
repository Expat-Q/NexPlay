import type { NextApiRequest, NextApiResponse } from 'next';
import { findTournament, updateTournament } from './_store';
import { findBattle } from '../battles/_store'; // Import battle store to check status
import { TournamentMatch, TournamentRound } from '../../../types/tournament';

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

        if (!tournament) {
            return res.status(404).json({ error: 'Tournament not found' });
        }

        // Find the match in the rounds
        let targetRoundIndex = -1;
        let targetMatchIndex = -1;
        let match: TournamentMatch | undefined;

        for (let r = 0; r < tournament.rounds.length; r++) {
            const mIndex = tournament.rounds[r].matches.findIndex(m => m.id === matchId);
            if (mIndex !== -1) {
                targetRoundIndex = r;
                targetMatchIndex = mIndex;
                match = tournament.rounds[r].matches[mIndex];
                break;
            }
        }

        if (!match || targetRoundIndex === -1) {
            return res.status(404).json({ error: 'Match not found' });
        }

        if (match.status === 'COMPLETED') {
            return res.status(200).json({ message: 'Match already completed', tournament });
        }

        // Check the linked battle
        if (!match.battleId) {
            return res.status(400).json({ error: 'Match has no linked battle' });
        }

        const battle = findBattle(match.battleId);
        if (!battle) {
            return res.status(404).json({ error: 'Linked battle not found' });
        }

        if (battle.status !== 'COMPLETED' || !battle.winner) {
            return res.status(400).json({ error: 'Battle is not completed yet' });
        }

        // Determine winner
        const winnerAddress = battle.winner;
        let winnerParticpant = match.player1?.address === winnerAddress ? match.player1 : match.player2;

        // Handle case where winner might not match player1 or player2 exactly (edge case?)
        if (!winnerParticpant && match.player2?.address === winnerAddress) winnerParticpant = match.player2;

        if (!winnerParticpant) {
            // Fallback: This shouldn't happen if battle logic is sound
            console.error("Winner address does not match any participant", winnerAddress, match.player1, match.player2);
            return res.status(500).json({ error: 'Winner mismatch' });
        }

        // Update current match
        match.winner = winnerAddress;
        match.status = 'COMPLETED';

        // Advance to next match
        if (match.nextMatchId) {
            // Find next match
            let nextMatchFound = false;
            for (let r = targetRoundIndex + 1; r < tournament.rounds.length; r++) {
                const mk = tournament.rounds[r].matches.find(m => m.id === match.nextMatchId);
                if (mk) {
                    // Determine if we are p1 or p2 slot in next match
                    // Simple heuristic: If next match has no p1, take p1. Else p2.
                    // A better way would be to pre-assign "Winner of Match X" effectively
                    if (!mk.player1) {
                        mk.player1 = winnerParticpant;
                    } else {
                        mk.player2 = winnerParticpant;
                    }

                    // If both players are now present, set status to PENDING (ready to start)
                    if (mk.player1 && mk.player2) {
                        mk.status = 'PENDING';
                    }
                    nextMatchFound = true;
                    break;
                }
            }
            if (!nextMatchFound) {
                console.warn("Next match not found!", match.nextMatchId);
            }
        } else {
            // No next match -> Tournament Winner!
            tournament.winner = winnerParticpant;
            tournament.status = 'COMPLETED';
        }

        // Update store
        const updatedTournament = updateTournament(tournamentId, {
            rounds: tournament.rounds,
            winner: tournament.winner,
            status: tournament.status
        });

        return res.status(200).json(updatedTournament);

    } else {
        res.setHeader('Allow', ['POST']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
