// src/pages/api/users/_store.ts

export interface UserEngagement {
    address: string;
    lastLoginDate: number; // Timestamp of last login
    streak: number;        // Current daily streak
    badges: string[];      // List of earned badge IDs
    totalCheckIns: number; // Total lifetime check-ins
    x_handle?: string;     // X (Twitter) Handle
    farcaster_id?: string; // Farcaster ID
    base_app_link?: string; // Link to Base App or Status
}

// In-memory store (Resets on server restart)
export const userEngagementStore: Record<string, UserEngagement> = {};

export function getUserEngagement(address: string): UserEngagement {
    if (!userEngagementStore[address]) {
        userEngagementStore[address] = {
            address,
            lastLoginDate: 0,
            streak: 0,
            badges: [],
            totalCheckIns: 0
        };
    }
    return userEngagementStore[address];
}

export function updateUserEngagement(address: string, updates: Partial<UserEngagement>) {
    const user = getUserEngagement(address);
    userEngagementStore[address] = { ...user, ...updates };
    return userEngagementStore[address];
}
