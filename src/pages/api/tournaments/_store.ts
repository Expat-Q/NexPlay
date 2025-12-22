import { Tournament } from "../../../types/tournament";

// Global in-memory store for development
declare global {
    var tournamentsStore: Tournament[];
}

if (!globalThis.tournamentsStore) {
    globalThis.tournamentsStore = [];
}

const tournaments = globalThis.tournamentsStore;

export const getTournaments = () => tournaments;

export const addTournament = (tournament: Tournament) => {
    tournaments.push(tournament);
    return tournament;
};

export const updateTournament = (id: string, updates: Partial<Tournament>) => {
    const index = tournaments.findIndex(t => t.id === id);
    if (index === -1) return null;
    tournaments[index] = { ...tournaments[index], ...updates };
    return tournaments[index];
};

export const findTournament = (id: string) => tournaments.find(t => t.id === id);

export const resetTournaments = () => {
    globalThis.tournamentsStore = [];
    return true;
};
