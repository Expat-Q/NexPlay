// src/pages/vote.tsx
import Link from "next/link";
import { useState, useEffect } from "react";
import { useAccount, useNetwork } from "wagmi";
import { usePrivy } from "@privy-io/react-auth";
import ErrorBoundary from "../components/ErrorBoundary";

export default function Wallets() {
  const { isConnected, address } = useAccount();
  const { chain } = useNetwork();
  const { login, authenticated, linkWallet } = usePrivy();
  const [isClient, setIsClient] = useState(false);
  const [hasWalletError, setHasWalletError] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return (
      <main className="min-h-screen bg-[#0a0b1e] text-white p-6 flex items-center justify-center">
        <div className="max-w-3xl mx-auto text-center">
          <div className="w-10 h-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-400">Loading wallet services...</p>
        </div>
      </main>
    );
  }

  // Function to trigger the connect modal
  const triggerConnectModal = () => {
    if (hasWalletError) {
      setHasWalletError(false);
    }
    // Use Privy login or link depending on state
    if (authenticated) {
      linkWallet();
    } else {
      login();
    }
  };

  return (
    <main className="min-h-screen bg-[#0a0b1e] text-white selection:bg-purple-500/30 p-6 pb-24">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-8 animate-slideInLeft">
          <Link href="/">
            <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all cursor-pointer">
              <span className="text-xl text-white">←</span>
            </div>
          </Link>
          <div className="flex flex-col">
            <h1 className="text-3xl font-black text-white tracking-tight animate-slideInRight">Connect Wallet</h1>
            <span className="text-sm font-bold text-gray-400 uppercase tracking-widest">Secure Login</span>
          </div>
        </div>

        <ErrorBoundary
          fallback={
            <div className="bg-[#13152A] rounded-3xl p-8 border border-red-500/20 shadow-2xl text-center">
              <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 animate-bounce">
                <span className="text-3xl">⚠️</span>
              </div>
              <h2 className="text-xl font-bold text-red-400 mb-2">Connection Error</h2>
              <p className="text-gray-400 mb-6 leading-relaxed">
                Unable to connect to wallet services. This requires a stable internet connection or WalletConnect may be experiencing issues.
              </p>
              <div className="flex gap-4 justify-center">
                <button
                  onClick={() => window.location.reload()}
                  className="px-6 py-3 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600 transition-colors shadow-lg shadow-red-500/20"
                >
                  Reload Page
                </button>
                <Link href="/">
                  <button className="px-6 py-3 bg-white/5 text-gray-300 rounded-xl font-bold hover:bg-white/10 transition-colors border border-white/10">
                    Return Home
                  </button>
                </Link>
              </div>
            </div>
          }
        >
          {hasWalletError ? (
            <div className="bg-[#13152A] rounded-3xl p-8 border border-yellow-500/20 shadow-2xl text-center">
              <div className="w-16 h-16 bg-yellow-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-3xl">📡</span>
              </div>
              <h2 className="text-xl font-bold text-yellow-400 mb-2">Wallet Connection Issue</h2>
              <p className="text-gray-400 mb-6 leading-relaxed">
                There was a temporary issue connecting to wallet services. Please try again.
              </p>
              <div className="flex gap-4 justify-center">
                <button
                  onClick={() => {
                    setHasWalletError(false);
                    setTimeout(triggerConnectModal, 100);
                  }}
                  className="px-6 py-3 bg-yellow-500 text-black rounded-xl font-bold hover:bg-yellow-400 transition-colors shadow-lg shadow-yellow-500/20"
                >
                  Try Again
                </button>
                <button
                  onClick={() => window.location.reload()}
                  className="px-6 py-3 bg-white/5 text-gray-300 rounded-xl font-bold hover:bg-white/10 transition-colors border border-white/10"
                >
                  Reload Page
                </button>
              </div>
            </div>
          ) : !isConnected ? (
            <div className="space-y-6">
              {/* Popular Wallets Section */}
              <div className="bg-[#13152A] rounded-3xl p-6 border border-white/10 shadow-2xl">
                <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
                  <span className="w-2 h-6 bg-blue-500 rounded-full"></span>
                  Popular Wallets
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* MetaMask */}
                  <div
                    className="flex items-center gap-4 p-4 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 hover:border-blue-500/30 transition-all cursor-pointer group"
                    onClick={triggerConnectModal}
                  >
                    <div className="w-12 h-12 rounded-xl bg-orange-500/20 flex items-center justify-center p-2 group-hover:scale-110 transition-transform">
                      <img src="https://upload.wikimedia.org/wikipedia/commons/thumb/3/36/MetaMask_Fox.svg/800px-MetaMask_Fox.svg.png" className="w-full h-full object-contain" alt="MetaMask" />
                    </div>
                    <div>
                      <h3 className="font-bold text-white group-hover:text-blue-400 transition-colors">MetaMask</h3>
                      <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Browser extension</p>
                    </div>
                  </div>

                  {/* Rainbow */}
                  <div
                    className="flex items-center gap-4 p-4 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 hover:border-pink-500/30 transition-all cursor-pointer group"
                    onClick={triggerConnectModal}
                  >
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-400 to-pink-500 flex items-center justify-center p-2 group-hover:scale-110 transition-transform">
                      <span className="text-white font-bold text-xs">🌈</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-white group-hover:text-pink-400 transition-colors">Rainbow</h3>
                      <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Mobile wallet</p>
                    </div>
                  </div>

                  {/* Coinbase Wallet */}
                  <div
                    className="flex items-center gap-4 p-4 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 hover:border-blue-500/30 transition-all cursor-pointer group"
                    onClick={triggerConnectModal}
                  >
                    <div className="w-12 h-12 rounded-xl bg-blue-600 flex items-center justify-center p-2 group-hover:scale-110 transition-transform">
                      <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M12 24c6.627 0 12-5.373 12-12S18.627 0 12 0 0 5.373 0 12s5.373 12 12 12z" fill="#0052FF" /><path d="M12 20a8 8 0 100-16 8 8 0 000 16z" fill="#fff" /></svg>
                    </div>
                    <div>
                      <h3 className="font-bold text-white group-hover:text-blue-400 transition-colors">Coinbase Wallet</h3>
                      <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Secure wallet</p>
                    </div>
                  </div>

                  {/* WalletConnect */}
                  <div
                    className="flex items-center gap-4 p-4 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 hover:border-blue-400/30 transition-all cursor-pointer group"
                    onClick={triggerConnectModal}
                  >
                    <div className="w-12 h-12 rounded-xl bg-blue-500 flex items-center justify-center p-2 group-hover:scale-110 transition-transform">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="font-bold text-white group-hover:text-blue-400 transition-colors">WalletConnect</h3>
                      <p className="text-xs text-gray-500 font-bold uppercase tracking-wider">Universal</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Connect Button */}
              <div className="bg-[#13152A] rounded-3xl p-6 border border-white/10 shadow-2xl flex justify-center">
                <button
                  onClick={triggerConnectModal}
                  className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-bold hover:shadow-lg hover:shadow-blue-500/20 transition-all transform hover:-translate-y-1"
                >
                  Connect Wallet
                </button>
              </div>

              {/* What is a Wallet Section */}
              <div className="bg-[#13152A] rounded-3xl p-8 border border-white/10 shadow-2xl">
                <div className="flex items-center gap-2 mb-6">
                  <div className="w-8 h-8 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400">?</div>
                  <h2 className="text-xl font-bold text-white">What is a Wallet?</h2>
                </div>

                <div className="space-y-8">
                  <div className="flex gap-4">
                    <div className="mt-1">
                      <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-lg">Digital Home for Assets</h3>
                      <p className="text-gray-400 text-sm mt-1 leading-relaxed">
                        Wallets are used to send, receive, store, and display digital assets like Ethereum and NFTs securely on the blockchain.
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-4">
                    <div className="mt-1">
                      <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center border border-purple-500/20">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                        </svg>
                      </div>
                    </div>
                    <div>
                      <h3 className="font-bold text-white text-lg">Universal Login</h3>
                      <p className="text-gray-400 text-sm mt-1 leading-relaxed">
                        Say goodbye to usernames and passwords. Your wallet is your secure identity across all Web3 applications.
                      </p>
                    </div>
                  </div>

                  <div className="pt-6 border-t border-white/5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Link href="https://ethereum.org/en/wallets/" target="_blank">
                      <button className="w-full py-4 bg-white/5 border border-white/10 text-white rounded-xl font-bold hover:bg-white/10 transition-colors">
                        Get a Wallet
                      </button>
                    </Link>
                    <Link href="https://walletconnect.com/" target="_blank">
                      <button className="w-full py-4 bg-transparent text-gray-400 rounded-xl font-bold hover:text-white transition-colors">
                        Learn More
                      </button>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#13152A] rounded-3xl p-8 border border-green-500/20 shadow-2xl text-center">
              <div className="w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6 relative">
                <div className="absolute inset-0 bg-green-500/20 rounded-full animate-ping opacity-20"></div>
                <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                </svg>
              </div>
              <h3 className="text-2xl font-black text-white mb-2">Connected Successfully</h3>
              <p className="text-gray-400 mb-8 max-w-sm mx-auto">
                Your wallet is now connected and you&apos;re ready to start building your squad.
              </p>
              <div className="bg-black/20 rounded-xl p-4 mb-8 text-left border border-white/5">
                <div className="flex justify-between mb-3 border-b border-white/5 pb-3">
                  <span className="text-gray-500 font-bold text-sm uppercase">Address</span>
                  <span className="font-mono text-sm text-blue-400 font-bold">{address?.substring(0, 6)}...{address?.substring(address.length - 4)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500 font-bold text-sm uppercase">Network</span>
                  <span className="text-white font-bold">{chain?.name || "Unknown"}</span>
                </div>
              </div>
              <Link href="/">
                <button className="w-full py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-xl font-bold hover:shadow-lg hover:shadow-blue-500/20 transition-all transform hover:-translate-y-1">
                  Continue to App
                </button>
              </Link>
            </div>
          )}
        </ErrorBoundary>
      </div>
    </main>
  );
}