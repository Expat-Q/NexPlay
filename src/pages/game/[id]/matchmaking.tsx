import React, { useState, useEffect } from 'react';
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

const MAX_SEARCH_SECONDS = 60;

export default function MatchmakingPage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { id } = router.query;

  const gameKey = typeof id === 'string' ? id : 'chess';

  // Sub-states: 'finding' -> 'found' -> 'lobby' -> 'timeout'
  const [matchState, setMatchState] = useState<'finding' | 'found' | 'lobby' | 'timeout'>('finding');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [countdown, setCountdown] = useState<number>(5);
  const [matchedRoomId, setMatchedRoomId] = useState<string | null>(null);
  const [opponent, setOpponent] = useState<{ username: string; rating: number; avatar: string }>({
    username: 'Searching...',
    rating: 1200,
    avatar: '/assets/heroes/hero_rogue.png'
  });

  const { socket, joinLobby, leaveLobby } = useSocket();
  const { user } = useUser();
  const { address } = useAccount();
  const [liveUser, setLiveUser] = useState<any>(null);
  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser: user, liveUser });
  const playerName = resolveAppUsername({ liveUser, privyUser: user, address: effectiveAddress, fallback: 'You' });
  const playerAvatar = resolveAppAvatar({ liveUser, privyUser: user, address: effectiveAddress, fallback: '/assets/heroes/hero_knight.png' });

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

  // 01. Connect to Real Socket Queue on Mount
  useEffect(() => {
    if (!mounted || matchState !== 'finding') return;

    joinLobby(gameKey);

    return () => {
      leaveLobby();
    };
  }, [mounted, gameKey, playerName, matchState]);

  const [matchedSide, setMatchedSide] = useState<string | null>(null);

  // Listen for real Socket.IO match_found event
  useEffect(() => {
    if (!socket) return;

    const handleMatchFound = (data: any) => {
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

    socket.on('match_found', handleMatchFound);
    socket.on('matchmaking:matched', handleMatchFound);
    socket.on('matchmaking:error', handleMatchError);

    return () => {
      socket.off('match_found', handleMatchFound);
      socket.off('matchmaking:matched', handleMatchFound);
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

  // 02. Match Found Countdown
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (matchState === 'found') {
      interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            setMatchState('lobby');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [matchState]);

  // 03. Enter Live Game Room
  useEffect(() => {
    if (matchState === 'lobby') {
      const timer = setTimeout(() => {
        const roomId = matchedRoomId || `battle-${Date.now()}`;
        const sideParam = matchedSide ? `&side=${matchedSide}` : '';
        router.push(`/game/${gameKey}/play?mode=live&matchId=${roomId}&opponent=${encodeURIComponent(opponent.username)}${sideParam}`);
      }, 800);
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

  const gameImages: Record<string, string> = {
    chess: '/images/chess_3d.jpg',
    ludo: '/images/ludo_3d.jpg',
    checkers: '/images/checkers_3d.jpg',
    arcade: '/images/arcade_3d.jpg',
  };

  const currentImage = gameImages[gameKey] || '/images/chess_3d.jpg';

  return (
    <div className={`h-[100dvh] w-full flex flex-col justify-between max-w-md mx-auto p-6 select-none overflow-hidden font-sans ${
      isLush ? 'text-[#0F172A]' : 'bg-[#080C14] text-white'
    }`}>
      <Head>
        <title>NexPlay | Matchmaking</title>
      </Head>

      {!mounted ? null : (
      <AnimatePresence mode="wait">
        
        {/* ======================================================== */}
        {/* 01. FINDING OPPONENT                                     */}
        {/* ======================================================== */}
        {matchState === 'finding' && (
          <motion.div
            key="finding"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col h-full justify-between"
          >
            {/* Top Bar with Properly Sized Cartoon Sprite Close Button */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-xl overflow-hidden border border-white/20 shadow-md flex-shrink-0">
                  <img src="/NEXPLAY_logo.jpg" alt="NexPlay" className="w-full h-full object-cover" />
                </div>
                <span className={`text-xs font-game uppercase tracking-wider ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                  1v1 Ranked Matchmaking
                </span>
              </div>
              <button
                onClick={handleCancel}
                className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all p-1.5 active:scale-90"
                title="Cancel & Go Back"
              >
                <img src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/blue/close.png"} alt="Close" className="w-full h-full object-contain filter drop-shadow" />
              </button>
            </div>

            {/* Center Radar Scanner */}
            <div className="flex flex-col items-center justify-center my-auto space-y-6 text-center">
              <div>
                <h2 className={`text-2xl sm:text-3xl font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  FINDING OPPONENT...
                </h2>
                <p className={`text-xs mt-1 font-bold ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                  Searching for a player in your rating range...
                </p>
              </div>

              {/* Glowing Radar Circle */}
              <div className="relative w-48 h-48 flex items-center justify-center">
                {/* Expanding pulse waves */}
                <div className={`absolute inset-0 rounded-full border-2 animate-ping ${isLush ? 'border-[#22C55E]/50' : 'border-[#38BDF8]/40'}`} style={{ animationDuration: '2.5s' }} />
                <div className={`absolute inset-4 rounded-full border animate-pulse ${isLush ? 'border-[#22C55E]/70' : 'border-[#38BDF8]/60'}`} />
                <div className={`absolute inset-8 rounded-full border-2 border-dashed animate-spin ${isLush ? 'border-[#22C55E]' : 'border-[#38BDF8]/80'}`} style={{ animationDuration: '15s' }} />
                <div className={`absolute inset-0 rounded-full blur-xl ${isLush ? 'bg-[#22C55E]/15' : 'bg-[#2563EB]/10'}`} />

                {/* Center 3D Game Thumbnail */}
                <div className={`relative z-10 w-20 h-20 rounded-3xl overflow-hidden border-2 flex items-center justify-center shadow-lg ${
                  isLush ? 'bg-[#F0FDF4] border-[#22C55E]' : 'bg-[#0E1626] border-[#38BDF8]'
                }`}>
                  <img
                    src={currentImage}
                    alt="Game Asset"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* Time Stats */}
              <div className="space-y-1">
                <div className={`text-xs font-bold ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                  Elapsed Time: <strong className={`font-mono text-sm ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>00:{elapsedSeconds < 10 ? `0${elapsedSeconds}` : elapsedSeconds}</strong>
                </div>
                <div className={`text-[10px] font-mono ${isLush ? 'text-[#166534]' : 'text-[#22C55E]'} flex items-center justify-center gap-1`}>
                  <span>Searching active pool ({MAX_SEARCH_SECONDS - elapsedSeconds}s remaining)</span>
                </div>
              </div>
            </div>

            {/* Bottom Actions (Chunky Cancel Button) */}
            <div className="space-y-2 pb-2">
              <button
                onClick={handleCancel}
                className="w-full py-3.5 game-pill-btn game-pill-orange text-xs shadow-md"
              >
                CANCEL SEARCH
              </button>
            </div>
          </motion.div>
        )}

        {/* ======================================================== */}
        {/* 02. TIMEOUT: OPPONENT NOT FOUND (AFTER 60s)             */}
        {/* ======================================================== */}
        {matchState === 'timeout' && (
          <motion.div
            key="timeout"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col h-full justify-between text-center"
          >
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-game text-[#EF4444] uppercase tracking-wider">
                Search Timed Out
              </span>
              <button
                onClick={handleCancel}
                className="w-10 h-10 rounded-2xl bg-gradient-to-b from-[#1E293B] to-[#0F172A] border-t border-t-[#334155] border-x border-[#0F172A] shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-none flex items-center justify-center transition-all p-1.5"
              >
                <img src="/assets/cartoon_ui/blue/close.png" alt="Close" className="w-full h-full object-contain" />
              </button>
            </div>

            <div className="my-auto space-y-6 px-4">
              <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                <div className="absolute inset-0 rounded-full bg-red-500/20 blur-xl animate-pulse" />
                <img 
                  src="/assets/cartoon_ui/red/close.png" 
                  alt="Opponent Not Found" 
                  className="relative z-10 w-20 h-20 object-contain drop-shadow-[0_10px_30px_rgba(239,68,68,0.7)]" 
                />
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl sm:text-3xl font-game text-white uppercase tracking-wide">
                  OPPONENT NOT FOUND
                </h2>
                <p className="text-xs text-[#94A3B8] max-w-xs mx-auto leading-relaxed">
                  No online players matched your rating range within 60 seconds. You can retry, train against an AI Bot, or return home.
                </p>
              </div>
            </div>

            {/* 3D Action Buttons */}
            <div className="space-y-2.5 pb-2">
              <button
                onClick={handleRetrySearch}
                className="w-full py-4 px-5 rounded-2xl bg-gradient-to-b from-[#38BDF8] to-[#1D4ED8] text-white font-game text-sm uppercase tracking-wider border-t-2 border-t-[#BAE6FD] border-x border-[#1E40AF] shadow-[0_4px_0_#1E3A8A,0_8px_16px_rgba(0,0,0,0.4)] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2.5 touch-target"
              >
                <img src="/assets/cartoon_ui/blue/refresh.png" alt="Retry" className="w-5 h-5 object-contain drop-shadow" />
                <span>RETRY MATCHMAKING</span>
              </button>

              <button
                onClick={handleSwitchPractice}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-b from-[#FDE047] to-[#D97706] text-[#78350F] font-game text-xs uppercase tracking-wider border-t-2 border-t-[#FEF08A] border-x border-[#B45309] shadow-[0_3px_0_#78350F] active:translate-y-0.5 active:shadow-none transition-all flex items-center justify-center gap-2.5 touch-target"
              >
                <img src="/assets/cartoon_ui/yellow/gamepad.png" alt="Practice" className="w-5 h-5 object-contain drop-shadow" />
                <span>PRACTICE WITH AI BOT</span>
              </button>

              <button
                onClick={handleCancel}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-b from-[#1E293B] to-[#0F172A] border-t border-t-[#334155] border-x border-[#0F172A] shadow-[0_3px_0_#020617] active:translate-y-0.5 active:shadow-none text-[#94A3B8] hover:text-white font-game text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 touch-target"
              >
                <img src="/assets/cartoon_ui/blue/home.png" alt="Home" className="w-4 h-4 object-contain drop-shadow" />
                <span>RETURN TO HOME</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* ======================================================== */}
        {/* 03. MATCH FOUND                                          */}
        {/* ======================================================== */}
        {matchState === 'found' && (
          <motion.div
            key="found"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col h-full justify-between text-center"
          >
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-bold text-[#22C55E] uppercase tracking-wider">
                Opponent Found
              </span>
              <span className="text-xs text-[#FACC15] font-game bg-[#0E1626] px-3 py-1 rounded-xl border border-[#FACC15]/40 shadow-sm">
                00:{countdown < 10 ? `0${countdown}` : countdown}
              </span>
            </div>

            <div className="my-auto space-y-6">
              <div>
                <motion.h2 
                  initial={{ scale: 0.9 }}
                  animate={{ scale: [1, 1.06, 1] }}
                  transition={{ repeat: Infinity, duration: 1.5 }}
                  className="text-3xl font-game text-white tracking-wide uppercase text-transparent bg-clip-text bg-gradient-to-r from-white via-[#38BDF8] to-[#2563EB]"
                >
                  MATCH FOUND!
                </motion.h2>
                <p className="text-xs text-[#94A3B8] mt-1 font-bold">
                  Entering live battle in {gameKey.toUpperCase()}
                </p>
              </div>

              {/* 1v1 VS Card */}
              <div className="p-4 rounded-3xl bg-gradient-to-b from-[#0E1626] to-[#080E1C] border-t-2 border-t-[#38BDF8]/40 border-x border-b border-[#1E293B] flex items-center justify-between gap-4 shadow-[0_12px_32px_rgba(0,0,0,0.7)] relative overflow-hidden">
                
                {/* Player 1 (You) */}
                <div className="flex-1 flex flex-col items-center space-y-2">
                  <div className="relative w-16 h-16 rounded-2xl bg-[#080E1C] border-2 border-[#38BDF8] overflow-hidden flex items-center justify-center text-base font-game text-white shadow-[0_0_16px_rgba(56,189,248,0.5)]">
                    <img 
                      src={playerAvatar} 
                      alt={playerName} 
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).src = '/assets/heroes/hero_knight.png'; }}
                    />
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#22C55E] border-2 border-[#080C14] shadow-[0_0_6px_#22C55E]" />
                  </div>
                  <div className="text-center">
                    <h4 className="text-xs font-game text-white truncate max-w-[100px]">@{playerName}</h4>
                    <span className="text-[10px] text-[#38BDF8] font-mono font-bold">{playerRating} ELO</span>
                  </div>
                </div>

                {/* 3D VS Badge */}
                <div className="flex flex-col items-center justify-center -my-2">
                  <div className="relative w-16 h-16 flex items-center justify-center">
                    <img
                      src="/assets/splash/vs.png"
                      alt="VS"
                      className="w-full h-full object-contain filter drop-shadow-[0_0_15px_rgba(250,204,21,0.6)] scale-125 animate-pulse"
                    />
                  </div>
                </div>

                {/* Player 2 (Opponent) */}
                <div className="flex-1 flex flex-col items-center space-y-2">
                  <div className="relative w-16 h-16 rounded-2xl bg-[#080E1C] border-2 border-[#EF4444] overflow-hidden flex items-center justify-center text-lg font-bold text-white shadow-[0_0_16px_rgba(239,68,68,0.5)]">
                    <img 
                      src={opponent.avatar || '/assets/heroes/hero_rogue.png'} 
                      alt={opponent.username} 
                      className="w-full h-full object-cover" 
                      onError={(e) => { (e.target as HTMLImageElement).src = '/assets/heroes/hero_rogue.png'; }}
                    />
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#22C55E] border-2 border-[#080C14] shadow-[0_0_6px_#22C55E]" />
                  </div>
                  <div className="text-center">
                    <h4 className="text-xs font-game text-white truncate max-w-[100px]">@{opponent.username}</h4>
                    <span className="text-[10px] text-[#EF4444] font-mono font-bold">{opponent.rating} ELO</span>
                  </div>
                </div>

              </div>

              {/* Countdown Bar */}
              <div className="space-y-1.5">
                <span className="text-xs font-game text-[#94A3B8] uppercase">
                  MATCH STARTS IN <strong className="text-white font-mono">00:{countdown < 10 ? `0${countdown}` : countdown}</strong>
                </span>
                <div className="w-full h-2 rounded-full bg-[#080E1C] overflow-hidden border border-[#1E293B] p-0.5">
                  <div 
                    className="h-full bg-gradient-to-r from-[#2563EB] to-[#00E5FF] rounded-full transition-all duration-1000 ease-linear shadow-[0_0_8px_#00E5FF]"
                    style={{ width: `${(countdown / 5) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="pb-2">
              <button
                disabled
                className="w-full py-4 px-5 rounded-2xl bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white font-game text-sm uppercase tracking-wider border-t-2 border-t-[#93C5FD] border-x border-[#1E40AF] shadow-[0_4px_0_#1E3A8A,0_8px_16px_rgba(0,0,0,0.4)] flex items-center justify-center gap-2"
              >
                <span>LAUNCHING ARENA...</span>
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
            className="flex flex-col h-full items-center justify-center text-center space-y-6"
          >
            <div className="w-20 h-20 rounded-3xl bg-[#2563EB]/20 border-2 border-[#38BDF8] flex items-center justify-center shadow-[0_0_25px_rgba(56,189,248,0.5)]">
              <div className="w-10 h-10 rounded-full border-3 border-[#38BDF8] border-t-transparent animate-spin" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-game text-white uppercase tracking-wider">
                JOINING ARENA...
              </h2>
              <p className="text-xs text-[#94A3B8] mt-1 font-bold">
                Setting up live smart boards, timers & escrow...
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
    fallback: false,
  };
}

export async function getStaticProps() {
  return {
    props: {},
  };
}
