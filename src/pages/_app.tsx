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
import { useEffect } from "react";
import { toast, Toaster } from "react-hot-toast";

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
  contracts: {
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 5022
    }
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
  contracts: {
    multicall3: {
      address: '0xcA11bde05977b3631167028862bE2a173976CA11',
      blockCreated: 1059647
    }
  },
  testnet: true,
};

// -----------------------------------------

const { chains, publicClient } = configureChains(
  [baseSepolia],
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
  autoConnect: true, // Enable to persist connection on reload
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
import BottomNav from "@/components/BottomNav";
import CheckInManager from "@/components/CheckInManager";
import WalletGuard from "@/components/WalletGuard";
import ActivityFeed from "@/components/Notifications/ActivityFeed";

import { ThemeProvider, useTheme } from "next-themes";
import { lightTheme } from "@rainbow-me/rainbowkit";

// ... existing imports ...

// Wrapper component to handle RainbowKit theme sync
function RainbowKitWrapper({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();

  return (
    <RainbowKitProvider
      chains={chains}
      theme={theme === 'light' ? lightTheme({
        accentColor: "#0052FF",
        borderRadius: "large",
      }) : darkTheme({
        accentColor: "#0052FF",
        borderRadius: "large",
      })}
      coolMode={true}
    >
      {children}
    </RainbowKitProvider>
  );
}

export default function MyApp({ Component, pageProps }: AppProps) {
  // If no valid project ID, don't render RainbowKit provider
  if (!hasValidProjectId) {
    return (
      <WagmiConfig config={wagmiConfig}>
        <ThemeProvider attribute="class" enableSystem={true}>
          <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white transition-colors duration-300">
            <Navbar />
            <div className="pt-24 pb-24">
              <Component {...pageProps} />
            </div>
            <BottomNav />
            <ActivityFeed />
            <Toaster position="top-center" />
          </div>
        </ThemeProvider>
      </WagmiConfig>
    );
  }

  return (
    <WagmiConfig config={wagmiConfig}>
      <ThemeProvider attribute="class" enableSystem={true}>
        <CheckInManager />
        <RainbowKitWrapper>
          <WalletGuard>
            <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white transition-colors duration-300">
              <Navbar />
              <div className="pt-20 pb-28 px-4 md:px-6 max-w-7xl mx-auto">
                <Component {...pageProps} />
              </div>
              <BottomNav />
              <ActivityFeed />
              <Toaster position="top-center" />
            </div>
          </WalletGuard>
        </RainbowKitWrapper>
      </ThemeProvider>
    </WagmiConfig>
  );
}