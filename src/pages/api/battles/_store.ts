import { Battle } from "../../../types/battle";
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'battles.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
    try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
    } catch (e) {
        console.error("Failed to create data dir:", e);
    }
}

// Ensure data file exists
if (!fs.existsSync(DATA_FILE)) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify([]));
    } catch (e) {
        console.error("Failed to initialize data file:", e);
    }
}

// Helper to read battles from disk
const loadBattles = (): Battle[] => {
    try {
        if (!fs.existsSync(DATA_FILE)) return [];
        const data = fs.readFileSync(DATA_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (e) {
        console.error("Error loading battles:", e);
        return [];
    }
};

// Helper to save battles to disk
const saveBattles = (battles: Battle[]) => {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(battles, null, 2));
    } catch (e) {
        console.error("Error saving battles:", e);
    }
};

// Initialize In-Memory with Disk Data
let battles: Battle[] = loadBattles();

// -- EXPORTS --

export const getBattles = () => {
    // Always reload to ensure fresh data in case of manual edits or parallel processes (simplified)
    battles = loadBattles();
    return battles;
};

export const addBattle = (battle: Battle) => {
    battles = loadBattles();
    battles.push(battle);
    saveBattles(battles);
    return battle;
};

export const updateBattle = (id: string, updates: Partial<Battle>) => {
    battles = loadBattles();
    const index = battles.findIndex(b => b.id === id);
    if (index === -1) return null;

    // Deep merge for nested player objects if needed, but shallow merge is usually okay for top level fields.
    // For nested fields like player2, we need to be careful.
    // The previous implementation was shallow spread: { ...battles[index], ...updates }
    // Let's stick to that but ensure we save.

    battles[index] = { ...battles[index], ...updates };
    saveBattles(battles);
    return battles[index];
};

export const findBattle = (id: string) => {
    battles = loadBattles();
    return battles.find(b => b.id === id);
};

export const resetBattles = () => {
    battles = [];
    saveBattles(battles);
    return true;
};
