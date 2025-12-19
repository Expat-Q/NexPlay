// Global in-memory store for development
// In production, this would be a database (PostgreSQL/Supabase)

export interface Squad {
    id: string;
    team_id: string;
    team_name: string;
    sport: string; // 'football', 'basketball', etc.
    formation: string;
    owner_wallet: string;
    vote_count: number;
    team_strength: number;
    created_at: string;
    players: any[]; // Roster
    is_minted: boolean;
    score: number;
    rank: number;
}

// Initial Mock Data - Empty to ensure no simulated results are shown
const INITIAL_SQUADS: Squad[] = [];

// Initialize store if not exists
if (!(global /* as any */).squadsStore) {
    (global /* as any */).squadsStore = {
        squads: [...INITIAL_SQUADS]
    };
}

export const squadsStore = (global /* as any */).squadsStore;
