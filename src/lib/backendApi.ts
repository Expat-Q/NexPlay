// Utility functions for interacting with the backend API
import { toast } from 'react-hot-toast';

// Get the backend API URL from environment variables
// Get the backend API URL from environment variables
// Default to localhost:3002 (Next.js default in package.json) if not set.
// If running in browser and no env var, we can use relative path to hit Next.js API routes directly.
// Get the backend API URL from environment variables
// If running in browser and no env var, we can use relative path to hit Next.js API routes directly.
// Get the backend API URL from environment variables
// Default to localhost:3002 (Next.js default in package.json) if not set.
// If running in browser and no env var, we can use relative path to hit Next.js API routes directly.
// Get the backend API URL from environment variables
// Default to localhost:3002 (Next.js default in package.json) if not set.
// If running in browser and no env var, we can use relative path to hit Next.js API routes directly.
const BACKEND_API_URL = process.env.NEXT_PUBLIC_BACKEND_API_URL || '';

/**
 * Register a user with the backend
 * @param walletAddress - The user's wallet address
 * @param username - Optional username
 * @returns The registered user object
 */
export async function registerUser(walletAddress: string, username?: string) {
  const url = `${BACKEND_API_URL}/api/users/register`;
  console.log(`[API] Registering user at: ${url}`);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ wallet: walletAddress, username }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('[API] Registration failed:', errorData);
      throw new Error(errorData.error || 'Failed to register user');
    }

    const data = await response.json();
    return data.user;
  } catch (error) {
    console.error(`[API] Network Error connecting to ${url}:`, error);
    toast.error('Failed to register user - Check Console for details');
    throw error;
  }
}

/**
 * Get user profile from the backend
 * @param walletAddress - The user's wallet address
 * @returns The user profile data
 */
export async function getUserProfile(walletAddress: string) {
  try {
    const response = await fetch(`${BACKEND_API_URL}/api/users/${walletAddress}`);

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to fetch user profile');
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching user profile:', error);
    // Only show toast for non-404 errors or network errors
    if (error instanceof Error && error.message !== 'User not found') {
      toast.error('Failed to fetch user profile');
    }
    throw error;
  }
}

/**
 * Update user profile
 * @param walletAddress - The user's wallet address
 * @param updates - Object containing fields to update
 * @returns The updated user object
 */
export async function updateUserProfile(walletAddress: string, updates: any) {
  try {
    // Use relative path to ensure we hit the internal Next.js API route that has our latest fixes
    const response = await fetch(`/api/users/update`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ...updates, address: walletAddress }), // Include address in body
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to update user profile');
    }

    const data = await response.json();
    return data.user;
  } catch (error) {
    console.error('Error updating user profile:', error);
    throw error;
  }
}















/**
 * Get leaderboard data
 * @param limit - Number of leaderboard entries to fetch (optional)
 * @returns Leaderboard data
 */
export async function getLeaderboard(limit?: number, sortBy?: string) {
  try {
    const queryParams = new URLSearchParams();
    if (limit) queryParams.append('limit', limit.toString());
    if (sortBy) queryParams.append('sortBy', sortBy);

    const response = await fetch(`${BACKEND_API_URL}/api/leaderboard?${queryParams}&_t=${Date.now()}`);

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to fetch leaderboard');
    }

    const data = await response.json();
    return data.leaderboard;
  } catch (error) {
    console.error('Error fetching leaderboard:', error);

    // Check if it's a network error
    if (error instanceof TypeError && error.message.includes('fetch')) {
      toast.error('Failed to connect to backend server. Please ensure the backend is running.');
      throw new Error('Backend server is not accessible. Please ensure the backend is running on port 3000.');
    } else {
      toast.error('Failed to fetch leaderboard');
      throw error;
    }
  }
}



/**
 * Submit game score
 * @param gameData - The game data
 * @returns The game result
 */
export async function submitGameScore(gameData: any) {
  try {
    // Use Internal Next.js API to ensure persistence/XP fixes are applied
    const url = `/api/games/submit`;

    const payload = {
      ...gameData,
      // Ensure team_id exists if backend legacy schema requires it.
      team_id: gameData.team_id || "pvp_battle_mode"
    };

    console.log(`[API] Submitting score to: ${url}`, payload); // DEBUG log

    // Intercept League Matches (League IDs are strings like 'sim-w1-', Battle IDs are numeric timestamps)
    if (gameData.battleId && isNaN(Number(gameData.battleId))) {
      console.log('[API] Routing to League Submission', gameData);
      const { submitLeagueScore } = require('./leagueApi'); // Lazy load to avoid cycle if any
      return await submitLeagueScore({
        matchId: gameData.battleId,
        score: gameData.score,
        wallet: gameData.player_wallet
      });
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to submit score');
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error submitting score:', error);

    // Check if it's a network error
    if (error instanceof TypeError && error.message.includes('fetch')) {
      toast.error('Failed to connect to backend server.');
      throw new Error('Backend server is not accessible.');
    } else {
      toast.error('Failed to submit score');
      throw error;
    }
  }
}



export async function createBattle(battleData: {
  creator_wallet: string,
  opponent_wallet?: string,
  game_type: string,
  creator_username?: string,
  opponent_username?: string,
  creator_avatar?: string,
  opponent_avatar?: string
}) {
  // Use Internal API
  const response = await fetch(`/api/battles/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(battleData),
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.details || err.error || err.message || 'Failed to create battle');
  }
  return response.json();
}

export async function getBattle(battleId: string) {
  // Use Internal API
  const response = await fetch(`/api/battles/${battleId}`);
  if (!response.ok) throw new Error('Failed to fetch battle');
  const data = await response.json();
  return data.battle; // Note: Internal API currently returns object directly or wrapped. 
  // Internal [id].ts returns res.status(200).json(battle) OR res.status(200).json({battle})?
  // Let's check [id].ts... it returns `res.status(200).json(battle)` if found in store, or mongo fallback might differ.
  // Actually [id].ts returns `json(battle)` directly in loop.
  // Wait, [id].ts in my view earlier: `return res.status(200).json(battle);`
  // BackendApi expects `data.battle`. I should wrap it or adjust here.
  // Based on `accept.ts`, it returns `{ battle: updatedBattle }`.
  // Let's assume Internal API returns JSON. If `data.battle` is undefined, maybe `data` IS the battle.
  return data.battle || data;
}

export async function getBattles(status?: string) {
  // Use Internal API
  const url = status ? `/api/battles?status=${status}` : `/api/battles`;
  const response = await fetch(url);
  if (!response.ok) throw new Error('Failed to fetch battles');
  const data = await response.json();
  return data.battles;
}


export async function joinBattle(data: { battle_id: string, player_wallet: string, player_avatar?: string }) {
  const response = await fetch(`${BACKEND_API_URL}/api/battles/join`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.details || err.error || 'Failed to join battle');
  }
  return response.json();
}

export async function acceptBattle(data: { battleId: string, userAddress: string, userHandle?: string, userAvatar?: string }) {
  // Use relative path to hit Next.js API (where our fixes are)
  const response = await fetch(`/api/battles/accept`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    let err;
    try {
      err = await response.json();
    } catch (e) {
      // If JSON parse fails (e.g. HTML returned), throw raw text or generic error
      throw new Error(`Request failed with status ${response.status}`);
    }
    const errorObj: any = new Error(err.details || err.error || 'Failed to accept battle');
    errorObj.debug = err.debug;
    throw errorObj;
  }
  return response.json();
}

export async function cancelBattle(data: { battleId: string, userAddress: string }) {
  // Use relative path to hit Next.js API
  const response = await fetch(`/api/battles/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    let err;
    try {
      err = await response.json();
    } catch (e) {
      throw new Error(`Request failed with status ${response.status}`);
    }
    throw new Error(err.details || err.error || 'Failed to cancel battle');
  }
  return response.json();
}

/**
 * Check in user for daily streak
 * @param address - The user's wallet address
 * @returns The check-in result
 */
export async function checkInUser(address: string) {
  try {
    const response = await fetch(`${BACKEND_API_URL}/api/users/check-in`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'check-in', address }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to check in');
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('Error checking in:', error);
    // Don't throw/toast here to avoid annoying popup on every load if it fails silently
    return null;
  }
}

/**
 * Get App Config (Prize Pool)
 */
export async function getAppConfig() {
  // Always use the Next.js API for config (admin logic lives in Vercel)
  const response = await fetch('/api/admin/config');
  if (!response.ok) {
    const errorBody = await response.json(); // Read the error details I sent from API
    console.error(`[getAppConfig] Failed: ${response.status}`, errorBody);
    throw new Error(errorBody.details || `Failed to fetch config: ${response.status}`);
  }
  const data = await response.json();
  return data.config;
}

/**
 * Update App Config
 */
export async function updateAppConfig(configData: any) {
  // Always use Next.js API for config updates
  const response = await fetch('/api/admin/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(configData),
  });
  if (!response.ok) throw new Error('Failed to update config');
  return response.json();
}

/**
 * Reset Leaderboard
 */
export async function resetLeaderboard() {
  // Use the robust reset-season endpoint on Vercel
  const response = await fetch('/api/admin/reset-season', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'reset_season' }),
  });
  if (!response.ok) throw new Error('Failed to reset leaderboard');
  return response.json();
}

/**
 * Get Game Questions
 */
export async function getGameQuestions() {
  const response = await fetch('/api/admin/questions');
  if (!response.ok) throw new Error('Failed to fetch questions');
  const data = await response.json();
  console.log(`[getGameQuestions] Received ${data.questions?.length || 0} questions`);
  return data.questions;
}

/**
 * Manage Game Questions (Add/Delete/Update)
 */
export async function manageQuestion(action: 'add' | 'delete' | 'update', questionData: any) {
  const payload = action === 'delete' ? { action, id: questionData.id } : { action, question: questionData };
  const response = await fetch('/api/admin/questions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error('Failed to manage question');
  return response.json();
}
/**
 * Record a game win for XP
 */
export async function recordGameWin(walletAddress: string) {
  const response = await fetch(`${BACKEND_API_URL}/api/users/game-win`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ wallet: walletAddress }),
  });
  if (!response.ok) throw new Error('Failed to record win');
  return response.json();
}

/**
 * Complete a social task for XP
 */
export async function completeSocialTask(walletAddress: string, taskId: string) {
  const response = await fetch(`${BACKEND_API_URL}/api/users/social-task`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ wallet: walletAddress, taskId }),
  });
  if (!response.ok) throw new Error('Failed to complete task');
  return response.json();
}



/**
 * Get Current Season ID
 */
export async function getCurrentSeasonId() {
  try {
    // We can check the latest squad or have a dedicated endpoint. 
    // For now, let's assume valid season is implied by config or recent squads.
    // Actually, let's fetch config or just rely on the frontend knowing it?
    // Let's rely on /api/admin/config if it has season?
    // Or create a helper.
    return 1; // Fallback
  } catch (e) { return 1; }
}

/**
 * Get squads from the backend
 * @param limit - Optional limit
 * @param offset - Optional offset
 * @returns List of squads
 */
export async function getSquads(limit?: number, offset?: number) {
  try {
    const queryParams = new URLSearchParams();
    if (limit) queryParams.append('limit', limit.toString());
    if (offset) queryParams.append('offset', offset.toString()); // Note: api/squads/index.ts implementation might not support offset but we pass it anyway or just leave it

    // Use relative path to hit Next.js API
    const response = await fetch(`/api/squads?${queryParams}`);

    if (!response.ok) {
      throw new Error('Failed to fetch squads');
    }

    const data = await response.json();
    return data.squads || [];
  } catch (error) {
    console.error('Error fetching squads:', error);
    return [];
  }
}

export async function getSquadsByOwner(walletAddress: string) {
  try {
    const url = `/api/squads?owner=${walletAddress}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("Failed to fetch squads");
    const data = await response.json();
    return data.squads || [];
  } catch (error) {
    console.error("Error fetching squads by owner:", error);
    return [];
  }
}
/**
 * Get battle leaderboard (1v1 wins)
 */
export async function getBattleLeaderboard() {
  try {
    const response = await fetch('/api/leaderboard?sortBy=wins');
    if (!response.ok) throw new Error('Failed to fetch leaderboard');
    return await response.json();
  } catch (error) {
    console.error('Error fetching battle leaderboard:', error);
    return [];
  }
}
