import "../styles/globals.css";
import type { AppProps } from "next/app";

import { PrivyProvider } from "@privy-io/react-auth";
import { PrivyWagmiConnector } from "@privy-io/wagmi-connector";
import {
  WagmiConfig,
  configureChains,
  createConfig
} from "wagmi";
import { toast, Toaster } from "react-hot-toast";
import { SocketProvider } from "@/providers/SocketProvider";

import { publicProvider } from "wagmi/providers/public";

// -----------------------------------------
// 🔥 MANUAL BASE SEPOLIA CHAIN (missing in older wagmi versions)
// -----------------------------------------
const baseSepolia = {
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
} as const;

// -----------------------------------------

const configureChainsWithProviders = configureChains(
  [baseSepolia],
  [publicProvider()]
);

const { publicClient } = configureChainsWithProviders;

// Enhanced wagmi config with better error handling
const wagmiConfig = createConfig({
  autoConnect: false, // Disable autoConnect to prevent aggressive wallet popups; let Privy handle session.
  publicClient,
  // Ensure we don't try to aggressively polyfill ethereum if it's already there
  connectors: [], // Privy will inject its own connectors via PrivyWagmiConnector
  logger: {
    warn: (message) => {
      // Suppress wallet connect warnings in development
      if (process.env.NODE_ENV === 'development' &&
        (message.includes('Socket stalled') || message.includes('WebSocket') ||
          message.includes('ethereum') || message.includes('provider') ||
          message.includes('redefine'))) {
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
import { useUIStore } from "@/store/uiStore";

import { ThemeProvider } from "next-themes";

import { useEffect } from "react";
import { useRouter } from "next/router";
import { sdk } from "@farcaster/miniapp-sdk";

export default function MyApp({ Component, pageProps }: AppProps) {
  const router = useRouter();

  useEffect(() => {
    // Hide splash screen when app is ready
    sdk.actions.ready();
  }, []);

  return (
    <PrivyProvider
      appId="cmjl6b70d006fjp0d9axwkjxv"
      config={{
        loginMethods: ['email', 'wallet', 'farcaster', 'twitter'],
        appearance: {
          theme: 'dark',
          accentColor: '#676FFF',
        },
        defaultChain: baseSepolia,
        supportedChains: [baseSepolia],
        embeddedWallets: {
          ethereum: {
            createOnLogin: 'users-without-wallets',
          },
        },
      }}
    >
      <PrivyWagmiConnector wagmiChainsConfig={configureChainsWithProviders}>
        <WagmiConfig config={wagmiConfig}>
          <SocketProvider>
            <ThemeProvider attribute="class" enableSystem={true}>
              <CheckInManager />
              <WalletGuard>
                <div className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white transition-colors duration-300">
                  <Navbar />
                  <div className="pt-20 pb-28 px-4 md:px-6 max-w-7xl mx-auto">
                    <Component {...pageProps} />
                  </div>
                  {useUIStore((state) => state.isBottomNavVisible) && <BottomNav />}
                  <ActivityFeed />
                  <Toaster position="top-center" />
                </div>
              </WalletGuard>
            </ThemeProvider>
          </SocketProvider>
        </WagmiConfig>
      </PrivyWagmiConnector>
    </PrivyProvider>
  );
}