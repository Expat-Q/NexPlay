import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Sparkles } from 'lucide-react';
import { usePrivy } from '@privy-io/react-auth';
import { useAccount } from 'wagmi';
import toast from 'react-hot-toast';
import { setCustomOnboardingUsername, getCustomOnboardingUsername } from '@/utils/user';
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

// Rich on-chain NFT gallery for floating animations & video trailer mosaic
const ONCHAIN_NFT_GALLERY = [
  { id: 'punk', name: 'CryptoPunk #9998', collection: 'CryptoPunks', image: 'https://i2c.seadn.io/ethereum/0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb/be00b04e6f387555c215e17757dbc4/69be00b04e6f387555c215e17757dbc4.png', tag: 'OG PUNKER', glow: 'border-amber-400/80 shadow-[0_0_20px_rgba(245,158,11,0.5)]' },
  { id: 'pudgy', name: 'Pudgy #8887', collection: 'Pudgy Penguins', image: 'https://i2c.seadn.io/ethereum/0xbd3531da5cf5857e7cfaa92426877b022e612cf8/4773b8a6f42e4d2b3be6842b9530eed0.png', tag: 'MYTHIC', glow: 'border-cyan-400/80 shadow-[0_0_20px_rgba(0,229,255,0.5)]' },
  { id: 'mfer', name: 'mfer #10020', collection: 'mfers', image: 'https://i2c.seadn.io/ethereum/0x79fcdef22feed20eddacbb2587640e45491b757f/6f05340e90687dea7ccc4f0b70006458.png', tag: 'DEGEN', glow: 'border-purple-400/80 shadow-[0_0_20px_rgba(168,85,247,0.5)]' },
  { id: 'bayc', name: 'Bored Ape #9999', collection: 'BAYC', image: 'https://i2c.seadn.io/base/0x7e72abdf47bd21bf0ed6ea8cb8dad60579f3fb50/38a4a67da722f825e3911cb1f35701/0d38a4a67da722f825e3911cb1f35701.png', tag: 'VIP APE', glow: 'border-emerald-400/80 shadow-[0_0_20px_rgba(34,197,94,0.5)]' },
  { id: 'doodle', name: 'Doodle #9999', collection: 'Doodles', image: 'https://i2c.seadn.io/ethereum/0x8a90cab2b38dba80c64b7734e58ee1db38b8992e/c12f0a3d6b913c7f3bb8a77b9179ae73.png', tag: 'RARE', glow: 'border-pink-400/80 shadow-[0_0_20px_rgba(244,114,182,0.5)]' },
  { id: 'azuki', name: 'Azuki #9999', collection: 'Azuki', image: 'https://i2c.seadn.io/base/0x6c7726dcbee2ba4aa240f880ac28dd3230b6cb76/db5016f520771b5bf8e4adafe7dbdf/8adb5016f520771b5bf8e4adafe7dbdf.png', tag: 'LEGEND', glow: 'border-red-400/80 shadow-[0_0_20px_rgba(239,68,68,0.5)]' },
  { id: 'fella', name: 'Based Fella #404', collection: 'Based Fellas', image: 'https://i2c.seadn.io/base/0x08e3328e67a783709b1109927dc02e1b10a905be/1.png', tag: 'BASE OG', glow: 'border-blue-400/80 shadow-[0_0_20px_rgba(59,130,246,0.5)]' },
  { id: 'kong', name: 'CyberKong #772', collection: 'CyberKongz', image: 'https://i2c.seadn.io/ethereum/0x57a204aa1042f6e66dd7730813f4024114d74f37/1000.png', tag: 'KONGZ', glow: 'border-orange-400/80 shadow-[0_0_20px_rgba(249,115,22,0.5)]' }
];

// Top-tier real on-chain verified NFT collections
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
    name: 'Starlight #299',
    collection: 'Starlight by Nygilia',
    image: '/images/nfts/starlight.png',
    floor: '0.65 ETH',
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

export default function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const { isLush } = useTheme();
  const [step, setStep] = useState<number>(1);
  const [splashPhase, setSplashPhase] = useState<'LOGO' | 'NFT_SHOWCASE'>('LOGO');
  const [activeNftIdx, setActiveNftIdx] = useState<number>(0);
  const [splashProgress, setSplashProgress] = useState<number>(10);
  const [statusMessageIndex, setStatusMessageIndex] = useState<number>(0);
  
  const [nftAvatars, setNftAvatars] = useState<NFTAvatarOption[]>(DEFAULT_NFT_AVATARS);
  const [selectedAvatar, setSelectedAvatar] = useState<NFTAvatarOption>(DEFAULT_NFT_AVATARS[0]);

  const [username, setUsername] = useState<string>('');
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const { login, authenticated, user, ready } = usePrivy();
  const { isConnected, address } = useAccount();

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

  // 1. Fetch live OpenSea NFT avatars from backend
  useEffect(() => {
    api.nft.getOnboardingAvatars()
      .then((data) => {
        if (data.avatars && data.avatars.length > 0) {
          setNftAvatars(data.avatars);
          setSelectedAvatar(data.avatars[0]);
        }
      })
      .catch(() => {});
  }, []);

  // 2. Step 1: Sleek Minimalist Game Intro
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

  // 4. Auto-Login & Existing Account Direct Bypass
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

  const handleGetStarted = () => {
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
    <div className={`min-h-[100dvh] w-full flex items-center justify-center p-3 sm:p-5 md:p-8 select-none font-sans relative ${
      isLush 
        ? 'bg-gradient-to-b from-[#091D13] via-[#0E2C1D] to-[#07160E] text-white' 
        : 'bg-[#060A14] text-white'
    }`}>
      
      {/* Deep Ambient Background Glow */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[380px] md:w-[680px] h-[380px] md:h-[680px] bg-emerald-500/10 rounded-full blur-[140px]" />
      </div>

      {/* Main Responsive Onboarding Card Chassis */}
      <div className={`w-full max-w-md md:max-w-4xl lg:max-w-5xl rounded-3xl p-5 md:p-10 border ${
        isLush ? 'bg-[#091D13]/90 md:bg-[#081810]/95 border-[#22C55E]/30 shadow-[0_0_50px_rgba(34,197,94,0.15)]' : 'bg-[#0B101D]/90 md:bg-[#070B14]/95 border-[#1E293B] shadow-[0_0_50px_rgba(0,0,0,0.8)]'
      } backdrop-blur-2xl relative z-10 flex flex-col justify-between my-auto transition-all duration-300 min-h-[600px] md:min-h-[580px]`}>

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
              className="relative z-10 flex flex-col h-full justify-between items-center text-center my-auto py-4 cursor-pointer"
              onClick={() => {
                playSound('button');
                setStep(2);
              }}
            >
              {/* Top Bar with Skip Button */}
              <div className="w-full flex items-center justify-end pt-1 px-1">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    playSound('button');
                    setStep(2);
                  }}
                  className="flex items-center gap-1 px-3 py-1 rounded-full bg-[#0F172A]/80 hover:bg-[#1E293B] border border-white/10 text-[10px] font-bold tracking-wider text-[#94A3B8] hover:text-white transition-all shadow-md active:scale-95"
                >
                  <span>SKIP</span>
                  <span className="text-xs">›</span>
                </button>
              </div>

              {/* Central Stage: Minimalist Tilted Title & Progress Bar */}
              <div className="my-auto w-full flex flex-col items-center justify-center max-w-sm md:max-w-md px-4">
                {/* Title with dynamic slant and Emerald gradient */}
                <motion.div
                  initial={{ scale: 0.88, opacity: 0, y: 10 }}
                  animate={{ scale: 1, opacity: 1, y: 0 }}
                  transition={{ type: 'spring', damping: 18, stiffness: 260 }}
                  className="mb-6"
                >
                  <h1 
                    className="text-4xl sm:text-5xl md:text-6xl font-black tracking-wider uppercase font-game italic drop-shadow-[0_4px_24px_rgba(34,197,94,0.5)] text-transparent bg-clip-text bg-gradient-to-r from-[#4ADE80] via-[#22C55E] to-[#16A34A]"
                    style={{ transform: 'rotate(-2.5deg)' }}
                  >
                    NEXPLAY
                  </h1>
                </motion.div>

                {/* Minimalist Progress Line */}
                <div className="w-48 sm:w-64 md:w-80 h-[4px] bg-[#1E293B] rounded-full overflow-hidden mb-4 relative shadow-inner">
                  <motion.div
                    className="h-full bg-gradient-to-r from-[#4ADE80] to-[#22C55E] rounded-full shadow-[0_0_12px_rgba(74,222,128,0.9)]"
                    style={{ width: `${splashProgress}%` }}
                  />
                </div>

                {/* Dynamic Game-First Status Line */}
                <div className="h-6 flex items-center justify-center">
                  <p className="text-xs md:text-sm font-bold font-mono tracking-widest text-[#94A3B8] uppercase">
                    {statusMessages[statusMessageIndex]}
                  </p>
                </div>
              </div>

              {/* Bottom Spacer */}
              <div className="h-6" />
            </motion.div>
          )}

          {/* ======================================================== */}
          {/* 02. CONNECT WALLET (DESKTOP 2-COLUMN WIDESCREEN HUB)     */}
          {/* ======================================================== */}
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 flex flex-col h-full justify-between"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-center w-full my-auto py-2">
                
                {/* Left Column: 3D Logo & Value Props */}
                <div className="flex flex-col items-center md:items-start text-center md:text-left space-y-4">
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', damping: 15 }}
                    className="relative w-32 h-32 sm:w-40 sm:h-40 md:w-48 md:h-48 flex items-center justify-center"
                  >
                    <div className={`absolute -inset-2 rounded-3xl blur-2xl animate-pulse ${
                      isLush ? 'bg-gradient-to-tr from-[#22C55E]/40 via-[#10B981]/30 to-[#38BDF8]/40' : 'bg-gradient-to-tr from-[#2F69FF]/40 via-[#00E5FF]/30 to-[#8B5CF6]/40'
                    }`} />
                    <div className="relative w-full h-full rounded-3xl p-1 bg-gradient-to-tr from-[#22C55E] via-[#FACC15] to-[#38BDF8] shadow-[0_0_40px_rgba(34,197,94,0.5)]">
                      <div className="w-full h-full rounded-[22px] bg-[#0A0F1D] flex items-center justify-center overflow-hidden border border-white/20 p-2 shadow-inner">
                        <img
                          src="/NEXPLAY_logo.jpg"
                          alt="NexPlay Logo"
                          className="w-full h-full object-contain rounded-2xl drop-shadow-[0_4px_16px_rgba(0,0,0,0.8)]"
                          onError={(e) => { (e.target as any).src = '/NEXPLAY_logo.jpg'; }}
                        />
                      </div>
                    </div>
                  </motion.div>

                  <div className="space-y-2">
                    <h2 className="text-2xl sm:text-3xl md:text-4xl font-black uppercase tracking-tight font-display text-white">
                      PLAY • COMPETE <br /> EARN • REPRESENT
                    </h2>
                    <p className="text-xs md:text-sm text-[#94A3B8] max-w-sm hidden md:block leading-relaxed">
                      Universal Web3 Gaming Arena. Real-time multiplayer Chess, Checkers & Ludo with verified OpenSea NFT skins and global esport prize pools.
                    </p>
                  </div>

                  {/* Desktop Value Highlights */}
                  <div className="hidden md:flex flex-col gap-2 pt-2 w-full max-w-md">
                    <div className="flex items-center gap-2.5 text-xs text-[#CBD5E1] bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                      <span className="text-base">♟️</span> <span>Real-Time PvP Matches & Elo Leaderboards</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-xs text-[#CBD5E1] bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                      <span className="text-base">🛡️</span> <span>Multi-Chain NFT Avatars & Custom Board Skins</span>
                    </div>
                    <div className="flex items-center gap-2.5 text-xs text-[#CBD5E1] bg-white/5 border border-white/10 rounded-xl px-3 py-2">
                      <span className="text-base">🏆</span> <span>Weekly Community Esports Tournaments</span>
                    </div>
                  </div>
                </div>

                {/* Right Column: Actions Hub */}
                <div className="flex flex-col justify-center space-y-4 w-full max-w-sm mx-auto md:max-w-none md:p-6 md:rounded-3xl md:bg-white/[0.03] md:border md:border-white/10">
                  <div className="text-center md:text-left space-y-1 hidden md:block pb-2">
                    <h3 className="text-lg font-bold text-white">Get Started</h3>
                    <p className="text-xs text-[#94A3B8]">Sign up with your Web3 wallet or social accounts in 1 click.</p>
                  </div>

                  <button
                    onClick={handleGetStarted}
                    className={`w-full py-4 px-5 rounded-2xl font-black text-base transition-all active:scale-[0.96] flex items-center justify-center gap-3 border shadow-xl ${
                      isLush
                        ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-110 text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                        : 'bg-gradient-to-r from-[#2F69FF] to-[#00E5FF] text-white shadow-[0_0_25px_rgba(47,105,255,0.7)] border-[#00E5FF]/50'
                    }`}
                  >
                    <img 
                      src={isLush ? "/assets/cartoon_ui/green/star.png" : "/assets/cartoon_ui/blue/star.png"} 
                      alt="Sign up" 
                      className="w-8 h-8 md:w-9 md:h-9 object-contain drop-shadow-md" 
                    />
                    Sign up with Wallet / Socials
                  </button>

                  <div className={`flex items-center justify-center gap-4 text-xs pt-2 ${
                    isLush ? 'text-[#86EFAC]' : 'text-[#A0AEC0]'
                  }`}>
                    <button 
                      onClick={handleGetStarted}
                      className="font-bold flex items-center gap-1.5 text-sm text-white hover:text-[#86EFAC] transition-colors"
                    >
                      <img 
                        src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} 
                        alt="Log in" 
                        className="w-5 h-5 object-contain" 
                      />
                      Have an account? <span className={`font-bold ${isLush ? 'text-[#4ADE80]' : 'text-[#60A5FA]'}`}>Log in</span>
                    </button>
                    <span>•</span>
                    <button
                      onClick={() => {
                        playSound('button');
                        setStep(3);
                      }}
                      className={`font-bold flex items-center gap-1.5 text-sm transition-colors ${
                        isLush ? 'text-[#86EFAC] hover:text-white' : 'text-[#A0AEC0] hover:text-white'
                      }`}
                    >
                      Guest Mode
                      <img 
                        src={isLush ? "/assets/cartoon_ui/green/forward.png" : "/assets/cartoon_ui/blue/forward.png"} 
                        alt="Guest" 
                        className="w-5 h-5 object-contain" 
                      />
                    </button>
                  </div>

                  <div className="hidden md:block pt-4 border-t border-white/10 text-center">
                    <span className="text-[10px] uppercase font-mono tracking-wider text-[#64748B]">
                      Powered by Base • Privy • OpenSea • Discord
                    </span>
                  </div>
                </div>

              </div>
            </motion.div>
          )}

          {/* ======================================================== */}
          {/* 03. CHOOSE REAL ON-CHAIN NFT AVATAR (RESPONSIVE GALLERY) */}
          {/* ======================================================== */}
          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 flex flex-col h-full justify-between"
            >
              {/* Header with Back Button */}
              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => setStep(2)}
                  className="w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform drop-shadow-lg"
                >
                  <img 
                    src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} 
                    alt="Back" 
                    className="w-full h-full object-contain" 
                  />
                </button>
                <div className="text-center">
                  <h2 className="text-lg md:text-2xl font-black uppercase tracking-tight text-white">
                    Choose Your Avatar
                  </h2>
                  <p className={`text-[11px] md:text-xs ${
                    isLush ? 'text-[#A7F3D0]' : 'text-[#A0AEC0]'
                  }`}>
                    Select your verified character skin from OpenSea
                  </p>
                </div>
                <span className={`text-xs font-bold uppercase tracking-wider ${
                  isLush ? 'text-[#86EFAC]' : 'text-[#A0AEC0]'
                }`}>
                  Step 2 of 3
                </span>
              </div>

              {/* Real OpenSea NFT Character Cards Grid (3 cols on mobile, 4 cols on desktop) */}
              <div className="grid grid-cols-3 md:grid-cols-4 gap-2.5 md:gap-3.5 my-auto py-3 max-h-[48vh] md:max-h-[52vh] overflow-y-auto pr-1">
                {DEFAULT_NFT_AVATARS.map((champ) => {
                  const isSelected = selectedAvatar.id === champ.id;
                  return (
                    <div
                      key={champ.id}
                      onClick={() => handleSelectAvatar(champ)}
                      className={`relative rounded-2xl p-2 md:p-3 flex flex-col items-center justify-between text-center cursor-pointer transition-all duration-200 border-2 backdrop-blur-md ${
                        isLush 
                          ? isSelected
                            ? 'bg-[#0B2317]/95 border-[#4ADE80] ring-2 ring-[#86EFAC] shadow-[0_0_25px_rgba(74,222,128,0.5)] scale-105 z-20 text-white'
                            : 'bg-[#0B2317]/80 border-[#22C55E]/40 opacity-80 hover:opacity-100 z-10 text-white'
                          : isSelected 
                            ? `${champ.borderGlow} bg-gradient-to-b ${champ.color} scale-105 z-20 text-white bg-[#0E1424]/95` 
                            : 'border-[#1E293B] hover:border-[#2F69FF]/50 opacity-75 hover:opacity-100 z-10 text-white bg-[#0E1424]/95'
                      }`}
                    >
                      {/* Selected Check Sprite Badge */}
                      {isSelected && (
                        <div className="absolute -top-2 -right-2 z-30 w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.7)] animate-bounce" style={{ animationIterationCount: 2 }}>
                          <img 
                            src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} 
                            alt="Selected" 
                            className="w-full h-full object-contain" 
                          />
                        </div>
                      )}

                      {/* Real NFT Artwork */}
                      <div className={`w-full h-24 md:h-28 rounded-xl overflow-hidden p-1 flex items-center justify-center my-1 border ${
                        isLush ? 'bg-black/40 border-[#22C55E]/40' : 'bg-[#131C31] border-[#1E293B]/50'
                      }`}>
                        <img
                          src={champ.image}
                          alt={champ.name}
                          onError={(e: any) => { e.target.src = champ.fallbackImage; }}
                          className={`w-full h-full object-cover rounded-lg transition-transform duration-300 ${
                            isSelected ? 'scale-105 drop-shadow-md' : 'scale-95'
                          }`}
                        />
                      </div>

                      <div className={`w-full space-y-0.5 pt-1 border-t ${
                        isLush ? 'border-[#22C55E]/30' : 'border-[#1E293B]/60'
                      }`}>
                        <h4 className="text-[11px] md:text-xs font-black truncate text-white">{champ.name}</h4>
                        <span className={`text-[8px] md:text-[9px] font-bold block truncate ${isLush ? 'text-[#86EFAC]' : 'text-[#60A5FA]'}`}>{champ.collection}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Selected Avatar Summary Card & Continue Action */}
              <div className="space-y-3 pt-2">
                <div className={`p-3 rounded-2xl border flex items-center gap-3 backdrop-blur-md ${
                  isLush 
                    ? 'bg-[#0B2317]/90 border-2 border-[#22C55E]/40 text-white' 
                    : 'bg-[#0E1424]/90 border border-[#1E293B] text-white'
                }`}>
                  <div className={`w-12 h-12 rounded-xl p-1 flex-shrink-0 border overflow-hidden ${
                    isLush ? 'bg-black/40 border-[#86EFAC]' : 'bg-[#131C31] border-[#2F69FF]/40'
                  }`}>
                    <img 
                      src={selectedAvatar.image} 
                      alt={selectedAvatar.name} 
                      onError={(e: any) => { e.target.src = selectedAvatar.fallbackImage; }}
                      className="w-full h-full object-cover rounded-lg" 
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold truncate text-white">{selectedAvatar.name}</span>
                      <span className="text-[8px] font-black uppercase text-[#FACC15] bg-[#FACC15]/20 px-1.5 py-0.5 rounded flex-shrink-0">
                        {selectedAvatar.badge}
                      </span>
                    </div>
                    <p className={`text-[10px] truncate ${isLush ? 'text-[#86EFAC]' : 'text-[#A0AEC0]'}`}>{selectedAvatar.specialty}</p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    playSound('button');
                    setStep(4);
                  }}
                  className={`w-full py-3.5 md:py-4 px-5 rounded-2xl font-black text-base transition-all active:scale-[0.96] flex items-center justify-center gap-3 border shadow-xl ${
                    isLush
                      ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-110 text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                      : 'bg-gradient-to-r from-[#2F69FF] to-[#00E5FF] text-white shadow-[0_0_25px_rgba(47,105,255,0.7)] border-[#00E5FF]/50'
                  }`}
                >
                  <img 
                    src={isLush ? "/assets/cartoon_ui/green/play.png" : "/assets/cartoon_ui/blue/play.png"} 
                    alt="Continue" 
                    className="w-8 h-8 md:w-9 md:h-9 object-contain drop-shadow-md" 
                  />
                  Continue to Profile Setup
                </button>
              </div>
            </motion.div>
          )}

          {/* ======================================================== */}
          {/* 04. ACCOUNT SETUP (RESPONSIVE USERNAME & CTA)            */}
          {/* ======================================================== */}
          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 flex flex-col h-full justify-between"
            >
              {/* Top Bar with Back Button */}
              <div className="flex items-center justify-between pt-1">
                <button
                  onClick={() => setStep(3)}
                  className="w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform drop-shadow-lg"
                >
                  <img 
                    src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} 
                    alt="Back" 
                    className="w-full h-full object-contain" 
                  />
                </button>
                <div className="text-center">
                  <h2 className="text-lg md:text-2xl font-black uppercase tracking-tight text-white">
                    Choose Username
                  </h2>
                  <p className={`text-[11px] md:text-xs ${
                    isLush ? 'text-[#A7F3D0]' : 'text-[#A0AEC0]'
                  }`}>
                    Your gamer identity across all Chess, Checkers & Ludo matches
                  </p>
                </div>
                <span className={`text-xs font-bold uppercase tracking-wider ${
                  isLush ? 'text-[#86EFAC]' : 'text-[#A0AEC0]'
                }`}>
                  Final Step
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center w-full my-auto py-4">
                {/* Left: Avatar Showcase */}
                <div className="flex flex-col items-center text-center space-y-3">
                  <div className="relative w-28 h-28 sm:w-32 sm:h-32 md:w-40 md:h-40">
                    <div className={`w-full h-full rounded-3xl p-2 flex items-center justify-center overflow-hidden border-2 ${
                      isLush 
                        ? 'bg-[#0B2317] border-[#4ADE80] shadow-[0_0_30px_rgba(74,222,128,0.5)]' 
                        : 'bg-[#0E1424] border-[#2F69FF] shadow-[0_0_30px_rgba(47,105,255,0.6)]'
                    }`}>
                      <img 
                        src={selectedAvatar.image} 
                        alt={selectedAvatar.name}
                        onError={(e: any) => { e.target.src = selectedAvatar.fallbackImage; }}
                        className="w-full h-full object-cover rounded-2xl" 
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

                  <div>
                    <h3 className="text-base md:text-lg font-bold text-white">{selectedAvatar.name}</h3>
                    <span className={`text-xs font-semibold ${isLush ? 'text-[#86EFAC]' : 'text-[#60A5FA]'}`}>{selectedAvatar.collection}</span>
                  </div>
                </div>

                {/* Right: Username Input Form */}
                <div className="w-full max-w-sm mx-auto md:max-w-none space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-[#CBD5E1] block uppercase tracking-wider">
                      Handle / Gamertag
                    </label>
                    <div className="relative">
                      <span className={`absolute left-4 top-1/2 -translate-y-1/2 text-base font-black ${
                        isLush ? 'text-[#4ADE80]' : 'text-[#60A5FA]'
                      }`}>@</span>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value.replace(/[@\s]/g, ''))}
                        className={`w-full font-black rounded-2xl py-3.5 pl-9 pr-10 outline-none text-base shadow-inner transition-colors border-2 ${
                          usernameStatus === 'taken'
                            ? 'bg-red-950/40 border-red-500 text-red-200 focus:border-red-400'
                            : usernameStatus === 'available'
                            ? 'bg-emerald-950/40 border-emerald-500 text-emerald-100 focus:border-emerald-400'
                            : isLush 
                            ? 'bg-[#0B2317]/90 border-[#22C55E]/60 focus:border-[#4ADE80] text-white' 
                            : 'bg-[#0E1424]/90 backdrop-blur-md border-[#1E293B] focus:border-[#22C55E] text-white'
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
                        <span className={isLush ? 'text-[#86EFAC]' : 'text-[#94A3B8]'}>
                          3–16 characters • Strictly unique handle across NexPlay
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    onClick={handleFinish}
                    disabled={isSubmitting || !username.trim() || usernameStatus === 'taken' || usernameStatus === 'invalid'}
                    className={`w-full py-4 px-5 rounded-2xl font-black text-base transition-all active:scale-[0.96] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-3 border shadow-xl ${
                      isLush
                        ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-110 text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                        : 'bg-gradient-to-r from-[#22C55E] to-[#00E5FF] text-white shadow-[0_0_30px_rgba(34,197,94,0.8)] border-[#00E5FF]/50'
                    }`}
                  >
                    <img 
                      src={isLush ? "/assets/cartoon_ui/green/play.png" : "/assets/cartoon_ui/blue/play.png"} 
                      alt="Enter Arena" 
                      className="w-8 h-8 md:w-9 md:h-9 object-contain drop-shadow-md" 
                    />
                    {isSubmitting ? 'Entering Arena...' : 'Enter NexPlay Arena ➔'}
                  </button>
                </div>
              </div>

            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
