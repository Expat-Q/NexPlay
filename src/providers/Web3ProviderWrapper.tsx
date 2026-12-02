import React from "react";
import { PrivyProvider } from "@privy-io/react-auth";
import { PrivyWagmiConnector } from "@privy-io/wagmi-connector";
import {
  WagmiConfig,
  configureChains,
  createConfig
} from "wagmi";
import { publicProvider } from "wagmi/providers/public";
import { NETWORK_CHAIN_ID } from "@/lib/env";
import { 
  arbitrum, 
  bsc, 
  optimism, 
  mainnet, 
  polygon, 
  avalanche
} from "viem/chains";
import SessionBridge from "@/providers/SessionBridge";
import { DiscordSDKProvider } from "@/providers/DiscordSDKProvider";
import { TelegramSDKProvider } from "@/providers/TelegramSDKProvider";
import { SocketProvider } from "@/providers/SocketProvider";
import DesktopShell from "@/components/layout/DesktopShell";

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

const xlayer = {
  id: 196,
  name: "OKX X Layer",
  network: "xlayer",
  nativeCurrency: {
    decimals: 18,
    name: "OKB",
    symbol: "OKB",
  },
  rpcUrls: {
    default: { http: ["https://xlayerrpc.okx.com", "https://rpc.xlayer.tech"] },
    public: { http: ["https://xlayerrpc.okx.com", "https://rpc.xlayer.tech"] },
  },
  blockExplorers: {
    default: { name: "OKX Explorer", url: "https://www.okx.com/web3/explorer/xlayer" },
  },
  testnet: false,
} as const;

const xlayerTestnet = {
  id: 1952,
  name: "OKX X Layer Testnet",
  network: "xlayer-testnet",
  nativeCurrency: {
    decimals: 18,
    name: "OKB",
    symbol: "OKB",
  },
  rpcUrls: {
    default: { http: ["https://testrpc.xlayer.tech", "https://xlayertestrpc.okx.com"] },
    public: { http: ["https://testrpc.xlayer.tech", "https://xlayertestrpc.okx.com"] },
  },
  blockExplorers: {
    default: { name: "OKX Testnet Explorer", url: "https://www.okx.com/web3/explorer/xlayer-test" },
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
  xlayer,
  xlayerTestnet,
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

const activeChain =
  NETWORK_CHAIN_ID === xlayerTestnet.id
    ? xlayerTestnet
    : NETWORK_CHAIN_ID === xlayer.id
    ? xlayer
    : NETWORK_CHAIN_ID === baseSepolia.id
    ? baseSepolia
    : base;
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

interface Web3ProviderWrapperProps {
  children: React.ReactNode;
}

export default function Web3ProviderWrapper({ children }: Web3ProviderWrapperProps) {
  return (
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
                  <DesktopShell>
                    {children}
                  </DesktopShell>
                </SocketProvider>
              </SessionBridge>
            </TelegramSDKProvider>
          </DiscordSDKProvider>
        </WagmiConfig>
      </PrivyWagmiConnector>
    </PrivyProvider>
  );
}
