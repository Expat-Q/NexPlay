import "@rainbow-me/rainbowkit/styles.css";
import "../styles/globals.css";
import type { AppProps } from "next/app";
import {
  RainbowKitProvider,
  getDefaultWallets,
  darkTheme,
} from "@rainbow-me/rainbowkit";

import {
  WagmiConfig,
  configureChains,
  createConfig
} from "wagmi";

import { mainnet, polygon } from "wagmi/chains";
import { publicProvider } from "wagmi/providers/public";
import { WALLETCONNECT_PROJECT_ID } from "@/lib/env";

// -----------------------------------------
// 🔥 MANUAL BASE CHAIN (since wagmi isn't exporting it)
// -----------------------------------------
const base: any = {
  id: 8453,
  name: "Base",
  network: "base",
  nativeCurrency: {
    decimals: 18,
    name: "Ether",
    symbol: "ETH",
  },
  rpcUrls: {
    default: { http: ["https://mainnet.base.org"] },
    public: { http: ["https://mainnet.base.org"] },
  },
  blockExplorers: {
    default: { name: "Basescan", url: "https://basescan.org" },
  },
  testnet: false,
};

// Base Sepolia testnet
const baseSepolia: any = {
  id: 84532,
  name: "Base Sepolia",
  network: "base-sepolia",
  nativeCurrency: {
    decimals: 18,
    name: "Ether",
    symbol: "ETH",
  },
  rpcUrls: {
    default: { http: ["https://sepolia.base.org"] },
    public: { http: ["https://sepolia.base.org"] },
  },
  blockExplorers: {
    default: { name: "Basescan", url: "https://sepolia.basescan.org" },
  },
  testnet: true,
};

// -----------------------------------------

const { chains, publicClient } = configureChains(
  [base, baseSepolia, mainnet, polygon],
  [publicProvider()]
);

// Only initialize RainbowKit if we have a valid project ID
const hasValidProjectId = Boolean(WALLETCONNECT_PROJECT_ID && WALLETCONNECT_PROJECT_ID !== "YOUR_PROJECT_ID_HERE");

let connectors: any[] = [];
if (hasValidProjectId) {
  try {
    const walletResult = getDefaultWallets({
      appName: "Base Squad App",
      projectId: WALLETCONNECT_PROJECT_ID,
      chains,
    });
    connectors = walletResult.connectors();
  } catch (error) {
    console.warn("Failed to initialize RainbowKit connectors:", error);
    connectors = [];
  }
}

// Enhanced wagmi config with better error handling
const wagmiConfig = createConfig({
  autoConnect: false, // Keep disabled to prevent automatic connections
  connectors: connectors.length > 0 ? connectors : [],
  publicClient,
  logger: {
    warn: (message) => {
      // Suppress wallet connect warnings in development
      if (process.env.NODE_ENV === 'development' &&
        (message.includes('Socket stalled') || message.includes('WebSocket') ||
          message.includes('ethereum') || message.includes('provider'))) {
        return;
      }
      console.warn(message);
    }
  }
});

import Navbar from "@/components/Navbar";

export default function MyApp({ Component, pageProps }: AppProps) {
  // If no valid project ID, don't render RainbowKit provider
  if (!hasValidProjectId) {
    return (
      <WagmiConfig config={wagmiConfig}>
        <Navbar />
        <Component {...pageProps} />
      </WagmiConfig>
    );
  }

  return (
    <WagmiConfig config={wagmiConfig}>
      <RainbowKitProvider
        chains={chains}
        theme={darkTheme({
          accentColor: "#0052FF", // Coinbase blue
          borderRadius: "large",
        })}
        coolMode={true} // Add cool mode for better UX
        appInfo={{
          appName: "Base Squad",
        }}
      >
        <Navbar />
        <Component {...pageProps} />
      </RainbowKitProvider>
    </WagmiConfig>
  );
}