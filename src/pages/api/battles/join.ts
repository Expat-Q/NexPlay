import type { NextApiRequest, NextApiResponse } from 'next';
import { findBattle, updateBattle } from './_store';
import { BattleStatus } from '../../../types/battle';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    const { battle_id, player_wallet } = req.body;

    if (!battle_id || !player_wallet) {
        return res.status(400).json({ error: 'Missing required fields' });
    }

    const battle = findBattle(battle_id);
    if (!battle) {
        return res.status(404).json({ error: 'Battle not found' });
    }

    if (battle.status !== 'PENDING') {
        return res.status(400).json({ error: 'Battle is not pending' });
    }

    // Update Player 2
    // If player2 was already set (e.g. specific challenge), verify it matches
    if (battle.player2 && battle.player2.address !== 'waiting...' && battle.player2.address !== player_wallet) {
        // Strict private battle check could go here, but for now we allow claiming open spots if name matches or if it was just a placeholder
    }

    const updates = {
        status: 'ACTIVE' as BattleStatus,
        startTime: Date.now(),
        player2: {
            ...battle.player2!,
            address: player_wallet,
            // If they didn't have a handle yet, maybe fetch it or use wallet? 
            // The frontend creates battle with "opponent" name, so we keep that.
        }
    };

    const updatedBattle = updateBattle(battle_id, updates);

    res.status(200).json({ battle: updatedBattle });
}
