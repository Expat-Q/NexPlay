import "../styles/globals.css";
import type { AppProps } from "next/app";

import { PrivyProvider } from "@privy-io/react-auth";
import { PrivyWagmiConnector } from "@privy-io/wagmi-connector";
import {
  WagmiConfig,
  configureChains,
  createConfig
} from "wagmi";
import { Toaster } from "react-hot-toast";
import { SocketProvider } from "@/providers/SocketProvider";
import { publicProvider } from "wagmi/providers/public";
import { ThemeProvider } from "next-themes";
import { useEffect } from "react";
import { sdk } from "@farcaster/miniapp-sdk";
import Head from "next/head";

// Base Sepolia & Base Mainnet definitions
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

const configureChainsWithProviders = configureChains(
  [baseSepolia],
  [publicProvider()]
);

const { publicClient } = configureChainsWithProviders;

const wagmiConfig = createConfig({
  autoConnect: false,
  publicClient,
  connectors: [],
  logger: {
    warn: (message) => {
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

import GameOpeningSplash from "@/components/common/GameOpeningSplash";
import { useState } from "react";

export default function MyApp({ Component, pageProps }: AppProps) {
  const [showOpeningSplash, setShowOpeningSplash] = useState<boolean>(false);

  useEffect(() => {
    try {
      sdk.actions.ready();
    } catch (e) {
      // Ignore if outside farcaster environment
    }

    if (typeof window !== 'undefined') {
      const shown = sessionStorage.getItem('bsf_splash_shown');
      if (!shown) {
        setShowOpeningSplash(true);
      }
    }
  }, []);

  const handleSplashComplete = () => {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('bsf_splash_shown', 'true');
    }
    setShowOpeningSplash(false);
  };

  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
      </Head>
      <PrivyProvider
        appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID || "cmjl6b70d006fjp0d9axwkjxv"}
        config={{
        loginMethods: ['email', 'wallet', 'farcaster', 'twitter'],
        appearance: {
          theme: 'dark',
          accentColor: '#2F69FF',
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
            <ThemeProvider attribute="class" defaultTheme="dark" forcedTheme="dark">
              <div className="min-h-screen bg-[#080C14] text-white font-sans selection:bg-[#2F69FF]/30">
                {showOpeningSplash && (
                  <GameOpeningSplash onComplete={handleSplashComplete} />
                )}
                <Component {...pageProps} />
                <Toaster 
                  position="top-center" 
                  toastOptions={{
                    style: {
                      background: '#0E1424',
                      color: '#FFFFFF',
                      border: '1px solid #1E293B',
                      borderRadius: '12px',
                    }
                  }}
                />
              </div>
            </ThemeProvider>
          </SocketProvider>
        </WagmiConfig>
      </PrivyWagmiConnector>
      </PrivyProvider>
    </>
  );
}