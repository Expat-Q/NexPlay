// src/components/Navbar.tsx
import Link from "next/link";
import dynamic from "next/dynamic";
import { useState, useEffect } from "react";

// Dynamically import the wallet connector to prevent SSR issues
const WalletConnector = dynamic(() => import("./WalletConnector"), { 
  ssr: false,
  loading: () => (
    <div className="px-4 py-2 bg-gray-200 rounded-lg text-gray-500 text-sm">
      Loading...
    </div>
  )
});

export default function Navbar() {
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  return (
    <header className="w-full bg-white py-4 px-5 shadow-sm border-b flex items-center justify-between">
      
      {/* Left section (title or logo) */}
      <div className="flex items-center gap-2">
        <img src="/favicon.ico" className="w-6 h-6" />
        <Link href="/">
          <p className="font-semibold text-lg cursor-pointer">Base Squad</p>
        </Link>
      </div>

      {/* Center section (navigation) */}
      <div className="hidden md:flex items-center gap-6">
        <Link href="/create/landing">
          <span className="text-gray-600 hover:text-gray-900 cursor-pointer">Create</span>
        </Link>
        <Link href="/leaderboard">
          <span className="text-gray-600 hover:text-gray-900 cursor-pointer">Leaderboard</span>
        </Link>
      </div>

      {/* Right section (wallet connector) */}
      <div className="flex items-center">
        {isClient && <WalletConnector />}
      </div>
    </header>
  );
}