// Utility functions for interacting with the League API
import { toast } from 'react-hot-toast';

function getBackendApiUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.') || host.startsWith('10.') || host.endsWith('.local')) {
      return `http://${host}:8080`;
    }
  }
  if (process.env.NEXT_PUBLIC_BACKEND_API_URL && !process.env.NEXT_PUBLIC_BACKEND_API_URL.includes('onrender.com')) {
    return process.env.NEXT_PUBLIC_BACKEND_API_URL;
  }
  if (typeof window !== 'undefined') {
    return `http://${window.location.hostname}:8080`;
  }
  return 'http://localhost:8080';
}

const BACKEND_API_URL = getBackendApiUrl();

export async function getLeagueStatus(wallet: string) {
    try {
        const response = await fetch(`${BACKEND_API_URL}/api/league/status?wallet=${wallet}&t=${Date.now()}`);
        if (!response.ok) throw new Error('Failed to fetch status');
        return await response.json();
    } catch (error) {
        console.error('Error fetching league status:', error);
        return { active: false };
    }
}

export async function registerForLeague(data: {
    wallet: string;
    sport: string;
    team_name: string;
    players: any[];
    influencers: any[];
    tx_hash: string;
    formation: string;
    lineup: Record<string, string>;
    totalRating?: number;
    influencerBoost?: number;
}) {
    const response = await fetch(`${BACKEND_API_URL}/api/league/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });

    if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Registration failed');
    }
    return response.json();
}

export async function getFixtures(wallet: string) {
    try {
        const response = await fetch(`${BACKEND_API_URL}/api/league/fixtures?wallet=${wallet}&t=${Date.now()}`);
        if (!response.ok) throw new Error('Failed to fetch fixtures');
        const data = await response.json();
        return data.fixtures;
    } catch (error) {
        console.error('Error fetching fixtures:', error);
        return [];
    }
}

export async function getLeagueStandings() {
    try {
        const response = await fetch(`${BACKEND_API_URL}/api/league/standings?t=${Date.now()}`);
        if (!response.ok) throw new Error('Failed to fetch standings');
        const data = await response.json();
        return data.standings || data; // Handle array return or { standings: [] }
    } catch (error) {
        console.error('Error fetching standings:', error);
        return [];
    }
}

export async function submitLeagueScore(data: {
    matchId: string;
    score: number;
    wallet: string;
}) {
    const response = await fetch(`${BACKEND_API_URL}/api/league/submit-score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });

    if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Submission failed');
    }
    return response.json();
}

export async function getInfluencers() {
    try {
        // Fetch from Next.js API route locally
        const response = await fetch(`/api/league/influencers`);
        if (!response.ok) throw new Error('Failed to fetch influencers');
        const data = await response.json();
        return data.influencers;
    } catch (error) {
        console.error('Error fetching influencers:', error);
        return [];
    }
}

export async function getUserSquad(wallet: string, seasonId?: string) {
    try {
        let url = `${BACKEND_API_URL}/api/league/squad/${wallet}`;
        if (seasonId) {
            url += `?seasonId=${seasonId}`;
        }
        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch squad');
        return await response.json();
    } catch (error) {
        console.error('Error fetching squad:', error);
        throw error;
    }
}

export async function updateSquad(teamId: string, data: any) {
    try {
        const response = await fetch(`${BACKEND_API_URL}/api/league/squad/${teamId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || 'Squad update failed');
        }
        return response.json();
    } catch (error) {
        console.error('Error updating squad:', error);
        throw error;
    }
}

export async function getWeeklyResults(wallet: string, week?: number, seasonId?: string) {
    try {
        let url = `${BACKEND_API_URL}/api/league/weekly-results/${wallet}`;
        const params = new URLSearchParams();
        if (week) params.append('week', week.toString());
        if (seasonId) params.append('seasonId', seasonId);
        if (params.toString()) url += `?${params}`;

        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch weekly results');
        return await response.json();
    } catch (error) {
        console.error('Error fetching weekly results:', error);
        return { weeklyResults: [] };
    }
}

export async function getSeasonStats(seasonId: string) {
    try {
        const response = await fetch(`${BACKEND_API_URL}/api/league/season/${seasonId}/stats`);
        if (!response.ok) throw new Error('Failed to fetch season stats');
        return await response.json();
    } catch (error) {
        console.error('Error fetching season stats:', error);
        return { stats: {} };
    }
}

export async function getLeagueSettings() {
    try {
        const response = await fetch(`${BACKEND_API_URL}/api/league/settings`);
        if (!response.ok) throw new Error('Failed to fetch settings');
        const data = await response.json();
        return data.settings;
    } catch (error) {
        console.error('Error fetching settings:', error);
        return null;
    }
}

export async function updateLeagueSettings(data: any) {
    const response = await fetch(`${BACKEND_API_URL}/api/league/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });

    if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Failed to update settings');
    }
    return response.json();
}
