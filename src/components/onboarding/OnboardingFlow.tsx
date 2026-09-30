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

// High-impact real NFT gaming use cases
const NFT_USE_CASES = [
  {
    id: 'customization',
    title: 'Gameplay NFT Customization',
    tag: 'IN-GAME UTILITY',
    icon: '🎨',
    color: 'from-emerald-500/20 to-teal-500/5',
    border: 'border-emerald-500/30 hover:border-emerald-400',
    desc: 'Equip verified OpenSea NFTs as 3D champions, tokens & custom board skins.'
  },
  {
    id: 'gated_tournaments',
    title: 'NFT-Gated Tournaments',
    tag: 'EXCLUSIVE CUPS',
    icon: '🏆',
    color: 'from-amber-500/20 to-yellow-500/5',
    border: 'border-amber-500/30 hover:border-amber-400',
    desc: 'Compete in community brackets with automated Base on-chain escrow prize pools.'
  },
  {
    id: 'community_warfare',
    title: 'Community Warfare & Elo',
    tag: 'ON-CHAIN RANKINGS',
    icon: '⚔️',
    color: 'from-cyan-500/20 to-blue-500/5',
    border: 'border-cyan-500/30 hover:border-cyan-400',
    desc: 'Represent your NFT collection in live PvP Chess, Checkers & Ludo matches.'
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
      <header className="w-full px-5 sm:px-8 md:px-12 py-3.5 border-b border-white/10 flex items-center justify-between flex-shrink-0 z-20 backdrop-blur-md bg-black/30">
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

      {/* Main Full-Screen Viewport Stage */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 md:px-12 flex flex-col justify-center relative z-10 my-auto py-3 overflow-hidden">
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
          {/* 02. WELCOME / GAME LOBBY HUB (FULL-SCREEN ESPORTS HUB)   */}
          {/* ======================================================== */}
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 flex flex-col h-full justify-center py-2 my-auto"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 items-center w-full my-auto">
                
                {/* Left 7 Columns: Game Brand & Real NFT Utility Showcase */}
                <div className="md:col-span-7 flex flex-col space-y-4">
                  {/* Brand Header */}
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 md:w-16 md:h-16 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-[0_0_30px_rgba(34,197,94,0.55)] flex-shrink-0">
                      <div className="w-full h-full rounded-[14px] bg-[#0A0F1D] flex items-center justify-center p-2">
                        <img 
                          src="/NEXPLAY_logo.jpg" 
                          alt="NexPlay" 
                          className="w-full h-full object-contain rounded-lg"
                        />
                      </div>
                    </div>
                    <div>
                      <h1 className="text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-tight font-display italic text-transparent bg-clip-text bg-gradient-to-r from-white via-[#E2E8F0] to-[#94A3B8]">
                        NEXPLAY ARENA
                      </h1>
                      <p className="text-sm md:text-base font-bold text-emerald-400 tracking-wide">
                        The gaming layer for NFT communities.
                      </p>
                    </div>
                  </div>

                  <p className="text-sm md:text-base font-semibold text-[#CBD5E1] tracking-wide">
                    Play. Compete. Earn. Build together.
                  </p>

                  {/* 3 Real NFT Utility Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                    {NFT_USE_CASES.map((card) => (
                      <div
                        key={card.id}
                        className={`rounded-2xl p-3.5 border transition-all duration-200 bg-gradient-to-b ${card.color} ${card.border} backdrop-blur-md flex flex-col justify-between shadow-lg`}
                      >
                        <div className="flex items-center justify-between pb-1.5">
                          <span className="text-2xl">{card.icon}</span>
                          <span className="text-[9px] font-black font-mono uppercase bg-white/10 px-2 py-0.5 rounded text-white tracking-wider">
                            {card.tag}
                          </span>
                        </div>
                        <div>
                          <h4 className="text-sm font-black text-white">{card.title}</h4>
                          <p className="text-[11px] text-[#94A3B8] leading-tight pt-1">{card.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Bottom Feature Badges */}
                  <div className="hidden md:flex items-center justify-between text-xs font-mono text-[#94A3B8] pt-2 border-t border-white/10">
                    <span className="flex items-center gap-1.5">🎨 <strong className="text-white">NFT Board Skins</strong></span>
                    <span>•</span>
                    <span className="flex items-center gap-1.5">🏆 <strong className="text-white">Holder Tournaments</strong></span>
                    <span>•</span>
                    <span className="flex items-center gap-1.5">💰 <strong className="text-white">Base Escrow Pools</strong></span>
                  </div>
                </div>

                {/* Right 5 Columns: Clean Auth Action Hub */}
                <div className="md:col-span-5 flex flex-col justify-center space-y-4 w-full p-6 sm:p-7 rounded-3xl bg-white/[0.04] border border-white/15 backdrop-blur-2xl shadow-[0_0_50px_rgba(0,0,0,0.6)]">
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
              className="relative z-10 flex flex-col h-full justify-center py-2 my-auto"
            >
              {/* Header with Back Button */}
              <div className="flex items-center justify-between pb-3 border-b border-white/10 flex-shrink-0">
                <button
                  onClick={() => setStep(2)}
                  className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 transition-all active:scale-95"
                >
                  <span>‹</span> <span>Back</span>
                </button>
                <div className="text-center">
                  <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight text-white font-display">
                    Select Your Champion
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Choose your verified OpenSea on-chain avatar
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-400">
                  2 / 3
                </span>
              </div>

              {/* 2-Column Champion Selection Arena */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center my-auto py-3">
                
                {/* Left 4 Cols: Selected Champion Hero Spotlight */}
                <div className="md:col-span-4 flex flex-col items-center text-center p-5 rounded-3xl bg-white/[0.04] border border-white/15 backdrop-blur-md">
                  <div className="relative w-36 h-36 sm:w-44 sm:h-44 md:w-52 md:h-52 my-1">
                    <div className={`absolute -inset-2 rounded-3xl blur-xl ${
                      isLush ? 'bg-emerald-500/30' : 'bg-cyan-500/30'
                    }`} />
                    <div className={`relative w-full h-full rounded-3xl p-2 border-2 ${selectedAvatar.borderGlow} bg-[#0A0F1D] overflow-hidden`}>
                      <img 
                        src={selectedAvatar.image} 
                        alt={selectedAvatar.name}
                        onError={(e: any) => { e.target.src = selectedAvatar.fallbackImage; }}
                        className="w-full h-full object-cover rounded-2xl" 
                      />
                    </div>
                  </div>

                  <div className="w-full space-y-1 pt-2">
                    <div className="inline-block px-3 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider text-amber-300 bg-amber-500/20 border border-amber-400/30">
                      {selectedAvatar.badge}
                    </div>
                    <h3 className="text-lg md:text-xl font-black text-white truncate">{selectedAvatar.name}</h3>
                    <p className="text-xs text-emerald-400 font-semibold">{selectedAvatar.collection}</p>
                    <p className="text-xs text-[#94A3B8] pt-1 leading-snug">{selectedAvatar.specialty}</p>
                  </div>
                </div>

                {/* Right 8 Cols: 4-Column Roster Grid */}
                <div className="md:col-span-8 flex flex-col justify-between space-y-4">
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 max-h-[42vh] overflow-y-auto pr-1">
                    {DEFAULT_NFT_AVATARS.map((champ) => {
                      const isSelected = selectedAvatar.id === champ.id;
                      return (
                        <div
                          key={champ.id}
                          onClick={() => handleSelectAvatar(champ)}
                          className={`relative rounded-2xl p-2.5 flex flex-col items-center justify-between text-center cursor-pointer transition-all duration-200 border-2 backdrop-blur-md ${
                            isSelected 
                              ? `${champ.borderGlow} scale-105 z-20 bg-[#0E1726]/95 ring-2 ring-emerald-400` 
                              : 'border-white/10 hover:border-white/30 opacity-75 hover:opacity-100 bg-white/[0.02]'
                          }`}
                        >
                          {isSelected && (
                            <div className="absolute -top-1.5 -right-1.5 z-30 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs font-black shadow-lg">
                              ✓
                            </div>
                          )}

                          <div className="w-full h-20 sm:h-24 rounded-xl overflow-hidden p-0.5 bg-black/40 border border-white/10 my-1">
                            <img
                              src={champ.image}
                              alt={champ.name}
                              onError={(e: any) => { e.target.src = champ.fallbackImage; }}
                              className="w-full h-full object-cover rounded-lg"
                            />
                          </div>

                          <div className="w-full space-y-0.5 pt-1">
                            <h4 className="text-xs font-bold truncate text-white">{champ.name}</h4>
                            <span className="text-[10px] font-mono text-[#94A3B8] block truncate">{champ.collection}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    onClick={() => {
                      playSound('button');
                      setStep(4);
                    }}
                    className={`w-full py-4 px-6 rounded-2xl font-black text-base sm:text-lg transition-all active:scale-[0.96] flex items-center justify-center gap-3 border shadow-xl ${
                      isLush
                        ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-110 text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                        : 'bg-gradient-to-r from-[#22C55E] to-[#00E5FF] text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#00E5FF]/50'
                    }`}
                  >
                    <span>LOCK IN CHAMPION & CONTINUE</span>
                    <span className="text-xl">➔</span>
                  </button>
                </div>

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
              className="relative z-10 flex flex-col h-full justify-center py-2 my-auto"
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-white/10 flex-shrink-0">
                <button
                  onClick={() => setStep(3)}
                  className="px-3.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-[#CBD5E1] flex items-center gap-1.5 transition-all active:scale-95"
                >
                  <span>‹</span> <span>Back</span>
                </button>
                <div className="text-center">
                  <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight text-white font-display">
                    Claim Your Gamertag
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Your verified combat handle across Chess, Checkers & Ludo
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-400">
                  3 / 3
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-center w-full my-auto py-3">
                
                {/* Left 5 Cols: Holographic Gamer Card Preview */}
                <div className="md:col-span-5 flex flex-col items-center">
                  <div className="w-full max-w-sm rounded-3xl p-6 bg-gradient-to-b from-white/[0.08] to-white/[0.02] border border-white/20 shadow-2xl backdrop-blur-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-36 h-36 bg-emerald-500/20 rounded-full blur-2xl pointer-events-none" />
                    
                    <div className="flex items-center justify-between pb-4 border-b border-white/10">
                      <div className="flex items-center gap-2">
                        <span className="text-lg">🎮</span>
                        <span className="font-mono font-bold text-xs tracking-widest text-white uppercase">
                          BATTLE PASS // S1
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono text-xs font-bold">
                        VERIFIED
                      </span>
                    </div>

                    <div className="flex items-center gap-4 py-4">
                      <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-emerald-400/80 shadow-lg flex-shrink-0 bg-black/50">
                        <img 
                          src={selectedAvatar.image} 
                          alt={selectedAvatar.name}
                          onError={(e: any) => { e.target.src = selectedAvatar.fallbackImage; }}
                          className="w-full h-full object-cover" 
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-lg font-black text-white truncate">
                          {username ? `@${username}` : '@GrandMaster'}
                        </h3>
                        <p className="text-xs text-emerald-400 font-semibold truncate">{selectedAvatar.name}</p>
                        <p className="text-xs text-[#94A3B8] font-mono pt-1">BASE CHAIN • 1200 ELO</p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono text-[#94A3B8]">
                      <span>CHESS • CHECKERS • LUDO</span>
                      <span className="text-emerald-400">READY</span>
                    </div>
                  </div>
                </div>

                {/* Right 7 Cols: Gamertag Input Terminal & Finish CTA */}
                <div className="md:col-span-7 flex flex-col justify-center space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-[#CBD5E1] block uppercase tracking-wider font-mono">
                      CHOOSE UNIQUE HANDLE
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-black text-emerald-400">
                        @
                      </span>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value.replace(/[@\s]/g, ''))}
                        className={`w-full font-black rounded-2xl py-4 pl-10 pr-12 outline-none text-base shadow-inner transition-colors border-2 ${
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
                      <div className="absolute right-4 top-1/2 -translate-y-1/2">
                        {usernameStatus === 'checking' && (
                          <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                        )}
                        {usernameStatus === 'available' && (
                          <span className="text-lg font-bold text-emerald-400">✓</span>
                        )}
                        {usernameStatus === 'taken' && (
                          <span className="text-lg font-bold text-red-400">✕</span>
                        )}
                      </div>
                    </div>

                    <div className="text-xs font-bold pt-1">
                      {usernameStatus === 'taken' ? (
                        <span className="text-red-400">⚠️ @{username} is already taken! Choose another.</span>
                      ) : usernameStatus === 'available' ? (
                        <span className="text-emerald-400">✅ @{username} is available!</span>
                      ) : (
                        <span className="text-[#94A3B8]">
                          3–16 characters • Strictly unique combat handle
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={handleFinish}
                    disabled={isSubmitting || !username.trim() || usernameStatus === 'taken' || usernameStatus === 'invalid'}
                    className={`w-full py-4 px-6 rounded-2xl font-black text-base sm:text-lg transition-all active:scale-[0.96] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-3 border shadow-2xl ${
                      isLush
                        ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-110 text-white shadow-[0_0_35px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                        : 'bg-gradient-to-r from-[#22C55E] to-[#00E5FF] text-white shadow-[0_0_35px_rgba(34,197,94,0.8)] border-[#00E5FF]/60'
                    }`}
                  >
                    <img 
                      src={isLush ? "/assets/cartoon_ui/green/play.png" : "/assets/cartoon_ui/blue/play.png"} 
                      alt="Enter Arena" 
                      className="w-8 h-8 md:w-9 md:h-9 object-contain drop-shadow-md" 
                    />
                    <span>{isSubmitting ? 'Entering Arena...' : 'ENTER NEXPLAY ARENA ➔'}</span>
                  </button>
                </div>

              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* Global Edge-to-Edge HUD Footer */}
      <footer className="w-full px-5 sm:px-8 md:px-12 py-3 border-t border-white/10 flex items-center justify-between text-xs text-[#64748B] flex-shrink-0 z-20 backdrop-blur-md bg-black/30">
        <div className="flex items-center gap-4">
          <span>BASE L2 MAINNET</span>
          <span>•</span>
          <span>CHAIN ID 8453</span>
        </div>
        <div className="flex items-center gap-4">
          <span>PROVABLY FAIR</span>
          <span>•</span>
          <span>NEXPLAY ESPORTS © 2026</span>
        </div>
      </footer>

    </div>
  );
}
