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

export async function searchFarcasterUsers(query: string): Promise<FarcasterUser[]> {
    if (!query || query.length < 2) return [];

    try {
        // Use internal proxy to avoid CORS issues on production
        const response = await fetch(`/api/farcaster/search?q=${encodeURIComponent(query)}`);

        if (!response.ok) {
            throw new Error(`Farcaster API error: ${response.status}`);
        }

        const data = await response.json();
        return data.result.users || [];
    } catch (error) {
        console.error("Error searching Farcaster users:", error);
        return [];
    }
}
