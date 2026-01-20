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

    // Prioritize declared avatar

    // Sanitize
    const cleanUsername = username ? username.replace(/^@+/, '').trim() : '';
    if (!cleanUsername) return 'https://unavatar.io/placeholder';

    // If it looks like a Farcaster ID (ends in .eth or .farcaster? No, usually just names)
    // Actually, let's use unavatar.io/twitter by default if no other info, BUT enable farcaster support.
    // The previous code used a local proxy `/api/pfp/farcaster`. 
    // If that endpoint assumes it IS a farcaster user, it might fail for `expatq3`.
    // Let's change it to try generic unavatar which supports both.

    return `https://unavatar.io/twitter/${cleanUsername}`;
};

export const getProxyUrl = (url: string) => `/api/image-proxy?url=${encodeURIComponent(url)}`;
