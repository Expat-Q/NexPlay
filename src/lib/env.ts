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
export const SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA = getEnvVar("NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_SEPOLIA", "0x742d35Cc6634C0532925a3b844Bc454e4438f44e");
export const SQUAD_NFT_CONTRACT_ADDRESS_MAINNET = getEnvVar("NEXT_PUBLIC_SQUAD_NFT_CONTRACT_ADDRESS_MAINNET", "");

// BaseSquadPayment contract addresses
export const BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_SEPOLIA = getEnvVar("NEXT_PUBLIC_BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_SEPOLIA", "");
export const BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_MAINNET = getEnvVar("NEXT_PUBLIC_BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_MAINNET", "");

// USDC Addresses
export const USDC_ADDRESS_SEPOLIA = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
export const USDC_ADDRESS_MAINNET = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

// Network Configuration
export const NETWORK_CHAIN_ID = parseInt(getEnvVar("NEXT_PUBLIC_NETWORK_CHAIN_ID", "84532")); // Base Sepolia
export const NETWORK_NAME = getEnvVar("NEXT_PUBLIC_NETWORK_NAME", "Base Sepolia");

// Check if we're in development mode
export const IS_DEVELOPMENT = process.env.NODE_ENV === "development";

// Check if we're in production mode
export const IS_PRODUCTION = process.env.NODE_ENV === "production";