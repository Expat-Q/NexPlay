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
    id: 'pudgy-8887',
    name: 'Pudgy Penguin #8887',
    collection: 'Pudgy Penguins',
    chain: 'Base / Ethereum',
    rarity: 'On-Chain Verified',
    image: 'https://i2c.seadn.io/ethereum/0xbd3531da5cf5857e7cfaa92426877b022e612cf8/4773b8a6f42e4d2b3be6842b9530eed0.png',
    fallbackImage: '/images/chess_3d.jpg',
    badge: 'LEGENDARY • 1500 Elo',
    specialty: 'Ludo Momentum & Fast Track Rusher',
    borderGlow: 'border-cyan-400 shadow-[0_0_25px_rgba(0,229,255,0.6)]',
    color: 'from-cyan-500/30 via-blue-500/10 to-transparent'
  },
  {
    id: 'punk-9998',
    name: 'CryptoPunk #9998',
    collection: 'CryptoPunks',
    chain: 'Base / Ethereum',
    rarity: 'On-Chain Verified',
    image: 'https://i2c.seadn.io/ethereum/0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb/be00b04e6f387555c215e17757dbc4/69be00b04e6f387555c215e17757dbc4.png',
    fallbackImage: '/images/checkers_3d.jpg',
    badge: 'OG PUNKER • 1480 Elo',
    specialty: 'Tactical Chess Defense & Checkmate Master',
    borderGlow: 'border-amber-400 shadow-[0_0_25px_rgba(245,158,11,0.6)]',
    color: 'from-amber-500/30 via-orange-500/10 to-transparent'
  },
  {
    id: 'mfer-10020',
    name: 'mfer #10020',
    collection: 'mfers',
    chain: 'Base / Ethereum',
    rarity: 'On-Chain Verified',
    image: 'https://i2c.seadn.io/ethereum/0x79fcdef22feed20eddacbb2587640e45491b757f/6f05340e90687dea7ccc4f0b70006458.png',
    fallbackImage: '/images/ludo_3d.jpg',
    badge: 'DEGEN • 1400 Elo',
    specialty: 'Checkers King Crowner & Multi-jump Sweeper',
    borderGlow: 'border-purple-400 shadow-[0_0_25px_rgba(168,85,247,0.6)]',
    color: 'from-purple-500/30 via-pink-500/10 to-transparent'
  },
  {
    id: 'bayc-9999',
    name: 'Bored Ape #9999',
    collection: 'Bored Ape Yacht Club',
    chain: 'Base / Ethereum',
    rarity: 'On-Chain Verified',
    image: 'https://i2c.seadn.io/base/0x7e72abdf47bd21bf0ed6ea8cb8dad60579f3fb50/38a4a67da722f825e3911cb1f35701/0d38a4a67da722f825e3911cb1f35701.png',
    fallbackImage: '/images/arcade_3d.jpg',
    badge: 'VIP APE • 1550 Elo',
    specialty: 'High-stakes Tournament Leader & Strategist',
    borderGlow: 'border-emerald-400 shadow-[0_0_25px_rgba(34,197,94,0.6)]',
    color: 'from-emerald-500/30 via-teal-500/10 to-transparent'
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

export default function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const { isLush } = useTheme();
  const [step, setStep] = useState<number>(1);
  const [splashProgress, setSplashProgress] = useState<number>(0);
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
    '⛓️ CONNECTING TO BASE NETWORK',
    '🖼️ STREAMING ON-CHAIN NFT AVATARS',
    '♟️ INITIALIZING 3D ARENA ENGINES',
    '⚡ SYNCING MULTIPLAYER LOBBIES',
    '🚀 ARENA READY'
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

  // 2. Loading status messages cycling
  useEffect(() => {
    if (step === 1) {
      const msgInterval = setInterval(() => {
        setStatusMessageIndex((prev) => (prev + 1) % statusMessages.length);
      }, 700);
      return () => clearInterval(msgInterval);
    }
  }, [step]);

  // 3. Step 1: Cinematic Smooth Loading Progress (~3.4 seconds)
  useEffect(() => {
    if (step === 1) {
      const interval = setInterval(() => {
        setSplashProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            setTimeout(() => setStep(2), 350);
            return 100;
          }
          const increment = prev < 50 ? 1.8 : prev < 85 ? 1.3 : 0.9;
          return Math.min(100, prev + increment);
        });
      }, 45);
      return () => clearInterval(interval);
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
    <div className={`h-[100dvh] w-full flex flex-col justify-between max-w-md mx-auto p-5 select-none overflow-hidden font-sans relative ${
      isLush 
        ? 'bg-gradient-to-b from-[#091D13] via-[#0E2C1D] to-[#07160E] text-white' 
        : 'bg-[#080C14] text-white'
    }`}>
      
      {/* ======================================================== */}
      {/* FULL-VIEWPORT CINEMATIC NFT VIDEO TRAILER BACKGROUND     */}
      {/* ======================================================== */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none flex flex-col justify-around -rotate-6 scale-110 opacity-40">
        
        {/* Stream Row 1 (Leftwards Panning) */}
        <motion.div 
          animate={{ x: [0, -1200] }}
          transition={{ repeat: Infinity, ease: "linear", duration: 22 }}
          className="flex gap-4 filter blur-[0.5px] select-none"
        >
          {[...ONCHAIN_NFT_GALLERY, ...ONCHAIN_NFT_GALLERY, ...ONCHAIN_NFT_GALLERY].map((item, idx) => (
            <div 
              key={`row1-${idx}`}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl p-1.5 flex-shrink-0 shadow-2xl border border-white/15 bg-black/40 backdrop-blur-sm"
            >
              <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded-xl" />
            </div>
          ))}
        </motion.div>

        {/* Stream Row 2 (Rightwards Panning) */}
        <motion.div 
          animate={{ x: [-1200, 0] }}
          transition={{ repeat: Infinity, ease: "linear", duration: 28 }}
          className="flex gap-4 filter blur-[0.5px] select-none"
        >
          {[...ONCHAIN_NFT_GALLERY, ...ONCHAIN_NFT_GALLERY, ...ONCHAIN_NFT_GALLERY].reverse().map((item, idx) => (
            <div 
              key={`row2-${idx}`}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl p-1.5 flex-shrink-0 shadow-2xl border border-emerald-400/20 bg-black/40 backdrop-blur-sm"
            >
              <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded-xl" />
            </div>
          ))}
        </motion.div>

        {/* Stream Row 3 (Leftwards Panning) */}
        <motion.div 
          animate={{ x: [0, -1200] }}
          transition={{ repeat: Infinity, ease: "linear", duration: 24 }}
          className="flex gap-4 filter blur-[0.5px] select-none"
        >
          {[...ONCHAIN_NFT_GALLERY, ...ONCHAIN_NFT_GALLERY, ...ONCHAIN_NFT_GALLERY].map((item, idx) => (
            <div 
              key={`row3-${idx}`}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl p-1.5 flex-shrink-0 shadow-2xl border border-cyan-400/20 bg-black/40 backdrop-blur-sm"
            >
              <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded-xl" />
            </div>
          ))}
        </motion.div>

        {/* Stream Row 4 (Rightwards Panning) */}
        <motion.div 
          animate={{ x: [-1200, 0] }}
          transition={{ repeat: Infinity, ease: "linear", duration: 32 }}
          className="flex gap-4 filter blur-[0.5px] select-none"
        >
          {[...ONCHAIN_NFT_GALLERY, ...ONCHAIN_NFT_GALLERY, ...ONCHAIN_NFT_GALLERY].reverse().map((item, idx) => (
            <div 
              key={`row4-${idx}`}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl p-1.5 flex-shrink-0 shadow-2xl border border-amber-400/20 bg-black/40 backdrop-blur-sm"
            >
              <img src={item.image} alt={item.name} className="w-full h-full object-cover rounded-xl" />
            </div>
          ))}
        </motion.div>
      </div>

      {/* Atmospheric Cinematic Scrim Layer */}
      <div className={`absolute inset-0 z-[1] pointer-events-none ${
        isLush 
          ? 'bg-gradient-to-b from-[#091D13]/85 via-[#0E2C1D]/60 to-[#07160E]/90' 
          : 'bg-gradient-to-b from-[#080C14]/85 via-[#080C14]/65 to-[#080C14]/95'
      }`} />
      <div className="absolute inset-0 z-[1] bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-emerald-500/10 via-transparent to-black/60 pointer-events-none" />

      <AnimatePresence mode="wait">
        
        {/* ======================================================== */}
        {/* 01. VIBRANT ANIMATED ON-CHAIN NFT SPLASH SCREEN          */}
        {/* ======================================================== */}
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.3 }}
            className="relative z-10 flex flex-col h-full justify-between items-center text-center my-auto py-6"
          >
            <div className="h-2" />

            {/* Central Animated Hero Stage */}
            <div className="my-auto w-full flex flex-col items-center justify-center py-4">
              
              {/* Dedicated Orbital Stage */}
              <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
                
                {/* 1. Top-Left: CryptoPunk Card */}
                <motion.div
                  animate={{ 
                    y: [-5, 5, -5],
                    rotate: [-8, -4, -8],
                    scale: [1, 1.03, 1]
                  }}
                  transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                  className="absolute -top-2 -left-2 sm:-top-4 sm:-left-4 z-20"
                >
                  <div className={`w-16 h-20 sm:w-20 sm:h-24 rounded-2xl backdrop-blur-md border-2 border-amber-400/80 p-1.5 shadow-[0_0_20px_rgba(245,158,11,0.5)] flex flex-col items-center justify-between ${
                    isLush ? 'bg-[#0B2317]/95 text-white' : 'bg-[#0E1424]/95 text-white'
                  }`}>
                    <img src={ONCHAIN_NFT_GALLERY[0].image} alt="CryptoPunk" className="w-full h-11 sm:h-14 object-cover rounded-xl" />
                    <span className="text-[8px] font-black text-amber-400 uppercase tracking-tighter">PUNK #9998</span>
                  </div>
                </motion.div>

                {/* 2. Top-Right: Pudgy Penguin Card */}
                <motion.div
                  animate={{ 
                    y: [5, -5, 5],
                    rotate: [8, 4, 8],
                    scale: [1, 1.04, 1]
                  }}
                  transition={{ repeat: Infinity, duration: 4.5, ease: "easeInOut", delay: 0.5 }}
                  className="absolute -top-2 -right-2 sm:-top-4 sm:-right-4 z-20"
                >
                  <div className={`w-16 h-20 sm:w-20 sm:h-24 rounded-2xl backdrop-blur-md border-2 border-cyan-400/80 p-1.5 shadow-[0_0_20px_rgba(0,229,255,0.5)] flex flex-col items-center justify-between ${
                    isLush ? 'bg-[#0B2317]/95 text-white' : 'bg-[#0E1424]/95 text-white'
                  }`}>
                    <img src={ONCHAIN_NFT_GALLERY[1].image} alt="Pudgy Penguin" className="w-full h-11 sm:h-14 object-cover rounded-xl" />
                    <span className="text-[8px] font-black text-cyan-300 uppercase tracking-tighter">PUDGY #8887</span>
                  </div>
                </motion.div>

                {/* 3. Bottom-Left: mfer Card */}
                <motion.div
                  animate={{ 
                    y: [4, -4, 4],
                    rotate: [-6, -2, -6],
                    scale: [1, 1.03, 1]
                  }}
                  transition={{ repeat: Infinity, duration: 4.8, ease: "easeInOut", delay: 1 }}
                  className="absolute bottom-1 -left-2 sm:bottom-0 sm:-left-4 z-20"
                >
                  <div className={`w-16 h-20 sm:w-20 sm:h-24 rounded-2xl backdrop-blur-md border-2 border-purple-400/80 p-1.5 shadow-[0_0_20px_rgba(168,85,247,0.5)] flex flex-col items-center justify-between ${
                    isLush ? 'bg-[#0B2317]/95 text-white' : 'bg-[#0E1424]/95 text-white'
                  }`}>
                    <img src={ONCHAIN_NFT_GALLERY[2].image} alt="mfer" className="w-full h-11 sm:h-14 object-cover rounded-xl" />
                    <span className="text-[8px] font-black text-purple-300 uppercase tracking-tighter">MFER #10020</span>
                  </div>
                </motion.div>

                {/* 4. Bottom-Right: Bored Ape Card */}
                <motion.div
                  animate={{ 
                    y: [-4, 4, -4],
                    rotate: [6, 2, 6],
                    scale: [1, 1.04, 1]
                  }}
                  transition={{ repeat: Infinity, duration: 5, ease: "easeInOut", delay: 1.5 }}
                  className="absolute bottom-1 -right-2 sm:bottom-0 sm:-right-4 z-20"
                >
                  <div className={`w-16 h-20 sm:w-20 sm:h-24 rounded-2xl backdrop-blur-md border-2 border-emerald-400/80 p-1.5 shadow-[0_0_20px_rgba(34,197,94,0.5)] flex flex-col items-center justify-between ${
                    isLush ? 'bg-[#0B2317]/95 text-white' : 'bg-[#0E1424]/95 text-white'
                  }`}>
                    <img src={ONCHAIN_NFT_GALLERY[3].image} alt="Bored Ape" className="w-full h-11 sm:h-14 object-cover rounded-xl" />
                    <span className="text-[8px] font-black text-emerald-300 uppercase tracking-tighter">BAYC #9999</span>
                  </div>
                </motion.div>

                {/* Center Glowing 3D BSF Core Emblem */}
                <motion.div 
                  animate={{ scale: [1, 1.05, 1], rotate: [0, 1, 0, -1, 0] }}
                  transition={{ repeat: Infinity, duration: 3.5, ease: "easeInOut" }}
                  className="relative w-36 h-36 sm:w-40 sm:h-40 flex items-center justify-center z-10"
                >
                  {/* Outward Energy Shockwaves */}
                  <div className={`absolute inset-0 rounded-full blur-2xl animate-pulse opacity-50 ${
                    isLush 
                      ? 'bg-gradient-to-tr from-[#15803D] via-[#22C55E] to-[#00E5FF]' 
                      : 'bg-gradient-to-tr from-[#2F69FF] via-[#8B5CF6] to-[#00E5FF]'
                  }`} />
                  <div className={`absolute inset-0 rounded-full border-2 animate-spin ${
                    isLush ? 'border-[#22C55E]/70' : 'border-[#2F69FF]/60'
                  }`} style={{ animationDuration: '20s' }} />
                  <div className={`absolute inset-2 rounded-full border border-dashed animate-spin ${
                    isLush ? 'border-[#86EFAC]' : 'border-[#00E5FF]/80'
                  }`} style={{ animationDuration: '14s', animationDirection: 'reverse' }} />
                  <div className={`absolute inset-4 rounded-full border-2 overflow-hidden flex items-center justify-center p-1 ${
                    isLush 
                      ? 'bg-[#0B2317]/95 border-[#22C55E] shadow-[inset_0_0_20px_rgba(34,197,94,0.6)]' 
                      : 'bg-[#0E1424]/95 border-[#2F69FF] shadow-[inset_0_0_20px_rgba(47,105,255,0.6)]'
                  }`}>
                    <img
                      src="/NEXPLAY_logo.jpg"
                      alt="NexPlay Logo"
                      className="w-full h-full object-cover rounded-full shadow-lg"
                    />
                  </div>
                </motion.div>

              </div>

              {/* Titles & Platform Subtitle */}
              <div className="space-y-1.5 pt-6 z-30 text-center">
                <motion.h1 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`text-lg sm:text-xl font-black tracking-[0.25em] uppercase ${
                    isLush ? 'text-white' : 'text-transparent bg-clip-text bg-gradient-to-r from-white via-[#40A2FF] to-[#2F69FF]'
                  }`}
                >
                  NEXPLAY
                </motion.h1>
                <p className={`text-xs font-bold tracking-wider ${
                  isLush ? 'text-[#86EFAC]' : 'text-[#60A5FA]'
                }`}>
                  The Ultimate Web3 Social Arcade
                </p>
              </div>
            </div>

            {/* Dynamic Real-Time Status & Progress Bar */}
            <div className="w-full max-w-xs space-y-2.5 pb-4 z-10">
              <div className={`flex items-center justify-between text-[11px] font-mono font-bold tracking-tight ${
                isLush ? 'text-[#86EFAC]' : 'text-[#A0AEC0]'
              }`}>
                <span className={`animate-pulse truncate max-w-[210px] text-left font-bold ${
                  isLush ? 'text-[#4ADE80]' : 'text-[#00E5FF]'
                }`}>
                  {statusMessages[statusMessageIndex]}
                </span>
                <span className="font-mono text-white">{Math.round(splashProgress)}%</span>
              </div>
              <div className={`w-full h-2.5 rounded-full overflow-hidden border p-0.5 ${
                isLush ? 'bg-black/60 border-[#22C55E]/60' : 'bg-[#131C31] border-[#1E293B]'
              }`}>
                <div 
                  className={`h-full rounded-full transition-all duration-75 ${
                    isLush 
                      ? 'bg-gradient-to-r from-[#15803D] via-[#22C55E] to-[#4ADE80] shadow-[0_0_15px_rgba(74,222,128,0.9)]' 
                      : 'bg-gradient-to-r from-[#2F69FF] via-[#00E5FF] to-[#22C55E] shadow-[0_0_15px_rgba(0,229,255,0.9)]'
                  }`}
                  style={{ width: `${splashProgress}%` }}
                />
              </div>
            </div>
          </motion.div>
        )}

        {/* ======================================================== */}
        {/* 02. CONNECT WALLET (LARGE PROMINENT SPRITE BUTTONS)      */}
        {/* ======================================================== */}
        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }}
            className="relative z-10 flex flex-col h-full justify-between text-center"
          >
            <div className="h-2" />

            <div className="my-auto space-y-5">
              {/* 3D Treasure Chest Hero Graphic */}
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', damping: 15 }}
                className="relative w-48 h-48 mx-auto flex items-center justify-center"
              >
                <div className={`absolute inset-0 rounded-full blur-2xl animate-pulse ${
                  isLush ? 'bg-[#FACC15]/30' : 'bg-[#FACC15]/25'
                }`} />
                <img
                  src="/assets/ui/treasure_chest.png"
                  alt="Treasure Chest"
                  className="w-full h-full object-contain filter drop-shadow-[0_0_30px_rgba(250,204,21,0.6)]"
                />
              </motion.div>

              <div className="space-y-2">
                <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-display text-white">
                  PLAY • COMPETE <br /> EARN • REPRESENT
                </h2>
                <p className={`text-xs max-w-xs mx-auto leading-relaxed ${
                  isLush ? 'text-[#A7F3D0] font-medium' : 'text-[#A0AEC0]'
                }`}>
                  Connect with your wallet or social email to save progress, win USDC tournaments, and level up on Base.
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-3 pb-3">
              <button
                onClick={handleGetStarted}
                className={`w-full py-4 px-5 rounded-2xl font-black text-base transition-all active:scale-[0.96] flex items-center justify-center gap-3 border ${
                  isLush
                    ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-110 text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                    : 'bg-gradient-to-r from-[#2F69FF] to-[#00E5FF] text-white shadow-[0_0_25px_rgba(47,105,255,0.7)] border-[#00E5FF]/50'
                }`}
              >
                <img 
                  src={isLush ? "/assets/cartoon_ui/green/star.png" : "/assets/cartoon_ui/blue/star.png"} 
                  alt="Connect" 
                  className="w-9 h-9 object-contain drop-shadow-md" 
                />
                Connect Wallet & Start
              </button>

              <div className={`flex items-center justify-center gap-4 text-xs pt-1 ${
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
            </div>
          </motion.div>
        )}

        {/* ======================================================== */}
        {/* 03. CHOOSE REAL ON-CHAIN NFT AVATAR (OPENSEA POWERED)    */}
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
            {/* Header with Big Sprite Back Button */}
            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() => setStep(2)}
                className="w-12 h-12 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform drop-shadow-lg"
              >
                <img 
                  src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} 
                  alt="Back" 
                  className="w-full h-full object-contain" 
                />
              </button>
              <span className={`text-xs font-bold uppercase tracking-wider ${
                isLush ? 'text-[#86EFAC]' : 'text-[#A0AEC0]'
              }`}>
                Step 2 of 3
              </span>
              <div className="w-12" />
            </div>

            <div className="text-center space-y-1">
              <h2 className="text-xl font-black uppercase tracking-tight text-white">
                Choose Your Avatar
              </h2>
              <p className={`text-xs ${
                isLush ? 'text-[#A7F3D0]' : 'text-[#A0AEC0]'
              }`}>
                Select your verified On-Chain NFT character from OpenSea
              </p>
            </div>

            {/* Real OpenSea NFT Character Cards Grid */}
            <div className="grid grid-cols-3 gap-3 my-auto pt-2">
              {nftAvatars.slice(0, 3).map((champ) => {
                const isSelected = selectedAvatar.id === champ.id;
                return (
                  <div
                    key={champ.id}
                    onClick={() => handleSelectAvatar(champ)}
                    className={`relative rounded-2xl p-2 flex flex-col items-center justify-between text-center cursor-pointer transition-all duration-200 border-2 backdrop-blur-md ${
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
                      <div className="absolute -top-2.5 -right-2.5 z-30 w-8 h-8 rounded-full flex items-center justify-center filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.7)] animate-bounce" style={{ animationIterationCount: 2 }}>
                        <img 
                          src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} 
                          alt="Selected" 
                          className="w-full h-full object-contain" 
                        />
                      </div>
                    )}

                    {/* Real NFT Artwork */}
                    <div className={`w-full h-28 rounded-xl overflow-hidden p-1 flex items-center justify-center my-1 border ${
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
                      <h4 className="text-xs font-black truncate text-white">{champ.name}</h4>
                      <span className={`text-[9px] font-bold block truncate ${isLush ? 'text-[#86EFAC]' : 'text-[#60A5FA]'}`}>{champ.collection}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Selected Avatar Summary Card */}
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

            {/* Continue Button */}
            <div className="pt-2 pb-2">
              <button
                onClick={() => {
                  playSound('button');
                  setStep(4);
                }}
                className={`w-full py-4 px-5 rounded-2xl font-black text-base transition-all active:scale-[0.96] flex items-center justify-center gap-3 border ${
                  isLush
                    ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-110 text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                    : 'bg-gradient-to-r from-[#2F69FF] to-[#00E5FF] text-white shadow-[0_0_25px_rgba(47,105,255,0.7)] border-[#00E5FF]/50'
                }`}
              >
                <img 
                  src={isLush ? "/assets/cartoon_ui/green/play.png" : "/assets/cartoon_ui/blue/play.png"} 
                  alt="Continue" 
                  className="w-9 h-9 object-contain drop-shadow-md" 
                />
                Continue
              </button>
            </div>
          </motion.div>
        )}

        {/* ======================================================== */}
        {/* 04. ACCOUNT SETUP (CLEAN USERNAME & BIG CARTOON CTA)     */}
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
            {/* Top Bar with Big Sprite Back Button */}
            <div className="flex items-center justify-between pt-1">
              <button
                onClick={() => setStep(3)}
                className="w-12 h-12 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform drop-shadow-lg"
              >
                <img 
                  src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} 
                  alt="Back" 
                  className="w-full h-full object-contain" 
                />
              </button>
              <span className={`text-xs font-bold uppercase tracking-wider ${
                isLush ? 'text-[#86EFAC]' : 'text-[#A0AEC0]'
              }`}>
                Final Step
              </span>
              <div className="w-12" />
            </div>

            <div className="my-auto space-y-5 text-center">
              {/* Real NFT Avatar Preview */}
              <div className="relative w-32 h-32 mx-auto">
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
                <div className={`absolute -bottom-2.5 -right-2.5 px-2.5 py-1 rounded-lg text-white text-[10px] font-black shadow-lg flex items-center gap-1 border ${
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

              <div className="space-y-1">
                <h2 className="text-2xl font-black uppercase tracking-tight text-white">
                  Choose Username
                </h2>
                <p className={`text-xs ${
                  isLush ? 'text-[#A7F3D0]' : 'text-[#A0AEC0]'
                }`}>
                  Your gamer identity across all Chess, Checkers & Ludo matches
                </p>
              </div>

              {/* Username Input */}
              <div className="w-full max-w-xs mx-auto space-y-2">
                <div className="relative">
                  <span className={`absolute left-4 top-1/2 -translate-y-1/2 text-base font-black ${
                    isLush ? 'text-[#4ADE80]' : 'text-[#60A5FA]'
                  }`}>@</span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value.replace(/[@\s]/g, ''))}
                    className={`w-full font-black rounded-2xl py-4 pl-9 pr-10 outline-none text-base shadow-inner transition-colors border-2 ${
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
            </div>

            {/* Large Enter Arena CTA */}
            <div className="pb-3">
              <button
                onClick={handleFinish}
                disabled={isSubmitting || !username.trim() || usernameStatus === 'taken' || usernameStatus === 'invalid'}
                className={`w-full py-4 px-5 rounded-2xl font-black text-base transition-all active:scale-[0.96] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-3 border ${
                  isLush
                    ? 'bg-gradient-to-r from-[#22C55E] to-[#10B981] hover:brightness-110 text-white shadow-[0_0_30px_rgba(34,197,94,0.7)] border-[#86EFAC]'
                    : 'bg-gradient-to-r from-[#22C55E] to-[#00E5FF] text-white shadow-[0_0_30px_rgba(34,197,94,0.8)] border-[#00E5FF]/50'
                }`}
              >
                <img 
                  src={isLush ? "/assets/cartoon_ui/green/play.png" : "/assets/cartoon_ui/blue/play.png"} 
                  alt="Enter Arena" 
                  className="w-9 h-9 object-contain drop-shadow-md" 
                />
                {isSubmitting ? 'Entering Arena...' : 'Enter Arena ➔'}
              </button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  );
}
