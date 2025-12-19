import type { NextApiRequest, NextApiResponse } from 'next';
import { findBattle, updateBattle } from './_store';
import { fetchTwitterStats, validatePost } from '../../../lib/battleLogic';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    const { battleId, playerAddress, postUrl } = req.body;

    if (!battleId || !playerAddress || !postUrl) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    const battle = findBattle(battleId);
    if (!battle) {
        return res.status(404).json({ error: 'Battle not found' });
    }

    // Determine which player is submitting
    const isPlayer1 = battle.player1.address === playerAddress;
    let isPlayer2 = battle.player2?.address === playerAddress;
    const isP2Claiming = !isPlayer1 && !isPlayer2 && battle.player2?.address === 'waiting...';

    if (!isPlayer1 && !isPlayer2 && !isP2Claiming) {
        return res.status(403).json({ error: 'Not a participant in this battle' });
    }

    // Fetch initial stats
    const snapshot = await fetchTwitterStats(postUrl);

    // Update Player
    const updates: any = {};

    if (isPlayer1) {
        updates.player1 = {
            ...battle.player1,
            postId: postUrl,
            initialSnapshot: snapshot,
            currentSnapshot: snapshot, // Starts equal
            score: 0
        };
    } else if (isPlayer2 || isP2Claiming) {
        // If claiming, we also update the address
        updates.player2 = {
            ...battle.player2,
            address: playerAddress, // Set the real address
            postId: postUrl,
            initialSnapshot: snapshot,
            currentSnapshot: snapshot,
            score: 0
        };
    }

    // Check if both have joined/submitted to START the battle
    const p1Ready = isPlayer1 || battle.player1.postId;
    const p2Ready = isPlayer2 || (battle.player2 && battle.player2.postId);

    if (p1Ready && p2Ready && battle.status === 'PENDING') {
        updates.status = 'ACTIVE';
        updates.startTime = Date.now();
        updates.endTime = Date.now() + 24 * 60 * 60 * 1000;
    }

    const updatedBattle = updateBattle(battleId, updates);
    res.status(200).json(updatedBattle);
}
