import { Battle } from "./battle";

export type TournamentStatus = "OPEN" | "ACTIVE" | "COMPLETED" | "CANCELLED";

export interface TournamentParticipant {
    address: string;
    twitterHandle?: string;
    avatar?: string;
}

export interface TournamentMatch {
    id: string;
    roundId: number; // 1 = Round of 16, 2 = Quarter Finals, etc.
    nextMatchId?: string; // The match ID the winner advances to
    battleId?: string; // ID of the actual Battle resource
    player1?: TournamentParticipant;
    player2?: TournamentParticipant;
    winner?: string; // Address of winner
    status: "PENDING" | "SCHEDULED" | "IN_PROGRESS" | "COMPLETED";
}

export interface TournamentRound {
    id: number;
    name: string; // e.g., "Quarter Finals"
    matches: TournamentMatch[];
}

export interface Tournament {
    id: string;
    name: string;
    sport: string;
    size: number; // 4, 8, 16
    entryFee: string; // "0" for free
    prizePool: string;
    status: TournamentStatus;
    createdAt: number;
    participants: TournamentParticipant[];
    rounds: TournamentRound[]; // The generated bracket
    winner?: TournamentParticipant;
}
