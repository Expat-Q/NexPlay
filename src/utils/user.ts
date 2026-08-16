/**
 * Centralized User Profile & Custom Username Utilities
 * Prioritizes the custom username created during Onboarding over social/wallet handles.
 */

export function getCustomOnboardingUsername(): string {
  if (typeof window === 'undefined') return '';
  
  try {
    const directCustom = localStorage.getItem('bsf_custom_username');
    if (directCustom && directCustom.trim()) return directCustom.trim();

    const storedProfile = localStorage.getItem('bsf_user_profile');
    if (storedProfile) {
      const parsed = JSON.parse(storedProfile);
      if (parsed.username && parsed.username.trim()) {
        return parsed.username.trim();
      }
    }
  } catch (e) {
    // Ignore JSON parse errors
  }
  return '';
}

export function setCustomOnboardingUsername(username: string): void {
  if (typeof window === 'undefined' || !username) return;
  try {
    localStorage.setItem('bsf_custom_username', username.trim());
    const existingProfile = localStorage.getItem('bsf_user_profile');
    const parsed = existingProfile ? JSON.parse(existingProfile) : {};
    parsed.username = username.trim();
    localStorage.setItem('bsf_user_profile', JSON.stringify(parsed));
  } catch (e) {
    // Ignore storage errors
  }
}

export function resolveAppUsername(options: {
  liveUser?: any;
  privyUser?: any;
  address?: string;
  fallback?: string;
}): string {
  // 1. First priority: Onboarding Custom Username
  const onboardingUsername = getCustomOnboardingUsername();
  if (onboardingUsername) return onboardingUsername;

  // 2. Second priority: Backend synchronized user document username
  if (options.liveUser?.username && options.liveUser.username !== 'Guest' && options.liveUser.username !== 'Challenger') {
    return options.liveUser.username;
  }

  // 3. Third priority: Privy / Wallet fallback
  if (options.address) {
    return `user_${options.address.slice(2, 6)}`;
  }

  return options.fallback || 'Challenger';
}
