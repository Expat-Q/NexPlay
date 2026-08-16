import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  ArrowLeft, 
  RotateCw, 
  Handshake, 
  Flag, 
  RotateCcw, 
  Dices, 
  Clock, 
  ListOrdered, 
  Smile, 
  MessageSquare, 
  Mic, 
  SlidersHorizontal,
  Volume2
} from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { playSound } from '@/utils/sound';

// In-Game UI Components
import InGameTopBar from '@/components/game/InGameTopBar';
import InGamePlayerHUD from '@/components/game/InGamePlayerHUD';
import InGameRightControls from '@/components/game/InGameRightControls';
import LandscapeChessBoard from '@/components/game/LandscapeChessBoard';
import LandscapeCheckersBoard from '@/components/game/LandscapeCheckersBoard';
import LandscapeLudoBoard from '@/components/game/LandscapeLudoBoard';
import InGameCustomizationDrawer from '@/components/game/InGameCustomizationDrawer';
import EmotesTray from '@/components/game/EmotesTray';
import InGameChatDrawer from '@/components/game/InGameChatDrawer';
import VoiceChatModal from '@/components/game/VoiceChatModal';
import KillToastModal from '@/components/game/KillToastModal';
import DirectMintModal from '@/components/nft/DirectMintModal';

import { useSocket } from '@/providers/SocketProvider';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { resolveAppUsername } from '@/utils/user';

export default function LiveGameResponsivePage() {
  const router = useRouter();
  const { id, mode, tournament, matchId, side: querySide } = router.query;

  const { socket, isConnected } = useSocket();
  const { address } = useAccount();
  const { user } = useUser();

  const gameKey = (typeof id === 'string' ? id : 'chess') as 'chess' | 'checkers' | 'ludo';
  const tournamentId = typeof tournament === 'string' ? tournament : null;
  const matchRoomId = typeof matchId === 'string' ? matchId : (typeof router.query.id === 'string' ? router.query.id : crypto.randomUUID?.() || Date.now().toString());
  const [playerSide, setPlayerSide] = useState<'WHITE' | 'BLACK' | 'LIGHT' | 'DARK' | 'BLUE' | 'RED'>(() => {
    if (typeof querySide === 'string') return querySide.toUpperCase() as any;
    if (id === 'checkers') return 'LIGHT';
    if (id === 'ludo') return 'BLUE';
    return 'WHITE';
  });
  const [liveUser, setLiveUser] = useState<any>(null);
  const playerName = resolveAppUsername({ liveUser, privyUser: user, address, fallback: 'You' });

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!address) return;
    api.auth.verifyWallet(address)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch(console.warn);
  }, [address]);

  // Opponent Data State
  const [opponentData, setOpponentData] = useState({ username: 'Waiting...', rating: 0, avatar: '/images/chess_3d.jpg' });

  // Server synced board state
  const [serverFen, setServerFen] = useState<string | undefined>(undefined);
  const [serverCheckersMove, setServerCheckersMove] = useState<{ from: [number, number]; to: [number, number] } | null>(null);

  // Clocks (in seconds)
  const [opponentTime, setOpponentTime] = useState<number>(600);
  const [playerTime, setPlayerTime] = useState<number>(600);
  const [isPlayerTurn, setIsPlayerTurn] = useState<boolean>(playerSide === 'WHITE' || playerSide === 'LIGHT' || playerSide === 'BLUE');

  // Move History
  const [moveHistory, setMoveHistory] = useState<{ num: number; white: string; black: string }[]>([]);

  // Ludo specific state
  const [ludoDiceVal, setLudoDiceVal] = useState<number | null>(null);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [ludoCountdown, setLudoCountdown] = useState<number>(20);

  // Dynamic In-Game Customization Drawer
  const [isCustomDrawerOpen, setIsCustomDrawerOpen] = useState(false);
  const [activeTheme, setActiveTheme] = useState<string>('default');
  const [boardBgImage, setBoardBgImage] = useState<string | undefined>(undefined);
  const [equippedNftAvatar, setEquippedNftAvatar] = useState<string | undefined>(undefined);

  // Emotes Tray State
  const [isEmotesOpen, setIsEmotesOpen] = useState(false);
  const [activeEmote, setActiveEmote] = useState<string | null>(null);

  // In-Game Text Chat Drawer State
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Voice Chat Modal State
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isVoiceActive, setIsVoiceActive] = useState(false);

  // Kill Toast Notification State
  const [killToast, setKillToast] = useState<{
    isVisible: boolean;
    attackerName: string;
    attackerAvatar?: string;
    victimPiece: string;
    isOpponentKill: boolean;
  }>({
    isVisible: false,
    attackerName: '',
    victimPiece: '',
    isOpponentKill: false,
  });

  // Direct In-App NFT Mint Modal State
  const [isDirectMintOpen, setIsDirectMintOpen] = useState(false);

  // Mobile Portrait Move Log Modal
  const [isMoveLogModalOpen, setIsMoveLogModalOpen] = useState(false);

  // Disconnection overlay state (45s grace period)
  const [disconnectState, setDisconnectState] = useState<{
    isDisconnected: boolean;
    remainingSecs: number;
    username: string;
  }>({
    isDisconnected: false,
    remainingSecs: 45,
    username: '',
  });

  const handleCapture = ({ capturedPiece, isPlayer }: { capturedPiece: string; isPlayer: boolean }) => {
    setKillToast({
      isVisible: true,
      attackerName: isPlayer ? playerName : opponentData.username,
      attackerAvatar: isPlayer ? equippedNftAvatar : opponentData.avatar,
      victimPiece: capturedPiece,
      isOpponentKill: !isPlayer,
    });
  };

  // -----------------------------------------------------------------
  // 🔌 LIVE SOCKET.IO INTEGRATION & RECONNECTION
  // -----------------------------------------------------------------
  useEffect(() => {
    if (!socket || mode === 'practice') return;

    // 1. Join or Reconnect to Game Room
    socket.emit('game:join', {
      roomId: matchRoomId,
      userId: address || 'player-user',
      username: playerName,
      side: playerSide,
      gameType: gameKey.toUpperCase(),
      avatar: equippedNftAvatar || user?.farcaster?.pfp || user?.twitter?.profilePictureUrl || null,
      rating: liveUser?.profile?.elo || 1200,
    });

    // 2. Authoritative Server Timer Tick
    socket.on('game:timer', (data: { timers: Record<string, number>; turn: string }) => {
      if (data.timers) {
        if (data.timers[playerSide] !== undefined) setPlayerTime(data.timers[playerSide]);
        const oppSide = playerSide === 'WHITE' ? 'BLACK' : playerSide === 'LIGHT' ? 'DARK' : 'RED';
        if (data.timers[oppSide] !== undefined) setOpponentTime(data.timers[oppSide]);
      }
      setIsPlayerTurn(data.turn === playerSide);
    });

    // 3. State & Move Synchronization
    socket.on('game:state', (data: { state: any; lastMove: any; turn: string; opponent?: any; assignedSide?: string }) => {
      if (data.assignedSide && (data.assignedSide as any) !== playerSide) {
        setPlayerSide(data.assignedSide as any);
      }
      const activeSide = (data.assignedSide as any) || playerSide;

      if (data.state?.fen) {
        setServerFen(data.state.fen);
      }
      if (data.lastMove) {
        if (Array.isArray(data.lastMove.from)) {
          setServerCheckersMove({ ...data.lastMove });
          setMoveHistory((prev) => [
            ...prev,
            { num: prev.length + 1, white: `${data.lastMove.from[0]},${data.lastMove.from[1]} → ${data.lastMove.to[0]},${data.lastMove.to[1]}`, black: '...' },
          ]);
        } else {
          setMoveHistory((prev) => [
            ...prev,
            { num: prev.length + 1, white: `${data.lastMove.from}-${data.lastMove.to}`, black: '...' },
          ]);
        }
      }
      if (data.turn) setIsPlayerTurn(data.turn === activeSide);
      if (data.opponent) {
        setOpponentData({
          username: data.opponent.username || 'Opponent',
          rating: data.opponent.rating || 0,
          avatar: data.opponent.avatar || '/images/chess_3d.jpg'
        });
      }
    });

    socket.on('game:player-joined', (data: { username: string; rating?: number; avatar?: string; side?: string }) => {
      toast.success(`@${data.username || 'Opponent'} joined the match!`, { icon: '🎮' });
      setOpponentData({
        username: data.username || 'Opponent',
        rating: data.rating || 0,
        avatar: data.avatar || '/images/chess_3d.jpg'
      });
    });

    // 4. Disconnect & Reconnect Handlers
    socket.on('game:player-disconnected', (data: { username?: string; gracePeriodSecs?: number }) => {
      setDisconnectState({
        isDisconnected: true,
        remainingSecs: data.gracePeriodSecs || 45,
        username: data.username || 'Opponent',
      });
      toast.error(`Opponent disconnected! 45s grace period active...`, { icon: '⚠️' });
    });

    socket.on('game:disconnect-tick', (data: { remainingSecs: number }) => {
      setDisconnectState((prev) => ({ ...prev, remainingSecs: data.remainingSecs }));
    });

    socket.on('game:opponent-reconnected', (data: { username?: string }) => {
      setDisconnectState((prev) => ({ ...prev, isDisconnected: false }));
      toast.success(`@${data.username || 'Opponent'} reconnected!`, { icon: '⚡' });
    });

    socket.on('game:reconnected', (data: { state: any; timers: any }) => {
      if (data.state?.fen) setServerFen(data.state.fen);
      if (data.timers && data.timers[playerSide] !== undefined) setPlayerTime(data.timers[playerSide]);
      toast.success('Reconnected to live match!', { icon: '🔗' });
    });

    // 5. Draw Offers & Responses
    socket.on('game:draw-offered', () => {
      toast((t) => (
        <div className="flex flex-col gap-2 p-1">
          <span className="text-xs font-bold text-white">🤝 Opponent offered a draw!</span>
          <div className="flex gap-2 pt-1">
            <button
              onClick={() => {
                socket.emit('game:accept-draw', { roomId: matchRoomId });
                toast.dismiss(t.id);
              }}
              className="px-3 py-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-bold shadow-sm"
            >
              Accept
            </button>
            <button
              onClick={() => {
                socket.emit('game:reject-draw', { roomId: matchRoomId });
                toast.dismiss(t.id);
              }}
              className="px-3 py-1 rounded-lg bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold shadow-sm"
            >
              Decline
            </button>
          </div>
        </div>
      ), { duration: 15000, id: 'draw-modal' });
    });

    socket.on('game:draw-rejected', () => {
      toast.error('Opponent declined the draw offer', { icon: '❌' });
    });

    // 6. Server Dice Roll (Ludo)
    socket.on('game:dice-rolled', (data: { dice: number; turn: string }) => {
      setLudoDiceVal(data.dice);
      setIsRolling(false);
      setIsPlayerTurn(data.turn === playerSide);
      toast(`Dice Rolled: ${data.dice}!`, { icon: '🎲' });
    });

    // 7. Emote Broadcast
    socket.on('game:receive-emote', (data: { emoji: string; sender: string }) => {
      setActiveEmote(data.emoji);
      toast(`${data.sender || 'Opponent'}: ${data.emoji}`, { icon: '💬' });
      setTimeout(() => setActiveEmote(null), 3000);
    });

    // 8. Match Completion / Forfeit / Draw
    socket.on('game:finished', (data: { winnerSide: string | null; reason: string }) => {
      if (data.reason === 'DRAW_ACCEPTED' || !data.winnerSide) {
        toast('🤝 Match ended in a Draw!', { icon: '🤝' });
        handleGameEnd('draw');
      } else {
        const isWinner = data.winnerSide === playerSide;
        toast.success(isWinner ? '🎉 Victory! You won!' : 'Game Over: Match completed');
        if (gameKey === 'chess') {
          handleGameEnd(isWinner ? chessPlayerColor : (chessPlayerColor === 'w' ? 'b' : 'w'));
        } else if (gameKey === 'checkers') {
          handleGameEnd(isWinner ? (playerSide === 'DARK' ? 'dark' : 'light') : (playerSide === 'DARK' ? 'light' : 'dark'));
        } else {
          handleGameEnd(isWinner ? 'blue' : 'red');
        }
      }
    });

    socket.on('game:forfeit', (data: { forfeitedUser: string; reason: string }) => {
      toast.success('Opponent abandoned match! You win by forfeit!');
      if (gameKey === 'chess') {
        handleGameEnd(chessPlayerColor);
      } else if (gameKey === 'checkers') {
        handleGameEnd(playerSide === 'DARK' ? 'dark' : 'light');
      } else {
        handleGameEnd('blue');
      }
    });

    return () => {
      socket.off('game:timer');
      socket.off('game:state');
      socket.off('game:dice-rolled');
      socket.off('game:receive-emote');
      socket.off('game:finished');
      socket.off('game:forfeit');
      socket.off('game:player-joined');
      socket.off('game:player-disconnected');
      socket.off('game:disconnect-tick');
      socket.off('game:opponent-reconnected');
      socket.off('game:reconnected');
    };
  }, [socket, matchRoomId, playerSide, mode]);

  // Clock countdown fallback for practice mode
  useEffect(() => {
    if (mode !== 'practice') return;
    const interval = setInterval(() => {
      if (isPlayerTurn) {
        setPlayerTime((prev) => {
          if (prev <= 10 && prev > 0) playSound('clockTick');
          return prev > 0 ? prev - 1 : 0;
        });
        if (gameKey === 'ludo') setLudoCountdown((prev) => {
          if (prev <= 0) {
            setIsPlayerTurn(false); // auto-pass on timeout
            return 20;
          }
          return prev - 1;
        });
      } else {
        setOpponentTime((prev) => (prev > 0 ? prev - 1 : 0));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlayerTurn, gameKey, mode]);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins < 10 ? `0${mins}` : mins}:${rem < 10 ? `0${rem}` : rem}`;
  };

  const chessPlayerColor: 'w' | 'b' = playerSide === 'BLACK' ? 'b' : 'w';
  const checkersPlayerColor: 'light' | 'dark' = playerSide === 'DARK' ? 'dark' : 'light';

  // Game End Handler with Dynamic Elo Rating & XP Settle
  const handleGameEnd = async (winner: 'w' | 'b' | 'draw' | 'red' | 'blue' | 'light' | 'dark') => {
    let isWin = false;
    if (gameKey === 'chess') {
      isWin = (winner === chessPlayerColor);
    } else if (gameKey === 'checkers') {
      isWin = (playerSide === 'DARK' ? winner === 'dark' : winner === 'light');
    } else if (gameKey === 'ludo') {
      isWin = (winner === 'blue');
    }
    const isDraw = winner === 'draw';
    const status = isWin ? 'win' : isDraw ? 'draw' : 'loss';
    const outcome = isWin ? 1 : isDraw ? 0.5 : 0;
    const oppParam = encodeURIComponent(opponentInfo.username || 'Opponent');

    let ratingDelta = isWin ? 16 : isDraw ? 0 : 16;
    let xpGained = isWin ? (mode === 'practice' ? 30 : 100) : isDraw ? 50 : 25;
    let streak = isWin ? 1 : 0;
    let oldElo = 1200;
    let newElo = 1200;

    if (address) {
      try {
        const settlement = await api.games.settleMatch({
          userId: address.toLowerCase(),
          gameType: gameKey.toUpperCase(),
          mode: (mode as string || 'ranked').toUpperCase(),
          outcome,
          opponentId: opponentData?.username || 'bot',
          opponentElo: typeof opponentData?.rating === 'number' ? opponentData.rating : 0,
        });

        if (settlement) {
          ratingDelta = Math.abs(settlement.eloDelta ?? ratingDelta);
          xpGained = settlement.xpGained ?? xpGained;
          streak = settlement.currentStreak ?? streak;
          oldElo = settlement.oldElo ?? oldElo;
          newElo = settlement.newElo ?? newElo;
        }
      } catch (e) {
        console.warn('Match settlement error:', e);
      }
    }

    const queryParams = `status=${status}&opponent=${oppParam}&rating=${ratingDelta}&xp=${xpGained}&streak=${streak}&oldElo=${oldElo}&newElo=${newElo}`;
    if (tournamentId) {
      router.push(`/tournaments/${tournamentId}/result?${queryParams}`);
    } else {
      router.push(`/game/${gameKey}/result?${queryParams}`);
    }
  };

  // Resign Match
  const handleResign = async () => {
    if (socket && mode !== 'practice') {
      socket.emit('game:resign', { roomId: matchRoomId });
    }
    toast.error('Resigned from match');
    if (gameKey === 'chess') {
      await handleGameEnd(chessPlayerColor === 'w' ? 'b' : 'w');
    } else if (gameKey === 'checkers') {
      await handleGameEnd(playerSide === 'DARK' ? 'light' : 'dark');
    } else {
      await handleGameEnd('red');
    }
  };

  // Offer Draw
  const handleOfferDraw = () => {
    playSound('button');
    if (socket && mode !== 'practice') {
      socket.emit('game:offer-draw', { roomId: matchRoomId });
    }
    toast('Draw offer sent to opponent', { icon: '🤝' });
  };

  // Roll Ludo Dice
  const handleRollDice = () => {
    if (isRolling) return;
    setIsRolling(true);
    playSound('dice');

    if (socket && mode !== 'practice') {
      socket.emit('game:roll-dice', { roomId: matchRoomId });
    } else {
      // Practice fallback
      setTimeout(() => {
        const nextRoll = Math.floor(Math.random() * 6) + 1;
        setLudoDiceVal(nextRoll);
        setIsRolling(false);
        toast.success(`Rolled a ${nextRoll}!`, { icon: '🎲' });
      }, 800);
    }
  };

  const handleSelectEmote = (emoji: string) => {
    setActiveEmote(emoji);
    if (socket && mode !== 'practice') {
      socket.emit('game:send-emote', { roomId: matchRoomId, emoji, sender: playerName });
    }
    setTimeout(() => setActiveEmote(null), 3000);
  };

  const handleChessMove = (move: { from: string; to: string; piece: string }) => {
    setMoveHistory((prev) => {
      const lastEntry = prev[prev.length - 1];
      if (lastEntry && lastEntry.black === '...') {
        const updated = [...prev];
        updated[updated.length - 1] = { ...lastEntry, black: `${move.from}-${move.to}` };
        return updated;
      }
      return [...prev, { num: prev.length + 1, white: `${move.from}-${move.to}`, black: '...' }];
    });

    if (socket && mode !== 'practice') {
      socket.emit('game:move', {
        roomId: matchRoomId,
        clientEventId: `${Date.now()}-${Math.random()}`,
        move: { from: move.from, to: move.to },
      });
    }
  };

  const handleCheckersMove = (from: [number, number], to: [number, number]) => {
    setMoveHistory((prev) => {
      const lastEntry = prev[prev.length - 1];
      if (lastEntry && lastEntry.black === '...') {
        const updated = [...prev];
        updated[updated.length - 1] = { ...lastEntry, black: `${from[0]},${from[1]} → ${to[0]},${to[1]}` };
        return updated;
      }
      return [...prev, { num: prev.length + 1, white: `${from[0]},${from[1]} → ${to[0]},${to[1]}`, black: '...' }];
    });

    if (socket && mode !== 'practice') {
      socket.emit('game:move', {
        roomId: matchRoomId,
        clientEventId: `${Date.now()}-${Math.random()}`,
        move: { from, to },
      });
    }
  };

  const userRealElo = liveUser?.profile?.elo || 0;

  const opponentInfo = {
    username: mode === 'practice' ? 'CPU Bot (Practice)' : (opponentData.username || 'Waiting for opponent...'),
    rating: mode === 'practice' ? 'Practice Bot' : (opponentData.rating ? `${opponentData.rating} Elo` : '0 Elo'),
    avatar: mode === 'practice' ? '/images/arcade_3d.jpg' : (opponentData.avatar || '/images/chess_3d.jpg'),
    timeSecs: opponentTime,
    isTurn: !isPlayerTurn,
    isSpeaking: isVoiceActive && !isPlayerTurn,
  };

  const playerInfo = {
    username: playerName,
    rating: userRealElo ? `${userRealElo.toLocaleString()} Elo` : '0 Elo',
    avatar: equippedNftAvatar || '/images/chess_3d.jpg',
    timeSecs: playerTime,
    isTurn: isPlayerTurn,
    isSpeaking: isVoiceActive && isPlayerTurn,
  };

  const ludoExtraPlayers = [
    { username: 'Player 2 (Waiting...)', rating: '--', avatar: '/images/ludo_3d.jpg', timeSecs: 600, isTurn: false },
    { username: 'Player 3 (Waiting...)', rating: '--', avatar: '/images/checkers_3d.jpg', timeSecs: 600, isTurn: false },
  ];

  return (
    <div className="h-[100dvh] w-full bg-[#080C14] text-white flex flex-col justify-between select-none overflow-hidden font-sans">
      <Head>
        <title>Base Sport Fantasy | In-Game {gameKey.toUpperCase()} Arena</title>
      </Head>

      {/* 1. TOP IN-GAME BAR */}
      <InGameTopBar
        roomCode={matchRoomId}
        gameTitle={gameKey.toUpperCase()}
        isVoiceActive={isVoiceActive}
        onToggleVoice={() => setIsVoiceModalOpen(true)}
        onOpenChat={() => setIsChatOpen(true)}
        onOpenEmotes={() => setIsEmotesOpen(true)}
        onOpenSettings={() => setIsCustomDrawerOpen(true)}
        onExitGame={() => router.push('/game')}
      />

      {/* Disconnect Abandonment Grace Period Alert Banner */}
      {disconnectState.isDisconnected && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 bg-[#EF4444]/95 backdrop-blur-md border border-[#F87171] text-white px-4 py-2 rounded-2xl flex items-center gap-3 shadow-[0_0_25px_rgba(239,68,68,0.5)] animate-pulse">
          <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping" />
          <div className="text-left">
            <p className="text-xs font-black uppercase tracking-wider">Opponent Disconnected</p>
            <p className="text-[11px] text-white/90">
              Claiming win by forfeit in <strong className="font-mono text-xs text-[#FACC15]">{disconnectState.remainingSecs}s</strong>...
            </p>
          </div>
        </div>
      )}

      {!mounted ? null : (
      <>

      {/* ========================================================================= */}
      {/* 2A. MOBILE PORTRAIT VIEW (Displayed on narrow phone screens portrait) */}
      {/* ========================================================================= */}
      <div className="flex-1 flex flex-col justify-between p-2 md:hidden landscape:hidden overflow-hidden">
        
        {/* Opponent Mini HUD */}
        <div className={`p-2 rounded-xl border flex items-center justify-between transition-all ${
          !isPlayerTurn 
            ? 'bg-[#131C31] border-[#2F69FF] shadow-[0_0_12px_rgba(47,105,255,0.3)]' 
            : 'bg-[#0E1424] border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg overflow-hidden bg-[#080C14] border border-[#1E293B]">
              <img src={opponentInfo.avatar} alt={opponentInfo.username} className="w-full h-full object-cover" />
            </div>
            <div>
              <div className="flex items-center gap-1">
                <h4 className="text-xs font-bold text-white">{opponentInfo.username}</h4>
                {opponentInfo.isSpeaking && <Volume2 className="w-3 h-3 text-[#22C55E] animate-pulse" />}
              </div>
              <span className="text-[10px] text-[#A0AEC0] font-mono">{opponentInfo.rating} Elo</span>
            </div>
          </div>

          <div className={`px-2.5 py-1 rounded-lg border font-mono text-xs font-bold flex items-center gap-1 ${
            !isPlayerTurn ? 'bg-[#2F69FF]/20 border-[#2F69FF] text-white' : 'bg-[#080C14] border-[#1E293B] text-[#6B7280]'
          }`}>
            <Clock className="w-3 h-3" />
            <span>{formatTime(opponentTime)}</span>
          </div>
        </div>

        {/* Center Game Board */}
        <div className="my-auto w-full flex items-center justify-center p-1 relative">
          {activeEmote && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 z-40 px-3 py-1 rounded-2xl bg-black/80 backdrop-blur-md border border-[#FACC15] text-3xl animate-bounce shadow-2xl">
              {activeEmote}
            </div>
          )}

          {gameKey === 'chess' && (
            <LandscapeChessBoard
              onGameEnd={handleGameEnd}
              onMoveMade={(move) => {
                handleChessMove(move);
                if (mode === 'practice') setIsPlayerTurn(false);
              }}
              onBotMoveFinished={() => setIsPlayerTurn(true)}
              onCapture={handleCapture}
              isBotMatch={mode === 'practice'}
              playerColor={chessPlayerColor}
              isPlayerTurn={isPlayerTurn}
              propFen={serverFen}
              boardBackgroundUrl={boardBgImage}
              theme={activeTheme}
            />
          )}

          {gameKey === 'checkers' && (
            <LandscapeCheckersBoard
              isPlayerTurn={isPlayerTurn}
              isBotMatch={mode === 'practice'}
              playerColor={checkersPlayerColor}
              propServerMove={serverCheckersMove}
              onMoveMade={(from, to, hasNextJump) => {
                handleCheckersMove(from, to);
                if (!hasNextJump && mode === 'practice') {
                  setIsPlayerTurn(false);
                }
              }}
              onBotMoveFinished={() => {
                setIsPlayerTurn(true);
              }}
              onGameEnd={(winner) => handleGameEnd(winner === 'light' ? 'light' : 'dark')}
              theme={activeTheme}
            />
          )}

          {gameKey === 'ludo' && (
            <LandscapeLudoBoard
              isBotMatch={mode === 'practice'}
              isPlayerTurn={isPlayerTurn}
              diceVal={ludoDiceVal}
              onMoveCompleted={(newTurn) => setIsPlayerTurn(newTurn === 'blue')}
              onGameEnd={(winner) => handleGameEnd(winner === 'blue' ? 'blue' : 'red')}
            />
          )}
        </div>

        {/* Player Mini HUD */}
        <div className={`p-2 rounded-xl border flex items-center justify-between transition-all ${
          isPlayerTurn 
            ? 'bg-[#131C31] border-[#22C55E] shadow-[0_0_12px_rgba(34,197,94,0.3)]' 
            : 'bg-[#0E1424] border-[#1E293B]'
        }`}>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg overflow-hidden bg-[#080C14] border border-[#22C55E]">
              <img src={playerInfo.avatar} alt={playerInfo.username} className="w-full h-full object-cover" />
            </div>
            <div>
              <div className="flex items-center gap-1">
                <h4 className="text-xs font-bold text-white">{playerInfo.username}</h4>
                <span className="text-[8px] font-bold text-[#22C55E] bg-[#22C55E]/15 px-1 rounded">YOU</span>
              </div>
              <span className="text-[10px] text-[#A0AEC0] font-mono">{playerInfo.rating} Elo</span>
            </div>
          </div>

          <div className={`px-2.5 py-1 rounded-lg border font-mono text-xs font-bold flex items-center gap-1 ${
            isPlayerTurn ? 'bg-[#22C55E]/20 border-[#22C55E] text-white' : 'bg-[#080C14] border-[#1E293B] text-[#6B7280]'
          }`}>
            <Clock className="w-3 h-3" />
            <span>{formatTime(playerTime)}</span>
          </div>
        </div>

        {/* Portrait Bottom Action Controls */}
        <div className="pt-2 flex items-center gap-1.5">
          {gameKey === 'ludo' ? (
            <button
              onClick={handleRollDice}
              disabled={isRolling || !isPlayerTurn}
              className="flex-1 py-2 rounded-xl bg-[#2F69FF] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md active:scale-95"
            >
              <Dices className="w-4 h-4" />
              <span>{isRolling ? 'Rolling...' : `Roll Dice${ludoDiceVal != null ? ` (${ludoDiceVal})` : ''}`}</span>
            </button>
          ) : (
            <button
              onClick={() => setIsMoveLogModalOpen(true)}
              className="flex-1 py-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-white text-xs font-bold flex items-center justify-center gap-1 hover:border-[#2F69FF]"
            >
              <ListOrdered className="w-3.5 h-3.5 text-[#40A2FF]" />
              <span>Moves Log</span>
            </button>
          )}

          <button
            onClick={handleOfferDraw}
            className="px-3 py-2 rounded-xl bg-[#0E1424] border border-[#1E293B] text-xs font-bold text-[#A0AEC0] hover:text-white flex items-center gap-1"
          >
            <Handshake className="w-3.5 h-3.5 text-[#40A2FF]" /> Draw
          </button>

          <button
            onClick={handleResign}
            className="px-3 py-2 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/30 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/25 flex items-center gap-1"
          >
            <Flag className="w-3.5 h-3.5" /> Resign
          </button>
        </div>

      </div>

      {/* ========================================================================= */}
      {/* 2B. LANDSCAPE / DESKTOP VIEW (Displayed on horizontal mobile or tablets)  */}
      {/* ========================================================================= */}
      <main className="hidden md:flex landscape:flex flex-1 w-full items-center justify-between overflow-hidden relative">
        
        {/* LEFT COLUMN: PLAYER HUDS */}
        <InGamePlayerHUD
          mode={gameKey === 'ludo' ? '4p' : '1v1'}
          opponent={opponentInfo}
          player={playerInfo}
          extraPlayers={ludoExtraPlayers}
        />

        {/* CENTER COLUMN: FORMULA-OPTIMIZED 3D BOARD */}
        <div className="flex-1 h-full flex items-center justify-center p-1 sm:p-2 min-w-0 overflow-hidden relative">
          
          {activeEmote && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 px-3.5 py-1.5 rounded-2xl bg-black/80 backdrop-blur-md border border-[#FACC15] text-2xl sm:text-3xl animate-bounce shadow-2xl">
              {activeEmote}
            </div>
          )}

          {gameKey === 'chess' && (
            <LandscapeChessBoard
              onGameEnd={handleGameEnd}
              onMoveMade={(move) => {
                handleChessMove(move);
                if (mode === 'practice') setIsPlayerTurn(false);
              }}
              onBotMoveFinished={() => setIsPlayerTurn(true)}
              onCapture={handleCapture}
              isBotMatch={mode === 'practice'}
              playerColor={chessPlayerColor}
              isPlayerTurn={isPlayerTurn}
              propFen={serverFen}
              boardBackgroundUrl={boardBgImage}
              theme={activeTheme}
            />
          )}

          {gameKey === 'checkers' && (
            <LandscapeCheckersBoard
              isPlayerTurn={isPlayerTurn}
              isBotMatch={mode === 'practice'}
              playerColor={checkersPlayerColor}
              propServerMove={serverCheckersMove}
              onMoveMade={(from, to, hasNextJump) => {
                handleCheckersMove(from, to);
                if (!hasNextJump && mode === 'practice') setIsPlayerTurn(false);
              }}
              onBotMoveFinished={() => {
                setIsPlayerTurn(true);
              }}
              onGameEnd={(winner) => handleGameEnd(winner === 'light' ? 'light' : 'dark')}
              theme={activeTheme}
            />
          )}

          {gameKey === 'ludo' && (
            <LandscapeLudoBoard
              isBotMatch={mode === 'practice'}
              isPlayerTurn={isPlayerTurn}
              diceVal={ludoDiceVal}
              onMoveCompleted={(newTurn) => setIsPlayerTurn(newTurn === 'blue')}
              onGameEnd={(winner) => handleGameEnd(winner === 'blue' ? 'blue' : 'red')}
            />
          )}
        </div>

        {/* RIGHT COLUMN: ACTIONS & MOVE LOG */}
        <InGameRightControls
          gameKey={gameKey}
          currentTurn={isPlayerTurn ? 'player' : 'opponent'}
          onOfferDraw={handleOfferDraw}
          onResign={handleResign}
          onUndo={() => toast('Undo requested')}
          ludoDiceValue={ludoDiceVal}
          isRollingDice={isRolling}
          onRollDice={handleRollDice}
          turnCountdown={ludoCountdown}
          moveHistory={moveHistory}
        />

      </main>

      {/* 3. DRAWERS & MODALS */}
      <InGameCustomizationDrawer
        isOpen={isCustomDrawerOpen}
        onClose={() => setIsCustomDrawerOpen(false)}
        gameKey={gameKey}
        currentTheme={activeTheme}
        onSelectTheme={setActiveTheme}
        onOpenDirectMint={() => setIsDirectMintOpen(true)}
      />

      <EmotesTray
        isOpen={isEmotesOpen}
        onClose={() => setIsEmotesOpen(false)}
        onSelectEmote={handleSelectEmote}
      />

      <InGameChatDrawer
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        opponentName={opponentInfo.username}
        roomId={matchRoomId}
        playerName={playerName}
      />

      <VoiceChatModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        roomCode={matchRoomId ? `#${matchRoomId.slice(0, 6)}` : '#ARENA1'}
        opponentName={opponentInfo.username || 'Opponent'}
      />

      {/* Centered Kill Toast Notification */}
      <KillToastModal
        isVisible={killToast.isVisible}
        attackerName={killToast.attackerName}
        attackerAvatar={killToast.attackerAvatar}
        victimPiece={killToast.victimPiece}
        isOpponentKill={killToast.isOpponentKill}
        onDismiss={() => setKillToast((prev) => ({ ...prev, isVisible: false }))}
      />

      {/* Direct In-App NFT Minting Modal */}
      <DirectMintModal
        isOpen={isDirectMintOpen}
        onClose={() => setIsDirectMintOpen(false)}
        onMintSuccess={(nft) => {
          setEquippedNftAvatar(nft.image);
          setBoardBgImage(nft.image);
          toast.success(`Equipped ${nft.name} as your Active Game Skin!`, { icon: '✨' });
        }}
      />

      {/* Portrait Move History Modal */}
      {isMoveLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150 select-none">
          <div className="w-full max-w-sm rounded-3xl bg-[#080C14] border border-[#1E293B] p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-[#1E293B]">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Move History Log
              </h3>
              <button
                onClick={() => setIsMoveLogModalOpen(false)}
                className="p-1 rounded-lg bg-[#0E1424] text-[#A0AEC0] hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1 pr-1 font-mono text-xs">
              {moveHistory.map((m) => (
                <div key={m.num} className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-[#0E1424] border border-[#1E293B]/60">
                  <span className="text-[#6B7280] font-bold w-6">{m.num}.</span>
                  <span className="text-white flex-1 text-center font-semibold">{m.white}</span>
                  <span className="text-[#A0AEC0] flex-1 text-center">{m.black}</span>
                </div>
              ))}
            </div>

            <Button
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setIsMoveLogModalOpen(false)}
            >
              Close
            </Button>
          </div>
        </div>
      )}

      </>
      )}
    </div>
  );
}
