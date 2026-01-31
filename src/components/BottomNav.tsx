// src/components/BottomNav.tsx
import Link from "next/link";
import { useRouter } from "next/router";
import {
  Home,
  Trophy,
  Swords,
  Gamepad2,
  Plus,
  User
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

  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      if (window.visualViewport) {
        // If viewport height is significantly smaller than window innerHeight (approx < 75%), keyboard is likely open
        const isKeyboard = window.visualViewport.height < window.innerHeight * 0.75;
        setIsKeyboardOpen(isKeyboard);
      }
    };

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleResize);
    }
    return () => {
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleResize);
      }
    };
  }, []);

  if (isKeyboardOpen) return null;

  return (
    <nav className={`fixed bottom-0 left-0 right-0 py-3 px-1 flex justify-between items-end z-50 backdrop-blur-xl border-t transition-colors duration-300 pb-safe ${mounted && isDark
      ? "bg-[#0a0b1e]/90 border-white/10"
      : "bg-white/90 border-gray-200"
      }`}>

      {/* Home */}
      <Link href="/" className="flex-1 flex flex-col items-center group">
        <Home
          size={20}
          className={`${path === "/" ? activeStyle : inactiveStyle} group-hover:scale-110 transition-transform`}
        />
        <span className="text-[9px] font-bold mt-1 uppercase tracking-wide opacity-80 group-hover:opacity-100">Home</span>
      </Link>

      {/* Arcade */}
      <Link href="/game" className="flex-1 flex flex-col items-center group">
        <Gamepad2
          size={20}
          className={`${path.startsWith("/game") ? activeStyle : inactiveStyle} group-hover:scale-110 transition-transform`}
        />
        <span className="text-[9px] font-bold mt-1 uppercase tracking-wide opacity-80 group-hover:opacity-100">Arcade</span>
      </Link>

      {/* CREATE (Center Prominent) */}
      <div className="flex-1 flex justify-center relative -top-5">
        <Link href="/create" className="flex flex-col items-center group">
          <div className="w-12 h-12 bg-gradient-to-tr from-blue-600 to-purple-600 rounded-full flex items-center justify-center shadow-lg shadow-blue-600/40 group-hover:scale-110 transition-transform border-4 border-gray-50 dark:border-[#0a0b1e]">
            <Plus className="text-white" size={28} strokeWidth={3} />
          </div>
          <span className="text-[9px] font-bold mt-1 uppercase tracking-wide text-blue-500">Create</span>
        </Link>
      </div>

      {/* Arena */}
      <Link href="/battle" className="flex-1 flex flex-col items-center group">
        <Swords
          size={20}
          className={`${path.startsWith("/battle") ? activeStyle : inactiveStyle} group-hover:scale-110 transition-transform`}
        />
        <span className="text-[9px] font-bold mt-1 uppercase tracking-wide opacity-80 group-hover:opacity-100">Arena</span>
      </Link>

      {/* League */}
      <Link href="/league" className="flex-1 flex flex-col items-center group">
        <Trophy
          size={20}
          className={`${path.startsWith("/league") ? activeStyle : inactiveStyle} group-hover:scale-110 transition-transform`}
        />
        <span className="text-[9px] font-bold mt-1 uppercase tracking-wide opacity-80 group-hover:opacity-100">League</span>
      </Link>


    </nav>
  );
}