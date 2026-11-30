/**
 * NexPlay — Centralized Frontend API Client
 * Connects to Backend REST API v1
 */

import type {
  DataSource,
  MarketCollection,
  MarketListing,
  MarketTimeframe,
} from '../types/opensea';
import { NETWORK_CHAIN_ID } from './env';
import {
  clearAuthToken,
  getAuthToken,
  getWalletSigner,
  hasSessionFor,
  setAuthToken,
} from './authToken';

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.') || host.startsWith('10.') || host.endsWith('.local');
    const envUrl = process.env.NEXT_PUBLIC_BACKEND_API_URL || process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_SOCKET_URL;
    
    if (envUrl) {
      const cleaned = envUrl.replace(/\/+$/, '');
      const isEnvLocal = cleaned.includes('localhost') || cleaned.includes('127.0.0.1');
      if (isLocalHost) {
        return cleaned;
      }
      if (!isEnvLocal) {
        if (window.location.protocol === 'https:' && cleaned.startsWith('http://')) {
          return cleaned.replace('http://', 'https://');
        }
        return cleaned;
      }
      // If deployed or remote, localhost env won't work, fall back to Render production backend
      return 'https://base-miniapp.onrender.com';
    }

    if (isLocalHost) {
      return `http://${host}:8080`;
    }
    return 'https://base-miniapp.onrender.com';
  }

  const envUrl = process.env.NEXT_PUBLIC_BACKEND_API_URL || process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL;
  if (envUrl) return envUrl.replace(/\/+$/, '');
  return 'http://localhost:8080';
}

const inFlightRequests = new Map<string, Promise<any>>();

export async function fetchJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const finalUrl = url.startsWith('http')
    ? url
    : (typeof window !== 'undefined' && url.startsWith('/api/') && !url.startsWith('/api/v1/'))
    ? url
    : `${getApiBaseUrl()}${url}`;
  const method = (options.method || 'GET').toUpperCase();

  // Deduplicate concurrent in-flight GET requests
  if (method === 'GET' && !options.body) {
    const existing = inFlightRequests.get(finalUrl);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  // Attach the session JWT when we have one so protected backend routes can
  // identify the caller instead of trusting an ID from the request body.
  const token = getAuthToken();
  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    try { controller.abort(); } catch (e) {}
  }, 15000);

  const reqPromise = (async () => {
    try {
      const res = await fetch(finalUrl, {
        signal: options.signal || controller.signal,
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
          ...options.headers,
        },
      });

      clearTimeout(timeoutId);

      const text = await res.text();
      let json: any;
      try {
        json = JSON.parse(text);
      } catch (err) {
        throw new Error(`Server response error: ${text.slice(0, 100)}`);
      }

      if (!res.ok || json.success === false) {
        const errorMsg = json.error?.message || json.error || `Request failed with status ${res.status}`;
        throw new Error(errorMsg);
      }

      return (json.data !== undefined ? json.data : json) as T;
    } catch (fetchErr: any) {
      clearTimeout(timeoutId);
      if (fetchErr?.name === 'AbortError') {
        const customErr: any = new Error(`Request to ${finalUrl} timed out`);
        customErr.name = 'TimeoutError';
        throw customErr;
      }
      throw fetchErr;
    } finally {
      if (method === 'GET') {
        inFlightRequests.delete(finalUrl);
      }
    }
  })();

  if (method === 'GET' && !options.body) {
    inFlightRequests.set(finalUrl, reqPromise);
  }

  return reqPromise;
}

let isSigningActive = false;

// 1. Auth & Users API
export const api = {
  auth: {
    /**
     * Open or reuse an authenticated session for `address`.
     *
     * In background/page-navigation mode (interactive: false), if no verified session exists yet,
     * it gracefully fetches the user profile data via public API without opening wallet signature dialogs.
     * Interactive signing (interactive: true) is only triggered when explicitly requested by user action.
     */
    verifyWallet: async (
      address: string, 
      chainId?: number, 
      username?: string, 
      avatarUrl?: string,
      interactive = false,
      allowAutoCreate = false
    ) => {
      if (!address) throw new Error('Wallet address is required');
      const normalizedAddress = address.toLowerCase();
      const effectiveChainId = chainId || (typeof window !== 'undefined' && (window as any).ethereum?.chainId ? parseInt(String((window as any).ethereum.chainId), 16) : NETWORK_CHAIN_ID);

      // 1. Reuse an existing verified session — avoids re-authenticating
      if (hasSessionFor(normalizedAddress)) {
        try {
          return await fetchJson<{ user: any; verified?: boolean }>('/api/v1/auth/session/sync', {
            method: 'POST',
            body: JSON.stringify({ username, avatarUrl, chainId: effectiveChainId }),
          });
        } catch (err) {
          clearAuthToken();
        }
      }

      // 2. Interactive SIWE sign-in (only when explicitly requested by external wallet user)
      const signer = getWalletSigner();
      if (interactive && signer) {
        if (isSigningActive) throw new Error('Signature request already in progress');
        try {
          isSigningActive = true;
          const { nonce } = await fetchJson<{ nonce: string; address: string }>(
            `/api/v1/auth/nonce?address=${encodeURIComponent(normalizedAddress)}`
          );
          const signature = await signer(nonce);
          const result = await fetchJson<{ user: any; token?: string; verified?: boolean }>(
            '/api/v1/auth/wallet/verify',
            {
              method: 'POST',
              body: JSON.stringify({ address: normalizedAddress, chainId: effectiveChainId, username, avatarUrl, signature, message: nonce }),
            }
          );
          if (result?.token) setAuthToken(result.token, normalizedAddress);
          return result;
        } finally {
          isSigningActive = false;
        }
      }

      // 3. Explicit Onboarding / Social Session creation (never runs silently in background)
      if (allowAutoCreate) {
        try {
          let sessionResult: any = null;
          try {
            sessionResult = await fetchJson<{ user: any; token?: string; verified?: boolean }>(
              '/api/v1/auth/social/session',
              {
                method: 'POST',
                body: JSON.stringify({ address: normalizedAddress, chainId: effectiveChainId, username, avatarUrl }),
              }
            );
          } catch {
            // Fallback to Next.js API route
            sessionResult = await fetchJson<{ user: any; token?: string; verified?: boolean }>(
              '/api/auth/social-session',
              {
                method: 'POST',
                body: JSON.stringify({ address: normalizedAddress, chainId: effectiveChainId, username, avatarUrl }),
              }
            );
          }

          if (sessionResult?.token) {
            setAuthToken(sessionResult.token, normalizedAddress);
          }
          if (sessionResult?.user) {
            return sessionResult;
          }
        } catch (err) {
          console.warn('[Session Token Notice]', err);
        }
      }

      // 4. Read-only profile lookup (does NOT create an account or mint a session)
      try {
        const profileData = await fetchJson<{ user: any }>(`/api/v1/users/${normalizedAddress}`);
        if (profileData?.user) {
          return { user: profileData.user, verified: hasSessionFor(normalizedAddress) };
        }
      } catch {}

      try {
        const localData = await fetchJson<{ user: any }>(`/api/users/${normalizedAddress}`);
        if (localData?.user && localData.user.username && localData.user.username !== 'User') {
          return { user: localData.user, verified: hasSessionFor(normalizedAddress) };
        }
      } catch {}

      return {
        user: null,
        verified: false,
        needsOnboarding: true,
      };
    },
    /** Request the single-use SIWE challenge that /wallet/verify requires. */
    getNonce: (address: string) =>
      fetchJson<{ nonce: string; address: string }>(`/api/v1/auth/nonce?address=${encodeURIComponent(address)}`),
    linkSocial: (userId: string, provider: 'X' | 'FARCASTER', providerUserId: string, username: string, avatarUrl?: string) =>
      fetchJson<{ user: any }>('/api/v1/auth/social/link', {
        method: 'POST',
        body: JSON.stringify({ userId, provider, providerUserId, username, avatarUrl }),
      }),
    getUser: (userId: string) => fetchJson<{ user: any }>(`/api/v1/users/${userId}`),
    update: (userId: string, data: { username?: string; displayName?: string; bio?: string; avatarUrl?: string; profile?: any }) =>
      fetchJson<{ user: any; message: string }>(`/api/v1/users/${userId}/update`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    linkSocialAccount: (userId: string, provider: 'x' | 'discord' | 'telegram' | 'farcaster', handle: string) =>
      fetchJson<{ user: any; message: string }>(`/api/v1/users/${userId}/social`, {
        method: 'POST',
        body: JSON.stringify({ provider, handle }),
      }),
  },
  users: {
    getUser: (userId: string) => fetchJson<{ user: any }>(`/api/v1/users/${userId}`),
    checkUsername: (username: string) =>
      fetchJson<{ available: boolean; username: string; reason?: string }>(
        `/api/v1/users/check-username/${encodeURIComponent(username)}`
      ),
    update: (userId: string, data: { username?: string; displayName?: string; bio?: string; avatarUrl?: string; profile?: any }) =>
      fetchJson<{ user: any; message: string }>(`/api/v1/users/${userId}/update`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    updateProfile: (userId: string, data: { username?: string; displayName?: string; bio?: string; avatarUrl?: string; profile?: any }) =>
      fetchJson<{ user: any; message: string }>(`/api/v1/users/${userId}/update`, {
        method: 'POST',
        body: JSON.stringify(data),
      }),
    linkSocialAccount: (userId: string, provider: 'x' | 'discord' | 'telegram' | 'farcaster', handle: string) =>
      fetchJson<{ user: any; message: string }>(`/api/v1/users/${userId}/social`, {
        method: 'POST',
        body: JSON.stringify({ provider, handle }),
      }),
    checkIn: (userId: string, reward?: { type: 'nex' | 'skin' | 'none'; amount?: number; label?: string }) =>
      fetchJson<{ currentStreak: number; longestStreak: number; xpAwarded: number }>(`/api/v1/users/${userId}/check-in`, {
        method: 'POST',
        body: JSON.stringify({ reward }),
      }),
  },

  progression: {
    claimDailyCheckIn: (userId: string, reward?: { type: 'nex' | 'skin' | 'none'; amount?: number; label?: string }) =>
      fetchJson<{ currentStreak: number; longestStreak: number; xpAwarded: number }>(`/api/v1/users/${userId}/check-in`, {
        method: 'POST',
        body: JSON.stringify({ reward }),
      }),
    getXpHistory: (userId: string) =>
      fetchJson<{ history: any[] }>(`/api/v1/users/${userId}/xp-history`),
  },

  games: {
    getCatalogue: () => fetchJson<{ games: any[]; activeSessionsCount: number }>('/api/v1/games/catalogue'),
    getSession: (sessionId: string) => fetchJson<{ session: any; players: any[]; result: any }>(`/api/v1/games/sessions/${sessionId}`),
    getSessionEvents: (sessionId: string) => fetchJson<{ events: any[] }>(`/api/v1/games/sessions/${sessionId}/events`),
    // NOTE: there is deliberately no `settleMatch` here.
    // Elo/XP settlement is server-authoritative: the socket gateway calls
    // SessionManager.concludeMatch() when the rules engine declares the game over.
    // A client-callable settle endpoint let a player post their own outcome, and
    // (because both sides fired it) double-counted every finished match.
    //
    // Practice (vs-AI) games are the one exception: the board only ever exists in the
    // browser, so the server cannot verify them. The endpoint below forces
    // mode=PRACTICE and takes the userId from the session token, so the most a caller
    // can claim is the capped practice reward.
    settlePractice: (gameType: 'CHESS' | 'CHECKERS' | 'LUDO', outcome: 0 | 0.5 | 1, address?: string) =>
      fetchJson<{
        oldElo: number;
        newElo: number;
        eloDelta: number;
        xpGained: number;
        currentXp: number;
        currentLevel: number;
        currentStreak: number;
        highestStreak: number;
        isLevelUp: boolean;
      }>('/api/v1/games/matches/practice-settle', {
        method: 'POST',
        body: JSON.stringify({ gameType, outcome, address }),
      }),
  },

  matchmaking: {
    getBattles: () => fetchJson<{ battles: any[] }>('/api/v1/battles'),
    getBattle: (battleId: string) => fetchJson<{ battle: any }>(`/api/v1/battles/${battleId}`),
    createBattle: (challengerId: string, challengerUsername: string, gameType = 'CHESS', wagerAmountUsdc = 10) =>
      fetchJson<{ battle: any }>('/api/v1/battles/create', {
        method: 'POST',
        body: JSON.stringify({ challengerId, challengerUsername, gameType, wagerAmountUsdc }),
      }),
    acceptBattle: (battleId: string, opponentId: string, opponentUsername: string) =>
      fetchJson<{ message: string; battleId: string }>(`/api/v1/battles/${battleId}/accept`, {
        method: 'POST',
        body: JSON.stringify({ opponentId, opponentUsername }),
      }),
    cancelBattle: (battleId: string, userAddress?: string) =>
      fetchJson<{ message: string; battleId: string }>(`/api/v1/battles/${battleId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ userAddress }),
      }),
  },

  tournaments: {
    list: async () => {
      return fetchJson<{ tournaments: any[] }>('/api/v1/tournaments');
    },
    get: async (id: string) => {
      try {
        const res = await fetch(`/api/tournaments/${id}`);
        const data = await res.json();
        if (data && (data.tournament || (data as any).id)) {
          return {
            tournament: data.tournament || data,
            participants: data.participants || data.tournament?.participants || [],
          };
        }
      } catch (e) {}
      return fetchJson<{ tournament: any; participants: any[] }>(`/api/v1/tournaments/${id}`);
    },
    getBracket: (id: string) => fetchJson<{ tournament: any; bracket: any }>(`/api/v1/tournaments/${id}/bracket`),
    /**
     * Reserve a tournament id and its onchain escrow key before funding escrow.
     *
     * The returned `escrowTournamentId` is the bytes32 the escrow contract must be
     * funded under. Minting one client-side (as the studio previously did) produced a
     * key the settlement cron could never reproduce, permanently stranding the deposit.
     */
    reserve: async (data?: { creatorAddress?: string; address?: string }) => {
      // 1. Try local same-origin Next.js API route first (with instant DB fallback)
      try {
        const token = getAuthToken();
        const res = await fetch('/api/tournaments/reserve', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(data || {}),
        });
        if (res.ok) {
          const json = await res.json();
          const target = json?.data !== undefined ? json.data : json;
          if (target?.id && target?.escrowTournamentId) {
            return target as { id: string; escrowTournamentId: `0x${string}`; message: string };
          }
        }
      } catch (err) {
        // Fall back to backend REST endpoint
      }

      // 2. Direct backend API call
      return fetchJson<{ id: string; escrowTournamentId: `0x${string}`; message: string }>(
        '/api/v1/tournaments/reserve',
        {
          method: 'POST',
          body: JSON.stringify(data || {}),
        }
      );
    },
    create: async (payload: {
      /** Id previously returned by `reserve()`, when escrow was funded up front. */
      id?: string;
      name: string;
      title?: string;
      description?: string;
      gameType?: string;
      gameKey?: string;
      maxPlayers?: number;
      minPlayers?: number;
      prizePool?: string | number;
      entryType?: string;
      entryFee?: string;
      createdBy?: string;
      startTime?: string | Date;
      registrationDeadline?: string | Date;
      format?: string;
      matchDuration?: string;
      isNftGated?: boolean;
      tournamentType?: string;
      durationHours?: number;
      endTime?: string;
      socialTasks?: any[];
      bannerImage?: string;
      logo?: string;
      organizerName?: string;
      organizerWallet?: string;
      guildBadge?: string;
      contractAddress?: string;
      openSeaUrl?: string;
      escrowTxHash?: string;
      chainId?: number;
      networkChainId?: number;
      network?: string;
      prizeToken?: string;
      tokenAddress?: string;
      isNft?: boolean;
      isEscrowEnabled?: boolean;
      escrowDepositIds?: string[];
    }) => {
      // 1. Try same-origin Next.js API route first
      try {
        const token = getAuthToken();
        const res = await fetch('/api/tournaments/create', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          const json = await res.json();
          const target = json?.data !== undefined ? json.data : json;
          if (target?.tournament || target?.id) {
            return target as { tournament: any; id: string; message: string };
          }
        }
      } catch (err) {
        // Fall back to backend REST endpoint
      }

      // 2. Direct backend API call
      return fetchJson<{ tournament: any; id: string; message: string }>('/api/v1/tournaments/create', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    join: (id: string, payloadOrUserId: string | { userId: string; username: string; avatarUrl?: string }, username?: string, avatarUrl?: string) => {
      const body = typeof payloadOrUserId === 'object'
        ? payloadOrUserId
        : { userId: payloadOrUserId, username, avatarUrl };
      return fetchJson<{ participant: any }>(`/api/v1/tournaments/${id}/join`, {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    advanceMatch: (id: string, round: number, matchNumber: number, winnerUser: { userId: string; username: string; avatarUrl?: string }) =>
      fetchJson<{ message: string; result: any }>(`/api/v1/tournaments/${id}/matches/advance`, {
        method: 'POST',
        body: JSON.stringify({ round, matchNumber, winnerUser }),
      }),
  },

  leaderboards: {
    getGlobal: async () => {
      try {
        const res = await fetch('/api/leaderboard?type=players');
        const data = await res.json();
        const list = Array.isArray(data.players) ? data.players : (Array.isArray(data.leaderboard) ? data.leaderboard : []);
        if (list.length > 0) return { leaderboard: list };
      } catch (e) {}
      return fetchJson<{ leaderboard: any[] }>('/api/v1/leaderboards/global');
    },
    getByGame: async (gameType: string) => {
      try {
        const res = await fetch(`/api/leaderboard?type=players&game=${encodeURIComponent(gameType)}`);
        const data = await res.json();
        const list = Array.isArray(data.players) ? data.players : (Array.isArray(data.leaderboard) ? data.leaderboard : []);
        if (list.length > 0) return { gameType, leaderboard: list };
      } catch (e) {}
      return fetchJson<{ gameType: string; leaderboard: any[] }>(`/api/v1/leaderboards/${gameType}`);
    },
  },

  nft: {
    listProjects: () => fetchJson<{ projects: any[] }>('/api/v1/nft/projects'),
    getProject: (id: string) => fetchJson<{ project: any; collections: any[]; perks: any[] }>(`/api/v1/nft/projects/${id}`),
    getUserLoadout: (userId: string) => fetchJson<{ loadout: any[] }>(`/api/v1/nft/user/${userId}/loadout`),
    getOnboardingAvatars: () => fetchJson<{ avatars: any[] }>('/api/v1/nft/onboarding-avatars'),
    getAnimatedBackgrounds: () => fetchJson<{ backgrounds: any[] }>('/api/v1/nft/animated-backgrounds'),
    equipAsset: (userId: string, gameType: string, assetType: string, assetId: string, assetUrl: string) =>
      fetchJson<{ equipped: any }>('/api/v1/nft/assets/equip', {
        method: 'POST',
        body: JSON.stringify({ userId, gameType, assetType, assetId, assetUrl }),
      }),
  },

  /**
   * OpenSea marketplace. Every response carries a `source` field:
   * 'live' | 'cache'. A failed upstream call throws instead of returning
   * placeholder data, so the UI can show an error state rather than fake prices.
   */
  marketplace: {
    getCollections: (params: {
      tab?: 'trending' | 'top';
      chains?: string;
      timeframe?: MarketTimeframe;
      limit?: number;
      cursor?: string;
    }) => {
      const query = new URLSearchParams();
      if (params.tab) query.set('tab', params.tab);
      if (params.chains) query.set('chains', params.chains);
      if (params.timeframe) query.set('timeframe', params.timeframe);
      if (params.limit) query.set('limit', String(params.limit));
      if (params.cursor) query.set('cursor', params.cursor);
      return fetchJson<{ collections: MarketCollection[]; next: string | null; source: DataSource }>(
        `/api/v1/nft/marketplace/collections?${query.toString()}`
      );
    },

    getCollection: (slug: string, timeframe: MarketTimeframe = 'one_day') =>
      fetchJson<{ collection: MarketCollection; source: DataSource }>(
        `/api/v1/nft/collection/${encodeURIComponent(slug)}?timeframe=${timeframe}`
      ),

    getListings: (slug: string, params: { limit?: number; next?: string } = {}) => {
      const query = new URLSearchParams();
      if (params.limit) query.set('limit', String(params.limit));
      if (params.next) query.set('next', params.next);
      return fetchJson<{ listings: MarketListing[]; next: string | null; source: DataSource }>(
        `/api/v1/nft/marketplace/collections/${encodeURIComponent(slug)}/listings?${query.toString()}`
      );
    },

    /** Returns the unsigned Seaport transaction that buys a listing. */
    getFulfillment: (body: {
      chain: string;
      orderHash: string;
      protocolAddress: string;
      fulfillerAddress: string;
    }) =>
      fetchJson<{
        transaction: {
          to: string;
          calldata: string | null;
          inputData: unknown;
          functionSignature: string | null;
          value: string;
          chain: string;
        };
      }>('/api/v1/nft/marketplace/fulfillment', {
        method: 'POST',
        body: JSON.stringify(body),
      }),

    /** Relays a wallet-signed Seaport order to OpenSea's orderbook. */
    createListing: (body: {
      chain: string;
      protocol?: string;
      parameters: unknown;
      signature: string;
      protocolAddress?: string;
    }) =>
      fetchJson<{ order: { orderHash: string; chain: string; expirationTime: number | null } }>(
        '/api/v1/nft/marketplace/listings',
        { method: 'POST', body: JSON.stringify(body) }
      ),

    /** USD rates keyed by uppercase symbol. A null value means "unknown". */
    getPrices: (symbols: string[] = ['ETH']) =>
      fetchJson<{ rates: Record<string, number | null> }>(
        `/api/v1/nft/marketplace/prices?symbols=${symbols.join(',')}`
      ),

    /** NFTs the wallet actually holds, read from OpenSea. */
    getWalletNFTs: (address: string, chain = 'base') =>
      fetchJson<{ nfts: any[]; count: number; source: DataSource }>(
        `/api/v1/nft/user/${address}/nfts?chain=${chain}`
      ),
  },

  stats: {
    getOnline: () => fetchJson<{ total: number; chess: number; checkers: number; ludo: number }>('/api/stats/online'),
  },

  admin: {
    getAnalytics: () => fetchJson<{ analytics: any }>('/api/v1/admin/analytics'),
    createRealm: (data: { name: string; description?: string; logoUrl?: string; bannerUrl?: string; websiteUrl?: string }) =>
      fetchJson<{ project: any }>('/api/v1/admin/realms/create', {
        method: 'POST',
        body: JSON.stringify(data),
      }),
  },
};
