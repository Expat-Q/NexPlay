import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { motion } from 'framer-motion';
import { 
  Trophy, 
  Sparkles, 
  ShieldCheck, 
  Gamepad2, 
  Zap, 
  ArrowRight, 
  BookOpen, 
  Play, 
  CheckCircle2, 
  Shield, 
  Layers, 
  Crown, 
  Clock,
  Swords,
  Coins,
  Activity,
  Globe,
  ChevronLeft,
  ChevronRight,
  Quote,
  Smartphone,
  Monitor,
  Cpu,
  Palette,
  Users
} from 'lucide-react';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';

export interface DesktopHeroLandingProps {
  onLaunchApp: () => void;
  onlineStats?: { chess?: number; checkers?: number; ludo?: number };
}

export const DesktopHeroLanding: React.FC<DesktopHeroLandingProps> = ({
  onLaunchApp,
  onlineStats = { chess: 14, checkers: 9, ludo: 18 },
}) => {
  const router = useRouter();
  const { isLush } = useTheme();

  // Carousel slide index for game showcase
  const [carouselPage, setCarouselPage] = useState<number>(0);

  const handleLaunch = () => {
    playSound('button');
    if (onLaunchApp) {
      onLaunchApp();
    } else {
      router.push('/onboarding');
    }
  };

  const ALL_GAMES = [
    {
      id: 'chess',
      title: 'Chess 3D Master',
      subtitle: 'NFT-Gated Ranked Duels',
      badge: 'LIVE ON BASE',
      status: 'playable',
      players: `${onlineStats.chess || 14} Online`,
      image: '/images/chess_3d.jpg',
      desc: 'Standard FIDE tactical clocks, verified 3D NFT piece sets (Lil Pudgys, Argonauts), and audited smart escrow prize cups.',
    },
    {
      id: 'checkers',
      title: 'Checkers 3D Knockout',
      subtitle: 'Multi-Jump Clan Battles',
      badge: 'LIVE ON BASE',
      status: 'playable',
      players: `${onlineStats.checkers || 9} Online`,
      image: '/images/checkers_3d.jpg',
      desc: 'American Draughts with custom collection board skins, multi-jump chains, backward King moves, and fast knockouts.',
    },
    {
      id: 'ludo',
      title: 'Ludo 3D Party',
      subtitle: '4-Player Community Token Race',
      badge: 'LIVE ON BASE',
      status: 'playable',
      players: `${onlineStats.ludo || 18} Online`,
      image: '/images/ludo_3d.jpg',
      desc: 'Classic 4-player token board race with NFT avatar pawns, safe star zones, and real-time multiplayer dice physics.',
    },
    {
      id: 'naval',
      title: 'Naval Strike 3D',
      subtitle: 'Grid Warfare & Fleet Escrow',
      badge: 'IN THE WORKS',
      status: 'upcoming',
      players: 'Coming Q2',
      image: '/images/chess_3d.jpg',
      desc: 'Tactical naval grid deployment with fog-of-war, coordinated air strikes, and on-chain fleet community wagers.',
    },
    {
      id: 'backgammon',
      title: 'Backgammon 3D',
      subtitle: 'Doubling Cube Arena',
      badge: 'IN THE WORKS',
      status: 'upcoming',
      players: 'Coming Q2',
      image: '/images/checkers_3d.jpg',
      desc: 'High-stakes board racing with doubling cubes, custom NFT checker sets, and FMD competitive rules.',
    },
    {
      id: 'dominoes',
      title: 'Dominoes Arena',
      subtitle: 'Block & Draw Championships',
      badge: 'IN THE WORKS',
      status: 'upcoming',
      players: 'Coming Q3',
      image: '/images/ludo_3d.jpg',
      desc: 'Classic double-six dominoes with point tallying and fast-paced community knockout tournament cups.',
    },
  ];

  const carouselGames = carouselPage === 0 
    ? ALL_GAMES.slice(0, 3) 
    : ALL_GAMES.slice(3, 6);

  const NFT_COMMUNITIES = [
    { name: 'Lil Pudgys', label: 'Verified 3D Avatars', icon: Crown },
    { name: 'Argonauts', label: 'Base NFT Partner', icon: Shield },
    { name: 'Blokyz', label: 'Community Guilds', icon: Layers },
    { name: 'Starlight', label: 'Art Collection', icon: Sparkles },
    { name: 'Base', label: 'Official L2 Network', icon: Globe },
    { name: 'Farcaster', label: 'Social MiniApp Engine', icon: Sparkles },
    { name: 'Privy', label: 'Embedded Web3 Auth', icon: ShieldCheck },
  ];

  const sectionVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { 
      opacity: 1, 
      y: 0, 
      transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } 
    }
  };

  return (
    <div 
      className={`w-full min-h-screen select-none font-sans transition-colors duration-300 scroll-smooth ${
        isLush 
          ? 'bg-gradient-to-b from-[#F0FDF4] via-[#FFFFFF] to-[#F0FDF4] text-[#0F172A]' 
          : 'bg-[#080C14] text-white'
      }`}
    >
      
      {/* ========================================================================= */}
      {/* 1. TOP MARKETING NAVIGATION BAR                                           */}
      {/* ========================================================================= */}
      <header className={`w-full sticky top-0 z-50 px-6 py-4 border-b backdrop-blur-xl transition-all duration-200 ${
        isLush 
          ? 'bg-white/90 border-[#86EFAC]/80 shadow-[0_4px_20px_rgba(20,83,45,0.08)]' 
          : 'bg-[#080C14]/90 border-[#1E293B] shadow-lg'
      }`}>
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          {/* Brand Left */}
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-[0_0_20px_rgba(34,197,94,0.35)] overflow-hidden flex-shrink-0">
              <img src="/NEXPLAY_logo.jpg" alt="NexPlay" className="w-full h-full object-cover rounded-[14px]" />
            </div>
            <div>
              <span className={`text-xl font-game tracking-wider uppercase font-black ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                NEXPLAY
              </span>
              <p className={`text-[10px] font-bold ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                The Gaming Layer for NFT Communities
              </p>
            </div>
          </div>

          {/* Center Navigation Links */}
          <nav className="hidden lg:flex items-center gap-8 text-xs font-game uppercase tracking-widest">
            <a href="#about" className={`hover:text-[#22C55E] transition-colors ${isLush ? 'text-[#334155]' : 'text-gray-300'}`}>
              About
            </a>
            <a href="#features" className={`hover:text-[#22C55E] transition-colors ${isLush ? 'text-[#334155]' : 'text-gray-300'}`}>
              NFT Infra
            </a>
            <a href="#games" className={`hover:text-[#22C55E] transition-colors ${isLush ? 'text-[#334155]' : 'text-gray-300'}`}>
              Games
            </a>
            <Link href="/tournaments" className={`hover:text-[#22C55E] transition-colors ${isLush ? 'text-[#334155]' : 'text-gray-300'}`}>
              Tournaments
            </Link>
            <Link href="/leaderboard" className={`hover:text-[#22C55E] transition-colors ${isLush ? 'text-[#334155]' : 'text-gray-300'}`}>
              Leaderboard
            </Link>
            <Link href="/docs" className={`hover:text-[#22C55E] transition-colors ${isLush ? 'text-[#334155]' : 'text-gray-300'}`}>
              Docs
            </Link>
          </nav>

          {/* Right Actions: Theme Toggle + Launch App Button */}
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <button
              onClick={handleLaunch}
              className="game-pill-btn game-pill-green px-6 py-2.5 text-xs tracking-wider flex items-center gap-2 shadow-lg"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>LAUNCH APP</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Page Canvas */}
      <main className="w-full flex flex-col items-center overflow-x-hidden">
        
        {/* ========================================================================= */}
        {/* 2. HERO STAGE BILLBOARD (Clear NFT Community Gaming Narrative)            */}
        {/* ========================================================================= */}
        <motion.section 
          initial="hidden"
          animate="visible"
          variants={sectionVariants}
          className="w-full max-w-7xl mx-auto px-6 pt-12 pb-16 md:pt-20 md:pb-24"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            
            {/* Left Column (60%): The Gaming Layer for NFT Communities */}
            <div className="lg:col-span-7 space-y-6 text-left">
              <div className="space-y-3">
                <h1 className={`text-4xl sm:text-6xl md:text-6xl lg:text-7xl font-black font-game uppercase tracking-tight leading-[1.06] ${
                  isLush ? 'text-[#0F172A]' : 'text-white'
                }`}>
                  THE GAMING LAYER FOR<br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#15803D] via-[#22C55E] to-[#16A34A] dark:from-[#4ADE80] dark:via-[#22C55E] dark:to-[#00E5FF]">
                    NFT COMMUNITIES.
                  </span>
                </h1>
                
                <p className="text-lg md:text-2xl font-game uppercase tracking-wide text-[#22C55E] font-black">
                  Play. Compete. Earn. Build together.
                </p>
              </div>
              
              <p className={`text-base md:text-lg font-medium max-w-2xl leading-relaxed ${
                isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
              }`}>
                NexPlay is the gaming infrastructure that turns NFT collections into competitive tactical game pieces. Host NFT-gated tournament cups, customize 3D boards with verified collection skins, and battle in real-time matches on Base Layer 2.
              </p>

              {/* Action Buttons: Standard Lush Sprite Buttons */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  onClick={handleLaunch}
                  className="game-pill-btn game-pill-green px-8 py-4 text-sm font-black flex items-center gap-2.5 shadow-xl hover:scale-105 transition-transform"
                >
                  <Gamepad2 className="w-5 h-5" />
                  <span>LAUNCH ARCADE • PLAY NOW</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <Link href="/tournaments">
                  <button
                    onClick={() => playSound('button')}
                    className="game-pill-btn game-pill-blue px-7 py-4 text-sm font-black flex items-center gap-2.5 shadow-xl hover:scale-105 transition-transform"
                  >
                    <Trophy className="w-4 h-4" />
                    <span>NFT-GATED TOURNAMENTS</span>
                  </button>
                </Link>
              </div>

              {/* Sub-Feature Trust Strip */}
              <div className={`pt-4 flex flex-wrap items-center gap-6 text-xs font-mono font-bold ${
                isLush ? 'text-[#166534]' : 'text-gray-400'
              }`}>
                <span className="flex items-center gap-1.5 text-[#15803D] dark:text-[#22C55E]">
                  <CheckCircle2 className="w-4 h-4 text-[#22C55E]" /> Verified Base NFTs
                </span>
                <span className="flex items-center gap-1.5 text-[#0284C7] dark:text-[#38BDF8]">
                  <ShieldCheck className="w-4 h-4 text-[#38BDF8]" /> NFT-Gated Escrow Cups
                </span>
                <span className="flex items-center gap-1.5 text-[#D97706] dark:text-[#F59E0B]">
                  <Palette className="w-4 h-4 text-[#F59E0B]" /> 3D Board & Piece Skins
                </span>
                <span className="flex items-center gap-1.5 text-[#7C3AED] dark:text-[#8B5CF6]">
                  <Zap className="w-4 h-4 text-[#8B5CF6]" /> Sub-50ms Sockets
                </span>
              </div>
            </div>

            {/* Right Column (40%): Hero 3D Arena Visual Artwork Card */}
            <div className="lg:col-span-5 relative">
              <div className={`p-4 rounded-3xl border shadow-2xl relative overflow-hidden group ${
                isLush 
                  ? 'bg-white border-[#86EFAC] shadow-[0_16px_40px_rgba(34,197,94,0.18)]' 
                  : 'bg-[#0E1626] border-[#1E293B] shadow-[0_16px_40px_rgba(0,0,0,0.6)]'
              }`}>
                <div className="relative h-80 sm:h-96 w-full rounded-2xl overflow-hidden bg-black/40">
                  <img
                    src="/images/chess_3d.jpg"
                    alt="Chess 3D NFT Arena"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />

                  {/* Floating Live Match Tag */}
                  <div className="absolute top-4 left-4 px-3.5 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-white/20 text-xs font-mono font-bold text-white flex items-center gap-2 shadow-md">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E] animate-pulse" />
                    <span>NFT COMMUNITY CUP LIVE</span>
                  </div>

                  {/* Bottom Feature Card Bar */}
                  <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                    <div>
                      <h3 className="text-xl font-game uppercase tracking-wide text-white drop-shadow-md">
                        Equip Verified NFTs
                      </h3>
                      <p className="text-xs text-gray-200">Lil Pudgys • Argonauts • Blokyz</p>
                    </div>

                    <button
                      onClick={handleLaunch}
                      className="game-pill-btn game-pill-green px-4 py-2 text-xs"
                    >
                      PLAY
                    </button>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </motion.section>

        {/* ========================================================================= */}
        {/* 3. CINEMATIC ARENA SHOWCASE (Interactive NFT Utility Preview)             */}
        {/* ========================================================================= */}
        <motion.section 
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-50px' }}
          variants={sectionVariants}
          className="w-full max-w-7xl mx-auto px-6 py-8"
        >
          <div className={`p-4 md:p-6 rounded-[2.5rem] border shadow-xl relative overflow-hidden ${
            isLush 
              ? 'bg-white border-[#86EFAC]' 
              : 'bg-[#0E1626] border-[#1E293B]'
          }`}>
            <div className="relative h-80 sm:h-96 md:h-[420px] w-full rounded-3xl overflow-hidden bg-black/60 shadow-inner group">
              <img
                src="/images/checkers_3d.jpg"
                alt="NexPlay Gaming Arena"
                className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/20" />

              {/* Central Play Badge Overlay */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 space-y-4">
                <button
                  onClick={handleLaunch}
                  className="w-20 h-20 md:w-24 md:h-24 rounded-full bg-[#22C55E] hover:bg-[#16A34A] text-white flex items-center justify-center shadow-[0_0_40px_rgba(34,197,94,0.6)] hover:scale-110 active:scale-95 transition-all"
                >
                  <Play className="w-10 h-10 md:w-12 md:h-12 fill-current translate-x-1" />
                </button>
                <div className="space-y-1">
                  <h3 className="text-2xl md:text-4xl font-black font-game uppercase tracking-wide text-white drop-shadow-lg">
                    TURN YOUR NFTS INTO PLAYABLE ASSETS
                  </h3>
                  <p className="text-xs md:text-sm text-gray-200 font-medium max-w-lg">
                    Holders unlock custom 3D board pieces, exclusive token-gated tournament brackets, and community clan wars.
                  </p>
                </div>
              </div>

              {/* Bottom Info Banner */}
              <div className="absolute bottom-4 left-6 right-6 hidden sm:flex items-center justify-between text-xs font-mono font-bold text-white/90">
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
                  NFT Holder Tournaments
                </span>
                <span>Custom 3D Board Themes</span>
                <span>Base L2 Smart Escrow</span>
              </div>
            </div>
          </div>
        </motion.section>

        {/* ========================================================================= */}
        {/* 4. EDITORIAL PHILOSOPHY & STORY: WHY NEXPLAY                              */}
        {/* ========================================================================= */}
        <motion.section 
          id="about"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-50px' }}
          variants={sectionVariants}
          className="w-full max-w-7xl mx-auto px-6 py-16"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            
            {/* Left: Quote Bubble Card */}
            <div className={`lg:col-span-5 p-8 md:p-10 rounded-3xl border flex flex-col justify-between space-y-6 relative overflow-hidden shadow-lg ${
              isLush 
                ? 'bg-gradient-to-br from-[#F0FDF4] via-white to-[#DCFCE7] border-[#86EFAC]' 
                : 'bg-gradient-to-br from-[#131F38] via-[#0E1626] to-[#0A0E1A] border-[#1E293B]'
            }`}>
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#22C55E]/15 border border-[#22C55E]/40 flex items-center justify-center">
                  <Quote className="w-6 h-6 text-[#15803D] dark:text-[#22C55E]" />
                </div>
                <blockquote className={`text-xl md:text-2xl font-game uppercase tracking-wide leading-snug ${
                  isLush ? 'text-[#0F172A]' : 'text-white'
                }`}>
                  &ldquo;NFTs shouldn&apos;t just sit in wallets. They should move across the board, command tactical armies, and compete for real on-chain prize pools.&rdquo;
                </blockquote>
              </div>
              
              <div className="border-t border-black/10 dark:border-white/10 pt-4">
                <p className={`text-xs font-mono font-bold ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                  NexPlay Gaming Infrastructure
                </p>
                <p className={`text-[11px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                  Built for Web3 Communities on Base L2
                </p>
              </div>
            </div>

            {/* Right: Editorial Narrative */}
            <div className={`lg:col-span-7 p-8 md:p-10 rounded-3xl border flex flex-col justify-center space-y-5 shadow-lg ${
              isLush 
                ? 'bg-white border-[#86EFAC]' 
                : 'bg-[#0E1626] border-[#1E293B]'
            }`}>
              <h2 className={`text-3xl md:text-5xl font-black font-game uppercase tracking-tight ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                Your Collection. Your Arena.<br />
                <span className="text-[#22C55E]">Instant Utility for Every NFT Project.</span>
              </h2>

              <p className={`text-sm md:text-base leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                Instead of building games from scratch, NFT projects plug directly into NexPlay’s battle-tested infrastructure. Launch community-exclusive tournament cups, reward top holders with USDC prizes, and let members showcase their NFTs on customized 3D board pieces.
              </p>

              <div className="grid grid-cols-2 gap-4 pt-2">
                <div className={`p-4 rounded-2xl border ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                }`}>
                  <h4 className="font-game text-sm uppercase text-[#22C55E]">NFT-Gated Brackets</h4>
                  <p className={`text-xs mt-1 ${isLush ? 'text-[#64748B]' : 'text-gray-400'}`}>
                    Restrict tournament access to verified holders of your collection.
                  </p>
                </div>
                <div className={`p-4 rounded-2xl border ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
                }`}>
                  <h4 className="font-game text-sm uppercase text-[#38BDF8]">3D Collection Skins</h4>
                  <p className={`text-xs mt-1 ${isLush ? 'text-[#64748B]' : 'text-gray-400'}`}>
                    Equip your actual NFT metadata as custom 3D board pieces and boards.
                  </p>
                </div>
              </div>
            </div>

          </div>
        </motion.section>

        {/* ========================================================================= */}
        {/* 5. NFT INFRASTRUCTURE PILLARS (Play. Compete. Earn. Build together.)     */}
        {/* ========================================================================= */}
        <motion.section 
          id="features"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-50px' }}
          variants={sectionVariants}
          className="w-full max-w-7xl mx-auto px-6 py-12"
        >
          <div className="space-y-8">
            
            {/* Top Row: 4 Pillars of NFT Gaming Infrastructure */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <div className={`p-6 rounded-3xl border space-y-3 shadow-md ${
                isLush ? 'bg-white border-[#86EFAC]' : 'bg-[#0E1626] border-[#1E293B]'
              }`}>
                <div className="w-12 h-12 rounded-2xl bg-[#DCFCE7] border border-[#86EFAC] flex items-center justify-center">
                  <Gamepad2 className="w-6 h-6 text-[#15803D]" />
                </div>
                <h3 className="font-game text-lg uppercase text-[#0F172A] dark:text-white">1. PLAY</h3>
                <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                  Real-time Chess 3D, Checkers, and Ludo with sub-50ms WebSocket matchmaking and FIDE standard clocks.
                </p>
              </div>

              <div className={`p-6 rounded-3xl border space-y-3 shadow-md ${
                isLush ? 'bg-white border-[#86EFAC]' : 'bg-[#0E1626] border-[#1E293B]'
              }`}>
                <div className="w-12 h-12 rounded-2xl bg-[#FEF3C7] border border-[#FDE047] flex items-center justify-center">
                  <Trophy className="w-6 h-6 text-[#F59E0B]" />
                </div>
                <h3 className="font-game text-lg uppercase text-[#0F172A] dark:text-white">2. COMPETE</h3>
                <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                  Host NFT-gated tournament cups with audited smart escrow contracts on Base L2. Payouts are 100% automated.
                </p>
              </div>

              <div className={`p-6 rounded-3xl border space-y-3 shadow-md ${
                isLush ? 'bg-white border-[#86EFAC]' : 'bg-[#0E1626] border-[#1E293B]'
              }`}>
                <div className="w-12 h-12 rounded-2xl bg-[#E0E7FF] border border-[#C7D2FE] flex items-center justify-center">
                  <Coins className="w-6 h-6 text-[#6366F1]" />
                </div>
                <h3 className="font-game text-lg uppercase text-[#0F172A] dark:text-white">3. EARN</h3>
                <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                  Climb global and community-specific Skill Rating (SR) ladders to earn $NEX tokens, season prizes, and rare board collectibles.
                </p>
              </div>

              <div className={`p-6 rounded-3xl border space-y-3 shadow-md ${
                isLush ? 'bg-white border-[#86EFAC]' : 'bg-[#0E1626] border-[#1E293B]'
              }`}>
                <div className="w-12 h-12 rounded-2xl bg-[#FCE7F3] border border-[#FBCFE8] flex items-center justify-center">
                  <Users className="w-6 h-6 text-[#DB2777]" />
                </div>
                <h3 className="font-game text-lg uppercase text-[#0F172A] dark:text-white">4. BUILD TOGETHER</h3>
                <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                  NFT projects integrate custom skins, clan tournaments, and holder leaderboards via NexPlay Gaming Infrastructure.
                </p>
              </div>
            </div>

            {/* Bottom Row: Multi-Platform Support */}
            <div className={`p-8 md:p-10 rounded-3xl border shadow-lg ${
              isLush ? 'bg-white border-[#86EFAC]' : 'bg-[#0E1626] border-[#1E293B]'
            }`}>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-6 flex items-center justify-center gap-6">
                  <div className={`p-6 rounded-3xl border text-center space-y-2 flex-1 ${
                    isLush ? 'bg-[#F0FDF4] border-[#86EFAC]' : 'bg-[#080C14] border-[#1E293B]'
                  }`}>
                    <Monitor className="w-8 h-8 mx-auto text-[#22C55E]" />
                    <div className="font-game uppercase text-sm">Desktop Browser</div>
                    <p className="text-[11px] text-gray-500">Instant Full-Screen Arcade</p>
                  </div>
                  <div className={`p-6 rounded-3xl border text-center space-y-2 flex-1 ${
                    isLush ? 'bg-[#F0FDF4] border-[#86EFAC]' : 'bg-[#080C14] border-[#1E293B]'
                  }`}>
                    <Smartphone className="w-8 h-8 mx-auto text-[#38BDF8]" />
                    <div className="font-game uppercase text-sm">MiniApps & PWA</div>
                    <p className="text-[11px] text-gray-500">Farcaster & Telegram Native</p>
                  </div>
                </div>

                <div className="lg:col-span-6 space-y-3 text-left">
                  <h3 className={`text-2xl md:text-3xl font-black font-game uppercase tracking-tight ${
                    isLush ? 'text-[#0F172A]' : 'text-white'
                  }`}>
                    One Arcade. Every Platform.
                  </h3>
                  <p className={`text-xs md:text-sm leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    Play seamlessly across desktop browsers, Telegram mini-apps, and Farcaster frames. Your verified NFT skins, Skill Rating (SR), and community tournament progress sync instantly across all devices.
                  </p>
                </div>
              </div>
            </div>

          </div>
        </motion.section>

        {/* ========================================================================= */}
        {/* 6. FEATURED GAMES CAROUSEL (Play with NFT Skins)                          */}
        {/* ========================================================================= */}
        <motion.section 
          id="games"
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-50px' }}
          variants={sectionVariants}
          className="w-full max-w-7xl mx-auto px-6 py-16 space-y-8"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className={`text-3xl md:text-4xl font-black font-game uppercase tracking-tight flex items-center gap-3 ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                <Gamepad2 className="w-8 h-8 text-[#22C55E]" />
                <span>PLAY WITH YOUR NFT SKINS</span>
              </h2>
              <p className={`text-xs md:text-sm font-medium ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                {carouselPage === 0 ? 'Live Flagship Titles with Verified NFT Skins' : 'Upcoming In-Development Board Releases'}
              </p>
            </div>

            {/* Slider Controls < and > */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  playSound('button');
                  setCarouselPage(0);
                }}
                className={`w-10 h-10 rounded-2xl border flex items-center justify-center transition-all ${
                  carouselPage === 0 
                    ? isLush ? 'bg-[#22C55E] text-white border-[#15803D]' : 'bg-[#22C55E] text-black border-white'
                    : isLush ? 'bg-white border-[#86EFAC] text-[#15803D]' : 'bg-[#0E1626] border-[#1E293B] text-white'
                }`}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                onClick={() => {
                  playSound('button');
                  setCarouselPage(1);
                }}
                className={`w-10 h-10 rounded-2xl border flex items-center justify-center transition-all ${
                  carouselPage === 1 
                    ? isLush ? 'bg-[#22C55E] text-white border-[#15803D]' : 'bg-[#22C55E] text-black border-white'
                    : isLush ? 'bg-white border-[#86EFAC] text-[#15803D]' : 'bg-[#0E1626] border-[#1E293B] text-white'
                }`}
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Carousel Slide Display (3 Cards in Row) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {carouselGames.map((game) => (
              <div
                key={game.id}
                className={`rounded-3xl border overflow-hidden transition-all duration-300 hover:-translate-y-1.5 shadow-md flex flex-col justify-between group ${
                  isLush 
                    ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E]' 
                    : 'bg-[#0E1626] border-[#1E293B] hover:border-[#22C55E]/50'
                }`}
              >
                {/* Artwork */}
                <div className="relative h-48 w-full overflow-hidden bg-black/40">
                  <img
                    src={game.image}
                    alt={game.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  
                  {/* Status Badge */}
                  <div className="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-[10px] font-mono font-bold text-white flex items-center gap-1.5 shadow-md">
                    <span className={`w-2 h-2 rounded-full ${game.status === 'playable' ? 'bg-[#22C55E] animate-pulse' : 'bg-[#F59E0B]'}`} />
                    <span>{game.players}</span>
                  </div>

                  <div className="absolute bottom-3 left-4 right-4">
                    <h3 className="text-xl font-game uppercase tracking-wide text-white drop-shadow-md">
                      {game.title}
                    </h3>
                    <p className="text-xs text-white/80 line-clamp-1">{game.subtitle}</p>
                  </div>
                </div>

                {/* Content & Play Button */}
                <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                  <button
                    onClick={handleLaunch}
                    className="w-full py-3 rounded-full font-game font-black text-xs uppercase tracking-wider bg-black hover:bg-neutral-800 text-white dark:bg-white dark:text-black dark:hover:bg-gray-200 transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    <span>{game.status === 'playable' ? 'PLAY WITH NFTS' : 'COMING SOON'}</span>
                  </button>

                  <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    {game.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </motion.section>

        {/* ========================================================================= */}
        {/* 7. SUPPORTED NFT COMMUNITIES (Infinite Animated Marquee Ticker)            */}
        {/* ========================================================================= */}
        <motion.section 
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-50px' }}
          variants={sectionVariants}
          className="w-full max-w-7xl mx-auto px-6 py-12"
        >
          <div className={`p-6 md:p-8 rounded-3xl border overflow-hidden space-y-5 ${
            isLush 
              ? 'bg-white border-[#86EFAC] shadow-md' 
              : 'bg-[#0E1626] border-[#1E293B] shadow-lg'
          }`}>
            <div className="text-center">
              <span className={`text-xs font-game uppercase tracking-widest font-bold ${
                isLush ? 'text-[#15803D]' : 'text-[#22C55E]'
              }`}>
                SUPPORTED NFT COMMUNITIES & ECOSYSTEM
              </span>
            </div>

            {/* Seamless Infinite Marquee Ticker */}
            <div className="relative w-full overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_10%,black_90%,transparent)]">
              <div className="animate-marquee flex items-center gap-4 py-2">
                {[...NFT_COMMUNITIES, ...NFT_COMMUNITIES, ...NFT_COMMUNITIES].map((p, idx) => {
                  const IconComp = p.icon;
                  return (
                    <div 
                      key={`${p.name}-${idx}`} 
                      className={`px-5 py-3 rounded-2xl border flex items-center gap-3 text-xs font-bold transition-transform flex-shrink-0 shadow-sm ${
                        isLush 
                          ? 'bg-[#F0FDF4] border-[#86EFAC] text-[#0F172A]' 
                          : 'bg-[#080C14] border-[#1E293B] text-white'
                      }`}
                    >
                      <div className={`w-7 h-7 rounded-xl flex items-center justify-center ${
                        isLush ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#131F38] text-[#38BDF8]'
                      }`}>
                        <IconComp className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-game uppercase text-sm tracking-wide">{p.name}</div>
                        <div className={`text-[10px] font-mono ${isLush ? 'text-[#166534]' : 'text-gray-400'}`}>{p.label}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </motion.section>

        {/* ========================================================================= */}
        {/* 8. GRAND BOTTOM CALL TO ACTION                                            */}
        {/* ========================================================================= */}
        <motion.section 
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: '-50px' }}
          variants={sectionVariants}
          className="w-full max-w-5xl mx-auto px-6 py-16"
        >
          <div className={`p-10 md:p-14 rounded-3xl border text-center space-y-6 shadow-xl relative overflow-hidden ${
            isLush 
              ? 'bg-gradient-to-br from-white via-[#F0FDF4] to-[#DCFCE7] border-[#86EFAC]' 
              : 'bg-gradient-to-br from-[#0E1626] via-[#0B132B] to-[#080C14] border-[#1E293B]'
          }`}>
            <h2 className={`text-3xl md:text-5xl font-black font-game uppercase tracking-tight ${
              isLush ? 'text-[#0F172A]' : 'text-white'
            }`}>
              READY TO EMPOWER YOUR NFT COMMUNITY?
            </h2>
            <p className="text-base md:text-xl font-game uppercase text-[#22C55E] font-black">
              Play. Compete. Earn. Build together.
            </p>
            <p className={`text-sm md:text-base max-w-xl mx-auto leading-relaxed ${
              isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
            }`}>
              Connect your wallet, equip your verified NFT collection pieces, and compete in automated smart contract tournament cups on Base.
            </p>
            <div className="pt-2">
              <button
                onClick={handleLaunch}
                className="game-pill-btn game-pill-green px-10 py-4 text-sm font-black inline-flex items-center gap-2.5 shadow-2xl hover:scale-105 transition-transform"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>LAUNCH NEXPLAY ARCADE</span>
              </button>
            </div>
          </div>
        </motion.section>

      </main>

      {/* ========================================================================= */}
      {/* 9. COMPREHENSIVE ECOSYSTEM FOOTER                                         */}
      {/* ========================================================================= */}
      <footer className={`w-full border-t py-14 px-6 mt-8 ${
        isLush 
          ? 'bg-white border-[#86EFAC] text-[#0F172A]' 
          : 'bg-[#060A14] border-[#1E293B] text-white'
      }`}>
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-10">
          
          {/* Brand Info */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 overflow-hidden flex-shrink-0">
                <img src="/NEXPLAY_logo.jpg" alt="NexPlay" className="w-full h-full object-cover rounded-[14px]" />
              </div>
              <span className="text-xl font-game tracking-wider uppercase font-black">NEXPLAY</span>
            </div>
            <p className={`text-xs leading-relaxed ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
              The gaming infrastructure for NFT communities on Base L2. Verified 3D board pieces, smart contract escrow tournament cups, and cross-platform matchmaking.
            </p>
            <div className="text-xs font-mono text-[#22C55E] font-bold">
              Built on Base with 💙
            </div>
          </div>

          {/* Column 1: Ecosystem */}
          <div className="space-y-3">
            <h4 className="text-xs font-game uppercase tracking-widest text-[#22C55E]">
              ECOSYSTEM
            </h4>
            <ul className={`space-y-2 text-xs font-medium ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
              <li><button onClick={handleLaunch} className="hover:text-[#22C55E] transition-colors">Launch Arcade App</button></li>
              <li><Link href="/tournaments" className="hover:text-[#22C55E] transition-colors">NFT-Gated Cups</Link></li>
              <li><Link href="/leaderboard" className="hover:text-[#22C55E] transition-colors">Community Leaderboard</Link></li>
              <li><Link href="/profile" className="hover:text-[#22C55E] transition-colors">Equip NFT Skins</Link></li>
            </ul>
          </div>

          {/* Column 2: Resources & Docs */}
          <div className="space-y-3">
            <h4 className="text-xs font-game uppercase tracking-widest text-[#38BDF8]">
              FOR PROJECTS
            </h4>
            <ul className={`space-y-2 text-xs font-medium ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
              <li><Link href="/docs" className="hover:text-[#22C55E] transition-colors">Integrate Your Collection</Link></li>
              <li><Link href="/docs" className="hover:text-[#22C55E] transition-colors">Create NFT Gated Cup</Link></li>
              <li><Link href="/docs" className="hover:text-[#22C55E] transition-colors">Smart Escrow Contracts</Link></li>
            </ul>
          </div>

          {/* Column 3: Community */}
          <div className="space-y-3">
            <h4 className="text-xs font-game uppercase tracking-widest text-[#F59E0B]">
              COMMUNITY
            </h4>
            <ul className={`space-y-2 text-xs font-medium ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
              <li><a href="https://warpcast.com/~/channel/nexplay" target="_blank" rel="noreferrer" className="hover:text-[#22C55E] transition-colors">Farcaster Channel</a></li>
              <li><a href="https://twitter.com/nexplaygame" target="_blank" rel="noreferrer" className="hover:text-[#22C55E] transition-colors">Twitter (X)</a></li>
              <li><a href="https://discord.gg/nexplay" target="_blank" rel="noreferrer" className="hover:text-[#22C55E] transition-colors">Discord Server</a></li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default DesktopHeroLanding;
