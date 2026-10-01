import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePrivy } from '@privy-io/react-auth';
import { useAccount } from 'wagmi';
import toast from 'react-hot-toast';
import { setCustomOnboardingUsername } from '@/utils/user';
import { api } from '@/lib/api';
import { NETWORK_CHAIN_ID } from '@/lib/env';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';

export interface OnboardingFlowProps {
  onComplete: () => void;
}

export interface NFTAvatarOption {
  id: string;
  name: string;
  collection: string;
  chain: string;
  rarity: string;
  image: string;
  fallbackImage: string;
  badge: string;
  specialty: string;
  borderGlow: string;
  color: string;
}

// Top-tier real on-chain verified NFT collections
const DEFAULT_NFT_AVATARS: NFTAvatarOption[] = [
  {
    id: 'starlight-299',
    name: 'Starlight #299',
    collection: 'Starlight by Nygilia',
    chain: 'Ethereum',
    rarity: 'Art Blocks Studio',
    image: '/images/nfts/starlight.png',
    fallbackImage: '/images/nfts/starlight.png',
    badge: 'STARLIGHT • 1520 Elo',
    specialty: 'Celestial Board Aura & Tactical Precision',
    borderGlow: 'border-cyan-400 shadow-[0_0_25px_rgba(0,229,255,0.6)]',
    color: 'from-cyan-500/30 via-blue-500/10 to-transparent'
  },
  {
    id: 'argonaut-0001',
    name: 'Argonaut #0001',
    collection: 'Argonauts',
    chain: 'Ethereum',
    rarity: 'On-Chain Vector',
    image: '/images/nfts/argonaut.svg',
    fallbackImage: '/images/nfts/argonaut.svg',
    badge: 'ARGONAUT • 1500 Elo',
    specialty: 'High-speed Checkers King Rusher & Strategist',
    borderGlow: 'border-emerald-400 shadow-[0_0_25px_rgba(34,197,94,0.6)]',
    color: 'from-emerald-500/30 via-teal-500/10 to-transparent'
  },
  {
    id: 'blokyz-3344',
    name: 'Blokyz #3344',
    collection: 'Blokyz',
    chain: 'Ethereum',
    rarity: 'The Citizens',
    image: '/images/nfts/blokyz.png',
    fallbackImage: '/images/nfts/blokyz.png',
    badge: 'BLOKYZ • 1490 Elo',
    specialty: 'Ludo Momentum & Multi-Yard Fast Track',
    borderGlow: 'border-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.6)]',
    color: 'from-amber-500/30 via-yellow-500/10 to-transparent'
  },
  {
    id: 'pudgy-8887',
    name: 'Pudgy Penguin #8887',
    collection: 'Pudgy Penguins',
    chain: 'Ethereum',
    rarity: 'On-Chain Verified',
    image: '/images/nfts/pudgy_penguin.png',
    fallbackImage: '/images/nfts/pudgy_penguin.png',
    badge: 'LEGENDARY • 1500 Elo',
    specialty: 'Ludo Momentum & Fast Track Rusher',
    borderGlow: 'border-cyan-400 shadow-[0_0_25px_rgba(0,229,255,0.6)]',
    color: 'from-cyan-500/30 via-blue-500/10 to-transparent'
  },
  {
    id: 'punk-9998',
    name: 'CryptoPunk #9998',
    collection: 'CryptoPunks',
    chain: 'Ethereum',
    rarity: 'On-Chain Verified',
    image: '/images/nfts/cryptopunk.png',
    fallbackImage: '/images/nfts/cryptopunk.png',
    badge: 'OG PUNKER • 1480 Elo',
    specialty: 'Tactical Chess Defense & Checkmate Master',
    borderGlow: 'border-purple-400 shadow-[0_0_25px_rgba(168,85,247,0.6)]',
    color: 'from-purple-500/30 via-pink-500/10 to-transparent'
  },
  {
    id: 'mfer-10020',
    name: 'mfer #10020',
    collection: 'mfers',
    chain: 'Ethereum',
    rarity: 'On-Chain Verified',
    image: '/images/nfts/mfer.png',
    fallbackImage: '/images/nfts/mfer.png',
    badge: 'DEGEN • 1400 Elo',
    specialty: 'Checkers King Crowner & Multi-jump Sweeper',
    borderGlow: 'border-purple-400 shadow-[0_0_25px_rgba(168,85,247,0.6)]',
    color: 'from-purple-500/30 via-pink-500/10 to-transparent'
  },
  {
    id: 'fellas-404',
    name: 'Based Fella #404',
    collection: 'Based Fellas',
    chain: 'Base',
    rarity: 'Base Verified',
    image: '/images/nfts/based_fella.png',
    fallbackImage: '/images/nfts/based_fella.png',
    badge: 'BASE OG • 1450 Elo',
    specialty: 'Tournament Leader & Master Strategist',
    borderGlow: 'border-emerald-400 shadow-[0_0_25px_rgba(34,197,94,0.6)]',
    color: 'from-emerald-500/30 via-teal-500/10 to-transparent'
  },
  {
    id: 'lilpudgy-1024',
    name: 'Lil Pudgy #1024',
    collection: 'Lil Pudgys',
    chain: 'Ethereum',
    rarity: 'On-Chain Verified',
    image: '/images/nfts/lil_pudgy.png',
    fallbackImage: '/images/nfts/lil_pudgy.png',
    badge: 'LIL HYPE • 1420 Elo',
    specialty: 'Fast Pace Chess Gambiteer & Tactician',
    borderGlow: 'border-blue-400 shadow-[0_0_25px_rgba(59,130,246,0.6)]',
    color: 'from-blue-500/30 via-indigo-500/10 to-transparent'
  }
];

// Unified professional NFT gaming pillars (Desktop)
const NFT_PILLARS = [
  {
    id: 'customization',
    title: 'In-Game NFT Customization',
    desc: 'Equip verified OpenSea NFT collections as 3D champions, tokens & custom board skins.',
    badge: 'GAMEPLAY UTILITY'
  },
  {
    id: 'gated_tournaments',
    title: 'NFT-Gated Tournaments',
    desc: 'Compete in holder-exclusive brackets with automated on-chain Base escrow prize pools.',
    badge: 'COMMUNITY CUPS'
  },
  {
    id: 'community_warfare',
    title: 'Community Warfare & Elo',
    desc: 'Represent your NFT collection in live multiplayer Chess, Checkers & Ludo matches.',
    badge: 'GLOBAL RANKINGS'
  }
];

export default function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const { isLush } = useTheme();
  const [step, setStep] = useState<number>(1);
  const [splashProgress, setSplashProgress] = useState<number>(10);
  const [statusMessageIndex, setStatusMessageIndex] = useState<number>(0);
  
  const [selectedAvatar, setSelectedAvatar] = useState<NFTAvatarOption>(DEFAULT_NFT_AVATARS[0]);
  const [username, setUsername] = useState<string>('');
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const { login, authenticated, user, ready } = usePrivy();
  const { address } = useAccount();

  // Debounced real-time username availability check
  useEffect(() => {
    const clean = username.trim().replace(/[@\s]/g, '');
    if (!clean) {
      setUsernameStatus('idle');
      return;
    }
    if (clean.length < 3) {
      setUsernameStatus('invalid');
      return;
    }

    setUsernameStatus('checking');
    const timer = setTimeout(async () => {
      try {
        const res = await api.users.checkUsername(clean);
        if (res && res.available) {
          setUsernameStatus('available');
        } else {
          setUsernameStatus('taken');
        }
      } catch (e) {
        setUsernameStatus('available');
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [username]);

  const statusMessages = [
    'SETTING UP THE BOARD...',
    'SHUFFLING PIECES & DICE...',
    'PREPARING YOUR MATCH...',
    'READY TO PLAY!'
  ];

  // 1. Step 1: Sleek Minimalist Game Intro
  useEffect(() => {
    if (step === 1) {
      try { playSound('yardLaunch'); } catch (e) {}

      const msgInterval = setInterval(() => {
        setStatusMessageIndex((prev) => {
          const next = (prev + 1) % statusMessages.length;
          try { playSound('move'); } catch (e) {}
          return next;
        });
      }, 450);

      const progressInterval = setInterval(() => {
        setSplashProgress((prev) => {
          if (prev >= 100) {
            clearInterval(progressInterval);
            clearInterval(msgInterval);
            try { playSound('coin'); } catch (e) {}
            setTimeout(() => setStep(2), 300);
            return 100;
          }
          return Math.min(100, prev + 2.5);
        });
      }, 40);

      return () => {
        clearInterval(msgInterval);
        clearInterval(progressInterval);
      };
    }
  }, [step]);

  // 2. Auto-Login & Existing Account Direct Bypass
  useEffect(() => {
    if (authenticated && user && ready) {
      const walletAddr = user.wallet?.address || address;

      if (walletAddr) {
        api.auth.verifyWallet(walletAddr)
          .then((data) => {
            const hasEstablishedStats = data.user && (
              data.user.level > 1 ||
              data.user.xp > 0 ||
              data.user.profile?.wins > 0 ||
              data.user.profile?.losses > 0
            );
            const isExisting = !data.user?.isNewUser || hasEstablishedStats || (data.user?.username && !data.user.username.startsWith('player_'));
            const hasCompleted = localStorage.getItem('bsf_onboarding_completed') === 'true';

            if (data.user) {
              if (data.user.username) setCustomOnboardingUsername(data.user.username);
              if (data.user.avatarUrl) {
                try { localStorage.setItem('bsf_user_avatar', data.user.avatarUrl); } catch (e) {}
              }
              try { localStorage.setItem('bsf_user_profile', JSON.stringify(data.user)); } catch (e) {}
            }

            if (isExisting || hasCompleted) {
              localStorage.setItem('bsf_onboarding_completed', 'true');
              sessionStorage.setItem('bsf_onboarding_done', 'true');
              const welcomeName = data.user?.username || 'Player';
              toast.success(`Welcome back, @${welcomeName}!`, { icon: '🎮' });
              onComplete();
            } else {
              setUsername(data.user?.username || `player_${walletAddr.slice(2, 7)}`);
              if (step <= 2) setStep(3);
            }
          })
          .catch(() => {
            if (step <= 2) setStep(3);
          });
      } else {
        if (step <= 2) setStep(3);
      }
    }
  }, [authenticated, user, ready, address, step, onComplete]);

  const handleAuthAction = () => {
    playSound('button');
    if (!authenticated) {
      try {
        login();
      } catch (e) {
        setStep(3);
      }
    } else {
      setStep(3);
    }
  };

  const handleSelectAvatar = (avatar: NFTAvatarOption) => {
    playSound('button');
    setSelectedAvatar(avatar);
  };

  const handleFinish = async () => {
    setIsSubmitting(true);
    playSound('button');
    const cleanUsername = username.trim() || `player_${Math.floor(1000 + Math.random() * 9000)}`;
    const chosenAvatarUrl = selectedAvatar.image || selectedAvatar.fallbackImage;

    if (typeof window !== 'undefined') {
      localStorage.setItem('bsf_onboarding_completed', 'true');
      sessionStorage.setItem('bsf_onboarding_done', 'true');
      localStorage.setItem('bsf_selected_champion', JSON.stringify(selectedAvatar));
      setCustomOnboardingUsername(cleanUsername);
    }

    const walletAddr = user?.wallet?.address || address;
    if (walletAddr) {
      try {
        await api.auth.verifyWallet(walletAddr, NETWORK_CHAIN_ID, cleanUsername, chosenAvatarUrl);
      } catch (err) {
        console.warn('Could not sync profile to backend:', err);
      }
    }

    toast.success(`Profile Created! Welcome, @${cleanUsername}`, { icon: '🚀' });
    setIsSubmitting(false);
    onComplete();
  };

  return (
    <div className={`fixed inset-0 w-full h-[100dvh] flex flex-col justify-between select-none font-sans overflow-hidden z-50 ${
      isLush 
        ? 'bg-[#06120B] text-white' 
        : 'bg-[#050811] text-white'
    }`}>
      
      {/* Full-Screen Cyber-Grid Backdrop with Radial Gaming Spotlights */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div 
          className="absolute inset-0 opacity-[0.06]" 
          style={{
            backgroundImage: `linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)`,
            backgroundSize: '40px 40px'
          }} 
        />
        <div className="absolute -top-32 left-1/4 w-[600px] h-[600px] bg-emerald-500/15 rounded-full blur-[160px]" />
        <div className="absolute -bottom-32 right-1/4 w-[600px] h-[600px] bg-cyan-500/15 rounded-full blur-[160px]" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-emerald-500/5 rounded-full blur-[200px]" />
      </div>

      {/* Global Edge-to-Edge HUD Top Bar */}
      <header className="w-full px-5 sm:px-8 md:px-12 py-3 border-b border-white/10 flex items-center justify-between flex-shrink-0 z-20 backdrop-blur-md bg-black/30">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
          <span className="font-mono font-bold tracking-widest text-emerald-400 uppercase text-xs sm:text-sm">
            NEXPLAY ARENA // BASE MAINNET
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-[10px] sm:text-xs text-[#94A3B8] uppercase tracking-wider">
            {step === 1 ? 'INITIALIZING' : step === 2 ? 'LOBBY GATE' : step === 3 ? 'CHAMPION SELECT' : 'BATTLE LICENSE'}
          </span>
        </div>
      </header>

      {/* Main Viewport Stage */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 md:px-12 flex flex-col justify-center relative z-10 my-auto py-2 overflow-hidden">
        <AnimatePresence mode="wait">
          
          {/* ======================================================== */}
          {/* 01. SLEEK MINIMALIST GAME OPENING SCREEN                 */}
          {/* ======================================================== */}
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 flex flex-col h-full justify-between items-center text-center my-auto py-8 cursor-pointer"
              onClick={() => {
                playSound('button');
                setStep(2);
              }}
            >
              <div className="my-auto w-full flex flex-col items-center justify-center max-w-sm md:max-w-2xl px-4">
                {/* Title with dynamic slant and Emerald gradient */}
                <motion.div
                  initial={{ scale: 0.88, opacity: 0, y: 10 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  transition={{ type: 'spring', damping: 18, stiffness: 260 }}
                  className="mb-8"
                >
                  <h1 
                    className="text-6xl sm:text-7xl md:text-8xl lg:text-9xl font-black tracking-wider uppercase font-game italic drop-shadow-[0_4px_35px_rgba(34,197,94,0.65)] text-transparent bg-clip-text bg-gradient-to-r from-[#4ADE80] via-[#22C55E] to-[#16A34A]"
                    style={{ transform: 'rotate(-2.5deg)' }}
                  >
                    NEXPLAY
                  </h1>
                </motion.div>

                {/* Minimalist Progress Line */}
                <div className="w-56 sm:w-72 md:w-[420px] h-[5px] bg-[#1E293B] rounded-full overflow-hidden mb-5 relative shadow-inner">
                  <motion.div
                    className="h-full bg-gradient-to-r from-[#4ADE80] to-[#22C55E] rounded-full shadow-[0_0_18px_rgba(74,222,128,0.95)]"
                    style={{ width: `${splashProgress}%` }}
                  />
                </div>

                {/* Dynamic Game-First Status Line */}
                <div className="h-6 flex items-center justify-center">
                  <p className="text-xs sm:text-sm font-bold font-mono tracking-widest text-[#94A3B8] uppercase">
                    {statusMessages[statusMessageIndex]}
                  </p>
                </div>
              </div>

              <div className="text-xs font-mono text-[#64748B] uppercase tracking-wider">
                Click anywhere to enter arena
              </div>
            </motion.div>
          )}

          {/* ======================================================== */}
          {/* 02. WELCOME / GAME LOBBY HUB (MOBILE & DESKTOP TAILORED) */}
          {/* ======================================================== */}
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 flex flex-col h-full justify-between md:justify-center py-2 my-auto"
            >
              {/* -------------------------------------------------- */}
              {/* MOBILE LAYOUT (< md): Compact, Authentic Game Hero */}
              {/* -------------------------------------------------- */}
              <div className="flex md:hidden flex-col h-full justify-between py-2 text-center">
                <div className="my-auto space-y-4 pt-2">
                  {/* 3D Animated Hero Logo */}
                  <motion.div
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', damping: 16 }}
                    className="relative w-36 h-36 mx-auto flex items-center justify-center"
                  >
                    <div className={`absolute -inset-2 rounded-3xl blur-2xl animate-pulse ${
                      isLush ? 'bg-gradient-to-tr from-[#22C55E]/40 via-[#10B981]/30 to-[#38BDF8]/40' : 'bg-gradient-to-tr from-[#2F69FF]/40 via-[#00E5FF]/30 to-[#8B5CF6]/40'
                    }`} />
                    <div className="relative w-full h-full rounded-3xl p-1 bg-gradient-to-tr from-[#22C55E] via-[#FACC15] to-[#38BDF8] shadow-[0_0_35px_rgba(34,197,94,0.5)]">
                      <div className="w-full h-full rounded-[22px] bg-[#0A0F1D] flex items-center justify-center p-2 border border-white/20">
                        <img
                          src="/NEXPLAY_logo.jpg"
                          alt="NexPlay Logo"
                          className="w-full h-full object-contain rounded-xl"
                        />
                      </div>
                    </div>
                  </motion.div>

                  {/* Title & Slogan */}
                  <div className="space-y-1 px-4">
                    <h1 className="text-3xl font-black uppercase tracking-tight font-display italic text-white">
                      NEXPLAY ARENA
                    </h1>
                    <p className="text-sm font-bold text-emerald-400">
                      The gaming layer for NFT communities.
                    </p>
                    <p className="text-xs font-semibold text-[#94A3B8]">
                      Play. Compete. Earn. Build together.
                    </p>
                  </div>
                </div>

                {/* Mobile Auth Actions Hub */}
                <div className="space-y-3 pb-3 px-2 w-full max-w-sm mx-auto">
                  <button
                    onClick={handleAuthAction}
                    className={`w-full py-3.5 px-5 rounded-2xl font-black text-base transition-all active:scale-[0.96] flex items-center justify-center gap-3 border shadow-xl ${
                      isLush
                        ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-110 text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                        : 'bg-gradient-to-r from-[#22C55E] to-[#00E5FF] text-white shadow-[0_0_30px_rgba(34,197,94,0.8)] border-[#00E5FF]/50'
                    }`}
                  >
                    <img 
                      src={isLush ? "/assets/cartoon_ui/green/star.png" : "/assets/cartoon_ui/blue/star.png"} 
                      alt="Sign up" 
                      className="w-7 h-7 object-contain drop-shadow-md" 
                    />
                    Sign up with Wallet / Socials
                  </button>

                  <button
                    onClick={handleAuthAction}
                    className="w-full py-3 px-4 rounded-xl font-bold text-sm bg-white/5 hover:bg-white/10 border border-white/15 text-white transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
                  >
                    <span>Login</span>
                    <span className="text-emerald-400">➔</span>
                  </button>

                  <div className="pt-1">
                    <button
                      onClick={() => {
                        playSound('button');
                        setStep(3);
                      }}
                      className="text-xs font-semibold text-[#94A3B8] hover:text-emerald-400 transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>Continue without wallet?</span>
                      <strong className="text-emerald-400 underline underline-offset-2">Login as guest</strong>
                    </button>
                  </div>
                </div>
              </div>

              {/* -------------------------------------------------- */}
              {/* DESKTOP LAYOUT (>= md): Widescreen 2-Column Hub    */}
              {/* -------------------------------------------------- */}
              <div className="hidden md:grid grid-cols-12 gap-8 lg:gap-12 items-center w-full my-auto">
                {/* Left 7 Columns: Game Brand & Real NFT Utility Showcase */}
                <div className="col-span-7 flex flex-col space-y-4">
                  {/* Brand Header with Clean Hierarchy */}
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-14 md:w-16 md:h-16 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-[0_0_30px_rgba(34,197,94,0.4)] flex-shrink-0">
                      <div className="w-full h-full rounded-[14px] bg-[#0A0F1D] flex items-center justify-center p-2">
                        <img 
                          src="/NEXPLAY_logo.jpg" 
                          alt="NexPlay" 
                          className="w-full h-full object-contain rounded-lg"
                        />
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <h1 className="text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-tight font-display italic text-transparent bg-clip-text bg-gradient-to-r from-white via-[#E2E8F0] to-[#94A3B8]">
                        NEXPLAY ARENA
                      </h1>
                      <p className="text-sm md:text-base font-bold text-emerald-400 tracking-wide">
                        The gaming layer for NFT communities.
                      </p>
                      <p className="text-xs md:text-sm font-semibold text-[#94A3B8] tracking-wide">
                        Play. Compete. Earn. Build together.
                      </p>
                    </div>
                  </div>

                  {/* 3 Unified Dark-Glass NFT Utility Cards */}
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    {NFT_PILLARS.map((pillar) => (
                      <div
                        key={pillar.id}
                        className="rounded-2xl p-4 bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 hover:border-emerald-500/40 transition-all duration-200 backdrop-blur-md flex flex-col justify-between shadow-lg space-y-2 group"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded border border-emerald-500/20">
                            {pillar.badge}
                          </span>
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors">
                            {pillar.title}
                          </h4>
                          <p className="text-[11px] text-[#94A3B8] leading-snug pt-1">
                            {pillar.desc}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right 5 Columns: Clean Auth Action Hub */}
                <div className="col-span-5 flex flex-col justify-center space-y-4 w-full p-6 sm:p-7 rounded-3xl bg-white/[0.04] border border-white/15 backdrop-blur-2xl shadow-[0_0_50px_rgba(0,0,0,0.6)]">
                  <div className="space-y-1 pb-1">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl md:text-2xl font-black text-white uppercase tracking-tight">
                        Get Started
                      </h3>
                      <span className="px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 text-xs font-mono font-bold">
                        1-CLICK
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#94A3B8]">
                      Sign up with your Web3 wallet or social accounts.
                    </p>
                  </div>

                  {/* Primary CTA: Sign up with Wallet / Socials */}
                  <button
                    onClick={handleAuthAction}
                    className={`w-full py-4 px-6 rounded-2xl font-black text-base sm:text-lg transition-all active:scale-[0.97] flex items-center justify-center gap-3 border shadow-2xl relative overflow-hidden group ${
                      isLush
                        ? 'bg-gradient-to-r from-[#22C55E] via-[#10B981] to-[#059669] hover:brightness-110 text-white shadow-[0_0_35px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                        : 'bg-gradient-to-r from-[#22C55E] via-[#00E5FF] to-[#3B82F6] text-white shadow-[0_0_35px_rgba(34,197,94,0.7)] border-[#00E5FF]/60'
                    }`}
                  >
                    <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700 pointer-events-none" />
                    <img 
                      src={isLush ? "/assets/cartoon_ui/green/star.png" : "/assets/cartoon_ui/blue/star.png"} 
                      alt="Sign up" 
                      className="w-7 h-7 object-contain drop-shadow-md flex-shrink-0" 
                    />
                    <span className="tracking-wide">Sign up with Wallet / Socials</span>
                  </button>

                  {/* Secondary Action: Login */}
                  <button
                    onClick={handleAuthAction}
                    className="w-full py-3.5 px-4 rounded-xl font-bold text-base bg-white/5 hover:bg-white/10 border border-white/15 text-white transition-all flex items-center justify-center gap-2 active:scale-[0.98]"
                  >
                    <span>Login</span>
                    <span className="text-emerald-400">➔</span>
                  </button>

                  {/* Tertiary Action: Login as Guest */}
                  <div className="text-center pt-1.5">
                    <button
                      onClick={() => {
                        playSound('button');
                        setStep(3);
                      }}
                      className="text-xs sm:text-sm font-semibold text-[#94A3B8] hover:text-emerald-400 transition-colors inline-flex items-center gap-1.5"
                    >
                      <span>Continue without wallet?</span>
                      <strong className="text-emerald-400 underline underline-offset-2">Login as guest</strong>
                    </button>
                  </div>

                  <div className="pt-3 border-t border-white/10 text-center">
                    <span className="text-[10px] sm:text-xs uppercase font-mono tracking-wider text-[#64748B]">
                      Powered by Base • Privy • OpenSea • Discord
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* ======================================================== */}
          {/* 03. CHOOSE CHAMPION (CHARACTER SELECT SCREEN)            */}
          {/* ======================================================== */}
          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 flex flex-col h-full justify-between py-1 my-auto"
            >
              {/* Header with Back Button */}
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10 flex-shrink-0">
                <button
                  onClick={() => setStep(2)}
                  className="w-10 h-10 md:w-11 md:h-11 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform drop-shadow-lg"
                >
                  <img 
                    src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} 
                    alt="Back" 
                    className="w-full h-full object-contain" 
                  />
                </button>
                <div className="text-center">
                  <h2 className="text-lg md:text-2xl font-black uppercase tracking-tight text-white font-display">
                    Select Your Champion
                  </h2>
                  <p className="text-[11px] md:text-xs text-[#94A3B8]">
                    Choose your verified OpenSea on-chain avatar
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-400">
                  2 / 3
                </span>
              </div>

              {/* Responsive Character Selection Matrix */}
              <div className="my-auto py-2">
                {/* Selected Champion Summary Card */}
                <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/15 flex items-center gap-3.5 mb-3 backdrop-blur-md">
                  <div className="w-12 h-12 md:w-14 md:h-14 rounded-xl p-1 flex-shrink-0 border border-emerald-400/80 bg-black/50 overflow-hidden shadow-lg">
                    <img 
                      src={selectedAvatar.image} 
                      alt={selectedAvatar.name} 
                      onError={(e: any) => { e.target.src = selectedAvatar.fallbackImage; }}
                      className="w-full h-full object-cover rounded-lg" 
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-bold truncate text-white">{selectedAvatar.name}</span>
                      <span className="text-[9px] font-mono font-bold uppercase text-amber-300 bg-amber-500/20 px-1.5 py-0.5 rounded flex-shrink-0 border border-amber-400/30">
                        {selectedAvatar.badge}
                      </span>
                    </div>
                    <p className="text-[10px] sm:text-xs truncate text-[#94A3B8]">{selectedAvatar.specialty}</p>
                  </div>
                </div>

                {/* 3-Col Mobile / 4-Col Desktop Roster Grid */}
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-[38vh] md:max-h-[44vh] overflow-y-auto pr-1">
                  {DEFAULT_NFT_AVATARS.map((champ) => {
                    const isSelected = selectedAvatar.id === champ.id;
                    return (
                      <div
                        key={champ.id}
                        onClick={() => handleSelectAvatar(champ)}
                        className={`relative rounded-2xl p-2 flex flex-col items-center justify-between text-center cursor-pointer transition-all duration-200 border-2 backdrop-blur-md ${
                          isSelected 
                            ? `${champ.borderGlow} scale-105 z-20 bg-[#0E1726]/95 ring-2 ring-emerald-400` 
                            : 'border-white/10 hover:border-white/30 opacity-75 hover:opacity-100 bg-white/[0.02]'
                        }`}
                      >
                        {isSelected && (
                          <div className="absolute -top-1.5 -right-1.5 z-30 w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-black shadow-lg">
                            ✓
                          </div>
                        )}

                        <div className="w-full h-18 sm:h-22 rounded-xl overflow-hidden p-0.5 bg-black/40 border border-white/10 my-1">
                          <img
                            src={champ.image}
                            alt={champ.name}
                            onError={(e: any) => { e.target.src = champ.fallbackImage; }}
                            className="w-full h-full object-cover rounded-lg"
                          />
                        </div>

                        <div className="w-full space-y-0.5 pt-0.5">
                          <h4 className="text-[11px] font-bold truncate text-white">{champ.name}</h4>
                          <span className="text-[9px] font-mono text-[#94A3B8] block truncate">{champ.collection}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom Continue Action */}
              <div className="pt-2">
                <button
                  onClick={() => {
                    playSound('button');
                    setStep(4);
                  }}
                  className={`w-full py-3.5 md:py-4 px-5 rounded-2xl font-black text-base transition-all active:scale-[0.96] flex items-center justify-center gap-3 border shadow-xl ${
                    isLush
                      ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-110 text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                      : 'bg-gradient-to-r from-[#22C55E] to-[#00E5FF] text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#00E5FF]/50'
                  }`}
                >
                  <img 
                    src={isLush ? "/assets/cartoon_ui/green/play.png" : "/assets/cartoon_ui/blue/play.png"} 
                    alt="Continue" 
                    className="w-7 h-7 md:w-8 md:h-8 object-contain drop-shadow-md" 
                  />
                  <span>Continue</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* ======================================================== */}
          {/* 04. GAMER CARD & BATTLE LICENSE CREATION                 */}
          {/* ======================================================== */}
          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 flex flex-col h-full justify-between py-1 my-auto"
            >
              {/* Header with Back Button */}
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10 flex-shrink-0">
                <button
                  onClick={() => setStep(3)}
                  className="w-10 h-10 md:w-11 md:h-11 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform drop-shadow-lg"
                >
                  <img 
                    src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} 
                    alt="Back" 
                    className="w-full h-full object-contain" 
                  />
                </button>
                <div className="text-center">
                  <h2 className="text-lg md:text-2xl font-black uppercase tracking-tight text-white font-display">
                    Choose Username
                  </h2>
                  <p className="text-[11px] md:text-xs text-[#94A3B8]">
                    Your gamer identity across all Chess, Checkers & Ludo matches
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-400">
                  Final Step
                </span>
              </div>

              <div className="my-auto space-y-4 text-center max-w-sm mx-auto w-full py-2">
                {/* Real NFT Avatar Preview */}
                <div className="relative w-28 h-28 sm:w-32 sm:h-32 mx-auto">
                  <div className={`w-full h-full rounded-2xl p-1.5 flex items-center justify-center overflow-hidden border-2 ${
                    isLush 
                      ? 'bg-[#0B2317] border-[#4ADE80] shadow-[0_0_30px_rgba(74,222,128,0.5)]' 
                      : 'bg-[#0E1424] border-[#2F69FF] shadow-[0_0_30px_rgba(47,105,255,0.6)]'
                  }`}>
                    <img 
                      src={selectedAvatar.image} 
                      alt={selectedAvatar.name}
                      onError={(e: any) => { e.target.src = selectedAvatar.fallbackImage; }}
                      className="w-full h-full object-cover rounded-xl" 
                    />
                  </div>
                  <div className={`absolute -bottom-2 -right-2 px-2.5 py-1 rounded-lg text-white text-[10px] font-black shadow-lg flex items-center gap-1 border ${
                    isLush ? 'bg-[#22C55E] border-[#86EFAC]' : 'bg-[#2F69FF] border-[#00E5FF]/40'
                  }`}>
                    <img 
                      src={isLush ? "/assets/cartoon_ui/green/star.png" : "/assets/cartoon_ui/blue/star.png"} 
                      alt="Star" 
                      className="w-4 h-4 object-contain" 
                    />
                    LVL 1
                  </div>
                </div>

                <div className="space-y-0.5">
                  <h3 className="text-base font-bold text-white">{selectedAvatar.name}</h3>
                  <span className="text-xs font-semibold text-emerald-400">{selectedAvatar.collection}</span>
                </div>

                {/* Username Input */}
                <div className="w-full space-y-1.5">
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-black text-emerald-400">@</span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.replace(/[@\s]/g, ''))}
                      className={`w-full font-black rounded-2xl py-3.5 pl-9 pr-10 outline-none text-base shadow-inner transition-colors border-2 ${
                        usernameStatus === 'taken'
                          ? 'bg-red-950/40 border-red-500 text-red-200 focus:border-red-400'
                          : usernameStatus === 'available'
                          ? 'bg-emerald-950/40 border-emerald-500 text-emerald-100 focus:border-emerald-400'
                          : 'bg-white/[0.04] border-white/15 focus:border-emerald-400 text-white'
                      }`}
                      placeholder="GrandMaster99"
                      autoFocus
                      maxLength={16}
                    />
                    <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                      {usernameStatus === 'checking' && (
                        <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                      )}
                      {usernameStatus === 'available' && (
                        <span className="text-base font-bold text-emerald-400">✓</span>
                      )}
                      {usernameStatus === 'taken' && (
                        <span className="text-base font-bold text-red-400">✕</span>
                      )}
                    </div>
                  </div>

                  {/* Real-time Status Message */}
                  <div className="text-[11px] font-bold">
                    {usernameStatus === 'taken' ? (
                      <span className="text-red-400">⚠️ @{username} is already taken! Choose another.</span>
                    ) : usernameStatus === 'available' ? (
                      <span className="text-emerald-400">✅ @{username} is available!</span>
                    ) : (
                      <span className="text-[#94A3B8]">
                        3–16 characters • Strictly unique handle
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Large Enter Arena CTA */}
              <div className="pt-2">
                <button
                  onClick={handleFinish}
                  disabled={isSubmitting || !username.trim() || usernameStatus === 'taken' || usernameStatus === 'invalid'}
                  className={`w-full py-3.5 md:py-4 px-5 rounded-2xl font-black text-base transition-all active:scale-[0.96] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-3 border shadow-xl ${
                    isLush
                      ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-110 text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                      : 'bg-gradient-to-r from-[#22C55E] to-[#00E5FF] text-white shadow-[0_0_30px_rgba(34,197,94,0.8)] border-[#00E5FF]/50'
                  }`}
                >
                  <img 
                    src={isLush ? "/assets/cartoon_ui/green/play.png" : "/assets/cartoon_ui/blue/play.png"} 
                    alt="Enter Arena" 
                    className="w-7 h-7 md:w-8 md:h-8 object-contain drop-shadow-md" 
                  />
                  <span>{isSubmitting ? 'Entering Arena...' : 'Enter Arena ➔'}</span>
                </button>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Global Edge-to-Edge HUD Footer */}
      <footer className="w-full px-5 sm:px-8 md:px-12 py-2.5 border-t border-white/10 flex items-center justify-between text-[10px] sm:text-xs text-[#64748B] flex-shrink-0 z-20 backdrop-blur-md bg-black/30">
        <div className="flex items-center gap-3 sm:gap-4">
          <span>BASE L2 MAINNET</span>
          <span>•</span>
          <span>CHAIN ID 8453</span>
        </div>
        <div className="flex items-center gap-3 sm:gap-4">
          <span>PROVABLY FAIR</span>
          <span>•</span>
          <span>NEXPLAY ESPORTS © 2026</span>
        </div>
      </footer>

    </div>
  );
}
