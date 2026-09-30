/**
 * NexPlay Bot V2 Design Tokens
 * Centralized design constants, colors, icons, semantic mappings, and brand assets.
 */

const BrandColors = Object.freeze({
  CYAN: 0x00E5FF,      // Primary brand / Live matches / Hub
  GOLD: 0xFACC15,      // Tournaments / Milestones / Warnings
  CRIMSON: 0xEF4444,   // Danger / Errors / Cancellations / Loss
  PURPLE: 0xA855F7,   // Web3 / Wallet / Registration / XP
  DARK: 0x2B2D31,     // Monospace card / Dark neutral container
  EMERALD: 0x00FF88,  // Victory / Success / Active status
  BLUE: 0x3B82F6,     // Informational / Base L2 Blue
  SLATE: 0x64748B,    // Muted text / Secondary neutral
});

const HexColors = Object.freeze({
  CYAN: '#00E5FF',
  GOLD: '#FACC15',
  CRIMSON: '#EF4444',
  PURPLE: '#A855F7',
  DARK: '#2B2D31',
  EMERALD: '#00FF88',
  BLUE: '#3B82F6',
  SLATE: '#64748B',
});

const SemanticColors = Object.freeze({
  PRIMARY: BrandColors.CYAN,
  SECONDARY: BrandColors.DARK,
  SUCCESS: BrandColors.EMERALD,
  WARNING: BrandColors.GOLD,
  DANGER: BrandColors.CRIMSON,
  INFO: BrandColors.BLUE,
  NEUTRAL: BrandColors.SLATE,
  MUTED: BrandColors.SLATE,
});

const SemanticIntents = Object.freeze({
  PRIMARY: 'primary',
  SECONDARY: 'secondary',
  SUCCESS: 'success',
  DANGER: 'danger',
  LINK: 'link',
});

const DiscordButtonStyles = Object.freeze({
  PRIMARY: 1,    // Blurple
  SECONDARY: 2,  // Grey
  SUCCESS: 3,    // Green
  DANGER: 4,     // Red
  LINK: 5,       // External URL
});

const Icons = Object.freeze({
  // Games
  CHESS: '',
  CHECKERS: '',
  LUDO: '',
  ARCADE: '',
  LIVE: '',
  DUEL: '',
  TOURNAMENT: '',

  // Assets & Economy
  ETH: '',
  USDC: '',
  XP: '',
  WALLET: '',
  COIN: '',
  GIFT: '',
  TROPHY: '',
  CROWN: '',
  MEDAL_1: '',
  MEDAL_2: '',
  MEDAL_3: '',

  // Status & Actions
  SUCCESS: '',
  WARNING: '',
  ERROR: '',
  LOADING: '',
  INFO: '',
  SHIELD: '',
  LOCK: '',
  LINK: '',
  UNLINK: '',
  CLOCK: '',
  FIRE: '',
  STAR: '',
  CHART: '',

  // Navigation
  BACK: '',
  HOME: '',
  REFRESH: '',
  CANCEL: '',
  NEXT: '',
  PREV: '',
  PLAY: '',
  EXTERNAL: '',
});

const NavigationLabels = Object.freeze({
  BACK: 'Back',
  HOME: 'Arcade Hub',
  REFRESH: 'Refresh',
  CANCEL: 'Cancel',
  PREV: 'Previous',
  NEXT: 'Next',
  REGISTER: 'Register / Link Wallet',
});

const BrandConfig = Object.freeze({
  APP_NAME: 'NexPlay',
  APP_SLOGAN: 'Onchain Gaming & Arcade on Base',
  APP_URL: 'https://www.nexplaygame.xyz',
  LOGO_URL: 'https://www.nexplaygame.xyz/NEXPLAY_logo.jpg',
  FOOTER_DEFAULT: 'NexPlay GaaS • Powered by Base',
  FOOTER_LIVE: 'NexPlay Live Sockets • Base Mainnet',
  FOOTER_TOURNAMENT: 'NexPlay Tournament Engine • Base Mainnet',
  NETWORK_NAME: 'Base Mainnet (Chain ID 8453)',
});

const Limits = Object.freeze({
  DISCORD: {
    EMBED_TITLE_MAX: 256,
    EMBED_DESCRIPTION_MAX: 4096,
    EMBED_FIELDS_MAX: 25,
    EMBED_FIELD_NAME_MAX: 256,
    EMBED_FIELD_VALUE_MAX: 1024,
    EMBED_FOOTER_TEXT_MAX: 2048,
    EMBED_AUTHOR_NAME_MAX: 256,
    EMBED_TOTAL_CHARS_MAX: 6000,
    ACTION_ROWS_MAX: 5,
    BUTTONS_PER_ROW_MAX: 5,
    CUSTOM_ID_MAX: 100,
    BUTTON_LABEL_MAX: 80,
    SELECT_OPTIONS_MAX: 25,
    SELECT_PLACEHOLDER_MAX: 150,
  },
  TELEGRAM: {
    MESSAGE_TEXT_MAX: 4096,
    CAPTION_MAX: 1024,
    CALLBACK_DATA_BYTES_MAX: 64,
    BUTTON_TEXT_MAX: 64,
    KEYBOARD_ROWS_MAX: 8,
    BUTTONS_PER_ROW_MAX: 8,
  },
});

module.exports = {
  BrandColors,
  HexColors,
  SemanticColors,
  SemanticIntents,
  DiscordButtonStyles,
  Icons,
  NavigationLabels,
  BrandConfig,
  Limits,
};
