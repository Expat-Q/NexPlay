/**
 * Farcaster API Utility
 * Uses the public Warpcast API to fetch user profiles.
 */

export interface FarcasterUser {
    fid: number;
    username: string;
    displayName: string;
    pfp?: {
        url: string;
        verified: boolean;
    };
    followerCount: number;
}

import { fetchJson } from './api';

export async function searchFarcasterUsers(query: string): Promise<FarcasterUser[]> {
    if (!query || query.length < 2) return [];

    try {
        // Use backend proxy to avoid CORS issues on production
        const data = await fetchJson<any>(`/api/farcaster/search?q=${encodeURIComponent(query)}`);
        return data?.result?.users || [];
    } catch (error) {
        console.error("Error searching Farcaster users:", error);
        return [];
    }
}
