import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { playSound } from '@/utils/sound';
import { Sparkles, Zap, Shield, Trophy, ChevronRight } from 'lucide-react';

interface GameOpeningSplashProps {
  onComplete: () => void;
}

const CINEMATIC_NFTS = [
  {
    name: 'Lil Pudgy #324',
    collection: 'Lil Pudgys',
    image: '/images/nfts/lil_pudgy.png',
    floor: '0.95 ETH',
    type: 'LUDO HERO',
    color: 'from-[#38BDF8] to-[#0284C7]',
    accent: '#38BDF8',
  },
  {
    name: 'CryptoPunk #7804',
    collection: 'CryptoPunks',
    image: '/images/nfts/cryptopunk.png',
    floor: '58.5 ETH',
    type: 'CHESS MASTER',
    color: 'from-[#A855F7] to-[#7C3AED]',
    accent: '#C084FC',
  },
  {
    name: 'Dino of Wall Street #12',
    collection: 'Dinos of Wallstreet',
    image: '/images/nfts/dinos_of_wallstreet.png',
    floor: '0.45 ETH',
    type: 'CHECKERS TITAN',
    color: 'from-[#F59E0B] to-[#D97706]',
    accent: '#FBBF24',
  },
  {
    name: 'Based Fella King',
    collection: 'Based Fellas',
    image: '/images/nfts/based_fella.png',
    floor: '0.12 ETH',
    type: 'ARCADE CHAMPION',
    color: 'from-[#22C55E] to-[#15803D]',
    accent: '#4ADE80',
  },
  {
    name: 'Pudgy Penguin #5621',
    collection: 'Pudgy Penguins',
    image: '/images/nfts/pudgy_penguin.png',
    floor: '12.4 ETH',
    type: 'GRANDMASTER',
    color: 'from-[#06B6D4] to-[#0891B2]',
    accent: '#22D3EE',
  },
];

export default function GameOpeningSplash({ onComplete }: GameOpeningSplashProps) {
  // Phase 1: 'LOGO' (0 - 1300ms) -> Phase 2: 'NFT_SHOWCASE' (1300ms - completion)
  const [phase, setPhase] = useState<'LOGO' | 'NFT_SHOWCASE'>('LOGO');
  const [activeNftIdx, setActiveNftIdx] = useState(0);
  const [progress, setProgress] = useState(12);
  const [loadingText, setLoadingText] = useState('BOOTING NEXPLAY ENGINE...');

  useEffect(() => {
    try {
      playSound('cardSelect');
    } catch (e) {}

    // Timeline steps
    const step1 = setTimeout(() => {
      setProgress(35);
      setLoadingText('CONNECTING TO BASE L2 PROTOCOL...');
    }, 600);

    const step2 = setTimeout(() => {
      setPhase('NFT_SHOWCASE');
      setProgress(58);
      setLoadingText('SUMMONING NFT ARENA REALMS...');
      try { playSound('tab'); } catch (e) {}
    }, 1300);

    const step3 = setTimeout(() => {
      setProgress(82);
      setLoadingText('SYNCING SMART ESCROWS & SOCKETS...');
      try { playSound('button'); } catch (e) {}
    }, 2100);

    const step4 = setTimeout(() => {
      setProgress(100);
      setLoadingText('ARENA READY • ENTERING NEXPLAY!');
      try { playSound('coin'); } catch (e) {}
    }, 2800);

    const step5 = setTimeout(() => {
      onComplete();
    }, 3300);

    // NFT carousel switcher during showcase phase
    const nftInterval = setInterval(() => {
      setActiveNftIdx((prev) => (prev + 1) % CINEMATIC_NFTS.length);
    }, 700);

    return () => {
      clearTimeout(step1);
      clearTimeout(step2);
      clearTimeout(step3);
      clearTimeout(step4);
      clearTimeout(step5);
      clearInterval(nftInterval);
    };
  }, [onComplete]);

  const activeNft = CINEMATIC_NFTS[activeNftIdx];

  return (
    <motion.div
      initial={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.04, filter: 'blur(12px)' }}
      transition={{ duration: 0.45, ease: 'easeInOut' }}
      className="fixed inset-0 z-[9999] bg-[#040711] text-white flex flex-col items-center justify-between p-6 select-none overflow-hidden font-sans"
    >
      {/* Background Animated Cyber Ambient Lights */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#22C55E]/20 rounded-full blur-[140px] animate-pulse" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-[#00E5FF]/20 rounded-full blur-[140px] animate-pulse" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-[radial-gradient(circle_at_center,rgba(34,197,94,0.12)_0%,transparent_70%)] blur-2xl" />
        {/* Subtle Arcade Scanline Overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%)] bg-[length:100%_4px] pointer-events-none opacity-40" />
      </div>

      {/* Top Header Bar */}
      <motion.header
        initial={{ opacity: 0, y: -15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative z-10 w-full flex items-center justify-between max-w-md pt-2"
      >
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0B1120]/90 border border-[#1E293B] text-[10px] font-game text-[#94A3B8] shadow-lg backdrop-blur-md">
          <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-ping" />
          <span className="tracking-widest uppercase font-bold text-white/90">BASE L2 • ARCADE ENGINE</span>
        </div>

        <button
          onClick={onComplete}
          className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#0F172A]/80 hover:bg-[#1E293B] border border-white/10 text-[10px] font-bold tracking-wider text-[#94A3B8] hover:text-white transition-all shadow-md active:scale-95"
        >
          <span>SKIP</span>
          <ChevronRight className="w-3 h-3" />
        </button>
      </motion.header>

      {/* Main Center Content: Phase 1 (Logo) or Phase 2 (NFT Showcase) */}
      <div className="relative z-10 my-auto flex flex-col items-center text-center w-full max-w-md px-4">
        <AnimatePresence mode="wait">
          {phase === 'LOGO' ? (
            /* ================= PHASE 1: NEXPLAY LOGO BOOT ================= */
            <motion.div
              key="nexplay-logo-phase"
              initial={{ scale: 0.75, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0, y: -20 }}
              transition={{ type: 'spring', damping: 20, stiffness: 300 }}
              className="flex flex-col items-center space-y-6"
            >
              {/* Glowing 3D NexPlay Logo Frame */}
              <div className="relative">
                <div className="absolute -inset-4 bg-gradient-to-r from-[#22C55E] via-[#00E5FF] to-[#3B82F6] rounded-3xl blur-xl opacity-60 animate-pulse" />
                <div className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-3xl p-1 bg-gradient-to-tr from-[#22C55E] via-[#FACC15] to-[#38BDF8] shadow-[0_0_40px_rgba(34,197,94,0.6)]">
                  <div className="w-full h-full rounded-[22px] bg-[#0A0F1D] flex items-center justify-center overflow-hidden border border-white/20 p-2">
                    <img
                      src="/NEXPLAY_logo.jpg"
                      alt="NexPlay Logo"
                      className="w-full h-full object-contain rounded-2xl drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)]"
                      onError={(e) => { (e.target as any).style.display = 'none'; }}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <h1 className="text-3xl sm:text-4xl font-black text-white tracking-widest uppercase font-game drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
                  NEXPLAY
                </h1>
                <p className="text-xs font-bold text-[#4ADE80] font-game tracking-widest uppercase flex items-center justify-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
                  <span>ONCHAIN COMPETITIVE ARCADE</span>
                  <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
                </p>
              </div>
            </motion.div>
          ) : (
            /* ================= PHASE 2: CINEMATIC NFT SHOWCASE ================= */
            <motion.div
              key="nft-showcase-phase"
              initial={{ scale: 0.8, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.85, opacity: 0, y: -20 }}
              transition={{ type: 'spring', damping: 20, stiffness: 280 }}
              className="flex flex-col items-center space-y-5 w-full"
            >
              {/* Floating 3D NFT Hologram Card */}
              <motion.div
                key={activeNft.name}
                initial={{ rotateY: -15, scale: 0.85, opacity: 0 }}
                animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                exit={{ rotateY: 15, scale: 0.85, opacity: 0 }}
                transition={{ duration: 0.4 }}
                className="relative"
              >
                {/* Dynamic Halo Glow */}
                <div
                  className="absolute -inset-3 rounded-3xl blur-xl opacity-70 transition-all duration-500 animate-pulse"
                  style={{ background: activeNft.accent }}
                />

                {/* NFT Showcase Card Body */}
                <div className="relative w-44 h-56 sm:w-48 sm:h-60 rounded-2xl bg-[#0B1120] border-2 border-white/20 p-2 shadow-[0_15px_35px_rgba(0,0,0,0.8)] flex flex-col justify-between overflow-hidden">
                  {/* Top Tag & Rarity */}
                  <div className="flex items-center justify-between z-10">
                    <span className="px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[9px] font-black text-[#FACC15] border border-white/10 font-game">
                      {activeNft.type}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#22C55E]/20 text-[9px] font-bold text-[#4ADE80] border border-[#22C55E]/40 font-game">
                      {activeNft.floor}
                    </span>
                  </div>

                  {/* Character Artwork */}
                  <div className="relative flex-1 my-1 rounded-xl bg-[#060A14] flex items-center justify-center overflow-hidden border border-white/5">
                    <img
                      src={activeNft.image}
                      alt={activeNft.name}
                      className="w-full h-full object-cover rounded-lg transform hover:scale-105 transition-transform duration-500"
                      onError={(e) => { (e.target as any).src = '/NEXPLAY_logo.jpg'; }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                  </div>

                  {/* Bottom NFT Name & Collection */}
                  <div className="text-left px-1 z-10">
                    <p className="text-xs font-black text-white truncate font-game tracking-wide">
                      {activeNft.name}
                    </p>
                    <p className="text-[10px] text-[#94A3B8] font-bold truncate">
                      {activeNft.collection}
                    </p>
                  </div>
                </div>
              </motion.div>

              <div className="space-y-1">
                <p className="text-sm font-black text-white tracking-widest uppercase font-game">
                  EQUIP EXCLUSIVE NFT SKINS
                </p>
                <p className="text-[11px] text-[#38BDF8] font-game tracking-wider uppercase">
                  Wager • Level Up • Dominate Arenas
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ================= BOTTOM: BIG ARCADE SPRITE LOADING BAR ================= */}
      <motion.footer
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
        className="relative z-10 w-full max-w-md space-y-3 pb-4 text-center"
      >
        {/* Loading Step & Percentage */}
        <div className="flex items-center justify-between text-xs font-black text-white px-2 font-game tracking-wider">
          <div className="flex items-center gap-1.5 text-[#38BDF8]">
            <Zap className="w-3.5 h-3.5 text-[#FACC15] animate-bounce" />
            <span className="truncate">{loadingText}</span>
          </div>
          <span className="font-mono text-[#FACC15] text-sm font-black drop-shadow-[0_0_8px_rgba(250,204,21,0.6)]">
            {progress}%
          </span>
        </div>

        {/* 🎮 BIG ARCADE SPRITE POWER GAUGE (Thick 36px bar with pixelated bezel, scanlines, and neon plasma) */}
        <div className="w-full h-8 sm:h-9 bg-[#050A14] rounded-2xl border-2 sm:border-[3px] border-[#1E293B] shadow-[inset_0_2px_10px_rgba(0,0,0,0.9),0_0_20px_rgba(34,197,94,0.35)] p-1 relative overflow-hidden flex items-center">
          {/* Segmented LED Grid Background overlay */}
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[length:12px_100%] pointer-events-none z-10" />

          {/* Glowing Animated Liquid Plasma Fill */}
          <motion.div
            className="h-full bg-gradient-to-r from-[#22C55E] via-[#FACC15] to-[#38BDF8] rounded-xl shadow-[0_0_20px_rgba(34,197,94,0.8)] relative overflow-hidden flex items-center justify-end pr-1.5"
            initial={{ width: '10%' }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
          >
            {/* Animated Light Shimmer Laser Strip */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -skew-x-12 animate-[shimmer_1.5s_infinite]" />

            {/* Glowing Leading Sprite Indicator Pip */}
            <div className="w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_#FFF] animate-ping" />
          </motion.div>
        </div>

        <div className="flex items-center justify-between text-[9px] text-[#64748B] font-game tracking-widest uppercase px-1">
          <span>MULTIPLAYER ESCROW</span>
          <span>•</span>
          <span>100% ONCHAIN</span>
          <span>•</span>
          <span>BASE MAINNET</span>
        </div>
      </motion.footer>
    </motion.div>
  );
}
