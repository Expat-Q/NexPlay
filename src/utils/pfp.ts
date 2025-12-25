/**
 * Generates a profile picture URL for a user.
 * Supports direct URLs and username lookups via unavatar.io (Twitter/Farcaster/etc).
 */
export const getPfpUrl = (username?: string) => {
    if (!username) return 'https://unavatar.io/placeholder';
    if (username.startsWith('http')) return username;
    // Try Farcaster first (Web3 native), then Twitter
    return `https://unavatar.io/farcaster/${username}?fallback=https://unavatar.io/twitter/${username}`;
};
