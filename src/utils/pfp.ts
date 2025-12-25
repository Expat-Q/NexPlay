/**
 * Generates a profile picture URL for a user.
 * Supports direct URLs and username lookups via unavatar.io (Twitter/Farcaster/etc).
 */
// Update signature to accept avatarOverride
export const getPfpUrl = (username?: string, avatarOverride?: string) => {
    // If specific avatar is provided (e.g. from DB), use it
    if (avatarOverride && avatarOverride.length > 0 && avatarOverride !== 'null') return avatarOverride;

    if (!username) return 'https://unavatar.io/placeholder';
    if (username.startsWith('http')) return username;

    // Prioritize Farcaster, then Twitter
    return `https://unavatar.io/farcaster/${username}?fallback=https://unavatar.io/twitter/${username}`;
};

export const getProxyUrl = (url: string) => `/api/image-proxy?url=${encodeURIComponent(url)}`;
