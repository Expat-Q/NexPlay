import { NextApiRequest, NextApiResponse } from 'next';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { tournamentId, taskId, userWallet } = req.body;

        if (!tournamentId || !taskId) {
            return res.status(400).json({ error: 'Missing parameters' });
        }

        // OPTIMISTIC VERIFICATION LOGIC
        // In a real strict system, we would call Twitter API here.
        // For MVP "Open Link" logic, we just assume success if they hit this endpoint.

        console.log(`[Social Verify] User ${userWallet} verified task ${taskId} for tournament ${tournamentId}`);

        return res.status(200).json({
            success: true,
            verified: true,
            message: 'Task verified'
        });

    } catch (error) {
        console.error('Error verifying task:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}
