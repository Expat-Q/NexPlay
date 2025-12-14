// src/pages/create/landing.tsx
import Link from "next/link";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";

export default function CreateLanding() {
  const { isConnected } = useAccount();

  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6 flex flex-col items-center justify-center">
      <div className="max-w-md w-full text-center">
        {/* Logo */}
        <div className="mb-8">
          <div className="w-16 h-16 bg-coinbase-blue rounded-2xl mx-auto mb-4 flex items-center justify-center">
            <span className="text-white text-2xl font-bold">BS</span>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Base Squad</h1>
          <p className="text-gray-600 mt-2">Build your dream sports team</p>
        </div>

        {/* Wallet Connection */}
        {!isConnected && (
          <div className="glass rounded-3xl p-8 backdrop-blur-xl border border-white/30 shadow-xl mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Connect Your Wallet</h2>
            <p className="text-gray-700 mb-6">
              Connect your wallet to create and publish squads to the leaderboard.
            </p>
            
            <div className="flex justify-center">
              <ConnectButton 
                chainStatus="none"
                showBalance={false}
              />
            </div>
          </div>
        )}

        {/* Glass Card */}
        <div className="glass rounded-3xl p-8 backdrop-blur-xl border border-white/30 shadow-xl mb-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Create Your Squad</h2>
          <p className="text-gray-700 mb-6">
            Design professional sports squads with our intuitive builder. 
            Choose your sport, select a formation, and place your players.
          </p>
          
          {isConnected ? (
            <Link href="/create/index">
              <button className="w-full py-4 bg-coinbase-blue text-white font-bold rounded-2xl shadow-lg hover:bg-coinbase-blue-dark transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98]">
                Create Squad
              </button>
            </Link>
          ) : (
            <button 
              disabled 
              className="w-full py-4 bg-gray-300 text-gray-500 font-bold rounded-2xl cursor-not-allowed"
            >
              Connect Wallet to Create
            </button>
          )}
        </div>

        {/* Features */}
        <div className="grid grid-cols-2 gap-4 mt-8">
          <div className="glass rounded-2xl p-4 backdrop-blur-lg">
            <div className="text-2xl mb-2">⚽</div>
            <h3 className="font-bold text-gray-900">Multiple Sports</h3>
            <p className="text-sm text-gray-600">Football, Basketball & More</p>
          </div>
          
          <div className="glass rounded-2xl p-4 backdrop-blur-lg">
            <div className="text-2xl mb-2">🎨</div>
            <h3 className="font-bold text-gray-900">Visual Builder</h3>
            <p className="text-sm text-gray-600">Drag & Drop Interface</p>
          </div>
        </div>
      </div>
    </main>
  );
}