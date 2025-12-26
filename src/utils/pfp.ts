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

    // Prioritize Farcaster (via local proxy), then Twitter (handled by proxy fallback)
    // Sanitize username (remove @ prefix if present)
    const cleanUsername = username.replace(/^@+/, '').trim();
    if (!cleanUsername) return 'https://unavatar.io/placeholder';

    return `/api/pfp/farcaster?username=${encodeURIComponent(cleanUsername)}`;
};

export const getProxyUrl = (url: string) => `/api/image-proxy?url=${encodeURIComponent(url)}`;
