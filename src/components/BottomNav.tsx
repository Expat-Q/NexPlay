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

  const activeStyle = "text-purple-600";
  const inactiveStyle = "text-gray-400";

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t shadow-lg py-2 px-6 flex justify-between z-50">
      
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