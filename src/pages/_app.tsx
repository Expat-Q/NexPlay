import "../styles/globals.css";
import type { AppProps } from "next/app";
import dynamic from "next/dynamic";
import { Toaster } from "react-hot-toast";
import { ThemeProvider } from "@/providers/ThemeProvider";
import { useEffect } from "react";
import { sdk } from "@farcaster/miniapp-sdk";
import Head from "next/head";
import PWAInstallBanner from "@/components/common/PWAInstallBanner";
import PageTransitionLayout from "@/components/common/PageTransitionLayout";

const Web3ProviderWrapper = dynamic(() => import("@/providers/Web3ProviderWrapper"), {
  ssr: false,
  loading: () => null,
});

export default function MyApp({ Component, pageProps }: AppProps) {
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
        <meta name="theme-color" content="#74B816" />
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
      <ThemeProvider>
        <Web3ProviderWrapper>
          <PageTransitionLayout>
            <Component {...pageProps} />
          </PageTransitionLayout>
          <PWAInstallBanner />
        </Web3ProviderWrapper>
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
    </>
  );
}