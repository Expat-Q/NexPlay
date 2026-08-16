import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Trophy, 
  ArrowLeft,
  Check,
  Sparkles
} from 'lucide-react';
import { usePrivy } from '@privy-io/react-auth';
import { useAccount } from 'wagmi';
import toast from 'react-hot-toast';
import { setCustomOnboardingUsername, getCustomOnboardingUsername } from '@/utils/user';
import { api } from '@/lib/api';

export interface OnboardingFlowProps {
  onComplete: () => void;
}

export default function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  // Step 1: Splash, Step 2: Welcome, Step 4: Username, Step 5: Interests, Step 6: Ready
  const [step, setStep] = useState<number>(1);
  const [splashProgress, setSplashProgress] = useState<number>(0);
  
  const [username, setUsername] = useState<string>('');
  const [selectedGames, setSelectedGames] = useState<string[]>(['ludo', 'checkers', 'arcade']);

  const { login, authenticated, user, ready } = usePrivy();
  const { isConnected, address } = useAccount();

  // Step 1: Splash progress bar animation
  useEffect(() => {
    if (step === 1) {
      const interval = setInterval(() => {
        setSplashProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            setTimeout(() => setStep(2), 200);
            return 100;
          }
          return prev + 15;
        });
      }, 40);
      return () => clearInterval(interval);
    }
  }, [step]);

  // When user finishes Privy login, detect if returning user with existing profile vs new user
  useEffect(() => {
    if (authenticated && user && ready) {
      const storedCustomUsername = getCustomOnboardingUsername();
      const walletAddr = user.wallet?.address || address;

      if (storedCustomUsername) {
        // Returning user already has their chosen username -> automatically enter!
        localStorage.setItem('bsf_onboarding_completed', 'true');
        sessionStorage.setItem('bsf_onboarding_done', 'true');
        toast.success(`Welcome back, @${storedCustomUsername}!`);
        onComplete();
        return;
      }

      if (walletAddr) {
        api.auth.verifyWallet(walletAddr, 84532)
          .then((data) => {
            if (data.user?.username && !data.user.username.startsWith('player_') && !data.user.username.startsWith('user_')) {
              setCustomOnboardingUsername(data.user.username);
              localStorage.setItem('bsf_onboarding_completed', 'true');
              sessionStorage.setItem('bsf_onboarding_done', 'true');
              toast.success(`Welcome back, @${data.user.username}!`);
              onComplete();
            } else {
              // Brand new user without a custom username yet -> proceed to choose username
              setUsername(data.user?.username || `user_${walletAddr.slice(2, 6)}`);
              if (step <= 2) setStep(4);
            }
          })
          .catch(() => {
            if (step <= 2) setStep(4);
          });
      } else {
        if (step <= 2) setStep(4);
      }
    }
  }, [authenticated, user, ready, address, step, onComplete]);

  // Clicking "Get Started" or "Log In" directly opens Privy Login Modal
  const handleGetStarted = () => {
    if (!authenticated) {
      try {
        login();
      } catch (e) {
        console.error('Privy login error:', e);
        setStep(4);
      }
    } else {
      const storedCustomUsername = getCustomOnboardingUsername();
      if (storedCustomUsername) {
        sessionStorage.setItem('bsf_onboarding_done', 'true');
        onComplete();
      } else {
        setStep(4);
      }
    }
  };

  const handleGameToggle = (gameId: string) => {
    setSelectedGames((prev) => 
      prev.includes(gameId) 
        ? prev.filter((g) => g !== gameId)
        : [...prev, gameId]
    );
  };

  const handleFinish = async () => {
    const cleanUsername = username.trim();
    if (typeof window !== 'undefined') {
      localStorage.setItem('bsf_onboarding_completed', 'true');
      sessionStorage.setItem('bsf_onboarding_done', 'true');
      if (cleanUsername) {
        setCustomOnboardingUsername(cleanUsername);
      }
    }

    const walletAddr = user?.wallet?.address || address;
    if (walletAddr && cleanUsername) {
      try {
        await api.auth.verifyWallet(walletAddr, 84532, cleanUsername);
      } catch (err) {
        console.warn('Could not sync custom username to backend:', err);
      }
    }

    toast.success("Welcome to Base Sport Fantasy!");
    onComplete();
  };

  const gameOptions = [
    { id: 'chess', name: 'Chess', image: '/images/chess_3d.jpg' },
    { id: 'ludo', name: 'Ludo', image: '/images/ludo_3d.jpg' },
    { id: 'checkers', name: 'Checkers', image: '/images/checkers_3d.jpg' },
    { id: 'arcade', name: 'Arcade', image: '/images/arcade_3d.jpg' },
  ];

  return (
    <div className="h-[100dvh] w-full bg-[#080C14] text-white flex flex-col justify-between max-w-md mx-auto p-6 select-none overflow-hidden font-sans">
      
      <AnimatePresence mode="wait">
        
        {/* ======================================================== */}
        {/* 01. SPLASH SCREEN */}
        {/* ======================================================== */}
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col h-full justify-between"
          >
            <div className="h-6" />

            <div className="flex flex-col items-center justify-center my-auto space-y-4">
              <motion.div 
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                className="relative w-28 h-28 flex items-center justify-center"
              >
                <div className="absolute inset-0 rounded-full border border-[#2F69FF]/30 animate-pulse" />
                <div className="absolute inset-2 rounded-full border-2 border-dashed border-[#2F69FF]/60 animate-spin" style={{ animationDuration: '20s' }} />
                <div className="absolute inset-0 rounded-full bg-[#2F69FF]/10 blur-xl" />

                <div className="relative z-10 text-center">
                  <span className="text-3xl font-black italic tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white via-[#40A2FF] to-[#2F69FF] drop-shadow-[0_0_15px_rgba(47,105,255,0.8)]">
                    BSF
                  </span>
                </div>
              </motion.div>

              <motion.div 
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="text-center pt-1"
              >
                <span className="text-xs font-bold tracking-[0.25em] text-white uppercase block">
                  BASE SPORT FANTASY
                </span>
              </motion.div>
            </div>

            <div className="text-center space-y-2 pb-6">
              <span className="text-xs font-medium text-[#A0AEC0] block">
                Loading...
              </span>
              <div className="w-40 mx-auto h-1.5 rounded-full bg-[#131C31] overflow-hidden">
                <div 
                  className="h-full bg-[#2F69FF] rounded-full transition-all duration-100 shadow-[0_0_10px_rgba(47,105,255,0.8)]"
                  style={{ width: `${splashProgress}%` }}
                />
              </div>
            </div>
          </motion.div>
        )}

        {/* ======================================================== */}
        {/* 02. WELCOME SCREEN (GET STARTED DIRECTLY OPENS PRIVY) */}
        {/* ======================================================== */}
        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col h-full justify-between text-center"
          >
            <div className="h-6" />

            <div className="my-auto space-y-3">
              <motion.h1 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="text-3xl font-black tracking-tight text-white leading-tight font-display-2"
              >
                PLAY <br />
                COMPETE <br />
                EARN <br />
                REPRESENT
              </motion.h1>
              <motion.p 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.15 }}
                className="text-xs text-[#A0AEC0] leading-relaxed max-w-[240px] mx-auto pt-1 font-body-sm"
              >
                Join the ultimate gaming platform on Base.
              </motion.p>
            </div>

            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="space-y-3 pb-4"
            >
              {/* Clicking Get Started directly invokes Privy native popup */}
              <button
                onClick={handleGetStarted}
                className="w-full bg-[#2F69FF] hover:bg-[#2557D6] text-white font-semibold py-3.5 rounded-xl text-sm transition-all duration-150 active:scale-[0.98] shadow-sm font-btn"
              >
                Get Started
              </button>

              <div className="flex items-center justify-center gap-4 text-xs text-[#A0AEC0]">
                <button 
                  onClick={handleGetStarted}
                  className="hover:text-white"
                >
                  Already have an account? <span className="text-[#2F69FF] font-semibold">Log in</span>
                </button>
                <span>•</span>
                <button
                  onClick={() => setStep(4)}
                  className="text-[#6B7280] hover:text-[#A0AEC0]"
                >
                  Guest mode
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {/* ======================================================== */}
        {/* 04. USERNAME SCREEN */}
        {/* ======================================================== */}
        {step === 4 && (
          <motion.div
            key="step4"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col h-full justify-between"
          >
            <div className="pt-2">
              <button
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 text-xs text-[#A0AEC0] hover:text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            </div>

            <div className="my-auto space-y-4 text-center w-full">
              <h2 className="text-lg font-bold text-white font-heading-2">
                Choose your <br /> username
              </h2>

              <div className="w-full max-w-xs mx-auto">
                <input
                  type="text"
                  value={`@${username}`}
                  onChange={(e) => setUsername(e.target.value.replace(/[@\s]/g, ''))}
                  className="w-full bg-[#0E1424] border border-[#1E293B] focus:border-[#2F69FF] text-white text-center font-semibold rounded-xl py-3.5 px-4 outline-none text-sm font-body"
                  placeholder="@username"
                  autoFocus
                />
                <p className="text-xs text-[#6B7280] mt-2 font-caption">
                  This will be your identity in BSF
                </p>
              </div>
            </div>

            <div className="pb-4">
              <button
                onClick={() => setStep(5)}
                disabled={!username.trim()}
                className="w-full bg-[#2F69FF] hover:bg-[#2557D6] text-white font-semibold py-3.5 rounded-xl text-sm transition-all duration-150 active:scale-[0.98] disabled:opacity-50 font-btn"
              >
                Continue
              </button>
            </div>
          </motion.div>
        )}

        {/* ======================================================== */}
        {/* 05. INTERESTS SCREEN (3D GAME ARTWORK) */}
        {/* ======================================================== */}
        {step === 5 && (
          <motion.div
            key="step5"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col h-full justify-between"
          >
            <div className="pt-2">
              <button
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1.5 text-xs text-[#A0AEC0] hover:text-white transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            </div>

            <div className="text-center pt-1">
              <h2 className="text-lg font-bold text-white font-heading-2">
                What do you play?
              </h2>
              <p className="text-xs text-[#A0AEC0] mt-0.5 font-body-sm">
                Select all that interest you
              </p>
            </div>

            {/* 3D Game Cards List */}
            <div className="space-y-2.5 my-auto w-full">
              {gameOptions.map((game, idx) => {
                const isChecked = selectedGames.includes(game.id);
                return (
                  <motion.div
                    key={game.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    onClick={() => handleGameToggle(game.id)}
                    className="p-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] hover:border-[#2F69FF]/50 transition-colors flex items-center justify-between cursor-pointer touch-target"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg overflow-hidden bg-[#080C14] border border-[#1E293B] flex-shrink-0">
                        <img
                          src={game.image}
                          alt={game.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-xs font-semibold text-white font-btn">{game.name}</span>
                    </div>

                    <div className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors ${
                      isChecked ? 'bg-[#2F69FF] text-white' : 'border border-[#1E293B]'
                    }`}>
                      {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </motion.div>
                );
              })}
            </div>

            <div className="pb-4">
              <button
                onClick={() => setStep(6)}
                disabled={selectedGames.length === 0}
                className="w-full bg-[#2F69FF] hover:bg-[#2557D6] text-white font-semibold py-3.5 rounded-xl text-sm transition-all duration-150 active:scale-[0.98] disabled:opacity-50 font-btn"
              >
                Continue
              </button>
            </div>
          </motion.div>
        )}

        {/* ======================================================== */}
        {/* 06. READY SCREEN */}
        {/* ======================================================== */}
        {step === 6 && (
          <motion.div
            key="step6"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col h-full justify-between text-center"
          >
            <div className="h-6" />

            <div className="my-auto space-y-4">
              <motion.div 
                initial={{ scale: 0.8, y: 10 }}
                animate={{ scale: 1, y: 0 }}
                transition={{ duration: 0.4, ease: "easeOut" }}
                className="relative w-32 h-32 mx-auto flex items-center justify-center"
              >
                <img
                  src="/images/gold_trophy.jpg"
                  alt="Gold Trophy"
                  className="w-full h-full object-contain drop-shadow-[0_0_25px_rgba(250,204,21,0.5)]"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                  }}
                />
                <Trophy className="w-20 h-20 text-[#FACC15] drop-shadow-[0_0_20px_rgba(250,204,21,0.6)] hidden only:block" />
              </motion.div>

              <div>
                <h2 className="text-xl font-bold text-white font-heading-2">
                  You&apos;re all set!
                </h2>
                <p className="text-xs text-[#A0AEC0] leading-relaxed max-w-[220px] mx-auto mt-1 font-body-sm">
                  Time to play, compete and represent your community.
                </p>
              </div>
            </div>

            <div className="pb-4">
              <button
                onClick={handleFinish}
                className="w-full bg-[#2F69FF] hover:bg-[#2557D6] text-white font-semibold py-3.5 rounded-xl text-sm transition-all duration-150 active:scale-[0.98] shadow-sm font-btn"
              >
                Enter BSF
              </button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>

    </div>
  );
}
