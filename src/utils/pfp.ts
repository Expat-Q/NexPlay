/**
 * Generates a profile picture URL for a user.
 * Supports direct URLs and username lookups via unavatar.io (Twitter/Farcaster/etc).
 */
export const getPfpUrl = (username?: string) => {
    if (!username) return 'https://unavatar.io/placeholder';
    if (username.startsWith('http')) return username;
    // Try Twitter first, then Farcaster, then generic
    return `https://unavatar.io/twitter/${username}?fallback=https://unavatar.io/farcaster/${username}`;
};
