import { getAuthAddress, hasAuthToken } from '@/lib/authToken';

/**
 * Centralized User Profile & Custom Username Utilities
 * Prioritizes the custom username created during Onboarding over social/wallet handles.
 */

export function getScopedUserProfile(address?: string | null): any | null {
  if (typeof window === 'undefined') return null;
  const norm = address?.toLowerCase().trim();
  try {
    if (norm) {
      const scoped = localStorage.getItem(`bsf_user_profile_${norm}`);
      if (scoped) return JSON.parse(scoped);
    }
    const legacy = localStorage.getItem('bsf_user_profile');
    if (legacy) {
      const parsed = JSON.parse(legacy);
      const cachedAddr = (parsed?.wallet || parsed?.wallet_address || parsed?.address || '').toLowerCase().trim();
      if (!norm || !cachedAddr || cachedAddr === norm) {
        return parsed;
      }
    }
  } catch (e) {}
  return null;
}

export function setScopedUserProfile(user: any, address?: string | null): void {
  if (typeof window === 'undefined' || !user) return;
  const addr = (address || user?.wallet || user?.wallet_address || user?.address || '').toLowerCase().trim();
  try {
    const json = JSON.stringify(user);
    localStorage.setItem('bsf_user_profile', json);
    if (addr) {
      localStorage.setItem(`bsf_user_profile_${addr}`, json);
    }
  } catch (e) {}
}

export function getCustomOnboardingUsername(address?: string | null): string {
  if (typeof window === 'undefined') return '';
  const norm = address?.toLowerCase().trim();
  try {
    if (norm) {
      const scopedUser = localStorage.getItem(`bsf_custom_username_${norm}`);
      if (scopedUser && scopedUser.trim()) return scopedUser.trim();
    }
    const directCustom = localStorage.getItem('bsf_custom_username');
    const scopedProfile = getScopedUserProfile(norm);
    if (scopedProfile?.username && scopedProfile.username.trim()) {
      return scopedProfile.username.trim();
    }
    if (directCustom && directCustom.trim()) {
      const sessionAddr = getAuthAddress();
      if (!norm || !sessionAddr || sessionAddr === norm) {
        return directCustom.trim();
      }
    }
  } catch (e) {
    // Ignore JSON parse errors
  }
  return '';
}

export function setCustomOnboardingUsername(username: string, address?: string | null): void {
  if (typeof window === 'undefined' || !username) return;
  const norm = (address || getAuthAddress() || '').toLowerCase().trim();
  try {
    localStorage.setItem('bsf_custom_username', username.trim());
    if (norm) {
      localStorage.setItem(`bsf_custom_username_${norm}`, username.trim());
    }
    const parsed = getScopedUserProfile(norm) || {};
    parsed.username = username.trim();
    setScopedUserProfile(parsed, norm);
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

  // 2. Onboarding Custom Username from current device (scoped to active wallet)
  const effAddr = resolveEffectiveWalletAddress(options);
  const onboardingUsername = getCustomOnboardingUsername(effAddr);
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
  // 1. Pinned authenticated session address takes top priority so switching accounts
  //    in Rabby/Ambire never silently hijacks the active NexPlay session.
  if (hasAuthToken()) {
    const pinnedAuthAddress = getAuthAddress();
    if (pinnedAuthAddress && pinnedAuthAddress.startsWith('0x') && pinnedAuthAddress.length === 42) {
      return pinnedAuthAddress.toLowerCase();
    }
  }
  if (options.liveUser?.wallet && options.liveUser.wallet.startsWith('0x')) {
    return options.liveUser.wallet.toLowerCase();
  }
  if (options.liveUser?.wallet_address && options.liveUser.wallet_address.startsWith('0x')) {
    return options.liveUser.wallet_address.toLowerCase();
  }
  if (options.address && options.address.startsWith('0x') && options.address.length === 42) {
    return options.address.toLowerCase();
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

export const OPENSEA_CHARACTERS = [
  {
    id: 'starlight-299',
    name: 'Starlight #299',
    collection: 'Starlight by Nygilia',
    collectionSlug: 'starlight-by-nygilia',
    contractAddress: '0x9615b40941ebccd5d4f8f03941c85a2fb03e7160',
    image: '/images/nfts/starlight.png',
    chain: 'Ethereum',
    openSeaUrl: 'https://opensea.io/collection/starlight-by-nygilia',
    isOnchain: true,
  },
  {
    id: 'argonaut-0001',
    name: 'Argonaut #0001',
    collection: 'Argonauts',
    collectionSlug: 'argonauts',
    contractAddress: '0x387c41b0b2f1128de44db1bcf8baad085f26392c',
    image: '/images/nfts/argonaut.svg',
    chain: 'Ethereum',
    openSeaUrl: 'https://opensea.io/collection/argonauts',
    isOnchain: true,
  },
  {
    id: 'blokyz-3344',
    name: 'Blokyz #3344',
    collection: 'Blokyz',
    collectionSlug: 'blokyz',
    contractAddress: '0x86ffb7988913e85a5a07d459a5165ab1273cfe62',
    image: '/images/nfts/blokyz.png',
    chain: 'Ethereum',
    openSeaUrl: 'https://opensea.io/item/ethereum/0x86ffb7988913e85a5a07d459a5165ab1273cfe62/3344',
    isOnchain: true,
  },
  {
    id: 'lilpudgy-1024',
    name: 'Lil Pudgy #1024',
    collection: 'Lil Pudgys',
    collectionSlug: 'lilpudgys',
    contractAddress: '0x524cab2ec69124574082676e6f654a18df49a048',
    image: '/images/nfts/lil_pudgy.png',
    chain: 'Ethereum',
    openSeaUrl: 'https://opensea.io/collection/lilpudgys',
    isOnchain: true,
  },
  {
    id: 'mfer-10020',
    name: 'mfer #10020',
    collection: 'mfers',
    collectionSlug: 'mfers',
    contractAddress: '0x79fcdef22feed20eddacbb2587640e45491b757f',
    image: '/images/nfts/mfer.png',
    chain: 'Ethereum',
    openSeaUrl: 'https://opensea.io/collection/mfers',
    isOnchain: true,
  },
  {
    id: 'pudgy-8887',
    name: 'Pudgy Penguin #8887',
    collection: 'Pudgy Penguins',
    collectionSlug: 'pudgypenguins',
    contractAddress: '0xbd3531da5cf5857e7cfaa92426877b022e612cf8',
    image: '/images/nfts/pudgy_penguin.png',
    chain: 'Ethereum',
    openSeaUrl: 'https://opensea.io/collection/pudgypenguins',
    isOnchain: true,
  },
  {
    id: 'fellas-404',
    name: 'Based Fella #404',
    collection: 'Based Fellas',
    collectionSlug: 'based-fellas',
    contractAddress: '0x08e3328e67a783709b1109927dc02e1b10a905be',
    image: '/images/nfts/based_fella.png',
    chain: 'Base',
    openSeaUrl: 'https://opensea.io/collection/based-fellas',
    isOnchain: true,
  },
  {
    id: 'punk-9998',
    name: 'CryptoPunk #9998',
    collection: 'CryptoPunks',
    collectionSlug: 'cryptopunks',
    contractAddress: '0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb',
    image: '/images/nfts/cryptopunk.png',
    chain: 'Ethereum',
    openSeaUrl: 'https://opensea.io/collection/cryptopunks',
    isOnchain: true,
  },
];

export function resolveSkinName(skinUrl?: string): string {
  if (!skinUrl || typeof skinUrl !== 'string') return '';
  const match = OPENSEA_CHARACTERS.find(c => c.image === skinUrl || skinUrl.includes(c.id) || (c.collectionSlug && skinUrl.includes(c.collectionSlug)));
  if (match) return match.name || match.collection;
  const lower = skinUrl.toLowerCase();
  if (lower.includes('starlight') || lower.includes('0x9615')) return 'Starlight #299';
  if (lower.includes('argonaut') || lower.includes('0x387c')) return 'Argonaut #0001';
  if (lower.includes('blokyz') || lower.includes('0x86ff')) return 'Blokyz #3344';
  if (lower.includes('lil_pudgy') || lower.includes('lilpudgy') || lower.includes('0x524c')) return 'Lil Pudgy #1024';
  if (lower.includes('mfer') || lower.includes('0x79fc')) return 'mfer #10020';
  if (lower.includes('pudgy') || lower.includes('0xbd35')) return 'Pudgy Penguin #8887';
  if (lower.includes('fella') || lower.includes('0x08e3')) return 'Based Fella #404';
  if (lower.includes('punk') || lower.includes('0xb47e')) return 'CryptoPunk #9998';
  return 'Active NFT Skin';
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
  if (options.liveUser?.profile?.avatar && !options.liveUser.profile.avatar.includes('chess_3d') && !options.liveUser.profile.avatar.includes('dicebear')) {
    return options.liveUser.profile.avatar;
  }
  if (options.liveUser?.avatar && !options.liveUser.avatar.includes('chess_3d') && !options.liveUser.avatar.includes('dicebear')) {
    return options.liveUser.avatar;
  }

  // 2. Local Storage overrides on current client
  if (typeof window !== 'undefined') {
    try {
      const champion = localStorage.getItem('bsf_selected_champion');
      if (champion) {
        const parsed = JSON.parse(champion);
        if (parsed.image && parsed.image.trim() && !parsed.image.includes('chess_3d') && !parsed.image.includes('dicebear')) {
          return parsed.image.trim();
        }
      }
    } catch (e) {}

    const equipped = localStorage.getItem('equipped_nft_avatar') || localStorage.getItem('bsf_user_avatar');
    if (equipped && equipped.trim() && !equipped.includes('chess_3d') && !equipped.includes('dicebear')) return equipped.trim();

    try {
      const storedProfile = localStorage.getItem('bsf_user_profile');
      if (storedProfile) {
        const parsed = JSON.parse(storedProfile);
        if (parsed.avatar && parsed.avatar.trim() && !parsed.avatar.includes('chess_3d') && !parsed.avatar.includes('dicebear')) return parsed.avatar.trim();
        if (parsed.pfp && parsed.pfp.trim() && !parsed.pfp.includes('chess_3d') && !parsed.pfp.includes('dicebear')) return parsed.pfp.trim();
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

  // 4. Deterministic Official OpenSea NFT Character fallback (No AI/Dicebear images)
  const seed = resolveEffectiveWalletAddress(options) || options.liveUser?.username || 'player';
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = ((hash << 5) - hash) + seed.charCodeAt(i);
  const idx = Math.abs(hash) % OPENSEA_CHARACTERS.length;
  return OPENSEA_CHARACTERS[idx].image;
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


