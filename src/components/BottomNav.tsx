// src/components/BottomNav.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import {
  Home,
  Trophy,
  Swords,
  Gamepad2, // Better for Arcade
  Plus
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
    <nav className={`fixed bottom-0 left-0 right-0 py-3 px-2 flex justify-between items-end z-50 backdrop-blur-xl border-t transition-colors duration-300 pb-safe ${mounted && isDark
      ? "bg-[#0a0b1e]/90 border-white/10"
      : "bg-white/90 border-gray-200"
      }`}>

      {/* Home */}
      <Link href="/" className="flex flex-col items-center group w-1/5">
        <Home
          size={22}
          className={`${path === "/" ? activeStyle : inactiveStyle} group-hover:scale-110 transition-transform`}
        />
        <span className="text-[10px] font-bold mt-1 uppercase tracking-wide opacity-80 group-hover:opacity-100">Home</span>
      </Link>

      {/* Arcade (Games) */}
      <Link href="/game" className="flex flex-col items-center group w-1/5">
        <Gamepad2
          size={22}
          className={`${path.startsWith("/game") ? activeStyle : inactiveStyle} group-hover:scale-110 transition-transform`}
        />
        <span className="text-[10px] font-bold mt-1 uppercase tracking-wide opacity-80 group-hover:opacity-100">Arcade</span>
      </Link>

      {/* CREATE (Center Prominent) */}
      <div className="w-1/5 flex justify-center relative -top-6">
        <Link href="/create" className="flex flex-col items-center group">
          <div className="w-14 h-14 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-full flex items-center justify-center shadow-lg shadow-blue-600/40 group-hover:scale-110 transition-transform border-4 border-gray-50 dark:border-[#0a0b1e]">
            <Plus className="text-white" size={32} strokeWidth={3} />
          </div>
          <span className="text-[10px] font-bold mt-1 uppercase tracking-wide text-blue-500">Create</span>
        </Link>
      </div>

      {/* Arena */}
      <Link href="/battle" className="flex flex-col items-center group w-1/5">
        <Swords
          size={22}
          className={`${path.startsWith("/battle") ? activeStyle : inactiveStyle} group-hover:scale-110 transition-transform`}
        />
        <span className="text-[10px] font-bold mt-1 uppercase tracking-wide opacity-80 group-hover:opacity-100">Arena</span>
      </Link>

      {/* League */}
      <Link href="/league" className="flex flex-col items-center group w-1/5">
        <Trophy
          size={22}
          className={`${path.startsWith("/league") ? activeStyle : inactiveStyle} group-hover:scale-110 transition-transform`}
        />
        <span className="text-[10px] font-bold mt-1 uppercase tracking-wide opacity-80 group-hover:opacity-100">League</span>
      </Link>

    </nav>
  );
}