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

export function resolveAppAvatar(options: {
  liveUser?: any;
  privyUser?: any;
  address?: string;
  fallback?: string;
}): string {
  if (typeof window !== 'undefined') {
    // 1. Check local storage selected champion from onboarding
    try {
      const champion = localStorage.getItem('bsf_selected_champion');
      if (champion) {
        const parsed = JSON.parse(champion);
        if (parsed.image && parsed.image.trim() && !parsed.image.includes('chess_3d')) {
          return parsed.image.trim();
        }
      }
    } catch (e) {}

    // 2. Check local storage equipped NFT avatar or profile avatar
    const equipped = localStorage.getItem('equipped_nft_avatar') || localStorage.getItem('bsf_user_avatar');
    if (equipped && equipped.trim() && !equipped.includes('chess_3d')) return equipped.trim();

    try {
      const storedProfile = localStorage.getItem('bsf_user_profile');
      if (storedProfile) {
        const parsed = JSON.parse(storedProfile);
        if (parsed.avatar && parsed.avatar.trim() && !parsed.avatar.includes('chess_3d')) return parsed.avatar.trim();
        if (parsed.pfp && parsed.pfp.trim() && !parsed.pfp.includes('chess_3d')) return parsed.pfp.trim();
        if (parsed.equippedNft?.image) return parsed.equippedNft.image.trim();
      }
    } catch (e) {}
  }

  // 2. Backend profile equipped NFT avatar or profile avatar
  if (options.liveUser?.profile?.equippedNft?.image) {
    return options.liveUser.profile.equippedNft.image;
  }
  if (options.liveUser?.profile?.avatar && !options.liveUser.profile.avatar.includes('chess_3d')) {
    return options.liveUser.profile.avatar;
  }
  if (options.liveUser?.avatar && !options.liveUser.avatar.includes('chess_3d')) {
    return options.liveUser.avatar;
  }

  // 3. Privy user farcaster or twitter PFP
  if (options.privyUser?.farcaster?.pfp) {
    return options.privyUser.farcaster.pfp;
  }
  if (options.privyUser?.twitter?.profilePictureUrl) {
    return options.privyUser.twitter.profilePictureUrl;
  }

  // 4. Unique Generative Web3 Avatar derived from wallet address or username
  const seed = options.address || options.liveUser?.wallet_address || options.liveUser?.username || 'player';
  return `https://api.dicebear.com/7.x/bottts/svg?seed=${seed}`;
}

export function resolveBoardSkin(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('equipped_board_skin') || '';
}

export function resolveBoardSkinOpacity(): number {
  if (typeof window === 'undefined') return 80;
  const stored = localStorage.getItem('bsf_board_skin_opacity');
  if (stored) {
    const num = Number(stored);
    if (!isNaN(num) && num >= 10 && num <= 100) return num;
  }
  return 80;
}

export function setBoardSkin(skinUrl: string, opacity?: number): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('equipped_board_skin', skinUrl);
  if (opacity !== undefined) {
    localStorage.setItem('bsf_board_skin_opacity', String(opacity));
  }
  try {
    window.dispatchEvent(new CustomEvent('bsf_board_skin_updated', { 
      detail: { skinUrl, opacity: opacity ?? resolveBoardSkinOpacity() } 
    }));
  } catch (e) {}
}

export function setBoardSkinOpacity(opacity: number): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('bsf_board_skin_opacity', String(opacity));
  try {
    window.dispatchEvent(new CustomEvent('bsf_board_skin_updated', { 
      detail: { skinUrl: resolveBoardSkin(), opacity } 
    }));
  } catch (e) {}
}

export function resolveBoardTheme(): string {
  if (typeof window === 'undefined') return 'default';
  return localStorage.getItem('bsf_active_theme') || 'default';
}

export function setBoardTheme(themeName: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('bsf_active_theme', themeName);
  try {
    window.dispatchEvent(new CustomEvent('bsf_theme_updated', { detail: themeName }));
  } catch (e) {}
}

export function resolvePieceStyle(): string {
  if (typeof window === 'undefined') return 'acrylic';
  return localStorage.getItem('bsf_piece_style') || 'acrylic';
}

export function setPieceStyle(style: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('bsf_piece_style', style);
  try {
    window.dispatchEvent(new CustomEvent('bsf_piece_style_updated', { detail: style }));
  } catch (e) {}
}

export function resolveBgmVolume(): number {
  if (typeof window === 'undefined') return 60;
  const val = localStorage.getItem('bsf_bgm_volume');
  return val ? Number(val) : 60;
}

export function setBgmVolume(volume: number): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('bsf_bgm_volume', String(volume));
  try {
    window.dispatchEvent(new CustomEvent('bsf_bgm_volume_updated', { detail: volume }));
  } catch (e) {}
}

export function resolveSfxVolume(): number {
  if (typeof window === 'undefined') return 80;
  const val = localStorage.getItem('bsf_sfx_volume');
  return val ? Number(val) : 80;
}

export function setSfxVolume(volume: number): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('bsf_sfx_volume', String(volume));
  try {
    window.dispatchEvent(new CustomEvent('bsf_sfx_volume_updated', { detail: volume }));
  } catch (e) {}
}

