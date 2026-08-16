import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ArrowLeft, 
  X, 
  Check, 
  Clock, 
  ShieldCheck, 
  Users, 
  Zap, 
  Swords,
  Radio
} from 'lucide-react';
import Button from '@/components/ui/Button';
import { useUser } from '@privy-io/react-auth';
import { useAccount } from 'wagmi';
import { resolveAppUsername } from '@/utils/user';

import { useSocket } from '@/providers/SocketProvider';
import { toast } from 'react-hot-toast';
import { api } from '@/lib/api';

export default function MatchmakingPage() {
  const router = useRouter();
  const { id, mode } = router.query;

  const gameKey = typeof id === 'string' ? id : 'chess';

  // Sub-states: 'finding' (01) -> 'found' (02) -> 'lobby' (03)
  const [matchState, setMatchState] = useState<'finding' | 'found' | 'lobby'>('finding');
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [countdown, setCountdown] = useState<number>(5);
  const [isAccepted, setIsAccepted] = useState<boolean>(false);
  const [matchedRoomId, setMatchedRoomId] = useState<string | null>(null);
  const [opponent, setOpponent] = useState<{ username: string; rating: number; avatar: string }>({
    username: 'Searching...',
    rating: 1200,
    avatar: '/images/chess_3d.jpg'
  });

  const { socket, joinLobby, leaveLobby } = useSocket();
  const { user } = useUser();
  const { address } = useAccount();
  const [liveUser, setLiveUser] = useState<any>(null);
  const playerName = resolveAppUsername({ liveUser, privyUser: user, address, fallback: 'You' });

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (!address) return;
    api.auth.verifyWallet(address)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch(console.warn);
  }, [address]);

  const playerRating = (liveUser?.profile?.elo || 1200).toLocaleString();

  // 01. Connect to Real Socket Queue on Mount
  useEffect(() => {
    if (!mounted) return;

    console.log(`[Matchmaking] Joining queue for ${gameKey} as ${playerName}`);
    joinLobby(gameKey);

    return () => {
      leaveLobby();
    };
  }, [mounted, gameKey, playerName]);

  // Listen for real Socket.IO match_found event
  useEffect(() => {
    if (!socket) return;

    const handleMatchFound = (data: any) => {
      console.log('[Matchmaking] Real match found via Socket.io:', data);
      const opp = data.opponent || {};
      setOpponent({
        username: opp.username || 'Opponent',
        rating: opp.rating || 1200,
        avatar: opp.avatar || '/images/chess_3d.jpg',
      });
      setMatchedRoomId(data.roomId);
      setMatchState('found');
      toast.success(`Opponent Found: @${opp.username || 'Player'}!`, { icon: '⚔️' });
    };

    socket.on('match_found', handleMatchFound);
    socket.on('matchmaking:matched', handleMatchFound);

    return () => {
      socket.off('match_found', handleMatchFound);
      socket.off('matchmaking:matched', handleMatchFound);
    };
  }, [socket]);

  // Elapsed Seconds Counter
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (matchState === 'finding') {
      interval = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [matchState]);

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
        router.push(`/game/${gameKey}/play?mode=live&id=${roomId}&opponent=${encodeURIComponent(opponent.username)}`);
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [matchState, gameKey, matchedRoomId, opponent.username, router]);

  const handleAcceptMatch = () => {
    setIsAccepted(true);
    setTimeout(() => {
      setMatchState('lobby');
    }, 400);
  };

  const handleCancel = () => {
    leaveLobby();
    router.push(`/game/${gameKey}`);
  };

  const handlePlayBot = () => {
    leaveLobby();
    router.push(`/game/${gameKey}/play?mode=practice`);
  };

  const handleCreateDirectRoom = () => {
    const directRoomId = `battle-${Date.now()}`;
    const directUrl = `${window.location.origin}/game/${gameKey}/play?mode=live&id=${directRoomId}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(directUrl);
      toast.success("Direct Match Link Copied! Paste in your 2nd tab to test.", { duration: 5000 });
    }
    router.push(`/game/${gameKey}/play?mode=live&id=${directRoomId}`);
  };

  const gameImages: Record<string, string> = {
    chess: '/images/chess_3d.jpg',
    ludo: '/images/ludo_3d.jpg',
    checkers: '/images/checkers_3d.jpg',
    arcade: '/images/arcade_3d.jpg',
  };

  const currentImage = gameImages[gameKey] || '/images/chess_3d.jpg';

  return (
    <div className="h-[100dvh] w-full bg-[#080C14] text-white flex flex-col justify-between max-w-md mx-auto p-6 select-none overflow-hidden font-sans">
      <Head>
        <title>Base Sport Fantasy | Matchmaking</title>
      </Head>

      {!mounted ? null : (
      <AnimatePresence mode="wait">
        
        {/* ======================================================== */}
        {/* 01. FINDING OPPONENT (Frame 06.1) */}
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
            {/* Top Bar */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-bold text-[#2F69FF] uppercase tracking-wider bg-[#0E1424] px-3 py-1 rounded-lg border border-[#1E293B]">
                01 Finding Opponent
              </span>
              <button
                onClick={handleCancel}
                className="p-1.5 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Center Radar Scanner */}
            <div className="flex flex-col items-center justify-center my-auto space-y-6 text-center">
              <div>
                <h2 className="text-xl font-black text-white uppercase tracking-wide">
                  FINDING OPPONENT...
                </h2>
                <p className="text-xs text-[#A0AEC0] mt-1">
                  Searching for a player in your rating range...
                </p>
              </div>

              {/* Glowing Radar Circle */}
              <div className="relative w-48 h-48 flex items-center justify-center">
                {/* Expanding pulse waves */}
                <div className="absolute inset-0 rounded-full border border-[#2F69FF]/40 animate-ping" style={{ animationDuration: '2.5s' }} />
                <div className="absolute inset-4 rounded-full border border-[#2F69FF]/60 animate-pulse" />
                <div className="absolute inset-8 rounded-full border-2 border-dashed border-[#2F69FF]/80 animate-spin" style={{ animationDuration: '15s' }} />
                <div className="absolute inset-0 rounded-full bg-[#2F69FF]/10 blur-xl" />

                {/* Center 3D Game Asset / Pawn */}
                <div className="relative z-10 w-20 h-20 rounded-2xl overflow-hidden bg-[#0E1424] border border-[#1E293B] flex items-center justify-center shadow-[0_0_20px_rgba(47,105,255,0.6)]">
                  <img
                    src={currentImage}
                    alt="Game Asset"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* Time stats */}
              <div className="space-y-1">
                <div className="text-xs text-[#A0AEC0]">
                  Estimated time: <strong className="text-white font-mono">00:15</strong>
                </div>
                <div className="text-[11px] text-[#6B7280]">
                  Elapsed time: <strong className="text-[#2F69FF] font-mono">00:{elapsedSeconds < 10 ? `0${elapsedSeconds}` : elapsedSeconds}</strong>
                </div>
              </div>
            </div>

            {/* Quick Actions if waiting */}
            {elapsedSeconds >= 8 && (
              <div className="space-y-2 pb-2 animate-fadeIn">
                <Button
                  variant="primary"
                  size="md"
                  fullWidth
                  onClick={handleCreateDirectRoom}
                >
                  📋 Copy Match Link (Open in 2nd Tab)
                </Button>
                <button
                  onClick={handlePlayBot}
                  className="text-xs text-[#60A5FA] hover:underline font-bold block mx-auto py-1"
                >
                  🤖 Switch to Practice Mode (Play AI Bot)
                </button>
              </div>
            )}

            {/* Cancel Button */}
            <div className="pb-2">
              <Button
                variant="secondary"
                size="lg"
                fullWidth
                onClick={handleCancel}
              >
                Cancel
              </Button>
            </div>
          </motion.div>
        )}

        {/* ======================================================== */}
        {/* 02. MATCH FOUND (Frame 06.2) */}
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
              <span className="text-[11px] font-bold text-[#22C55E] uppercase tracking-wider bg-[#0E1424] px-3 py-1 rounded-lg border border-[#1E293B]">
                02 Match Found
              </span>
              <span className="text-xs text-[#FACC15] font-mono font-bold bg-[#0E1424] px-2.5 py-1 rounded-lg border border-[#1E293B]">
                00:{countdown < 10 ? `0${countdown}` : countdown}
              </span>
            </div>

            <div className="my-auto space-y-6">
              <div>
                <motion.h2 
                  initial={{ scale: 0.9 }}
                  animate={{ scale: [1, 1.05, 1] }}
                  transition={{ repeat: Infinity, duration: 1.5 }}
                  className="text-2xl font-black text-white tracking-wide uppercase text-transparent bg-clip-text bg-gradient-to-r from-white via-[#40A2FF] to-[#2F69FF]"
                >
                  MATCH FOUND!
                </motion.h2>
                <p className="text-xs text-[#A0AEC0] mt-1">
                  Ready to battle in {gameKey.toUpperCase()}?
                </p>
              </div>

              {/* 1v1 VS Card (Frame 06.2) */}
              <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] flex items-center justify-between gap-4 shadow-2xl relative overflow-hidden">
                
                {/* Player 1 (You) */}
                <div className="flex-1 flex flex-col items-center space-y-2">
                  <div className="relative w-16 h-16 rounded-full bg-[#131C31] border-2 border-[#2F69FF] flex items-center justify-center text-lg font-bold text-white shadow-[0_0_15px_rgba(47,105,255,0.4)]">
                    YOU
                    <div className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[#22C55E] border-2 border-[#0E1424]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">@{playerName}</h4>
                    <span className="text-[11px] text-[#A0AEC0] font-mono">{playerRating} Elo</span>
                  </div>
                </div>

                {/* VS Badge */}
                <div className="flex flex-col items-center justify-center">
                  <div className="w-9 h-9 rounded-full bg-[#131C31] border border-[#1E293B] flex items-center justify-center text-xs font-black text-[#FACC15] shadow-sm">
                    VS
                  </div>
                </div>

                {/* Player 2 (Opponent) */}
                <div className="flex-1 flex flex-col items-center space-y-2">
                  <div className="relative w-16 h-16 rounded-full bg-[#131C31] border-2 border-[#EF4444] overflow-hidden flex items-center justify-center text-lg font-bold text-white shadow-[0_0_15px_rgba(239,68,68,0.4)]">
                    <img src={opponent.avatar} alt={opponent.username} className="w-full h-full object-cover" />
                    <div className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[#22C55E] border-2 border-[#0E1424]" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">@{opponent.username}</h4>
                    <span className="text-[11px] text-[#A0AEC0] font-mono">{opponent.rating} Elo</span>
                  </div>
                </div>

              </div>

              {/* Countdown Bar */}
              <div className="space-y-1.5">
                <span className="text-xs text-[#A0AEC0]">
                  Match starts in <strong className="text-white font-mono">00:{countdown < 10 ? `0${countdown}` : countdown}</strong>
                </span>
                <div className="w-full h-1.5 rounded-full bg-[#0E1424] overflow-hidden border border-[#1E293B]">
                  <div 
                    className="h-full bg-[#2F69FF] rounded-full transition-all duration-1000 ease-linear"
                    style={{ width: `${(countdown / 10) * 100}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Accept Button */}
            <div className="space-y-2 pb-2">
              <Button
                variant={isAccepted ? 'success' : 'primary'}
                size="lg"
                fullWidth
                onClick={handleAcceptMatch}
                icon={isAccepted ? <Check className="w-4 h-4" /> : <Swords className="w-4 h-4" />}
              >
                {isAccepted ? 'Match Accepted!' : 'Accept Match'}
              </Button>

              <button
                onClick={handleCancel}
                className="text-xs text-[#6B7280] hover:text-[#A0AEC0] transition-colors py-1"
              >
                Decline
              </button>
            </div>
          </motion.div>
        )}

        {/* ======================================================== */}
        {/* 03. BATTLE LOBBY (Frame 06.3) */}
        {/* ======================================================== */}
        {matchState === 'lobby' && (
          <motion.div
            key="lobby"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col h-full justify-between text-center"
          >
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] font-bold text-[#40A2FF] uppercase tracking-wider bg-[#0E1424] px-3 py-1 rounded-lg border border-[#1E293B]">
                03 Battle Lobby
              </span>
              <span className="text-xs text-[#22C55E] flex items-center gap-1 font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-ping" /> 24ms
              </span>
            </div>

            <div className="my-auto space-y-6">
              <div>
                <h2 className="text-2xl font-black text-white uppercase tracking-wide">
                  BATTLE LOBBY
                </h2>
                <p className="text-xs text-[#A0AEC0] mt-1">
                  {gameKey.toUpperCase()} • 1v1 Ranked Match
                </p>
              </div>

              {/* Matchup Preview */}
              <div className="p-4 rounded-2xl bg-[#0E1424] border border-[#1E293B] space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-left">
                    <span className="text-[10px] text-[#6B7280] uppercase tracking-wider block">Your Rating</span>
                    <span className="text-base font-bold text-white font-mono">{playerRating}</span>
                  </div>
                  <div className="text-xs font-bold text-[#FACC15] bg-[#131C31] px-3 py-1 rounded-lg border border-[#1E293B]">
                    Stake: TBD
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-[#6B7280] uppercase tracking-wider block">Opponent Rating</span>
                    <span className="text-base font-bold text-white font-mono">---</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#080C14] border border-[#1E293B] flex items-center justify-center gap-2 text-xs text-[#22C55E]">
                  <Radio className="w-4 h-4 animate-pulse text-[#22C55E]" />
                  <span>Connecting to game room server...</span>
                </div>
              </div>
            </div>

            <div className="pb-2">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                loading={true}
              >
                Entering Game...
              </Button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
      )}

    </div>
  );
}
