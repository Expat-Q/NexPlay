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
  address?: string | null;
  fallback?: string;
}): string {
  // 1. Authoritative Backend Database Username (Top Priority across all devices)
  if (options.liveUser?.username && options.liveUser.username !== 'Guest' && options.liveUser.username !== 'Challenger') {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('bsf_custom_username', options.liveUser.username);
      } catch (e) {}
    }
    return options.liveUser.username;
  }

  // 2. Onboarding Custom Username from current device
  const onboardingUsername = getCustomOnboardingUsername();
  if (onboardingUsername) return onboardingUsername;

  // 3. Social usernames (Google, Farcaster, Twitter, Email)
  if (options.privyUser?.google?.name) return options.privyUser.google.name;
  if (options.privyUser?.farcaster?.username) return `@${options.privyUser.farcaster.username}`;
  if (options.privyUser?.twitter?.username) return `@${options.privyUser.twitter.username}`;
  if (options.privyUser?.email?.address) {
    const name = options.privyUser.email.address.split('@')[0];
    if (name) return name;
  }

  // 4. Fallback from Wallet / Address
  const eff = resolveEffectiveWalletAddress(options);
  if (eff && eff.length >= 6) {
    return `user_${eff.slice(2, 6)}`;
  }

  return options.fallback || 'Challenger';
}

export function resolveEffectiveWalletAddress(options: {
  address?: string | null;
  privyUser?: any;
  liveUser?: any;
}): string {
  if (options.address && options.address.startsWith('0x') && options.address.length === 42) {
    return options.address.toLowerCase();
  }
  if (options.liveUser?.wallet && options.liveUser.wallet.startsWith('0x')) {
    return options.liveUser.wallet.toLowerCase();
  }
  if (options.liveUser?.wallet_address && options.liveUser.wallet_address.startsWith('0x')) {
    return options.liveUser.wallet_address.toLowerCase();
  }
  if (options.privyUser?.wallet?.address && options.privyUser.wallet.address.startsWith('0x')) {
    return options.privyUser.wallet.address.toLowerCase();
  }
  // Check embedded wallets in privy user linked accounts
  if (Array.isArray(options.privyUser?.linkedAccounts)) {
    const embedded = options.privyUser.linkedAccounts.find((a: any) => a.type === 'wallet' && a.walletClientType === 'privy');
    if (embedded?.address) return embedded.address.toLowerCase();
    const anyWallet = options.privyUser.linkedAccounts.find((a: any) => a.type === 'wallet' && a.address);
    if (anyWallet?.address) return anyWallet.address.toLowerCase();
  }
  // Check cached social wallet in localStorage
  if (typeof window !== 'undefined') {
    const cached = localStorage.getItem('bsf_user_wallet') || localStorage.getItem('bsf_guest_wallet');
    if (cached && cached.startsWith('0x') && cached.length === 42) return cached.toLowerCase();
  }
  // Deterministic Base address derived from Privy social ID
  if (options.privyUser?.id) {
    const raw = String(options.privyUser.id).replace(/[^a-zA-Z0-9]/g, '');
    let hash = 0;
    for (let i = 0; i < raw.length; i++) hash = ((hash << 5) - hash) + raw.charCodeAt(i);
    const hex = Math.abs(hash).toString(16).padEnd(40, '0').slice(0, 40);
    const addr = `0x${hex}`.toLowerCase();
    if (typeof window !== 'undefined') localStorage.setItem('bsf_user_wallet', addr);
    return addr;
  }
  return '';
}

export function resolveAppAvatar(options: {
  liveUser?: any;
  privyUser?: any;
  address?: string;
  fallback?: string;
}): string {
  // 1. Authoritative Backend Database Avatar (Equipped NFT or Custom PFP across devices)
  if (options.liveUser?.profile?.equippedNft?.image) {
    return options.liveUser.profile.equippedNft.image;
  }
  if (options.liveUser?.profile?.avatar && !options.liveUser.profile.avatar.includes('chess_3d')) {
    return options.liveUser.profile.avatar;
  }
  if (options.liveUser?.avatar && !options.liveUser.avatar.includes('chess_3d')) {
    return options.liveUser.avatar;
  }

  // 2. Local Storage overrides on current client
  if (typeof window !== 'undefined') {
    try {
      const champion = localStorage.getItem('bsf_selected_champion');
      if (champion) {
        const parsed = JSON.parse(champion);
        if (parsed.image && parsed.image.trim() && !parsed.image.includes('chess_3d')) {
          return parsed.image.trim();
        }
      }
    } catch (e) {}

    const equipped = localStorage.getItem('equipped_nft_avatar') || localStorage.getItem('bsf_user_avatar');
    if (equipped && equipped.trim() && !equipped.includes('chess_3d')) return equipped.trim();

    try {
      const storedProfile = localStorage.getItem('bsf_user_profile');
      if (storedProfile) {
        const parsed = JSON.parse(storedProfile);
        if (parsed.avatar && parsed.avatar.trim() && !parsed.avatar.includes('chess_3d')) return parsed.avatar.trim();
        if (parsed.pfp && parsed.pfp.trim() && !parsed.pfp.includes('chess_3d')) return parsed.pfp.trim();
      }
    } catch (e) {}
  }

  // 3. Privy User Social Avatars (Google, Farcaster, Twitter)
  if (options.privyUser?.google?.picture) {
    return options.privyUser.google.picture;
  }
  if (options.privyUser?.farcaster?.pfp) {
    return options.privyUser.farcaster.pfp;
  }
  if (options.privyUser?.twitter?.profilePictureUrl) {
    return options.privyUser.twitter.profilePictureUrl;
  }

  // 4. Unique Generative Avatar derived from wallet address or username
  const seed = resolveEffectiveWalletAddress(options) || options.liveUser?.username || 'player';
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

export interface LevelProgressDetails {
  level: number;
  currentLevelMinXP: number;
  nextLevelXP: number;
  progressPercent: number;
  currentLevelXP: number;
  levelXpNeeded: number;
  totalLifetimeXP: number;
}

export function calculateLevelFromXP(lifetimeXp: number): LevelProgressDetails {
  const xp = Math.max(0, Number(lifetimeXp) || 0);
  const thresholds = [
    { level: 1, min: 0, next: 100 },
    { level: 2, min: 100, next: 250 },
    { level: 3, min: 250, next: 500 },
    { level: 4, min: 500, next: 850 },
    { level: 5, min: 850, next: 1300 },
    { level: 6, min: 1300, next: 1850 },
    { level: 7, min: 1850, next: 2500 },
    { level: 8, min: 2500, next: 3300 },
    { level: 9, min: 3300, next: 4250 },
    { level: 10, min: 4250, next: 5350 },
  ];

  for (const t of thresholds) {
    if (xp < t.next) {
      const currentLevelXP = xp - t.min;
      const levelXpNeeded = t.next - t.min;
      const progressPercent = Math.min(100, Math.max(0, Math.round((currentLevelXP / levelXpNeeded) * 100)));
      return {
        level: t.level,
        currentLevelMinXP: t.min,
        nextLevelXP: t.next,
        progressPercent,
        currentLevelXP,
        levelXpNeeded,
        totalLifetimeXP: xp,
      };
    }
  }

  // Level 10+
  const lvl = Math.min(100, Math.floor(Math.sqrt(xp / 50)) + 1);
  const min = (lvl - 1) * (lvl - 1) * 50;
  const next = lvl * lvl * 50;
  const currentLevelXP = xp - min;
  const levelXpNeeded = Math.max(1, next - min);
  const progressPercent = Math.min(100, Math.max(0, Math.round((currentLevelXP / levelXpNeeded) * 100)));

  return {
    level: lvl,
    currentLevelMinXP: min,
    nextLevelXP: next,
    progressPercent,
    currentLevelXP,
    levelXpNeeded,
    totalLifetimeXP: xp,
  };
}

export function resolveUserTotalXP(options: { liveUser?: any; fallback?: number }): number {
  if (options.liveUser) {
    const p = options.liveUser.profile;
    if (p?.lifetimeXp !== undefined && p?.lifetimeXp !== null && !isNaN(Number(p.lifetimeXp))) {
      return Number(p.lifetimeXp);
    }
    if (p?.xp !== undefined && p?.xp !== null && !isNaN(Number(p.xp))) {
      return Number(p.xp);
    }
    if (options.liveUser.lifetimeXp !== undefined && options.liveUser.lifetimeXp !== null && !isNaN(Number(options.liveUser.lifetimeXp))) {
      return Number(options.liveUser.lifetimeXp);
    }
    if (options.liveUser.xp !== undefined && options.liveUser.xp !== null && !isNaN(Number(options.liveUser.xp))) {
      return Number(options.liveUser.xp);
    }
    if (options.liveUser.xp_balance !== undefined && options.liveUser.xp_balance !== null && !isNaN(Number(options.liveUser.xp_balance))) {
      return Number(options.liveUser.xp_balance);
    }
  }
  return options.fallback ?? 0;
}


