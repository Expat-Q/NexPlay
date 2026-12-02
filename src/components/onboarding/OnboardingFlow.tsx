import React, { useState, useEffect, memo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePrivy } from '@privy-io/react-auth';
import { useAccount } from 'wagmi';
import toast from 'react-hot-toast';
import { setCustomOnboardingUsername } from '@/utils/user';
import { api } from '@/lib/api';
import { NETWORK_CHAIN_ID } from '@/lib/env';
import { playSound } from '@/utils/sound';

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
    borderGlow: 'border-cyan-400 shadow-[0_0_20px_rgba(0,229,255,0.4)]',
    color: 'from-cyan-500/20 via-blue-500/10 to-transparent'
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
    borderGlow: 'border-emerald-500 shadow-[0_0_20px_rgba(34,197,94,0.4)]',
    color: 'from-emerald-500/20 via-teal-500/10 to-transparent'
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
    borderGlow: 'border-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.4)]',
    color: 'from-amber-500/20 via-yellow-500/10 to-transparent'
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
    borderGlow: 'border-cyan-500 shadow-[0_0_20px_rgba(0,229,255,0.4)]',
    color: 'from-cyan-500/20 via-blue-500/10 to-transparent'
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
    borderGlow: 'border-purple-500 shadow-[0_0_20px_rgba(168,85,247,0.4)]',
    color: 'from-purple-500/20 via-pink-500/10 to-transparent'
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
    borderGlow: 'border-purple-500 shadow-[0_0_20px_rgba(168,85,247,0.4)]',
    color: 'from-purple-500/20 via-pink-500/10 to-transparent'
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
    borderGlow: 'border-emerald-500 shadow-[0_0_20px_rgba(34,197,94,0.4)]',
    color: 'from-emerald-500/20 via-teal-500/10 to-transparent'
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
    borderGlow: 'border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.4)]',
    color: 'from-blue-500/20 via-indigo-500/10 to-transparent'
  }
];

const SPLASH_STATUS_MESSAGES = [
  'SETTING UP THE BOARD...',
  'SHUFFLING PIECES & DICE...',
  'PREPARING YOUR MATCH...',
  'READY TO PLAY!'
];

// ----------------------------------------------------------------------------
// ISOLATED GPU-ACCELERATED SPLASH COMPONENT (Clean Lush Theme - 100% Silent & Smooth)
// ----------------------------------------------------------------------------
const IsolatedSplashStep = memo(({ onDone }: { onDone: () => void }) => {
  const [msgIndex, setMsgIndex] = useState(0);
  const [isStarted, setIsStarted] = useState(false);

  useEffect(() => {
    // Trigger smooth continuous hardware transition immediately on mount
    const frameTimer = setTimeout(() => {
      setIsStarted(true);
    }, 60);

    const t1 = setTimeout(() => {
      setMsgIndex(1);
    }, 700);

    const t2 = setTimeout(() => {
      setMsgIndex(2);
    }, 1400);

    const t3 = setTimeout(() => {
      setMsgIndex(3);
    }, 2100);

    const t4 = setTimeout(() => {
      onDone();
    }, 2800);

    return () => {
      clearTimeout(frameTimer);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onDone]);

  return (
    <motion.div
      key="step1"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="relative z-10 flex flex-col justify-center items-center text-center my-auto py-8 cursor-pointer transform-gpu"
      onClick={onDone}
    >
      <div className="w-full flex flex-col items-center justify-center max-w-sm md:max-w-lg px-4">
        {/* Title with dynamic slant and Lush Emerald gradient */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 8 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="mb-7 transform-gpu"
        >
          <h1 
            className="text-6xl sm:text-7xl md:text-8xl font-black tracking-wider uppercase font-game italic text-white drop-shadow-[0_4px_16px_rgba(0,0,0,0.35)]"
            style={{ transform: 'rotate(-2.5deg)' }}
          >
            NEXPLAY
          </h1>
        </motion.div>

        {/* Hardware-Accelerated Continuous 60fps CSS Progress Slider */}
        <div className="w-64 sm:w-80 md:w-96 h-3 bg-black/20 rounded-full overflow-hidden mb-5 relative shadow-inner border border-white/40">
          <div
            className="h-full bg-gradient-to-r from-[#FEF08A] via-[#86EFAC] to-[#FFFFFF] rounded-full shadow-[0_0_12px_rgba(254,240,138,0.9)]"
            style={{
              width: isStarted ? '100%' : '4%',
              transition: 'width 2700ms cubic-bezier(0.2, 0.85, 0.4, 1)',
            }}
          />
        </div>

        {/* Status Line with Cartoon Star */}
        <div className="h-6 flex items-center justify-center gap-2">
          <img 
            src="/assets/cartoon_ui/green/star.png" 
            alt="Status" 
            className="w-4 h-4 object-contain animate-spin brightness-125" 
          />
          <p className="text-xs sm:text-sm font-bold font-mono tracking-widest text-white uppercase drop-shadow transition-opacity duration-200">
            {SPLASH_STATUS_MESSAGES[msgIndex]}
          </p>
        </div>
      </div>
    </motion.div>
  );
});
IsolatedSplashStep.displayName = 'IsolatedSplashStep';

// ----------------------------------------------------------------------------
// MAIN ONBOARDING FLOW
// ----------------------------------------------------------------------------
export default function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const [step, setStep] = useState<number>(1);
  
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
    if (clean.toLowerCase().startsWith('player_')) {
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

  // Auto-Login & Existing Account Direct Bypass
  useEffect(() => {
    if (authenticated && user && ready) {
      const walletAddr = user.wallet?.address || address;

      if (walletAddr) {
        const isPrivySocialOrEmbedded = Boolean(
          user.google ||
            user.twitter ||
            user.farcaster ||
            user.discord ||
            user.email ||
            user.apple ||
            user.github ||
            user.wallet?.walletClientType === 'privy'
        );
        api.auth.verifyWallet(walletAddr, undefined, undefined, undefined, false, isPrivySocialOrEmbedded)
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
              const existingClean = data.user?.username && !data.user.username.startsWith('player_') ? data.user.username : '';
              setUsername(existingClean);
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
    const cleanUsername = username.trim().replace(/[@\s]/g, '');
    if (!cleanUsername || cleanUsername.length < 3 || cleanUsername.toLowerCase().startsWith('player_')) {
      toast.error('Please choose a custom gamer tag (3+ characters, cannot start with player_)');
      return;
    }
    setIsSubmitting(true);
    playSound('button');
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
        await api.auth.verifyWallet(walletAddr, NETWORK_CHAIN_ID, cleanUsername, chosenAvatarUrl, false, true);
      } catch (err) {
        console.warn('Could not sync profile to backend:', err);
      }
    }

    toast.success(`Profile Created! Welcome, @${cleanUsername}`, { icon: '🚀' });
    setIsSubmitting(false);
    onComplete();
  };

  return (
    <div className="fixed inset-0 w-full h-[100dvh] flex flex-col justify-center items-center select-none font-sans overflow-hidden z-50 bg-gradient-to-b from-[#74B816] via-[#5C940D] to-[#3F6212] text-[#0F172A]">
      
      {/* Soft Lush Radial Glow Backing (No grid lines) */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div 
          className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full pointer-events-none opacity-40"
          style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0) 70%)' }}
        />
      </div>

      {/* Main Viewport Stage - Perfectly Centered */}
      <main className="w-full max-w-lg mx-auto px-4 sm:px-6 flex flex-col justify-center items-center relative z-10 my-auto">
        <AnimatePresence mode="wait">
          
          {/* ======================================================== */}
          {/* 01. CLEAN LUSH OPENING SPLASH                            */}
          {/* ======================================================== */}
          {step === 1 && (
            <IsolatedSplashStep onDone={() => setStep(2)} />
          )}

          {/* ======================================================== */}
          {/* 02. CENTERED GET STARTED MODAL                           */}
          {/* ======================================================== */}
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="w-full max-w-md sm:max-w-lg md:max-w-xl p-6 sm:p-8 md:p-10 rounded-3xl bg-white/95 border-2 border-[#86EFAC] shadow-[0_16px_50px_rgba(22,163,74,0.18)] backdrop-blur-2xl text-center space-y-6 mx-auto relative overflow-hidden"
            >
              {/* Header */}
              <div className="space-y-1.5">
                <h3 className="text-2xl sm:text-3xl md:text-4xl font-black text-[#064E3B] uppercase tracking-tight font-display">
                  GET STARTED
                </h3>
                <p className="text-xs sm:text-sm md:text-base font-medium text-[#475569]">
                  Sign up with your Web3 wallet or social accounts.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3.5 pt-1">
                {/* Primary CTA: Sign in with Wallet / Socials */}
                <button
                  onClick={handleAuthAction}
                  className="w-full py-4 px-4 sm:px-6 rounded-2xl font-game font-black text-xs sm:text-sm md:text-base uppercase tracking-wider transition-all active:translate-y-1 flex items-center justify-center gap-2.5 sm:gap-3 bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white border-2 border-[#86EFAC] shadow-[0_5px_0_#15803D,0_12px_25px_rgba(22,163,74,0.35)] hover:brightness-105"
                >
                  <img 
                    src="/assets/cartoon_ui/green/star.png" 
                    alt="Star" 
                    className="w-5 h-5 sm:w-6 sm:h-6 object-contain drop-shadow-md flex-shrink-0" 
                  />
                  <span className="tracking-wide uppercase drop-shadow truncate">Sign in with Wallet / Socials</span>
                </button>

                {/* Secondary Action: Login */}
                <button
                  onClick={handleAuthAction}
                  className="w-full py-3.5 px-4 rounded-2xl font-game font-bold text-xs sm:text-sm uppercase tracking-wider bg-[#F0FDF4] hover:bg-[#DCFCE7] border-2 border-[#86EFAC] text-[#15803D] transition-all flex items-center justify-center gap-2 active:translate-y-0.5 shadow-sm"
                >
                  <img src="/assets/cartoon_ui/green/forward.png" alt="Login" className="w-4 h-4 object-contain flex-shrink-0" />
                  <span>Login with Existing Account</span>
                </button>

                {/* Tertiary Action: Login as Guest */}
                <div className="pt-2">
                  <button
                    onClick={() => {
                      playSound('button');
                      setStep(3);
                    }}
                    className="text-xs sm:text-sm font-semibold text-[#64748B] hover:text-[#15803D] transition-colors inline-flex items-center gap-1.5"
                  >
                    <span>Continue without wallet?</span>
                    <strong className="text-[#15803D] underline underline-offset-2">Login as guest</strong>
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] text-center">
                <span className="text-[10px] sm:text-xs uppercase font-mono font-bold tracking-wider text-[#94A3B8]">
                  POWERED BY BASE • PRIVY • OPENSEA • DISCORD
                </span>
              </div>
            </motion.div>
          )}

          {/* ======================================================== */}
          {/* 03. CHOOSE CHAMPION (CHARACTER SELECT SCREEN)            */}
          {/* ======================================================== */}
          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="w-full max-w-lg p-5 sm:p-6 rounded-3xl bg-white/95 border-2 border-[#86EFAC] shadow-[0_12px_40px_rgba(22,163,74,0.18)] backdrop-blur-2xl mx-auto flex flex-col justify-between"
            >
              {/* Header with Back Button */}
              <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
                <button
                  onClick={() => setStep(2)}
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
                >
                  <img 
                    src="/assets/cartoon_ui/green/backward.png" 
                    alt="Back" 
                    className="w-full h-full object-contain" 
                  />
                </button>
                <div className="text-center">
                  <h2 className="text-lg md:text-xl font-black uppercase tracking-tight text-[#064E3B] font-display">
                    Select Your Champion
                  </h2>
                  <p className="text-[11px] text-[#64748B]">
                    Choose your verified OpenSea on-chain avatar
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#15803D]">
                  2 / 3
                </span>
              </div>

              {/* Character Selection Matrix */}
              <div className="py-3">
                {/* Selected Champion Summary Card */}
                <div className="p-2.5 rounded-2xl bg-[#F0FDF4] border border-[#86EFAC] flex items-center gap-3 mb-3 shadow-sm">
                  <div className="w-12 h-12 rounded-xl p-1 flex-shrink-0 border-2 border-[#22C55E] bg-white overflow-hidden shadow-sm">
                    <img 
                      src={selectedAvatar.image} 
                      alt={selectedAvatar.name} 
                      onError={(e: any) => { e.target.src = selectedAvatar.fallbackImage; }}
                      className="w-full h-full object-cover rounded-lg" 
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-bold truncate text-[#064E3B]">{selectedAvatar.name}</span>
                      <span className="text-[9px] font-mono font-bold uppercase text-[#92400E] bg-[#FEF3C7] px-1.5 py-0.5 rounded flex-shrink-0 border border-[#FCD34D]">
                        {selectedAvatar.badge}
                      </span>
                    </div>
                    <p className="text-[10px] sm:text-xs truncate text-[#475569]">{selectedAvatar.specialty}</p>
                  </div>
                </div>

                {/* Responsive Roster Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[36vh] overflow-y-auto pr-1">
                  {DEFAULT_NFT_AVATARS.map((champ) => {
                    const isSelected = selectedAvatar.id === champ.id;
                    return (
                      <div
                        key={champ.id}
                        onClick={() => handleSelectAvatar(champ)}
                        className={`relative rounded-2xl p-1.5 flex flex-col items-center justify-between text-center cursor-pointer transition-all duration-200 border-2 ${
                          isSelected 
                            ? 'border-[#22C55E] bg-[#DCFCE7] ring-2 ring-[#22C55E] scale-102 shadow-md z-10' 
                            : 'border-[#E2E8F0] hover:border-[#86EFAC] bg-white'
                        }`}
                      >
                        {isSelected && (
                          <div className="absolute -top-1.5 -right-1.5 z-20 w-4 h-4 rounded-full bg-[#16A34A] text-white flex items-center justify-center text-[10px] font-black shadow">
                            ✓
                          </div>
                        )}

                        <div className="w-full h-16 sm:h-18 rounded-xl overflow-hidden p-0.5 bg-[#F8FAFC] border border-[#E2E8F0] my-1">
                          <img
                            src={champ.image}
                            alt={champ.name}
                            onError={(e: any) => { e.target.src = champ.fallbackImage; }}
                            className="w-full h-full object-cover rounded-lg"
                          />
                        </div>

                        <div className="w-full space-y-0.5 pt-0.5">
                          <h4 className="text-[10px] font-bold truncate text-[#064E3B]">{champ.name}</h4>
                          <span className="text-[8px] font-mono text-[#64748B] block truncate">{champ.collection}</span>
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
                  className="w-full py-3.5 px-5 rounded-2xl font-game font-black text-sm uppercase tracking-wider transition-all active:translate-y-1 flex items-center justify-center gap-3 bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white border-2 border-[#86EFAC] shadow-[0_5px_0_#15803D,0_10px_25px_rgba(22,163,74,0.35)] hover:brightness-105"
                >
                  <img 
                    src="/assets/cartoon_ui/green/play.png" 
                    alt="Continue" 
                    className="w-6 h-6 object-contain drop-shadow-md" 
                  />
                  <span className="drop-shadow-sm">Continue to Battle License</span>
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
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="w-full max-w-md p-5 sm:p-6 rounded-3xl bg-white/95 border-2 border-[#86EFAC] shadow-[0_12px_40px_rgba(22,163,74,0.18)] backdrop-blur-2xl mx-auto flex flex-col justify-between"
            >
              {/* Header with Back Button */}
              <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
                <button
                  onClick={() => setStep(3)}
                  className="w-9 h-9 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
                >
                  <img 
                    src="/assets/cartoon_ui/green/backward.png" 
                    alt="Back" 
                    className="w-full h-full object-contain" 
                  />
                </button>
                <div className="text-center">
                  <h2 className="text-lg md:text-xl font-black uppercase tracking-tight text-[#064E3B] font-display">
                    Choose Username
                  </h2>
                  <p className="text-[11px] text-[#64748B]">
                    Your gamer identity across all Chess, Checkers & Ludo matches
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-[#15803D]">
                  Final Step
                </span>
              </div>

              <div className="py-4 space-y-4 text-center max-w-xs mx-auto w-full">
                {/* Real NFT Avatar Preview */}
                <div className="relative w-24 h-24 sm:w-28 sm:h-28 mx-auto">
                  <div className="w-full h-full rounded-2xl p-1 flex items-center justify-center overflow-hidden border-2 border-[#22C55E] bg-[#F0FDF4] shadow-md">
                    <img 
                      src={selectedAvatar.image} 
                      alt={selectedAvatar.name}
                      onError={(e: any) => { e.target.src = selectedAvatar.fallbackImage; }}
                      className="w-full h-full object-cover rounded-xl" 
                    />
                  </div>
                  <div className="absolute -bottom-2 -right-2 px-2 py-0.5 rounded-lg text-white text-[10px] font-black shadow-md flex items-center gap-1 bg-[#16A34A] border border-[#86EFAC]">
                    <img 
                      src="/assets/cartoon_ui/yellow/star.png" 
                      alt="Star" 
                      className="w-3.5 h-3.5 object-contain" 
                    />
                    LVL 1
                  </div>
                </div>

                <div className="space-y-0.5">
                  <h3 className="text-sm font-bold text-[#064E3B]">{selectedAvatar.name}</h3>
                  <span className="text-xs font-semibold text-[#15803D]">{selectedAvatar.collection}</span>
                </div>

                {/* Username Input */}
                <div className="w-full space-y-1.5">
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-black text-[#16A34A]">@</span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.replace(/[@\s]/g, ''))}
                      className={`w-full font-black rounded-2xl py-3 pl-8 pr-9 outline-none text-sm shadow-inner transition-colors border-2 ${
                        usernameStatus === 'taken'
                          ? 'bg-red-50 border-red-500 text-red-900 focus:border-red-400'
                          : usernameStatus === 'available'
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-900 focus:border-emerald-400'
                          : username.length > 0 && username.length < 3
                          ? 'bg-amber-50 border-amber-500 text-amber-900 focus:border-amber-400'
                          : 'bg-[#F8FAFC] border-[#CBD5E1] focus:border-[#22C55E] text-[#0F172A]'
                      }`}
                      placeholder="GrandMaster99"
                      autoFocus
                      maxLength={16}
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2">
                      {usernameStatus === 'checking' && (
                        <div className="w-4 h-4 border-2 border-[#16A34A] border-t-transparent rounded-full animate-spin" />
                      )}
                      {usernameStatus === 'available' && (
                        <span className="text-sm font-bold text-[#16A34A]">✓</span>
                      )}
                      {usernameStatus === 'taken' && (
                        <span className="text-sm font-bold text-red-500">✕</span>
                      )}
                    </div>
                  </div>

                  {/* Real-time Status Message without AI emojis */}
                  <div className="text-[11px] font-bold">
                    {username.trim().toLowerCase().startsWith('player_') ? (
                      <span className="text-amber-600">
                        Default &quot;player_&quot; handles are not allowed. Please choose a custom gamer tag!
                      </span>
                    ) : usernameStatus === 'taken' ? (
                      <span className="text-red-500">@{username} is already taken. Please choose another.</span>
                    ) : usernameStatus === 'available' ? (
                      <span className="text-[#16A34A]">@{username} is available!</span>
                    ) : username.length > 0 && username.length < 3 ? (
                      <span className="text-[#D97706]">
                        Username must be at least 3 characters long ({username.length}/16)
                      </span>
                    ) : (
                      <span className="text-[#64748B]">
                        3–16 characters • Choose your unique gamer handle
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Large Enter Arena CTA */}
              <div className="pt-2">
                <button
                  onClick={handleFinish}
                  disabled={
                    isSubmitting ||
                    !username.trim() ||
                    username.trim().length < 3 ||
                    username.trim().toLowerCase().startsWith('player_') ||
                    usernameStatus === 'taken' ||
                    usernameStatus === 'invalid'
                  }
                  className="w-full py-3.5 px-5 rounded-2xl font-game font-black text-sm uppercase tracking-wider transition-all active:translate-y-1 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-3 bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white border-2 border-[#86EFAC] shadow-[0_5px_0_#15803D,0_10px_25px_rgba(22,163,74,0.35)] hover:brightness-105"
                >
                  <img 
                    src="/assets/cartoon_ui/green/play.png" 
                    alt="Enter Arena" 
                    className="w-6 h-6 object-contain drop-shadow-md" 
                  />
                  <span className="drop-shadow-sm">{isSubmitting ? 'Entering Arena...' : 'Enter Arena ➔'}</span>
                </button>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </main>

    </div>
  );
}
