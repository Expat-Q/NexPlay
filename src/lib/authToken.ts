/**
 * Session token store.
 *
 * The backend already issues a signed 24h JWT from POST /api/v1/auth/wallet/verify
 * (after verifying an ECDSA signature over a single-use nonce), but the client used
 * to throw that token away. Without it, every protected REST route and the whole
 * socket layer had no way to identify the caller, which forced those surfaces to
 * trust a client-supplied `userId` — the root cause of the seat-hijack and
 * impersonation issues in the socket gateway.
 *
 * Storage notes: localStorage is used so a refresh keeps you signed in. We record
 * our own expiry alongside the token and treat an expired entry as absent, so a
 * stale token is dropped client-side instead of producing confusing 401s.
 */

const TOKEN_KEY = 'bsf_session_token';
const EXPIRY_KEY = 'bsf_session_token_expiry';
const ADDRESS_KEY = 'bsf_session_address';

// Backend signs with expiresIn: '24h'. Expire slightly early to avoid races.
const TOKEN_TTL_MS = 23 * 60 * 60 * 1000;

let inMemoryToken: string | null = null;
let inMemoryExpiry = 0;
let inMemoryAddress: string | null = null;

function isBrowser(): boolean {
  return typeof window !== 'undefined';
}

export function setAuthToken(token: string | null, address?: string | null): void {
  if (!token) {
    clearAuthToken();
    return;
  }

  const expiry = Date.now() + TOKEN_TTL_MS;
  const normalized = address ? address.toLowerCase() : inMemoryAddress;
  inMemoryToken = token;
  inMemoryExpiry = expiry;
  inMemoryAddress = normalized;

  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(EXPIRY_KEY, String(expiry));
    if (normalized) window.localStorage.setItem(ADDRESS_KEY, normalized);
  } catch {
    // Private mode / storage disabled — the in-memory copy still serves this tab.
  }
}

export function getAuthToken(): string | null {
  if (inMemoryToken && Date.now() < inMemoryExpiry) return inMemoryToken;

  if (!isBrowser()) return null;
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    const expiry = Number(window.localStorage.getItem(EXPIRY_KEY) || 0);
    if (!token || !expiry || Date.now() >= expiry) {
      if (token) clearAuthToken();
      return null;
    }
    inMemoryToken = token;
    inMemoryExpiry = expiry;
    inMemoryAddress = window.localStorage.getItem(ADDRESS_KEY);
    return token;
  } catch {
    return null;
  }
}

/** The wallet the stored session belongs to, lowercased. */
export function getAuthAddress(): string | null {
  if (inMemoryAddress) return inMemoryAddress;
  if (!isBrowser()) return null;
  try {
    inMemoryAddress = window.localStorage.getItem(ADDRESS_KEY);
    return inMemoryAddress;
  } catch {
    return null;
  }
}

/** True when we hold a live session for exactly this wallet. */
export function hasSessionFor(address?: string | null): boolean {
  if (!address) return false;
  return getAuthToken() !== null && getAuthAddress() === address.toLowerCase();
}

export function clearAuthToken(): void {
  inMemoryToken = null;
  inMemoryExpiry = 0;
  inMemoryAddress = null;
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(EXPIRY_KEY);
    window.localStorage.removeItem(ADDRESS_KEY);
  } catch {
    // ignore
  }
}

/**
 * Complete teardown of active user session, auth tokens, profiles, and wallet verification caches
 */
export function clearAppAuthSession(): void {
  clearAuthToken();
  if (!isBrowser()) return;
  try {
    const keysToRemove = [
      'bsf_session_token',
      'bsf_session_token_expiry',
      'bsf_session_address',
      'bsf_user_profile',
      'bsf_custom_username',
      'bsf_user_avatar',
      'bsf_user_wallet',
      'bsf_discord_user_id',
      'bsf_tg_user_id',
      'bsf_onboarding_completed',
      'equipped_nft_avatar',
      'equipped_board_skin',
    ];

    keysToRemove.forEach((k) => window.localStorage.removeItem(k));

    // Clear all wallet-specific verified & scoped profile cache entries
    Object.keys(window.localStorage).forEach((key) => {
      if (
        key.startsWith('verified_0x') ||
        key.startsWith('verified_') ||
        key.startsWith('bsf_user_profile_') ||
        key.startsWith('bsf_custom_username_') ||
        key.startsWith('bsf_user_avatar_')
      ) {
        window.localStorage.removeItem(key);
      }
    });

    window.sessionStorage.clear();
  } catch {
    // ignore
  }
}

export function hasAuthToken(): boolean {
  return getAuthToken() !== null;
}

/**
 * Signature provider registry.
 *
 * `api.auth.verifyWallet` needs a wallet signature to open a session, but it is a
 * plain module (not a React hook) and is called from ~19 places. The app registers
 * wagmi's signMessageAsync here once at startup, so those call sites stay unchanged.
 */
type SignMessageFn = (message: string) => Promise<string>;

let walletSigner: SignMessageFn | null = null;

export function setWalletSigner(fn: SignMessageFn | null): void {
  walletSigner = fn;
}

export function getWalletSigner(): SignMessageFn | null {
  return walletSigner;
}

