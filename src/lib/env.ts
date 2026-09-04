// src/lib/env.ts
// Environment variables helper

export const getEnvVar = (name: string, defaultValue: string = ""): string => {
  // Remove the debug logs for cleaner output
  if (typeof window !== "undefined") {
    // Client-side - Next.js automatically exposes NEXT_PUBLIC_ variables without the prefix
    // So we need to remove the NEXT_PUBLIC_ prefix for client-side access
    const clientSideName = name.replace("NEXT_PUBLIC_", "");
    return process.env[clientSideName] || defaultValue;
  } else {
    // Server-side - use the full name including NEXT_PUBLIC_ prefix
    return process.env[name] || defaultValue;
  }
};

// WalletConnect
export const WALLETCONNECT_PROJECT_ID = getEnvVar("NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID", "59073ce460a071d56095ef42b5ccd3fd");

// Unavatar API
export const UNAVATAR_API_KEY = getEnvVar("NEXT_PUBLIC_UNAVATAR_API_KEY", "");

// Wallet Addresses for payments (using wallet addresses instead of contract addresses)
export const SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA = getEnvVar("NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA", "0x61846dcd0c6cc7e4d7c640ebfb1d0a2c159b632e");
export const SQUAD_NFT_CONTRACT_ADDRESS_MAINNET = getEnvVar("NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_MAINNET", "");

// BaseSquadPayment contract addresses
export const BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_SEPOLIA = getEnvVar("NEXT_PUBLIC_BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_SEPOLIA", "0x5287BCD4a35F3E174E2c91A151a74BfD9Ef95C4F");
export const BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_MAINNET = getEnvVar("NEXT_PUBLIC_BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_MAINNET", "");

// USDC Addresses
export const USDC_ADDRESS_SEPOLIA = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
export const USDC_ADDRESS_MAINNET = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

// Network Configuration
// Base mainnet is the default: OpenSea's API has no testnet identifier, so the
// marketplace only works on 8453. Override via NEXT_PUBLIC_NETWORK_CHAIN_ID.
export const NETWORK_CHAIN_ID = parseInt(getEnvVar("NEXT_PUBLIC_NETWORK_CHAIN_ID", "8453"));
export const NETWORK_NAME = getEnvVar("NEXT_PUBLIC_NETWORK_NAME", "Base");

/** True when running against a testnet — used to gate real-money UI. */
export const IS_TESTNET = NETWORK_CHAIN_ID !== 8453;

/** Block explorer base URL for the active chain. */
export const EXPLORER_URL = NETWORK_CHAIN_ID === 8453 ? "https://basescan.org" : "https://sepolia.basescan.org";

/** "Base (8453)" — the label to show anywhere the network is named. */
export const NETWORK_LABEL = `${NETWORK_NAME} (${NETWORK_CHAIN_ID})`;

/** USDC on the active chain. */
export const USDC_ADDRESS = NETWORK_CHAIN_ID === 8453 ? USDC_ADDRESS_MAINNET : USDC_ADDRESS_SEPOLIA;

/** OpenSea chain slug for the active chain. Null when no OpenSea support exists. */
export const OPENSEA_CHAIN_SLUG: string | null = NETWORK_CHAIN_ID === 8453 ? "base" : null;

// ---------------------------------------------------------------------------
// Real-money feature flags
//
// v1 ships with wagers and onchain prize escrow OFF. The escrow contract
// (contracts/src/TournamentPrizeEscrow.sol) has not been audited, the deposit
// path does not persist the bytes32 key it funds under, and nothing verifies an
// escrowTxHash server-side. Until those are fixed, no surface may take a wager
// or claim that prize money is locked onchain.
//
// Turning these on is a deliberate act: set the env var AND fix the findings in
// docs/AUDIT.md Part V (V-ST-1 … V-ST-4, P0-8) first.
// ---------------------------------------------------------------------------

/** 1v1 USDC wager battles. Off for v1 — no escrow exists to hold the stake. */
export const WAGERS_ENABLED = getEnvVar("NEXT_PUBLIC_WAGERS_ENABLED", "false") === "true";

/** Onchain tournament prize escrow (deposit + settle). Enabled for verified escrow. */
export const ONCHAIN_PRIZES_ENABLED = getEnvVar("NEXT_PUBLIC_ONCHAIN_PRIZES_ENABLED", "true") === "true";

/** Shown wherever a real-money control is disabled, so every surface says the same thing. */
export const REAL_MONEY_DISABLED_MESSAGE =
  "Real-money prizes are coming soon — smart contract escrow is under audit.";

// Check if we're in development mode
export const IS_DEVELOPMENT = process.env.NODE_ENV === "development";

// Check if we're in production mode
export const IS_PRODUCTION = process.env.NODE_ENV === "production";