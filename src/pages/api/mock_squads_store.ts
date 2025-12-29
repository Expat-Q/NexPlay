import fs from 'fs';
import path from 'path';

// Define the file path for data storage
const DATA_FILE_PATH = path.join(process.cwd(), 'src/data/store.json');

// Interface definitions...
export interface Squad {
    id: string;
    team_id: string;
    team_name: string;
    sport: string;
    formation: string;
    owner_wallet: string;
    vote_count: number;
    team_strength: number;
    created_at: string;
    players: any[];
    is_minted: boolean;
    score: number;
    rank: number;
    voters?: string[]; // Track who voted
}

export interface GameQuestion {
    id: string;
    type: 'word-connect' | 'fill-box';
    question: string;
    answer: string;
    options?: string[];
    difficulty: 'easy' | 'medium' | 'hard';
}

export interface AppConfig {
    prizePool: {
        total: string;
        first: string;
        second: string;
        third: string;
        others: string;
    };
    seasonId: string;
    isActive: boolean;
}

interface StoreData {
    squads: Squad[];
    questions: GameQuestion[];
    config: AppConfig;
}

// Initial Mock Data
const INITIAL_SQUADS: Squad[] = [];
const INITIAL_QUESTIONS: GameQuestion[] = [
    { id: 'q1', type: 'fill-box', question: 'Best crypto exchange on Base?', answer: 'COINBASE', difficulty: 'easy' },
    { id: 'q2', type: 'word-connect', question: 'L2 Network', answer: 'BASE', difficulty: 'easy' }
];
const INITIAL_CONFIG: AppConfig = {
    prizePool: {
        total: "0.25 ETH",
        first: "0.1 ETH",
        second: "0.075 ETH",
        third: "0.05 ETH",
        others: "0.025 ETH"
    },
    seasonId: "season_1",
    isActive: true
};

const DEFAULT_DATA: StoreData = {
    squads: INITIAL_SQUADS,
    questions: INITIAL_QUESTIONS,
    config: INITIAL_CONFIG
};

// --- FILE SYSTEM OPERATIONS ---

function loadData(): StoreData {
    try {
        if (!fs.existsSync(DATA_FILE_PATH)) {
            // Create file with default data if it doesn't exist (and ensure dir exists)
            const dir = path.dirname(DATA_FILE_PATH);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(DEFAULT_DATA, null, 2));
            return DEFAULT_DATA;
        }
        const fileContent = fs.readFileSync(DATA_FILE_PATH, 'utf-8');
        return JSON.parse(fileContent);
    } catch (error) {
        console.error("Error loading store data:", error);
        return DEFAULT_DATA;
    }
}

function saveData(data: StoreData) {
    try {
        fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(data, null, 2));
    } catch (error) {
        console.error("Error saving store data:", error);
    }
}

// --- PROXY STORE OBJECT ---
// This proxy allows us to interact with the file system as if it were the in-memory object,
// ensuring every read gets fresh data and every write saves immediately.

const rawData = loadData();

// We create a singleton object that manages the logic
class FileStore {
    get squads() { return loadData().squads; }
    set squads(value) {
        const data = loadData();
        data.squads = value;
        saveData(data);
    }

    get questions() { return loadData().questions; }
    set questions(value) {
        const data = loadData();
        data.questions = value;
        saveData(data);
    }

    get config() { return loadData().config; }
    set config(value) {
        const data = loadData();
        data.config = value;
        saveData(data);
    }
}

export const squadsStore = new FileStore();
