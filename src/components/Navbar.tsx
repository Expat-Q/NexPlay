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
    <header className="fixed top-0 left-0 right-0 z-50 bg-[#0a0b1e]/80 backdrop-blur-lg border-b border-white/10 py-4 px-5 flex items-center justify-between text-white">

      {/* Left section (title or logo) */}
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 p-0.5">
          <div className="w-full h-full rounded-full bg-black flex items-center justify-center">
            <span className="text-sm">BS</span>
          </div>
        </div>
        <Link href="/">
          <p className="font-bold text-lg cursor-pointer bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-400">Base Squad</p>
        </Link>
      </div>



      {/* Right section (wallet connector) */}
      <div className="flex items-center">
        {isClient && <WalletConnector />}
      </div>
    </header>
  );
}