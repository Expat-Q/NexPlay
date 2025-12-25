/**
 * Generates a profile picture URL for a user.
 * Supports direct URLs and username lookups via unavatar.io (Twitter/Farcaster/etc).
 */
// Update signature to accept avatarOverride
// Update signature to accept avatarOverride
export const getPfpUrl = (username?: string, avatarOverride?: string) => {
    // If specific avatar is provided (e.g. from DB), use it ONLY if it's a valid URL or data URI
    if (avatarOverride &&
        avatarOverride !== 'null' &&
        avatarOverride !== 'undefined' &&
        avatarOverride.length > 0 &&
        (avatarOverride.startsWith('http') || avatarOverride.startsWith('data:'))) {
        return avatarOverride;
    }

    if (!username) return 'https://unavatar.io/placeholder';
    if (username.startsWith('http')) return username;

    // Prioritize Farcaster, then Twitter
    // Use unavatar.io's explicit fallback parameter. 
    // If username is a farcaster handle (no .eth), try farcaster first.
    return `https://unavatar.io/farcaster/${username}?fallback=https://unavatar.io/twitter/${username}`;
};

export const getProxyUrl = (url: string) => `/api/image-proxy?url=${encodeURIComponent(url)}`;
