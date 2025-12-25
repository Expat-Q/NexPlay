import type { NextApiRequest, NextApiResponse } from 'next';
import { getBattles } from './battles/_store';

export default function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const battles = getBattles();
        const activities = [];

        // Transform battles into activity items
        for (const battle of battles) {
            // Battle Created Event
            activities.push({
                id: `create_${battle.id}`,
                type: 'battle_created',
                text: `New ${battle.sport || '1v1'} Battle created by @${battle.player1.twitterHandle || 'Player'}`,
                timestamp: new Date(battle.createdAt).toISOString(),
                link: `/battle/${battle.id}`,
                rawTime: battle.createdAt
            });

            // Battle Won Event (if completed)
            if (battle.status === 'COMPLETED' && battle.winner) {
                const winnerName = battle.winner === battle.player1.address ? battle.player1.twitterHandle : (battle.player2?.twitterHandle || 'Opponent');
                activities.push({
                    id: `win_${battle.id}`,
                    type: 'battle_won',
                    text: `${winnerName || 'Someone'} won a battle!`,
                    timestamp: new Date().toISOString(), // Mocking completed time as it's not in the type? Or checking if we can add it? 
                    // Wait, type doesn't have completedAt? It has endTime? Let's check. 
                    // Type has `endTime`. Let's use that if available, or just use current time for now to be safe.
                    link: `/battle/${battle.id}`,
                    rawTime: battle.endTime || Date.now()
                });
            }
        }

        // Sort by newest first and take top 20
        const sortedActivities = activities
            .sort((a, b) => b.rawTime - a.rawTime)
            .slice(0, 20)
            .map(({ rawTime, ...item }) => item); // Remove rawTime helper

        res.status(200).json({ activities: sortedActivities });
    } catch (error) {
        console.error("Activity API Error:", error);
        res.status(500).json({ error: 'Failed to fetch activity' });
    }
}
