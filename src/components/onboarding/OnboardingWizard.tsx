import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Wallet,
  Twitter,
  ArrowLeft,
  Check,
  Circle
} from 'lucide-react';
import Button from '@/components/ui/Button';
import { usePrivy } from '@privy-io/react-auth';
import { useAccount } from 'wagmi';
import toast from 'react-hot-toast';
import { setCustomOnboardingUsername, getCustomOnboardingUsername } from '@/utils/user';
import { api } from '@/lib/api';

// Custom SVG Icons for authentic Web3 & Board matching
function FarcasterIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 1000 1000" fill="currentColor">
      <path d="M257.778 155.556h484.444v688.889h-72.222V600H330v244.444h-72.222V155.556zm114.444 114.444v183.333h255.556V270H372.222z"/>
    </svg>
  );
}

function ChessIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2a2 2 0 0 0-2 2v2H8a2 2 0 0 0-2 2v4l3 3v5h6v-5l3-3V8a2 2 0 0 0-2-2h-4V4a2 2 0 0 0-2-2z"/>
      <path d="M6 22h12"/>
    </svg>
  );
}

function LudoIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="18" x="3" y="3" rx="2"/>
      <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor"/>
      <circle cx="15.5" cy="8.5" r="1.5" fill="currentColor"/>
      <circle cx="8.5" cy="15.5" r="1.5" fill="currentColor"/>
      <circle cx="15.5" cy="15.5" r="1.5" fill="currentColor"/>
    </svg>
  );
}

function SnookerIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9"/>
      <circle cx="10" cy="10" r="2" fill="currentColor"/>
      <circle cx="14" cy="14" r="2" fill="currentColor"/>
    </svg>
  );
}

function ArcadeIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="14" x="2" y="5" rx="2"/>
      <line x1="6" x2="10" y1="12" y2="12"/>
      <line x1="8" x2="8" y1="10" y2="14"/>
      <circle cx="15" cy="11" r="1" fill="currentColor"/>
      <circle cx="18" cy="13" r="1" fill="currentColor"/>
    </svg>
  );
}

interface OnboardingWizardProps {
  onComplete?: () => void;
  initialStep?: number;
}

export default function OnboardingWizard({ onComplete, initialStep = 1 }: OnboardingWizardProps) {
  const router = useRouter();
  const [step, setStep] = useState<number>(initialStep);
  const [splashProgress, setSplashProgress] = useState<number>(0);
  
  // User Form State
  const [username, setUsername] = useState<string>('');
  const [selectedGames, setSelectedGames] = useState<string[]>(['ludo', 'checkers', 'arcade']);

  const { login, authenticated, user, ready } = usePrivy();
  const { isConnected, address } = useAccount();

  // Step 1: Splash screen loader simulation
  useEffect(() => {
    if (step === 1) {
      const interval = setInterval(() => {
        setSplashProgress((prev) => {
          if (prev >= 100) {
            clearInterval(interval);
            setTimeout(() => setStep(2), 250);
            return 100;
          }
          return prev + 10;
        });
      }, 50);
      return () => clearInterval(interval);
    }
  }, [step]);

  // Returning user automatic progression
  useEffect(() => {
    if (authenticated && user && ready) {
      const storedCustomUsername = getCustomOnboardingUsername();
      const walletAddr = user.wallet?.address || address;

      if (storedCustomUsername) {
        sessionStorage.setItem('bsf_onboarding_done', 'true');
        toast.success(`Welcome back, @${storedCustomUsername}!`);
        if (onComplete) onComplete();
        else router.push('/');
        return;
      }

      if (walletAddr) {
        api.auth.verifyWallet(walletAddr, 84532)
          .then((data) => {
            if (data.user?.username && !data.user.username.startsWith('player_')) {
              setCustomOnboardingUsername(data.user.username);
              sessionStorage.setItem('bsf_onboarding_done', 'true');
              toast.success(`Welcome back, @${data.user.username}!`);
              if (onComplete) onComplete();
              else router.push('/');
            } else {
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
  }, [authenticated, user, ready, address, step, onComplete, router]);

  const handleConnect = (method: 'x' | 'farcaster' | 'wallet') => {
    if (!authenticated) {
      try {
        login();
      } catch (e) {
        console.error(e);
        setStep(4);
      }
    } else {
      const storedCustomUsername = getCustomOnboardingUsername();
      if (storedCustomUsername) {
        sessionStorage.setItem('bsf_onboarding_done', 'true');
        if (onComplete) onComplete();
        else router.push('/');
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

  const handleFinish = () => {
    if (typeof window !== 'undefined') {
      const cleanUsername = username.trim();
      sessionStorage.setItem('bsf_onboarding_done', 'true');
      setCustomOnboardingUsername(cleanUsername);
    }
    toast.success("Welcome to Base Sport Fantasy!");
    if (onComplete) {
      onComplete();
    } else {
      router.push('/');
    }
  };

  return (
    <div className="min-h-screen bg-[#080C14] text-white flex flex-col items-center justify-center p-4 selection:bg-[#2F69FF]/30">
      
      {/* Top Header Label */}
      <div className="w-full max-w-sm flex items-center justify-between mb-3 px-1">
        <span className="text-xs font-bold text-[#2F69FF] tracking-wider uppercase flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#2F69FF] animate-pulse" /> 02. ONBOARDING & HOME EXPERIENCE
        </span>
        <span className="text-xs text-[#64748B] font-medium">
          Step {step} of 6
        </span>
      </div>

      {/* Main Single Mobile Frame Container (Matching exact aspect ratio & borders) */}
      <div className="relative w-full max-w-sm h-[560px] rounded-3xl bg-[#080C14] border border-[#1F2D4A] p-6 shadow-2xl flex flex-col justify-between overflow-hidden">
        
        {/* ======================================================== */}
        {/* 01. SPLASH SCREEN */}
        {/* ======================================================== */}
        {step === 1 && (
          <div className="flex flex-col h-full justify-between animate-in fade-in duration-300">
            {/* Top Badge */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-[#2F69FF]">01</span>
              <span className="text-xs font-bold text-white">Splash</span>
            </div>

            {/* Center Emblem */}
            <div className="flex flex-col items-center justify-center my-auto space-y-4">
              <div className="relative w-28 h-28 flex items-center justify-center">
                {/* Glowing Outer Rings */}
                <div className="absolute inset-0 rounded-full border border-[#2F69FF]/30 animate-spin" style={{ animationDuration: '10s' }} />
                <div className="absolute inset-2 rounded-full border-2 border-dashed border-[#2F69FF]/60" />
                <div className="absolute inset-0 rounded-full bg-[#2F69FF]/10 blur-xl" />

                {/* Center BSF Emblem */}
                <div className="relative z-10 text-center">
                  <span className="text-3xl font-black italic tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white via-[#40A2FF] to-[#2F69FF] drop-shadow-[0_0_15px_rgba(47,105,255,0.8)]">
                    BSF
                  </span>
                </div>
              </div>

              <div className="text-center pt-1">
                <span className="text-xs font-bold tracking-[0.25em] text-white uppercase block">
                  BASE SPORT FANTASY
                </span>
              </div>
            </div>

            {/* Bottom Progress */}
            <div className="text-center space-y-2 pb-2">
              <span className="text-xs font-medium text-[#94A3B8] block">
                Loading...
              </span>
              <div className="w-40 mx-auto h-1.5 rounded-full bg-[#131C31] overflow-hidden border border-[#1F2D4A]/50">
                <div 
                  className="h-full bg-[#2F69FF] rounded-full transition-all duration-100 shadow-[0_0_10px_rgba(47,105,255,0.8)]"
                  style={{ width: `${splashProgress}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 02. WELCOME SCREEN */}
        {/* ======================================================== */}
        {step === 2 && (
          <div className="flex flex-col h-full justify-between text-center animate-in fade-in duration-200">
            {/* Top Badge */}
            <div className="flex items-center gap-1.5 text-left">
              <span className="text-xs font-bold text-[#2F69FF]">02</span>
              <span className="text-xs font-bold text-white">Welcome</span>
            </div>

            {/* Center Content */}
            <div className="my-auto space-y-3">
              <h1 className="text-2xl font-black tracking-tight text-white leading-tight">
                PLAY <br />
                COMPETE <br />
                EARN <br />
                REPRESENT
              </h1>
              <p className="text-xs text-[#94A3B8] leading-relaxed max-w-[220px] mx-auto pt-1">
                Join the ultimate gaming platform on Base.
              </p>
            </div>

            {/* Bottom Actions */}
            <div className="space-y-3">
              <button
                onClick={() => setStep(3)}
                className="w-full bg-[#2F69FF] hover:bg-[#2557D6] text-white font-semibold py-3.5 rounded-xl text-sm transition-all duration-150 active:scale-[0.98] shadow-sm"
              >
                Get Started
              </button>

              <p className="text-xs text-[#94A3B8]">
                Already have an account?{' '}
                <button 
                  onClick={() => setStep(3)}
                  className="text-[#2F69FF] hover:underline font-semibold"
                >
                  Log in
                </button>
              </p>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 03. CONNECT SCREEN */}
        {/* ======================================================== */}
        {step === 3 && (
          <div className="flex flex-col h-full justify-between animate-in fade-in duration-200">
            {/* Top Badge */}
            <div className="flex items-center gap-1.5 text-left">
              <span className="text-xs font-bold text-[#2F69FF]">03</span>
              <span className="text-xs font-bold text-white">Connect</span>
            </div>

            {/* Header */}
            <div className="text-center pt-2">
              <h2 className="text-base font-bold text-white leading-snug">
                Choose how you <br /> want to continue
              </h2>
            </div>

            {/* Middle Options */}
            <div className="space-y-3 my-auto">
              
              {/* Option 1: Continue with X */}
              <button
                onClick={() => handleConnect('x')}
                className="w-full p-3 rounded-xl bg-[#0E1424] border border-[#1F2D4A] hover:border-[#2F69FF]/50 transition-colors flex items-center justify-start gap-3 touch-target"
              >
                <div className="w-7 h-7 rounded-lg bg-[#2A1D4E] flex items-center justify-center flex-shrink-0">
                  <Twitter className="w-3.5 h-3.5 text-white fill-white" />
                </div>
                <span className="text-xs font-semibold text-white">Continue with X</span>
              </button>

              {/* Option 2: Continue with Farcaster (Purple Button) */}
              <button
                onClick={() => handleConnect('farcaster')}
                className="w-full p-3 rounded-xl bg-[#8A43FF] hover:bg-[#7A33EF] transition-colors flex items-center justify-start gap-3 text-white touch-target shadow-sm"
              >
                <div className="w-7 h-7 rounded-lg bg-black/20 flex items-center justify-center flex-shrink-0">
                  <FarcasterIcon className="w-4 h-4 text-white" />
                </div>
                <span className="text-xs font-semibold text-white">Continue with Farcaster</span>
              </button>

              {/* Option 3: Connect Wallet */}
              <button
                onClick={() => handleConnect('wallet')}
                className="w-full p-3 rounded-xl bg-[#0E1424] border border-[#1F2D4A] hover:border-[#2F69FF]/50 transition-colors flex items-center justify-start gap-3 touch-target"
              >
                <div className="w-7 h-7 rounded-lg bg-[#1B1A3F] flex items-center justify-center flex-shrink-0">
                  <Wallet className="w-3.5 h-3.5 text-[#40A2FF]" />
                </div>
                <span className="text-xs font-semibold text-white">Connect Wallet</span>
              </button>

            </div>

            {/* Bottom Caption */}
            <div className="text-center pb-1">
              <p className="text-[11px] text-[#64748B] leading-tight">
                We don&apos;t post without <br /> your permission.
              </p>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 04. USERNAME SCREEN */}
        {/* ======================================================== */}
        {step === 4 && (
          <div className="flex flex-col h-full justify-between animate-in fade-in duration-200">
            {/* Top Badge */}
            <div className="flex items-center gap-1.5 text-left">
              <span className="text-xs font-bold text-[#2F69FF]">04</span>
              <span className="text-xs font-bold text-white">Username</span>
            </div>

            {/* Center Content */}
            <div className="my-auto space-y-4 text-center">
              <h2 className="text-base font-bold text-white">
                Choose your <br /> username
              </h2>

              <div className="w-full">
                <input
                  type="text"
                  value={`@${username}`}
                  onChange={(e) => setUsername(e.target.value.replace(/[@\s]/g, ''))}
                  className="w-full bg-[#0E1424] border border-[#1F2D4A] focus:border-[#2F69FF] text-white text-center font-medium rounded-xl py-3 px-4 outline-none text-sm"
                  placeholder="@username"
                  autoFocus
                />
                <p className="text-xs text-[#64748B] mt-2">
                  This will be your identity in BSF
                </p>
              </div>
            </div>

            {/* Bottom CTA */}
            <div>
              <button
                onClick={() => setStep(5)}
                disabled={!username.trim()}
                className="w-full bg-[#2F69FF] hover:bg-[#2557D6] text-white font-semibold py-3.5 rounded-xl text-sm transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 05. INTERESTS SCREEN */}
        {/* ======================================================== */}
        {step === 5 && (
          <div className="flex flex-col h-full justify-between animate-in fade-in duration-200">
            {/* Top Badge */}
            <div className="flex items-center gap-1.5 text-left">
              <span className="text-xs font-bold text-[#2F69FF]">05</span>
              <span className="text-xs font-bold text-white">Interests</span>
            </div>

            {/* Header */}
            <div className="text-center pt-1">
              <h2 className="text-base font-bold text-white">
                What do you play?
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Select all that interest you
              </p>
            </div>

            {/* Game Options Stack */}
            <div className="space-y-2.5 my-auto">
              {[
                { id: 'chess', name: 'Chess', icon: <ChessIcon className="w-3.5 h-3.5 text-white" /> },
                { id: 'ludo', name: 'Ludo', icon: <LudoIcon className="w-3.5 h-3.5 text-white" /> },
                { id: 'checkers', name: 'Checkers', icon: <ArcadeIcon className="w-3.5 h-3.5 text-white" /> },
                { id: 'arcade', name: 'Arcade', icon: <ArcadeIcon className="w-3.5 h-3.5 text-white" /> },
              ].map((game) => {
                const isChecked = selectedGames.includes(game.id);
                return (
                  <div
                    key={game.id}
                    onClick={() => handleGameToggle(game.id)}
                    className="p-2.5 rounded-xl bg-[#0E1424] border border-[#1F2D4A] hover:border-[#2F69FF]/50 transition-colors flex items-center justify-between cursor-pointer touch-target"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 rounded-lg bg-[#2F69FF] flex items-center justify-center flex-shrink-0">
                        {game.icon}
                      </div>
                      <span className="text-xs font-semibold text-white">{game.name}</span>
                    </div>

                    <div className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors ${
                      isChecked ? 'bg-[#2F69FF] text-white' : 'border border-[#1F2D4A]'
                    }`}>
                      {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom CTA */}
            <div>
              <button
                onClick={() => setStep(6)}
                disabled={selectedGames.length === 0}
                className="w-full bg-[#2F69FF] hover:bg-[#2557D6] text-white font-semibold py-3.5 rounded-xl text-sm transition-all duration-150 active:scale-[0.98] disabled:opacity-50"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* 06. READY SCREEN */}
        {/* ======================================================== */}
        {step === 6 && (
          <div className="flex flex-col h-full justify-between text-center animate-in fade-in duration-300">
            {/* Top Badge */}
            <div className="flex items-center gap-1.5 text-left">
              <span className="text-xs font-bold text-[#2F69FF]">06</span>
              <span className="text-xs font-bold text-white">Ready</span>
            </div>

            {/* Center Trophy Illustration */}
            <div className="my-auto space-y-4">
              <div className="relative w-28 h-28 mx-auto flex items-center justify-center">
                <img
                  src="/images/gold_trophy.jpg"
                  alt="Gold Trophy"
                  className="w-full h-full object-contain drop-shadow-[0_0_20px_rgba(250,204,21,0.5)]"
                  onError={(e) => {
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                  }}
                />
                <Trophy className="w-16 h-16 text-[#FACC15] drop-shadow-[0_0_20px_rgba(250,204,21,0.6)] hidden only:block" />
              </div>

              <div>
                <h2 className="text-lg font-bold text-white">
                  You&apos;re all set!
                </h2>
                <p className="text-xs text-[#94A3B8] leading-relaxed max-w-[200px] mx-auto mt-1">
                  Time to play, compete and represent your community.
                </p>
              </div>
            </div>

            {/* Bottom CTA */}
            <div>
              <button
                onClick={handleFinish}
                className="w-full bg-[#2F69FF] hover:bg-[#2557D6] text-white font-semibold py-3.5 rounded-xl text-sm transition-all duration-150 active:scale-[0.98] shadow-sm"
              >
                Enter BSF
              </button>
            </div>
          </div>
        )}

      </div>

      {/* Bottom Step Indicator Navigation Dots */}
      <div className="flex items-center gap-2 mt-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <button
            key={i}
            onClick={() => setStep(i)}
            className={`h-1.5 rounded-full transition-all duration-200 ${
              step === i ? 'w-6 bg-[#2F69FF]' : 'w-2 bg-[#1F2D4A] hover:bg-[#94A3B8]'
            }`}
            title={`Step ${i}`}
          />
        ))}
      </div>

    </div>
  );
}
