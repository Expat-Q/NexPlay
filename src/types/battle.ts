export type BattleStatus = "PENDING" | "ACTIVE" | "COMPLETED" | "CANCELLED";

export interface BattleSnapshot {
    likes: number;
    retweets: number;
    replies: number;
    timestamp: number;
}

// Violation Types
export type ViolationType =
    | "LATE_POST"
    | "BAD_HASHTAG"
    | "EDITED_POST"
    | "DELETED_POST"
    | "MULTIPLE_POSTS"
    | "SUSPICIOUS_ACTIVITY"
    | "MANIPULATION"
    | "BOT_NETWORK";

export type ViolationSeverity = "WARNING" | "MINOR" | "MAJOR" | "CRITICAL";

export interface BattleViolation {
    type: ViolationType;
    severity: ViolationSeverity;
    timestamp: number;
    details?: string;
}

export interface SuspensionStatus {
    level: 0 | 1 | 2 | 3 | 4; // 0 = None, 1 = Warning, 2 = Temp Ban, 3 = Extended, 4 = Perma
    active: boolean;
    endTime?: number;
    reason?: string;
}

export interface BattlePlayer {
    address: string;
    twitterHandle: string;
    squadId?: string; // Optional for PvP
    squadName?: string;
    squadAvatar?: string;
    postId?: string; // The X post URL
    initialSnapshot?: BattleSnapshot;
    currentSnapshot?: BattleSnapshot;
    score: number;
    avatar?: string;
    violations?: BattleViolation[];
}

export interface Battle {
    id: string;
    player1: BattlePlayer;
    player2?: BattlePlayer; // Optional until second player joins
    sport: string;
    status: BattleStatus;
    createdAt: number;
    startTime?: number;
    endTime?: number;
    winner?: string; // Address of winner
    disqualified?: string[]; // Addresses of disqualified players
    rulesAccepted: boolean;
    tournamentId?: string; // Optional: Link to tournament
    matchId?: string; // Optional: Link to tournament match
}
