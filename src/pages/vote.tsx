// src/pages/vote.tsx
import Link from "next/link";
import { useState, useEffect } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount, useNetwork } from "wagmi";
import ErrorBoundary from "../components/ErrorBoundary";

export default function Wallets() {
  const { isConnected, address } = useAccount();
  const { chain } = useNetwork();
  const [isClient, setIsClient] = useState(false);
  const [hasWalletError, setHasWalletError] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) {
    return (
      <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center gap-3 mb-6">
            <Link href="/">
              <span className="text-2xl text-gray-700 hover:text-gray-900">←</span>
            </Link>
            <h1 className="text-3xl font-extrabold text-gray-900">Wallet Connection</h1>
          </div>
          <div className="glass rounded-2xl p-8 text-center">
            <p className="text-gray-600">Loading...</p>
          </div>
        </div>
      </main>
    );
  }

  // Function to trigger the connect modal
  const triggerConnectModal = () => {
    if (hasWalletError) {
      setHasWalletError(false);
    }
    
    const connectButton = document.querySelector('button[children="Connect Wallet"]') as HTMLButtonElement | null;
    if (connectButton) {
      try {
        connectButton.click();
      } catch (error) {
        console.error("Error triggering connect modal:", error);
        setHasWalletError(true);
      }
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/">
            <span className="text-2xl text-gray-700 hover:text-gray-900">←</span>
          </Link>
          <h1 className="text-3xl font-extrabold text-gray-900">Connect a Wallet</h1>
        </div>

        <ErrorBoundary 
          fallback={
            <div className="glass rounded-2xl p-8 text-center">
              <h2 className="text-xl font-bold text-red-600 mb-2">Connection Error</h2>
              <p className="text-gray-600 mb-4">
                Unable to connect to wallet services. This may be due to network issues or WalletConnect service being temporarily unavailable.
              </p>
              <p className="text-sm text-gray-500 mb-6">
                Please check your internet connection and try again later.
              </p>
              <div className="flex gap-3">
                <button 
                  onClick={() => window.location.reload()}
                  className="px-4 py-2 bg-coinbase-blue text-white rounded-lg hover:bg-coinbase-blue-dark transition-colors"
                >
                  Reload Page
                </button>
                <Link href="/">
                  <button className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors">
                    Return Home
                  </button>
                </Link>
              </div>
            </div>
          }
        >
          {hasWalletError ? (
            <div className="glass rounded-2xl p-8 text-center">
              <h2 className="text-xl font-bold text-yellow-600 mb-2">Wallet Connection Issue</h2>
              <p className="text-gray-600 mb-4">
                There was a temporary issue connecting to wallet services. This is often caused by network connectivity problems.
              </p>
              <div className="flex gap-3 justify-center">
                <button 
                  onClick={() => {
                    setHasWalletError(false);
                    setTimeout(triggerConnectModal, 100);
                  }}
                  className="px-4 py-2 bg-coinbase-blue text-white rounded-lg hover:bg-coinbase-blue-dark transition-colors"
                >
                  Try Again
                </button>
                <button 
                  onClick={() => window.location.reload()}
                  className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors"
                >
                  Reload Page
                </button>
              </div>
            </div>
          ) : !isConnected ? (
            <div className="space-y-6">
              {/* Popular Wallets Section */}
              <div className="glass rounded-2xl p-6 border border-white/30 shadow-lg backdrop-blur-lg">
                <h2 className="text-xl font-bold text-gray-900 mb-4">Popular</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* MetaMask */}
                  <div 
                    className="flex items-center gap-4 p-4 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={triggerConnectModal}
                  >
                    <div className="w-10 h-10 rounded-lg bg-orange-500 flex items-center justify-center">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">MetaMask</h3>
                      <p className="text-sm text-gray-600">Browser extension</p>
                    </div>
                  </div>
                  
                  {/* Rainbow */}
                  <div 
                    className="flex items-center gap-4 p-4 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={triggerConnectModal}
                  >
                    <div className="w-10 h-10 rounded-lg bg-pink-500 flex items-center justify-center">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">Rainbow</h3>
                      <p className="text-sm text-gray-600">Mobile wallet</p>
                    </div>
                  </div>
                  
                  {/* Coinbase Wallet */}
                  <div 
                    className="flex items-center gap-4 p-4 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={triggerConnectModal}
                  >
                    <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">Coinbase Wallet</h3>
                      <p className="text-sm text-gray-600">Secure wallet</p>
                    </div>
                  </div>
                  
                  {/* WalletConnect */}
                  <div 
                    className="flex items-center gap-4 p-4 rounded-xl border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={triggerConnectModal}
                  >
                    <div className="w-10 h-10 rounded-lg bg-blue-500 flex items-center justify-center">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">WalletConnect</h3>
                      <p className="text-sm text-gray-600">Universal connector</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Connect Button */}
              <div className="glass rounded-2xl p-6 border border-white/30 shadow-lg backdrop-blur-lg">
                <div className="flex justify-center">
                  <ConnectButton 
                    showBalance={false}
                    chainStatus="icon"
                  />
                </div>
              </div>

              {/* What is a Wallet Section */}
              <div className="glass rounded-2xl p-6 border border-white/30 shadow-lg backdrop-blur-lg">
                <h2 className="text-xl font-bold text-gray-900 mb-4">What is a Wallet?</h2>
                
                <div className="space-y-6">
                  <div className="flex gap-4">
                    <div className="mt-1">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">A Home for your Digital Assets</h3>
                      <p className="text-gray-600">
                        Wallets are used to send, receive, store, and display digital assets like Ethereum and NFTs.
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex gap-4">
                    <div className="mt-1">
                      <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                        </svg>
                      </div>
                    </div>
                    <div>
                      <h3 className="font-bold text-gray-900">A New Way to Log In</h3>
                      <p className="text-gray-600">
                        Instead of creating new accounts and passwords on every website, just connect your wallet.
                      </p>
                    </div>
                  </div>
                  
                  <div className="pt-4 border-t border-gray-200">
                    <Link href="https://ethereum.org/en/wallets/" target="_blank">
                      <button className="w-full py-3 bg-coinbase-blue text-white rounded-lg font-bold hover:bg-coinbase-blue-dark transition-colors">
                        Get a Wallet
                      </button>
                    </Link>
                    <Link href="https://walletconnect.com/" target="_blank">
                      <button className="w-full mt-3 py-3 bg-white border border-gray-300 text-gray-900 rounded-lg font-bold hover:bg-gray-50 transition-colors">
                        Learn More
                      </button>
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="glass rounded-2xl p-8 text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                </svg>
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Wallet Connected</h3>
              <p className="text-gray-600 mb-4">
                Your wallet is successfully connected
              </p>
              <div className="bg-gray-100 rounded-lg p-4 mb-6 text-left">
                <div className="flex justify-between mb-2">
                  <span className="text-gray-500">Address:</span>
                  <span className="font-mono text-sm">{address?.substring(0, 6)}...{address?.substring(address.length - 4)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Network:</span>
                  <span>{chain?.name || "Unknown"}</span>
                </div>
              </div>
              <Link href="/">
                <button className="px-4 py-2 bg-coinbase-blue text-white rounded-lg hover:bg-coinbase-blue-dark transition-colors">
                  Return Home
                </button>
              </Link>
            </div>
          )}
        </ErrorBoundary>
      </div>
    </main>
  );
}