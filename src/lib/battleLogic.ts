import { Battle, BattlePlayer, BattleSnapshot } from "../types/battle";

// Scoring Weights (Rule 2.2)
const WEIGHTS = {
    LIKE: 1,
    REPLY: 2,
    RETWEET: 3,
};

/**
 * Calculates the score based on engagement growth.
 * Score = (Current - Initial) * Weights
 */
export function calculateScore(initial: BattleSnapshot, current: BattleSnapshot): number {
    const likesGrowth = Math.max(0, current.likes - initial.likes);
    const repliesGrowth = Math.max(0, current.replies - initial.replies);
    const retweetsGrowth = Math.max(0, current.retweets - initial.retweets);

    return (
        likesGrowth * WEIGHTS.LIKE +
        repliesGrowth * WEIGHTS.REPLY +
        retweetsGrowth * WEIGHTS.RETWEET
    );
}

/**
 * Validates if a post is eligible for the battle.
 * Checks if it was posted AFTER the battle started.
 */
export function validatePost(todoPostTimestamp: number, battleStartTime: number): boolean {
    // Post must be created after battle start
    return todoPostTimestamp >= battleStartTime;
}

/**
 * Determines the winner of a battle.
 * Returns the address of the winner.
 * Tie-breaker (Rule 2.3): The player who posted first wins.
 */
export function determineWinner(p1: BattlePlayer, p2: BattlePlayer): string | "DRAW" {
    if (p1.score > p2.score) return p1.address;
    if (p2.score > p1.score) return p2.address;

    // Tie-breaker: Who posted first? (Assuming Initial Snapshot timestamp ~ Post timestamp)
    if (p1.initialSnapshot && p2.initialSnapshot) {
        if (p1.initialSnapshot.timestamp < p2.initialSnapshot.timestamp) return p1.address;
        if (p2.initialSnapshot.timestamp < p1.initialSnapshot.timestamp) return p2.address;
    }

    return "DRAW"; // Truly a draw if same score and same timestamp (rare)
}

/**
 * Simulates fetching X stats (Mock).
 * In production, this would call the X API.
 */
export async function fetchTwitterStats(postId: string): Promise<BattleSnapshot> {
    // MOCK: Generate random stats for demo purposes
    await new Promise((resolve) => setTimeout(resolve, 500));

    return {
        likes: Math.floor(Math.random() * 100),
        retweets: Math.floor(Math.random() * 20),
        replies: Math.floor(Math.random() * 10),
        timestamp: Date.now(),
    };
}
