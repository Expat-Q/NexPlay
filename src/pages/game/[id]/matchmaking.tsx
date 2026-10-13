import React, { useState, useEffect, useRef, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { motion, AnimatePresence } from 'framer-motion';
import { useUser } from '@privy-io/react-auth';
import { useAccount } from 'wagmi';
import { resolveAppUsername, resolveAppAvatar, resolveEffectiveWalletAddress } from '@/utils/user';
import { useSocket } from '@/providers/SocketProvider';
import { toast } from 'react-hot-toast';
import { api } from '@/lib/api';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import { Clock, Shield, Sparkles, Trophy, UserCheck, Zap, Bot, ArrowLeft, X } from 'lucide-react';

const MAX_SEARCH_SECONDS = 60;

const SEARCHING_AVATARS = [
  '/images/nfts/lil_pudgy.png',
  '/assets/heroes/hero_rogue.png',
  '/images/nfts/based_fella.png',
  '/assets/heroes/hero_knight.png',
  '/images/nfts/cryptopunk.png',
  '/images/nfts/mfer.png',
  '/assets/heroes/hero_titan.png',
];

const GAME_TIPS: Record<string, string[]> = {
  chess: [
    'Control the center 4 squares (d4, e4, d5, e5) early for piece mobility.',
    'Knights excel in closed positions; Bishops dominate open diagonals.',
    'Castle early to safeguard your King and connect your Rooks.',
    'Always look for checks, captures, and threats on every move.',
  ],
  checkers: [
    'Advance pieces in pairs to protect against opponent jumps.',
    'Keep your back row intact as long as possible to block enemy Kings.',
    'Control the center dark squares to limit opponent mobility.',
    'Sacrificing 1 piece to set up a double or triple jump can win the game.',
  ],
  ludo: [
    'Prioritize bringing all tokens out of the yard as soon as you roll a 6.',
    'Keep your tokens on star-marked safe zones to avoid capture.',
    'Position tokens 1-6 spaces behind opponents to hunt them down.',
    'A balanced spread of tokens gives you more flexible move options.',
  ],
};

const CartoonVsBadge = ({ isLush }: { isLush: boolean }) => (
  <div className="flex flex-col items-center justify-center relative px-2">
    {/* Animated Ring */}
    <div
      className={`absolute w-18 h-18 rounded-full border border-dashed animate-spin ${
        isLush ? 'border-[#22C55E]/40' : 'border-[#00E5FF]/40'
      }`}
      style={{ animationDuration: '10s' }}
    />
    <div className="absolute w-14 h-14 rounded-full bg-[#FACC15]/20 animate-ping" style={{ animationDuration: '3s' }} />

    {/* 3D Tactile Cartoon VS Coin */}
    <div className="relative z-10 w-12 h-12 rounded-2xl bg-gradient-to-b from-[#FDE047] via-[#FACC15] to-[#EAB308] border-2 border-white shadow-[0_4px_0_#CA8A04,0_8px_16px_rgba(202,138,4,0.35)] flex flex-col items-center justify-center transform hover:scale-105 transition-transform">
      <span className="font-game font-black text-sm text-[#78350F] tracking-wider leading-none drop-shadow-sm">
        VS
      </span>
      <div className="w-3 h-3 mt-0.5">
        <img src="/assets/cartoon_ui/yellow/star.png" alt="star" className="w-full h-full object-contain" />
      </div>
    </div>
    <span
      className={`text-[9px] font-mono font-black uppercase tracking-wider mt-1 ${
        isLush ? 'text-[#166534]' : 'text-[#FACC15]'
      }`}
    >
      1V1 DUEL
    </span>
  </div>
);

export default function MatchmakingPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { id } = router.query;

  const gameKey = typeof id === 'string' ? id.toLowerCase() : 'chess';

  // Sub-states: 'finding' -> 'found' -> 'lobby' -> 'timeout'
  const [matchState, setMatchState] = useState<'finding' | 'found' | 'lobby' | 'timeout'>('finding');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [countdown, setCountdown] = useState<number>(5);
  const [matchedRoomId, setMatchedRoomId] = useState<string | null>(null);
  const [opponent, setOpponent] = useState<{ username: string; rating: number; avatar: string }>({
    username: 'Searching...',
    rating: 1200,
    avatar: '/assets/heroes/hero_rogue.png',
  });

  // Animated searching silhouette index
  const [searchingAvatarIdx, setSearchingAvatarIdx] = useState<number>(0);
  const [activeTipIdx, setActiveTipIdx] = useState<number>(0);

  const { socket, joinLobby, leaveLobby } = useSocket();
  const { user } = useUser();
  const { address } = useAccount();
  const [liveUser, setLiveUser] = useState<any>(null);
  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser: user, liveUser });
  const playerName = resolveAppUsername({ liveUser, privyUser: user, address: effectiveAddress, fallback: 'You' });
  const playerAvatar = resolveAppAvatar({ liveUser, privyUser: user, address: effectiveAddress, fallback: '/assets/heroes/hero_knight.png' });

  // Use refs for player identity to decouple joinLobby/leaveLobby from auth state changes
  const playerNameRef = useRef(playerName);
  const playerAvatarRef = useRef(playerAvatar);
  useEffect(() => {
    playerNameRef.current = playerName;
    playerAvatarRef.current = playerAvatar;
  }, [playerName, playerAvatar]);

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!effectiveAddress) return;
    api.auth.verifyWallet(effectiveAddress, undefined, playerName, playerAvatar)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch(console.warn);
  }, [effectiveAddress]);

  const playerRating = (liveUser?.profile?.elo || 1200).toLocaleString();

  // Cycling holographic avatar silhouette during search
  useEffect(() => {
    if (matchState !== 'finding') return;
    const avatarInterval = setInterval(() => {
      setSearchingAvatarIdx((prev) => (prev + 1) % SEARCHING_AVATARS.length);
    }, 1800);

    const tipInterval = setInterval(() => {
      setActiveTipIdx((prev) => (prev + 1) % (GAME_TIPS[gameKey]?.length || 4));
    }, 4500);

    return () => {
      clearInterval(avatarInterval);
      clearInterval(tipInterval);
    };
  }, [matchState, gameKey]);

  // Connect to Real Socket Queue on Mount / finding state (decoupled from volatile user state)
  useEffect(() => {
    if (!mounted || matchState !== 'finding') return;

    joinLobby(gameKey, {
      username: playerNameRef.current,
      avatar: playerAvatarRef.current,
    });

    return () => {
      leaveLobby();
    };
  }, [mounted, gameKey, matchState]);

  const [matchedSide, setMatchedSide] = useState<string | null>(null);

  // Listen for real Socket.IO match_found event
  useEffect(() => {
    if (!socket) return;

    const handledRoomRef = { current: false };

    const handleMatchFound = (data: any) => {
      if (handledRoomRef.current) return;
      handledRoomRef.current = true;
      const opp = data.opponent || {};
      setOpponent({
        username: opp.username || 'Opponent',
        rating: opp.rating || 1200,
        avatar: opp.avatar || '/assets/heroes/hero_rogue.png',
      });
      setMatchedRoomId(data.roomId);
      if (data.side) {
        setMatchedSide(data.side);
      }
      setMatchState('found');
      playSound('win');
      toast.success(`Opponent Found: @${opp.username || 'Player'}!`, { icon: '⚔️' });
    };

    const handleMatchError = (data: any) => {
      toast.error(data?.message || 'Matchmaking error occurred.');
    };

    socket.on('matchmaking:matched', handleMatchFound);
    socket.on('match_found', handleMatchFound);
    socket.on('matchmaking:error', handleMatchError);

    return () => {
      socket.off('matchmaking:matched', handleMatchFound);
      socket.off('match_found', handleMatchFound);
      socket.off('matchmaking:error', handleMatchError);
    };
  }, [socket]);

  // 60-Second Search Timer with Automatic Timeout Cancel
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (matchState === 'finding') {
      interval = setInterval(() => {
        setElapsedSeconds((prev) => {
          if (prev + 1 >= MAX_SEARCH_SECONDS) {
            leaveLobby();
            setMatchState('timeout');
            playSound('defeat');
            toast.error('No opponent found within 60 seconds.', { icon: '⏱️' });
            return MAX_SEARCH_SECONDS;
          }
          return prev + 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [matchState, leaveLobby]);

  const handleEnterArenaNow = useCallback(() => {
    playSound('button');
    setMatchState('lobby');
  }, []);

  // Match Found Countdown (Timestamp-based Date.now() + 5000 so background tabs don't stall)
  useEffect(() => {
    if (matchState !== 'found') return;

    const targetTime = Date.now() + 5000;
    setCountdown(5);

    const updateCountdown = () => {
      const remainingMs = targetTime - Date.now();
      const remainingSecs = Math.max(0, Math.ceil(remainingMs / 1000));
      setCountdown(remainingSecs);

      if (remainingMs <= 0) {
        setMatchState('lobby');
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 250);

    return () => clearInterval(interval);
  }, [matchState]);

  // Enter Live Game Room (Snappy transition)
  useEffect(() => {
    if (matchState === 'lobby') {
      const roomId = matchedRoomId || `battle-${Date.now()}`;
      const sideParam = matchedSide ? `&side=${matchedSide}` : '';
      const destUrl = `/game/${gameKey}/play?mode=live&matchId=${roomId}&opponent=${encodeURIComponent(opponent.username)}${sideParam}`;
      const timer = setTimeout(() => {
        router.push(destUrl);
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [matchState, gameKey, matchedRoomId, matchedSide, opponent.username, router]);

  const handleCancel = () => {
    playSound('button');
    leaveLobby();
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/');
    }
  };

  const handleRetrySearch = () => {
    playSound('button');
    setElapsedSeconds(0);
    setMatchState('finding');
  };

  const handleSwitchPractice = () => {
    playSound('button');
    leaveLobby();
    router.push(`/game/${gameKey}/play?mode=practice`);
  };

  const gameTitles: Record<string, string> = {
    chess: 'Chess Masters',
    checkers: 'Checkers Arena',
    ludo: 'Ludo Superstars',
  };

  const tips = GAME_TIPS[gameKey] || GAME_TIPS.chess;
  const activeTip = tips[activeTipIdx % tips.length];

  return (
    <div className={`h-[100dvh] w-full flex flex-col justify-between max-w-md md:max-w-2xl mx-auto p-4 sm:p-6 select-none overflow-hidden font-sans relative transition-colors ${
      isLush ? 'bg-transparent text-[#0F172A]' : 'bg-[#070B14] text-white'
    }`}>
      <Head>
        <title>NexPlay | 1v1 Matchmaking Arena</title>
      </Head>

      {/* Cinematic Ambient Arena Glow */}
      <div className={`absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full blur-3xl pointer-events-none ${
        isLush 
          ? 'bg-gradient-to-b from-[#22C55E]/15 via-[#86EFAC]/10 to-transparent' 
          : 'bg-gradient-to-b from-[#00E5FF]/15 via-[#3B82F6]/10 to-transparent'
      }`} />
      <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-80 h-80 rounded-full blur-3xl pointer-events-none ${
        isLush 
          ? 'bg-gradient-to-t from-[#F59E0B]/10 via-[#22C55E]/5 to-transparent' 
          : 'bg-gradient-to-t from-[#22C55E]/10 via-[#FACC15]/5 to-transparent'
      }`} />

      {/* Background Subtle Hex/Grid Texture */}
      <div className="absolute inset-0 bg-[radial-gradient(#1E293B_1px,transparent_1px)] [background-size:20px_20px] opacity-15 pointer-events-none" />

      {!mounted ? null : (
        <AnimatePresence mode="wait">
          {/* ======================================================== */}
          {/* 01. FINDING OPPONENT: VS FACE-OFF & RADAR HUD           */}
          {/* ======================================================== */}
          {matchState === 'finding' && (
            <motion.div
              key="finding"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col h-full justify-between relative z-10"
            >
              {/* Top Navigation Bar */}
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2.5">
                  <div className={`w-9 h-9 rounded-xl overflow-hidden border p-0.5 flex-shrink-0 ${
                    isLush ? 'bg-white border-[#86EFAC] shadow-sm' : 'bg-black/40 border-white/20'
                  }`}>
                    <img src="/NEXPLAY_logo.jpg" alt="NexPlay" className="w-full h-full object-cover rounded-lg" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className={`text-xs font-game uppercase tracking-wider ${
                        isLush ? 'text-[#0F172A]' : 'text-white'
                      }`}>
                        {gameTitles[gameKey] || '1v1 Ranked Match'}
                      </span>
                      <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
                    </div>
                    <span className={`text-[10px] font-mono font-bold tracking-tight ${
                      isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'
                    }`}>
                      RANKED QUEUE
                    </span>
                  </div>
                </div>

                <button
                  onClick={handleCancel}
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all active:scale-90 ${
                    isLush
                      ? 'bg-white hover:bg-[#F0FDF4] border-[#86EFAC] text-[#166534] shadow-sm'
                      : 'bg-white/5 hover:bg-white/10 border-white/15 text-[#94A3B8] hover:text-white'
                  }`}
                  title="Cancel & Go Back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>

              {/* Main Content: VS Face-Off Stage */}
              <div className="my-auto space-y-4 text-center">
                {/* Status Header */}
                <div>
                  <h2 className={`text-2xl sm:text-3xl font-game uppercase tracking-wide font-black ${
                    isLush
                      ? 'text-[#0F172A] drop-shadow-sm'
                      : 'text-transparent bg-clip-text bg-gradient-to-r from-white via-[#00E5FF] to-[#38BDF8] drop-shadow-[0_2px_12px_rgba(0,229,255,0.4)]'
                  }`}>
                    FINDING OPPONENT...
                  </h2>
                  <p className={`text-xs mt-0.5 font-bold ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    Matching player in rating range <span className={`font-mono font-black ${isLush ? 'text-[#15803D]' : 'text-white'}`}>±150 Elo</span>
                  </p>
                </div>

                {/* 1v1 VS Face-Off Arena Card */}
                <div className={`relative rounded-3xl p-4 md:p-6 backdrop-blur-xl overflow-hidden border-2 transition-all ${
                  isLush
                    ? 'bg-white/95 border-[#86EFAC] shadow-[0_16px_40px_rgba(20,83,45,0.12)] text-[#0F172A]'
                    : 'bg-gradient-to-b from-[#0F172A]/90 via-[#0B1120]/95 to-[#080D1A] border-white/10 shadow-[0_16px_40px_rgba(0,0,0,0.8)] text-white'
                }`}>
                  {/* Subtle Diagonal Scanlines */}
                  <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:100%_4px] pointer-events-none" />

                  {/* Top Live Queue Banner */}
                  <div className={`flex items-center justify-between pb-3 border-b text-[10px] font-mono ${
                    isLush ? 'border-[#BBF7D0]' : 'border-white/10'
                  }`}>
                    <div className="flex items-center gap-1.5 text-[#22C55E]">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22C55E]"></span>
                      </span>
                      <span className="font-bold uppercase tracking-wider">LIVE QUEUE ACTIVE</span>
                    </div>
                    <div className={isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}>
                      Game: <strong className={`uppercase font-game ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{gameKey}</strong>
                    </div>
                  </div>

                  {/* Face-Off Dual Cards */}
                  <div className="py-4 flex items-center justify-between gap-3 relative">
                    {/* Left Player Card (You) */}
                    <div className="flex-1 flex flex-col items-center space-y-2">
                      <div className={`relative w-20 h-20 rounded-2xl p-1 border-2 shadow-md transition-all ${
                        isLush
                          ? 'bg-[#DCFCE7] border-[#22C55E] shadow-[0_4px_16px_rgba(34,197,94,0.25)]'
                          : 'bg-gradient-to-b from-[#00E5FF]/20 to-[#3B82F6]/10 border-[#00E5FF] shadow-[0_0_20px_rgba(0,229,255,0.5)]'
                      }`}>
                        <img
                          src={playerAvatar}
                          alt={playerName}
                          className="w-full h-full object-cover rounded-xl"
                          onError={(e) => { (e.target as HTMLImageElement).src = '/assets/heroes/hero_knight.png'; }}
                        />
                        {/* Ready Badge */}
                        <div className="absolute -bottom-2 -right-1 px-1.5 py-0.5 rounded-full bg-[#22C55E] border-2 border-white text-[8px] font-game text-white shadow-md uppercase">
                          READY
                        </div>
                      </div>
                      <div className="text-center w-full px-1">
                        <h4 className={`text-xs font-game truncate max-w-[110px] mx-auto ${
                          isLush ? 'text-[#0F172A]' : 'text-white'
                        }`}>
                          @{playerName}
                        </h4>
                        <div className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold mt-0.5 px-2 py-0.5 rounded-md border ${
                          isLush
                            ? 'bg-[#F0FDF4] text-[#15803D] border-[#86EFAC]'
                            : 'bg-[#00E5FF]/10 text-[#00E5FF] border-[#00E5FF]/30'
                        }`}>
                          <Trophy className="w-2.5 h-2.5 text-[#F59E0B]" />
                          <span>{playerRating} Elo</span>
                        </div>
                      </div>
                    </div>

                    {/* Center 3D Tactile Cartoon VS Badge */}
                    <CartoonVsBadge isLush={isLush} />

                    {/* Right Opponent Slot (Animated Mystery Searching) */}
                    <div className="flex-1 flex flex-col items-center space-y-2">
                      <div className={`relative w-20 h-20 rounded-2xl p-1 border-2 border-dashed overflow-hidden shadow-md transition-all ${
                        isLush
                          ? 'bg-[#F0FDF4] border-[#22C55E] shadow-[0_4px_20px_rgba(34,197,94,0.15)]'
                          : 'bg-gradient-to-b from-[#334155]/30 to-black/60 border-[#FACC15]/70 shadow-[0_0_20px_rgba(250,204,21,0.3)]'
                      }`}>
                        {/* Shifting Avatar Mystery */}
                        <AnimatePresence mode="wait">
                          <motion.img
                            key={searchingAvatarIdx}
                            src={SEARCHING_AVATARS[searchingAvatarIdx]}
                            alt="Searching Opponent"
                            initial={{ opacity: 0, scale: 0.85 }}
                            animate={{ opacity: isLush ? 0.9 : 0.65, scale: 1 }}
                            exit={{ opacity: 0, scale: 1.1 }}
                            transition={{ duration: 0.4 }}
                            className={`w-full h-full object-cover rounded-xl ${
                              isLush ? '' : 'filter grayscale contrast-125 brightness-90'
                            }`}
                          />
                        </AnimatePresence>

                        {/* Soft Scanning Wave */}
                        <motion.div
                          animate={{ y: [-30, 80] }}
                          transition={{ repeat: Infinity, duration: 1.8, ease: 'linear' }}
                          className={`absolute inset-x-0 h-1 bg-gradient-to-r from-transparent ${
                            isLush 
                              ? 'via-[#22C55E] shadow-[0_0_8px_#22C55E]' 
                              : 'via-[#00E5FF] shadow-[0_0_8px_#00E5FF]'
                          } to-transparent`}
                        />

                        {/* Searching Spinner Icon */}
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className={`w-8 h-8 rounded-full border-2 border-t-transparent animate-spin ${
                            isLush ? 'border-[#22C55E]' : 'border-[#FACC15]'
                          }`} />
                        </div>
                      </div>

                      <div className="text-center w-full px-1">
                        <h4 className={`text-xs font-game truncate max-w-[110px] mx-auto animate-pulse ${
                          isLush ? 'text-[#166534]' : 'text-[#94A3B8]'
                        }`}>
                          Searching...
                        </h4>
                        <div className={`inline-flex items-center gap-1 text-[10px] font-mono font-bold mt-0.5 px-2 py-0.5 rounded-md border ${
                          isLush
                            ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
                            : 'bg-[#FACC15]/10 text-[#FACC15] border-[#FACC15]/30'
                        }`}>
                          <Zap className="w-2.5 h-2.5 animate-bounce text-[#F59E0B]" />
                          <span>±150 Elo</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Search Timer Pill inside Card */}
                  <div className={`pt-3 border-t flex items-center justify-between text-xs font-mono ${
                    isLush ? 'border-[#BBF7D0]' : 'border-white/10'
                  }`}>
                    <div className={`flex items-center gap-1.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      <Clock className={`w-3.5 h-3.5 ${isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'}`} />
                      <span>Elapsed:</span>
                      <strong className={`font-bold text-sm ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                        00:{elapsedSeconds < 10 ? `0${elapsedSeconds}` : elapsedSeconds}
                      </strong>
                    </div>

                    <div className="text-[11px] text-[#22C55E] font-bold">
                      {MAX_SEARCH_SECONDS - elapsedSeconds}s remaining
                    </div>
                  </div>
                </div>

                {/* Pro Tip Ticker Banner */}
                <div className={`px-3.5 py-2.5 rounded-2xl border backdrop-blur-md flex items-center gap-2.5 text-left shadow-sm ${
                  isLush 
                    ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' 
                    : 'bg-white/5 border border-white/10 text-[#CBD5E1]'
                }`}>
                  <div className={`w-7 h-7 rounded-xl flex items-center justify-center flex-shrink-0 ${
                    isLush ? 'bg-[#DCFCE7] border border-[#86EFAC]' : 'bg-[#00E5FF]/15 border border-[#00E5FF]/40 text-[#00E5FF]'
                  }`}>
                    <img src="/assets/cartoon_ui/yellow/star.png" alt="Tip" className="w-4 h-4 object-contain" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className={`text-[9px] font-mono font-black uppercase tracking-wider block ${
                      isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'
                    }`}>
                      PRO STRATEGY TIP
                    </span>
                    <p className={`text-[11px] font-medium truncate ${
                      isLush ? 'text-[#14532D]' : 'text-[#CBD5E1]'
                    }`}>
                      {activeTip}
                    </p>
                  </div>
                </div>
              </div>

              {/* Bottom Quick-Action Controls */}
              <div className="space-y-2.5 pb-2">
                {/* Instant AI Practice Button appears after 12s */}
                {elapsedSeconds >= 12 && (
                  <motion.button
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    onClick={handleSwitchPractice}
                    className="w-full py-3.5 px-4 game-pill-btn game-pill-gold text-[#78350F] font-game text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg"
                  >
                    <Bot className="w-4 h-4 text-[#78350F]" />
                    <span>Instant Match: Play Against AI Bot</span>
                  </motion.button>
                )}

                {/* Tactical 3D Cancel Button */}
                <button
                  onClick={handleCancel}
                  className="w-full py-3.5 px-5 game-pill-btn game-pill-red text-white font-game text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-2"
                >
                  <X className="w-4 h-4" />
                  <span>CANCEL SEARCH</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* ======================================================== */}
          {/* 02. TIMEOUT: OPPONENT NOT FOUND                         */}
          {/* ======================================================== */}
          {matchState === 'timeout' && (
            <motion.div
              key="timeout"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col h-full justify-between text-center relative z-10"
            >
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-game text-[#EF4444] uppercase tracking-wider font-bold">
                  Search Timed Out
                </span>
                <button
                  onClick={handleCancel}
                  className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all ${
                    isLush 
                      ? 'bg-white hover:bg-[#F0FDF4] border-[#86EFAC] text-[#166534] shadow-sm' 
                      : 'bg-white/5 hover:bg-white/10 border-white/15 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>

              <div className="my-auto space-y-6 px-4">
                <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full bg-red-500/20 blur-xl animate-pulse" />
                  <div className={`w-20 h-20 rounded-3xl border-2 flex items-center justify-center shadow-lg ${
                    isLush 
                      ? 'bg-red-50 border-red-300' 
                      : 'bg-red-500/15 border-red-500/50 shadow-[0_0_30px_rgba(239,68,68,0.5)]'
                  }`}>
                    <Clock className="w-10 h-10 text-[#EF4444]" />
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className={`text-2xl sm:text-3xl font-game uppercase tracking-wide font-black ${
                    isLush ? 'text-[#0F172A]' : 'text-white'
                  }`}>
                    OPPONENT NOT FOUND
                  </h2>
                  <p className={`text-xs max-w-xs mx-auto leading-relaxed ${
                    isLush ? 'text-[#475569]' : 'text-[#94A3B8]'
                  }`}>
                    No online players matched your rating range within 60 seconds. You can retry matchmaking or sharpen your skills against an AI Bot.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pb-2">
                <button
                  onClick={handleRetrySearch}
                  className="w-full py-3.5 px-5 rounded-2xl game-pill-btn game-pill-green text-white font-game text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4" />
                  <span>RETRY MATCHMAKING</span>
                </button>

                <button
                  onClick={handleSwitchPractice}
                  className="w-full py-3.5 px-5 rounded-2xl game-pill-btn game-pill-yellow text-[#78350F] font-game text-xs uppercase tracking-wider shadow-md flex items-center justify-center gap-2"
                >
                  <Bot className="w-4 h-4" />
                  <span>PRACTICE WITH AI BOT</span>
                </button>

                <button
                  onClick={handleCancel}
                  className={`w-full py-3 px-5 rounded-2xl border font-game text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                    isLush 
                      ? 'bg-white hover:bg-[#F0FDF4] border-[#86EFAC] text-[#166534] shadow-sm' 
                      : 'bg-white/5 hover:bg-white/10 border-white/15 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <span>RETURN TO HOME</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* ======================================================== */}
          {/* 03. MATCH FOUND: CINEMATIC REVEAL                       */}
          {/* ======================================================== */}
          {matchState === 'found' && (
            <motion.div
              key="found"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col h-full justify-between text-center relative z-10"
            >
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs font-game text-[#22C55E] uppercase tracking-wider flex items-center gap-1 font-bold">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Opponent Found!</span>
                </span>
                <span className={`text-xs font-game px-3 py-1 rounded-xl border shadow-sm font-mono font-bold ${
                  isLush 
                    ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' 
                    : 'bg-[#0E1626] text-[#FACC15] border-[#FACC15]/40'
                }`}>
                  00:{countdown < 10 ? `0${countdown}` : countdown}
                </span>
              </div>

              <div className="my-auto space-y-6">
                <div>
                  <motion.h2
                    initial={{ scale: 0.9 }}
                    animate={{ scale: [1, 1.06, 1] }}
                    transition={{ repeat: Infinity, duration: 1.5 }}
                    className={`text-3xl sm:text-4xl font-game uppercase tracking-wide font-black ${
                      isLush 
                        ? 'text-[#15803D] drop-shadow-sm' 
                        : 'text-transparent bg-clip-text bg-gradient-to-r from-[#22C55E] via-[#00E5FF] to-[#3B82F6] drop-shadow-[0_4px_16px_rgba(0,229,255,0.6)]'
                    }`}
                  >
                    MATCH FOUND!
                  </motion.h2>
                  <p className={`text-xs mt-1 font-bold ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    Entering live arena in {gameKey.toUpperCase()}
                  </p>
                </div>

                {/* 1v1 VS Card */}
                <div className={`p-5 rounded-3xl border flex items-center justify-between gap-4 relative overflow-hidden backdrop-blur-xl ${
                  isLush 
                    ? 'bg-white/95 border-2 border-[#86EFAC] shadow-[0_16px_40px_rgba(20,83,45,0.12)] text-[#0F172A]' 
                    : 'bg-gradient-to-b from-[#0F172A] via-[#0B1120] to-[#080D1A] border-t-2 border-t-[#00E5FF] border-x border-b border-white/10 shadow-[0_16px_40px_rgba(0,0,0,0.8)] text-white'
                }`}>
                  {/* Player 1 (You) */}
                  <div className="flex-1 flex flex-col items-center space-y-2">
                    <div className={`relative w-18 h-18 rounded-2xl border-2 p-1 shadow-md ${
                      isLush ? 'bg-[#DCFCE7] border-[#22C55E]' : 'bg-[#080E1C] border-[#00E5FF] shadow-[0_0_20px_rgba(0,229,255,0.5)]'
                    }`}>
                      <img
                        src={playerAvatar}
                        alt={playerName}
                        className="w-full h-full object-cover rounded-xl"
                        onError={(e) => { (e.target as HTMLImageElement).src = '/assets/heroes/hero_knight.png'; }}
                      />
                      <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#22C55E] border-2 border-white shadow-[0_0_6px_#22C55E]" />
                    </div>
                    <div className="text-center">
                      <h4 className={`text-xs font-game truncate max-w-[100px] ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>@{playerName}</h4>
                      <span className={`text-[10px] font-mono font-bold ${isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'}`}>{playerRating} Elo</span>
                    </div>
                  </div>

                  {/* Cartoon 3D VS Badge */}
                  <CartoonVsBadge isLush={isLush} />

                  {/* Player 2 (Opponent) */}
                  <div className="flex-1 flex flex-col items-center space-y-2">
                    <div className={`relative w-18 h-18 rounded-2xl border-2 p-1 shadow-md ${
                      isLush ? 'bg-[#FEE2E2] border-[#EF4444]' : 'bg-[#080E1C] border-[#EF4444] shadow-[0_0_20px_rgba(239,68,68,0.5)]'
                    }`}>
                      <img
                        src={opponent.avatar || '/assets/heroes/hero_rogue.png'}
                        alt={opponent.username}
                        className="w-full h-full object-cover rounded-xl"
                        onError={(e) => { (e.target as HTMLImageElement).src = '/assets/heroes/hero_rogue.png'; }}
                      />
                      <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#22C55E] border-2 border-white shadow-[0_0_6px_#22C55E]" />
                    </div>
                    <div className="text-center">
                      <h4 className={`text-xs font-game truncate max-w-[100px] ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>@{opponent.username}</h4>
                      <span className="text-[10px] text-[#EF4444] font-mono font-bold">{opponent.rating} Elo</span>
                    </div>
                  </div>
                </div>

                {/* Countdown Bar */}
                <div className="space-y-1.5">
                  <span className={`text-xs font-game uppercase ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                    MATCH STARTS IN <strong className={`font-mono ${isLush ? 'text-[#15803D]' : 'text-white'}`}>00:{countdown < 10 ? `0${countdown}` : countdown}</strong>
                  </span>
                  <div className={`w-full h-3 rounded-full overflow-hidden border p-0.5 ${
                    isLush ? 'bg-[#DCFCE7] border-[#86EFAC]' : 'bg-[#080E1C] border-white/10'
                  }`}>
                    <div
                      className={`h-full rounded-full transition-all duration-1000 ease-linear shadow-sm ${
                        isLush 
                          ? 'bg-gradient-to-r from-[#F59E0B] via-[#22C55E] to-[#15803D]' 
                          : 'bg-gradient-to-r from-[#22C55E] via-[#00E5FF] to-[#3B82F6]'
                      }`}
                      style={{ width: `${(countdown / 5) * 100}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="pb-2">
                <button
                  onClick={handleEnterArenaNow}
                  className="w-full py-4 px-5 rounded-2xl game-pill-btn game-pill-green text-white font-game text-sm uppercase tracking-wider font-black shadow-lg flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer hover:brightness-110"
                >
                  <Zap className="w-4 h-4 text-white fill-white" />
                  <span>ENTER ARENA NOW {countdown > 0 ? `(00:0${countdown})` : ''}</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* ======================================================== */}
          {/* 04. ENTERING LIVE ARENA                                  */}
          {/* ======================================================== */}
          {matchState === 'lobby' && (
            <motion.div
              key="lobby"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col h-full items-center justify-center text-center space-y-6 relative z-10"
            >
              <div className={`w-20 h-20 rounded-3xl border-2 flex items-center justify-center shadow-lg ${
                isLush 
                  ? 'bg-[#DCFCE7] border-[#22C55E]' 
                  : 'bg-[#00E5FF]/20 border-[#00E5FF] shadow-[0_0_35px_rgba(0,229,255,0.6)]'
              }`}>
                <div className={`w-10 h-10 rounded-full border-3 border-t-transparent animate-spin ${
                  isLush ? 'border-[#15803D]' : 'border-[#00E5FF]'
                }`} />
              </div>
              <div>
                <h2 className={`text-2xl sm:text-3xl font-game uppercase tracking-wider font-black ${
                  isLush ? 'text-[#0F172A]' : 'text-white'
                }`}>
                  JOINING ARENA...
                </h2>
                <p className={`text-xs mt-1 font-bold ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                  Setting up live boards, clock synchronization & escrow...
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

export async function getStaticPaths() {
  return {
    paths: [
      { params: { id: 'chess' } },
      { params: { id: 'checkers' } },
      { params: { id: 'ludo' } },
    ],
    fallback: 'blocking',
  };
}

export async function getStaticProps() {
  return {
    props: {},
  };
}
