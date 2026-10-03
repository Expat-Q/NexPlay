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
import { DiscordSDKProvider } from "@/providers/DiscordSDKProvider";
import { TelegramSDKProvider } from "@/providers/TelegramSDKProvider";
import SessionBridge from "@/providers/SessionBridge";
import { publicProvider } from "wagmi/providers/public";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import { Keyboard as CapKeyboard } from "@capacitor/keyboard";
import { sdk } from "@farcaster/miniapp-sdk";
import Head from "next/head";
import { NETWORK_CHAIN_ID } from "@/lib/env";
import { 
  arbitrum, 
  bsc, 
  optimism, 
  mainnet, 
  polygon, 
  avalanche
} from "viem/chains";
import PWAInstallBanner from "@/components/common/PWAInstallBanner";
import DesktopShell from "@/components/layout/DesktopShell";
import PageTransitionLayout from "@/components/common/PageTransitionLayout";

const base = {
  id: 8453,
  name: "Base",
  network: "base",
  nativeCurrency: {
    decimals: 18,
    name: "Ether",
    symbol: "ETH",
  },
  rpcUrls: {
    default: { http: ["https://mainnet.base.org", "https://base-rpc.publicnode.com"] },
    public: { http: ["https://mainnet.base.org", "https://base-rpc.publicnode.com"] },
  },
  blockExplorers: {
    default: { name: "Basescan", url: "https://basescan.org" },
  },
  testnet: false,
} as const;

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
    default: { http: ["https://sepolia.base.org", "https://base-sepolia-rpc.publicnode.com"] },
    public: { http: ["https://sepolia.base.org", "https://base-sepolia-rpc.publicnode.com"] },
  },
  blockExplorers: {
    default: { name: "Basescan", url: "https://sepolia.basescan.org" },
  },
  testnet: true,
} as const;

const sepolia = {
  id: 11155111,
  name: "Ethereum Sepolia",
  network: "sepolia",
  nativeCurrency: {
    decimals: 18,
    name: "Sepolia Ether",
    symbol: "ETH",
  },
  rpcUrls: {
    default: { http: ["https://ethereum-sepolia-rpc.publicnode.com", "https://1rpc.io/sepolia", "https://rpc.sepolia.org"] },
    public: { http: ["https://ethereum-sepolia-rpc.publicnode.com", "https://1rpc.io/sepolia", "https://rpc.sepolia.org"] },
  },
  blockExplorers: {
    default: { name: "Etherscan", url: "https://sepolia.etherscan.io" },
  },
  testnet: true,
} as const;

const arbitrumSepolia = {
  id: 421614,
  name: "Arbitrum Sepolia",
  network: "arbitrum-sepolia",
  nativeCurrency: {
    decimals: 18,
    name: "Ether",
    symbol: "ETH",
  },
  rpcUrls: {
    default: { http: ["https://sepolia-rollup.arbitrum.io/rpc", "https://arbitrum-sepolia.publicnode.com"] },
    public: { http: ["https://sepolia-rollup.arbitrum.io/rpc", "https://arbitrum-sepolia.publicnode.com"] },
  },
  blockExplorers: {
    default: { name: "Arbiscan", url: "https://sepolia.arbiscan.io" },
  },
  testnet: true,
} as const;

const optimismSepolia = {
  id: 11155420,
  name: "Optimism Sepolia",
  network: "optimism-sepolia",
  nativeCurrency: {
    decimals: 18,
    name: "Ether",
    symbol: "ETH",
  },
  rpcUrls: {
    default: { http: ["https://sepolia.optimism.io", "https://optimism-sepolia.publicnode.com"] },
    public: { http: ["https://sepolia.optimism.io", "https://optimism-sepolia.publicnode.com"] },
  },
  blockExplorers: {
    default: { name: "Etherscan", url: "https://sepolia-optimism.etherscan.io" },
  },
  testnet: true,
} as const;

const polygonAmoy = {
  id: 80002,
  name: "Polygon Amoy",
  network: "polygon-amoy",
  nativeCurrency: {
    decimals: 18,
    name: "POL",
    symbol: "POL",
  },
  rpcUrls: {
    default: { http: ["https://rpc-amoy.polygon.technology", "https://polygon-amoy-bor-rpc.publicnode.com"] },
    public: { http: ["https://rpc-amoy.polygon.technology", "https://polygon-amoy-bor-rpc.publicnode.com"] },
  },
  blockExplorers: {
    default: { name: "Polygonscan", url: "https://amoy.polygonscan.com" },
  },
  testnet: true,
} as const;

const bscTestnet = {
  id: 97,
  name: "BNB Testnet",
  network: "bsc-testnet",
  nativeCurrency: {
    decimals: 18,
    name: "tBNB",
    symbol: "tBNB",
  },
  rpcUrls: {
    default: { http: ["https://bsc-testnet.publicnode.com", "https://data-seed-prebsc-1-s1.binance.org:8545"] },
    public: { http: ["https://bsc-testnet.publicnode.com", "https://data-seed-prebsc-1-s1.binance.org:8545"] },
  },
  blockExplorers: {
    default: { name: "BscScan", url: "https://testnet.bscscan.com" },
  },
  testnet: true,
} as const;

const ALL_SUPPORTED_CHAINS = [
  base, 
  arbitrum, 
  bsc, 
  optimism, 
  mainnet, 
  polygon, 
  avalanche, 
  baseSepolia,
  sepolia,
  arbitrumSepolia,
  optimismSepolia,
  polygonAmoy,
  bscTestnet
];

const configureChainsWithProviders = configureChains(
  ALL_SUPPORTED_CHAINS as any,
  [publicProvider()]
);

const activeChain = NETWORK_CHAIN_ID === baseSepolia.id ? baseSepolia : base;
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

export default function MyApp({ Component, pageProps }: AppProps) {
  const router = useRouter();

  useEffect(() => {
    try {
      sdk.actions.ready();
    } catch (e) {
      // Ignore if outside farcaster environment
    }

    if (typeof window !== 'undefined') {
      // Register PWA Service Worker
      if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
        navigator.serviceWorker.register('/sw.js').catch((err) => {
          console.warn('[PWA] Service worker registration failed:', err);
        });
      }
    }
  }, []);

  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
        <title>NexPlay | Onchain Arcade & Competitive Board Gaming on Base</title>
        <meta name="description" content="Play real-time multiplayer Chess, Checkers, and Ludo on Base. Compete in 1v1 wagers, earn XP, climb ELO leaderboards, voice chat with opponents, and equip custom NFT collection skins." />
        <meta name="keywords" content="Base, Miniapp, Chess, Checkers, Ludo, Web3 Gaming, Farcaster, Privy, Onchain Tournaments, NFT Skins, Crypto Arcade, Ethereum Layer 2" />
        <meta name="author" content="NexPlay Gaming Protocol" />
        <link rel="canonical" href="https://www.nexplaygame.xyz" />

        {/* OpenGraph / Facebook */}
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://www.nexplaygame.xyz" />
        <meta property="og:title" content="NexPlay | Onchain Arcade & Competitive Board Gaming on Base" />
        <meta property="og:description" content="Play multiplayer Chess, Checkers, and Ludo on Base. Compete in 1v1 wagers, earn XP, climb ELO leaderboards, voice chat with opponents, and equip custom NFT collection skins." />
        <meta property="og:image" content="/NEXPLAY_logo.jpg" />
        <meta property="og:site_name" content="NexPlay" />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:url" content="https://www.nexplaygame.xyz" />
        <meta name="twitter:title" content="NexPlay | Onchain Arcade & Competitive Board Gaming on Base" />
        <meta name="twitter:description" content="Play multiplayer Chess, Checkers, and Ludo on Base. Compete in 1v1 wagers, earn XP, climb ELO leaderboards, voice chat with opponents, and equip custom NFT collection skins." />
        <meta name="twitter:image" content="/NEXPLAY_logo.jpg" />

        {/* PWA & Mobile Web App */}
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#15803D" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="NexPlay" />
        <link rel="apple-touch-icon" href="/NEXPLAY_logo.jpg" />
        <link rel="icon" type="image/jpeg" href="/NEXPLAY_logo.jpg" />

        {/* Telegram WebApp script */}
        <script src="https://telegram.org/js/telegram-web-app.js" async />

        {/* Structured Data (JSON-LD) */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebApplication",
              "name": "NexPlay",
              "url": "https://www.nexplaygame.xyz",
              "description": "Onchain competitive board gaming arcade on Base featuring real-time Chess, Checkers, Ludo, 1v1 wagers, and NFT tournaments.",
              "applicationCategory": "GameApplication",
              "operatingSystem": "All",
              "offers": {
                "@type": "Offer",
                "price": "0",
                "priceCurrency": "USD"
              }
            }),
          }}
        />
      </Head>
      <PrivyProvider
        appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID || "cmjl6b70d006fjp0d9axwkjxv"}
        config={{
          loginMethods: ['google', 'twitter', 'farcaster', 'discord', 'apple', 'email', 'wallet', 'github'],
          appearance: {
            theme: 'dark',
            accentColor: '#2F69FF',
            showWalletLoginFirst: false,
          },
          defaultChain: activeChain,
          supportedChains: ALL_SUPPORTED_CHAINS as any,
          embeddedWallets: {
            ethereum: {
              createOnLogin: 'users-without-wallets',
            },
          },
        }}
      >
        <PrivyWagmiConnector wagmiChainsConfig={configureChainsWithProviders}>
          <WagmiConfig config={wagmiConfig}>
            <DiscordSDKProvider>
              <TelegramSDKProvider>
                <SessionBridge>
                  <SocketProvider>
                  <ThemeProvider>
                    <DesktopShell>
                      <PageTransitionLayout>
                        <Component {...pageProps} />
                      </PageTransitionLayout>
                      <PWAInstallBanner />
                    </DesktopShell>
                    <Toaster
                      position="bottom-center"
                      toastOptions={{
                        style: {
                          background: '#0E1628',
                          color: '#fff',
                          border: '1px solid #1E293B',
                          borderRadius: '16px',
                          fontSize: '12px',
                          fontWeight: 'bold',
                          boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
                        },
                      }}
                    />
                  </ThemeProvider>
                  </SocketProvider>
                </SessionBridge>
              </TelegramSDKProvider>
            </DiscordSDKProvider>
          </WagmiConfig>
        </PrivyWagmiConnector>
      </PrivyProvider>
    </>
  );
}