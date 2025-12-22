// src/components/Navbar.tsx
import Link from "next/link";
import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

// Dynamically import the wallet connector to prevent SSR issues
const WalletConnector = dynamic(() => import("./WalletConnector"), {
  ssr: false,
  loading: () => (
    <div className="px-4 py-2 bg-gray-200 rounded-lg text-gray-500 text-sm">
      Loading...
    </div>
  )
});

import ThemeToggle from "./ThemeToggle";

export default function Navbar() {
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Prevent hydration mismatch
  if (!mounted) {
    return (
      <header className="fixed top-0 left-0 right-0 z-50 py-4 px-5 flex items-center justify-between backdrop-blur-lg border-b bg-white border-gray-200 text-gray-900">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 p-0.5">
            <div className="w-full h-full rounded-full bg-black flex items-center justify-center">
              <span className="text-xs font-black text-white">BSF</span>
            </div>
          </div>
          <Link href="/">
            <p className="font-bold text-lg cursor-pointer bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600">Base Sport Fantasy</p>
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
        </div>
      </header>
    );
  }

  const isDark = resolvedTheme === 'dark';

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 py-4 px-5 flex items-center justify-between backdrop-blur-lg transition-all duration-300 border-b ${isDark
        ? 'bg-[#0a0b1e]/90 border-white/10 text-white'
        : 'bg-white border-gray-200 text-gray-900'
        }`}
    >

      {/* Left section (title or logo) */}
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 p-0.5">
          <div className="w-full h-full rounded-full bg-black flex items-center justify-center">
            <span className="text-xs font-black text-white">BSF</span>
          </div>
        </div>
        <Link href="/">
          <p className={`font-bold text-lg cursor-pointer bg-clip-text text-transparent bg-gradient-to-r ${isDark ? 'from-white to-gray-200' : 'from-blue-600 to-purple-600'}`}>
            Base Sport Fantasy
          </p>
        </Link>
      </div>

      {/* Right section (wallet connector) */}
      <div className="flex items-center gap-3">
        <ThemeToggle />
        <WalletConnector />
      </div>
    </header>
  );
}