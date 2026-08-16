/**
 * Base Sport Fantasy — Centralized Frontend API Client
 * Connects to Backend REST API v1
 */

function getApiBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_BACKEND_API_URL || process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL;
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    // Local development or LAN mobile testing (e.g. 192.168.x.x, 10.x.x.x, localhost)
    if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.') || host.startsWith('10.') || host.endsWith('.local')) {
      return `http://${host}:8080`;
    }
  }
  return 'http://localhost:8080';
}

async function fetchJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const res = await fetch(`${baseUrl}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  const json = await res.json();
  if (!res.ok || json.success === false) {
    const errorMsg = json.error?.message || `Request failed with status ${res.status}`;
    throw new Error(errorMsg);
  }

  return json.data;
}

// 1. Auth & Users API
export const api = {
  auth: {
    verifyWallet: (address: string, chainId = 84532, username?: string, avatarUrl?: string) =>
      fetchJson<{ user: any }>('/api/v1/auth/wallet/verify', {
        method: 'POST',
        body: JSON.stringify({ address, chainId, username, avatarUrl }),
      }),
    linkSocial: (userId: string, provider: 'X' | 'FARCASTER', providerUserId: string, username: string, avatarUrl?: string) =>
      fetchJson<{ user: any }>('/api/v1/auth/social/link', {
        method: 'POST',
        body: JSON.stringify({ userId, provider, providerUserId, username, avatarUrl }),
      }),
    getUser: (userId: string) => fetchJson<{ user: any }>(`/api/v1/users/${userId}`),
    update: (userId: string, data: { username?: string; displayName?: string; bio?: string; avatarUrl?: string }) =>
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
    update: (userId: string, data: { username?: string; displayName?: string; bio?: string; avatarUrl?: string }) =>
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

  progression: {
    claimDailyCheckIn: (userId: string) =>
      fetchJson<{ currentStreak: number; longestStreak: number; xpAwarded: number }>(`/api/v1/users/${userId}/check-in`, {
        method: 'POST',
      }),
    getXpHistory: (userId: string) =>
      fetchJson<{ history: any[] }>(`/api/v1/users/${userId}/xp-history`),
  },

  games: {
    getCatalogue: () => fetchJson<{ games: any[]; activeSessionsCount: number }>('/api/v1/games/catalogue'),
    getSession: (sessionId: string) => fetchJson<{ session: any; players: any[]; result: any }>(`/api/v1/games/sessions/${sessionId}`),
    getSessionEvents: (sessionId: string) => fetchJson<{ events: any[] }>(`/api/v1/games/sessions/${sessionId}/events`),
    settleMatch: (payload: { userId: string; gameType: string; mode?: string; outcome: number; opponentId?: string; opponentElo?: number }) =>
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
      }>('/api/v1/games/matches/settle', {
        method: 'POST',
        body: JSON.stringify(payload),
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
    list: () => fetchJson<{ tournaments: any[] }>('/api/v1/tournaments'),
    get: (id: string) => fetchJson<{ tournament: any; participants: any[] }>(`/api/v1/tournaments/${id}`),
    getBracket: (id: string) => fetchJson<{ tournament: any; bracket: any }>(`/api/v1/tournaments/${id}/bracket`),
    create: (payload: {
      name: string;
      description?: string;
      gameType?: string;
      maxPlayers?: number;
      prizePool?: string | number;
      entryType?: string;
      createdBy?: string;
      startTime?: string | Date;
      escrowTxHash?: string;
    }) =>
      fetchJson<{ tournament: any; message: string }>('/api/v1/tournaments/create', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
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
    getGlobal: () => fetchJson<{ leaderboard: any[] }>('/api/v1/leaderboards/global'),
    getByGame: (gameType: string) => fetchJson<{ gameType: string; leaderboard: any[] }>(`/api/v1/leaderboards/${gameType}`),
  },

  nft: {
    listProjects: () => fetchJson<{ projects: any[] }>('/api/v1/nft/projects'),
    getProject: (id: string) => fetchJson<{ project: any; collections: any[]; perks: any[] }>(`/api/v1/nft/projects/${id}`),
    getUserLoadout: (userId: string) => fetchJson<{ loadout: any[] }>(`/api/v1/nft/user/${userId}/loadout`),
    equipAsset: (userId: string, gameType: string, assetType: string, assetId: string, assetUrl: string) =>
      fetchJson<{ equipped: any }>('/api/v1/nft/assets/equip', {
        method: 'POST',
        body: JSON.stringify({ userId, gameType, assetType, assetId, assetUrl }),
      }),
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
