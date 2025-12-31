// src/pages/create/landing.tsx
import Link from "next/link";
import { useAccount } from "wagmi";
import { usePrivy } from "@privy-io/react-auth";

export default function CreateLanding() {
  const { isConnected } = useAccount();
  const { login, authenticated, linkWallet } = usePrivy();

  const handleConnect = () => {
    if (authenticated) {
      linkWallet();
    } else {
      login();
    }
  };

  return (
    <main className="min-h-screen bg-gray-50 dark:bg-[#0a0b1e] text-gray-900 dark:text-white selection:bg-purple-500/30 p-6 flex flex-col items-center justify-center relative overflow-hidden transition-colors duration-300">

      {/* Background Ambience */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-blue-600/10 rounded-full blur-[100px] pointer-events-none"></div>

      <div className="max-w-md w-full text-center relative z-10">
        {/* Logo */}
        <div className="mb-10">
          <div className="w-20 h-20 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-2xl mx-auto mb-6 flex items-center justify-center shadow-[0_0_30px_rgba(59,130,246,0.3)]">
            <span className="text-white text-3xl font-black">BS</span>
          </div>
          <h1 className="text-4xl font-black text-gray-900 dark:text-white mb-2 tracking-tight">Base Squad</h1>
          <p className="text-gray-600 dark:text-gray-400 text-lg">Build your dream sports team</p>
        </div>

        {/* Wallet Connection */}
        {!isConnected && (
          <div className="bg-white dark:bg-[#13152A] rounded-3xl p-8 border border-gray-200 dark:border-white/10 shadow-2xl dark:shadow-none mb-8 transition-colors duration-300">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Connect Wallet</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-8 leading-relaxed">
              Connect your wallet to start building and publishing your squads to the leaderboard.
            </p>

            <div className="flex justify-center">
              <button
                onClick={handleConnect}
                className="px-8 py-3 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-bold rounded-xl shadow-lg hover:shadow-blue-500/25 transition-all duration-200 transform hover:scale-[1.02]"
              >
                Connect Wallet
              </button>
            </div>
          </div>
        )}

        {/* Action Card */}
        <div className="bg-white dark:bg-[#13152A] rounded-3xl p-8 border border-gray-200 dark:border-white/10 shadow-2xl dark:shadow-none mb-8 transition-colors duration-300">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Create Your Squad</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-8 leading-relaxed">
            Design professional sports squads with our intuitive builder.
            Choose sport, formation, and place players.
          </p>

          {isConnected ? (
            <Link href="/create">
              <button className="w-full py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-bold rounded-xl shadow-lg hover:shadow-blue-500/25 transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98]">
                Start Building
              </button>
            </Link>
          ) : (
            <button
              disabled
              className="w-full py-4 bg-gray-100 dark:bg-white/5 text-gray-400 dark:text-gray-500 font-bold rounded-xl cursor-not-allowed border border-gray-200 dark:border-white/5"
            >
              Connect Wallet to Create
            </button>
          )}
        </div>

        {/* Features */}
        <div className="grid grid-cols-2 gap-4 mt-8">
          <div className="bg-white dark:bg-white/5 rounded-2xl p-5 border border-gray-200 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors shadow-lg dark:shadow-none">
            <div className="text-3xl mb-3">⚽</div>
            <h3 className="font-bold text-gray-900 dark:text-white">Multiple Sports</h3>
            <p className="text-xs text-gray-500 mt-1 uppercase tracking-wider">Football, Basketball & Volleyball</p>
          </div>

          <div className="bg-white dark:bg-white/5 rounded-2xl p-5 border border-gray-200 dark:border-white/5 hover:bg-gray-50 dark:hover:bg-white/10 transition-colors shadow-lg dark:shadow-none">
            <div className="text-3xl mb-3">🎨</div>
            <h3 className="font-bold text-gray-900 dark:text-white">Visual Editor</h3>
            <p className="text-xs text-gray-500 mt-1 uppercase tracking-wider">Drag & Drop Builder</p>
          </div>
        </div>
      </div>
    </main>
  );
}