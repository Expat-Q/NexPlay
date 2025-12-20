// src/components/BottomNav.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import {
  Home,
  Wallet,
  Trophy,
  SquarePen,
  User
} from "lucide-react";

export default function BottomNav() {
  const router = useRouter();
  const path = router.pathname;

  const activeStyle = "text-blue-500 drop-shadow-[0_0_10px_rgba(59,130,246,0.5)]";
  const inactiveStyle = "text-gray-500 hover:text-gray-300 transition-colors";

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-[#0a0b1e]/90 backdrop-blur-xl border-t border-white/10 py-3 px-6 flex justify-between z-50">

      {/* Home */}
      <Link href="/" className="flex flex-col items-center">
        <Home
          size={24}
          className={path === "/" ? activeStyle : inactiveStyle}
        />
        <span className="text-xs mt-1">Home</span>
      </Link>

      {/* Create */}
      <Link href="/create" className="flex flex-col items-center">
        <SquarePen
          size={24}
          className={path.startsWith("/create") ? activeStyle : inactiveStyle}
        />
        <span className="text-xs mt-1">Create</span>
      </Link>

      {/* Game */}
      <Link href="/battle" className="flex flex-col items-center">
        <span className="text-2xl">⚔️</span>
        <span className="text-xs mt-1">Battle</span>
      </Link>

      {/* Leaderboard */}
      <Link href="/leaderboard" className="flex flex-col items-center">
        <Trophy
          size={24}
          className={path === "/leaderboard" ? activeStyle : inactiveStyle}
        />
        <span className="text-xs mt-1">Leaderboard</span>
      </Link>

      {/* Profile */}
      <Link href="/profile" className="flex flex-col items-center">
        <User
          size={24}
          className={path === "/profile" ? activeStyle : inactiveStyle}
        />
        <span className="text-xs mt-1">Profile</span>
      </Link>
    </nav>
  );
}