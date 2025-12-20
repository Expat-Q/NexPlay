import { Battle } from "../../../types/battle";

// Global in-memory store for development
// In production, use a database (Postgres/Redis)

// Use globalThis to persist data across hot reloads in development
declare global {
    var battlesStore: Battle[];
}

if (!globalThis.battlesStore) {
    globalThis.battlesStore = [];
}

const battles = globalThis.battlesStore;

export const getBattles = () => battles;

export const addBattle = (battle: Battle) => {
    battles.push(battle);
    return battle;
};

export const updateBattle = (id: string, updates: Partial<Battle>) => {
    const index = battles.findIndex(b => b.id === id);
    if (index === -1) return null;
    battles[index] = { ...battles[index], ...updates };
    return battles[index];
};

export const findBattle = (id: string) => battles.find(b => b.id === id);

export const resetBattles = () => {
    globalThis.battlesStore = [];
    return true;
};
