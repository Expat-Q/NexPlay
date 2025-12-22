import type { NextApiRequest, NextApiResponse } from 'next';
import { findTournament, updateTournament } from './_store';
import { TournamentMatch, TournamentRound, TournamentParticipant } from '../../../types/tournament';

export default function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'POST') {
        const { tournamentId } = req.body;

        if (!tournamentId) {
            return res.status(400).json({ error: 'Missing tournamentId' });
        }

        const tournament = findTournament(tournamentId);

        if (!tournament) {
            return res.status(404).json({ error: 'Tournament not found' });
        }

        if (tournament.status !== 'OPEN') {
            return res.status(400).json({ error: 'Tournament already started or completed' });
        }

        if (tournament.participants.length < tournament.size) {
            // allowing start if we have at least 2 for testing, but ideally should be full
            if (tournament.participants.length < 2) {
                return res.status(400).json({ error: 'Not enough participants' });
            }
            // For now, let's strictly enforce full size or power of 2
            if (tournament.participants.length !== tournament.size) {
                // TODO: Implement BYE logic if not full
                return res.status(400).json({ error: `Need exactly ${tournament.size} players to start` });
            }
        }

        // Shuffle participants
        const shuffled = [...tournament.participants].sort(() => Math.random() - 0.5);

        // Generate Bracket
        const rounds: TournamentRound[] = [];
        const size = tournament.size;

        if (size === 4) {
            // Round 1 (Semi-Finals) - 2 matches
            // Match 1: P1 vs P2 -> To Match 3
            // Match 2: P3 vs P4 -> To Match 3

            // Round 2 (Final) - 1 match
            // Match 3: Winner M1 vs Winner M2

            const match3: TournamentMatch = {
                id: `match_${Date.now()}_3`,
                roundId: 2,
                status: 'SCHEDULED'
            };

            const match1: TournamentMatch = {
                id: `match_${Date.now()}_1`,
                roundId: 1,
                nextMatchId: match3.id,
                player1: shuffled[0],
                player2: shuffled[1],
                status: 'PENDING'
            };

            const match2: TournamentMatch = {
                id: `match_${Date.now()}_2`,
                roundId: 1,
                nextMatchId: match3.id,
                player1: shuffled[2],
                player2: shuffled[3],
                status: 'PENDING'
            };

            rounds.push({ id: 1, name: "Semi-Finals", matches: [match1, match2] });
            rounds.push({ id: 2, name: "Final", matches: [match3] });

        } else if (size === 8) {
            // Quarter Finals (4 matches) -> Semi Finals (2 matches) -> Final (1 match)

            // Final
            const match7: TournamentMatch = { id: `match_${Date.now()}_7`, roundId: 3, status: 'SCHEDULED' };

            // Semis
            const match5: TournamentMatch = { id: `match_${Date.now()}_5`, roundId: 2, nextMatchId: match7.id, status: 'SCHEDULED' };
            const match6: TournamentMatch = { id: `match_${Date.now()}_6`, roundId: 2, nextMatchId: match7.id, status: 'SCHEDULED' };

            // Quarters
            const match1: TournamentMatch = { id: `match_${Date.now()}_1`, roundId: 1, nextMatchId: match5.id, player1: shuffled[0], player2: shuffled[1], status: 'PENDING' };
            const match2: TournamentMatch = { id: `match_${Date.now()}_2`, roundId: 1, nextMatchId: match5.id, player1: shuffled[2], player2: shuffled[3], status: 'PENDING' };
            const match3: TournamentMatch = { id: `match_${Date.now()}_3`, roundId: 1, nextMatchId: match6.id, player1: shuffled[4], player2: shuffled[5], status: 'PENDING' };
            const match4: TournamentMatch = { id: `match_${Date.now()}_4`, roundId: 1, nextMatchId: match6.id, player1: shuffled[6], player2: shuffled[7], status: 'PENDING' };

            rounds.push({ id: 1, name: "Quarter-Finals", matches: [match1, match2, match3, match4] });
            rounds.push({ id: 2, name: "Semi-Finals", matches: [match5, match6] });
            rounds.push({ id: 3, name: "Final", matches: [match7] });
        } else {
            return res.status(400).json({ error: 'Unsupported tournament size' });
        }

        const updatedTournament = updateTournament(tournamentId, {
            status: 'ACTIVE',
            rounds: rounds
        });

        return res.status(200).json(updatedTournament);

    } else {
        res.setHeader('Allow', ['POST']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
