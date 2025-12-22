import type { NextApiRequest, NextApiResponse } from 'next';
import { findTournament, updateTournament } from './_store';
import { TournamentParticipant } from '../../../types/tournament';

export default function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method === 'POST') {
        const { tournamentId, address, twitterHandle, avatar } = req.body;

        if (!tournamentId || !address) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const tournament = findTournament(tournamentId);

        if (!tournament) {
            return res.status(404).json({ error: 'Tournament not found' });
        }

        if (tournament.status !== 'OPEN') {
            return res.status(400).json({ error: 'Tournament is not open for joining' });
        }

        if (tournament.participants.length >= tournament.size) {
            return res.status(400).json({ error: 'Tournament is full' });
        }

        if (tournament.participants.some(p => p.address === address)) {
            return res.status(400).json({ error: 'Already joined' });
        }

        const newParticipant: TournamentParticipant = {
            address,
            twitterHandle,
            avatar
        };

        const updatedTournament = updateTournament(tournamentId, {
            participants: [...tournament.participants, newParticipant]
        });

        return res.status(200).json(updatedTournament);
    } else {
        res.setHeader('Allow', ['POST']);
        res.status(405).end(`Method ${req.method} Not Allowed`);
    }
}
