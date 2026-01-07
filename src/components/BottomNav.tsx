// src/components/BottomNav.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import {
  Home,
  Wallet,
  Trophy,
  SquarePen,
  User,
  Swords
} from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export default function BottomNav() {
  const router = useRouter();
  const path = router.pathname;

  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = resolvedTheme === 'dark';
  const activeStyle = "text-blue-500 drop-shadow-[0_0_10px_rgba(59,130,246,0.5)]";

  // Dynamic inactive style based on theme
  const inactiveStyle = mounted
    ? (isDark ? "text-gray-500 hover:text-gray-300 transition-colors" : "text-gray-400 hover:text-gray-600 transition-colors")
    : "text-gray-500";

  return (
    <nav className={`fixed bottom-0 left-0 right-0 py-3 px-6 flex justify-between z-50 backdrop-blur-xl border-t transition-colors duration-300 ${mounted && isDark
      ? "bg-[#0a0b1e]/90 border-white/10"
      : "bg-white/90 border-gray-200"
      }`}>

      {/* Home */}
      <Link href="/" className="flex flex-col items-center group">
        <Home
          size={24}
          className={`${path === "/" ? activeStyle : inactiveStyle} group-hover:scale-110 transition-transform`}
        />
        <span className="text-[10px] font-bold mt-1 uppercase tracking-wide">Home</span>
      </Link>

      {/* League */}
      <Link href="/league" className="flex flex-col items-center group">
        <span className={`text-2xl group-hover:scale-110 transition-transform ${path.startsWith("/league") ? "grayscale-0" : "grayscale opacity-70"}`}>🏆</span>
        <span className={`text-[10px] font-bold mt-1 uppercase tracking-wide ${path.startsWith("/league") ? "text-blue-500" : "text-gray-500"}`}>League</span>
      </Link>

      {/* Arena */}
      <Link href="/battle" className="flex flex-col items-center group">
        <Swords
          size={24}
          className={`${path.startsWith("/battle") ? activeStyle : inactiveStyle} group-hover:scale-110 transition-transform`}
        />
        <span className="text-[10px] font-bold mt-1 uppercase tracking-wide">Arena</span>
      </Link>

      {/* Profile */}
      <Link href="/profile" className="flex flex-col items-center group">
        <User
          size={24}
          className={`${path === "/profile" ? activeStyle : inactiveStyle} group-hover:scale-110 transition-transform`}
        />
        <span className="text-[10px] font-bold mt-1 uppercase tracking-wide">Profile</span>
      </Link>
    </nav>
  );
}