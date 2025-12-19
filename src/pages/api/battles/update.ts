import type { NextApiRequest, NextApiResponse } from 'next';
import { getBattles, updateBattle } from './_store';
import { calculateScore, determineWinner, fetchTwitterStats } from '../../../lib/battleLogic';
import { getSuspensionStatus, reportViolation } from './_suspensionStore';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    // In production, protect this endpoint with a secret key

    const battles = getBattles();
    const activeBattles = battles.filter(b => b.status === "ACTIVE");
    const updates = [];

    for (const battle of activeBattles) {
        if (!battle.startTime || !battle.endTime) continue;

        const now = Date.now();

        // 1. Check Suspensions First
        const p1Status = getSuspensionStatus(battle.player1.address);
        const p2Status = battle.player2 ? getSuspensionStatus(battle.player2.address) : { level: 0, active: false };

        if ((p1Status.active && p1Status.level >= 2) || (p2Status.active && p2Status.level >= 2)) {
            // Handle disqualification
            const disqualified = [];
            if (p1Status.active && p1Status.level >= 2) disqualified.push(battle.player1.address);
            if (p2Status.active && p2Status.level >= 2 && battle.player2) disqualified.push(battle.player2.address);

            let winner = "DRAW";
            if (disqualified.includes(battle.player1.address) && !disqualified.includes(battle.player2?.address || "")) {
                winner = battle.player2?.address || "DRAW";
            } else if (!disqualified.includes(battle.player1.address) && disqualified.includes(battle.player2?.address || "")) {
                winner = battle.player1.address;
            }

            updateBattle(battle.id, {
                status: "COMPLETED",
                disqualified,
                winner
            });
            updates.push({ id: battle.id, status: "COMPLETED", reason: "DISQUALIFICATION" });
            continue;
        }


        // 2. Check if battle has ended
        if (now >= battle.endTime) {
            let winnerAddress = "DRAW";
            if (battle.player2) {
                winnerAddress = determineWinner(battle.player1, battle.player2);
            }

            updateBattle(battle.id, {
                status: "COMPLETED",
                winner: winnerAddress
            });
            updates.push({ id: battle.id, status: "COMPLETED", winner: winnerAddress });
            continue;
        }

        // 3. Update scores & Check Violations (Mocked)
        // To properly simulate violations, we'd need more complex mocking.
        // Here we just update scores.

        if (battle.player1.postId) {
            const currentSnapshot = await fetchTwitterStats(battle.player1.postId);
            const score = calculateScore(battle.player1.initialSnapshot!, currentSnapshot);
            const p1Updates = {
                ...battle.player1,
                currentSnapshot,
                score
            };
            updateBattle(battle.id, { player1: p1Updates });
        }

        if (battle.player2 && battle.player2.postId) {
            const currentSnapshot = await fetchTwitterStats(battle.player2.postId);
            const score = calculateScore(battle.player2.initialSnapshot!, currentSnapshot);
            const p2Updates = {
                ...battle.player2,
                currentSnapshot,
                score
            };
            updateBattle(battle.id, { player2: p2Updates });
        }

        updates.push({ id: battle.id, status: "UPDATED" });
    }

    res.status(200).json({ message: "Battles updated", updates });
}
