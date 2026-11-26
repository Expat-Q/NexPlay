import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
  Volume2,
  Sparkles,
  Copy,
  Check,
  Share2,
  Users,
  Bot,
  Flame
} from 'lucide-react';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';
import { api } from '@/lib/api';
import { getAuthToken } from '@/lib/authToken';
import { playSound } from '@/utils/sound';

// In-Game UI Components
import InGameTopBar from '@/components/game/InGameTopBar';
import InGamePlayerHUD from '@/components/game/InGamePlayerHUD';
import InGameRightControls from '@/components/game/InGameRightControls';
import dynamic from 'next/dynamic';
import type { CheckersPiece } from '@/components/game/LandscapeCheckersBoard';
import type { LudoToken } from '@/components/game/LandscapeLudoBoard';

const BoardLoadingSkeleton = () => (
  <div className="w-[min(92vw,58vh,500px)] aspect-square rounded-2xl bg-black/10 flex items-center justify-center animate-pulse">
    <div className="w-8 h-8 rounded-full border-2 border-[#22C55E] border-t-transparent animate-spin" />
  </div>
);

const LandscapeChessBoard = dynamic(() => import('@/components/game/LandscapeChessBoard'), {
  ssr: false,
  loading: BoardLoadingSkeleton,
});
const LandscapeCheckersBoard = dynamic(() => import('@/components/game/LandscapeCheckersBoard'), {
  ssr: false,
  loading: BoardLoadingSkeleton,
});
const LandscapeLudoBoard = dynamic(() => import('@/components/game/LandscapeLudoBoard'), {
  ssr: false,
  loading: BoardLoadingSkeleton,
});
import InGameCustomizationDrawer from '@/components/game/InGameCustomizationDrawer';
import EmotesTray from '@/components/game/EmotesTray';
import InGameChatDrawer, { ChatMessage } from '@/components/game/InGameChatDrawer';
import VoiceChatModal from '@/components/game/VoiceChatModal';
import { useWebRTCVoice } from '@/hooks/useWebRTCVoice';
import KillToastModal from '@/components/game/KillToastModal';
import BoardLightningBorder from '@/components/game/BoardLightningBorder';
import DirectMintModal from '@/components/nft/DirectMintModal';
import MatchVsIntroModal from '@/components/game/MatchVsIntroModal';
import GameOverCelebrationModal from '@/components/game/GameOverCelebrationModal';
import LeaveConfirmationModal from '@/components/game/LeaveConfirmationModal';
import GameDebugTray from '@/components/game/GameDebugTray';
import MoveTrajectoryRelicCard from '@/components/game/MoveTrajectoryRelicCard';

import { useSocket } from '@/providers/SocketProvider';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { useTheme } from '@/providers/ThemeProvider';
import { resolveAppUsername, resolveAppAvatar, resolveBoardSkin, resolveBoardSkinOpacity, resolveBoardTheme, resolveEffectiveWalletAddress, resolveSkinName, OPENSEA_CHARACTERS } from '@/utils/user';

const mapServerLudoTokens = (playersState: any): LudoToken[] => {
  const result: LudoToken[] = [];
  if (!playersState) return result;

  const colorConfigs: { key: string; color: 'blue' | 'red' | 'green' | 'yellow'; offset: number }[] = [
    { key: 'BLUE', color: 'blue', offset: 0 },
    { key: 'RED', color: 'red', offset: 4 },
    { key: 'GREEN', color: 'green', offset: 8 },
    { key: 'YELLOW', color: 'yellow', offset: 12 },
  ];

  colorConfigs.forEach(({ key, color, offset }) => {
    const playerData = playersState[key] || playersState[key.toLowerCase()];
    if (playerData?.tokens) {
      playerData.tokens.forEach((t: any, idx: number) => {
        const step = t.state === 'YARD' || t.position === 0 ? -1 : Math.min(t.position - 1, 56);
        result.push({
          id: idx + offset,
          color,
          step,
        });
      });
    } else {
      for (let i = 0; i < 4; i++) {
        result.push({ id: i + offset, color, step: -1 });
      }
    }
  });

  return result;
};

// Helper to robustly determine if incoming turn string matches player's side or paired quadrants
const resolveIsMyTurn = (turnStr: string | null | undefined, mySide: string | null | undefined, gameKey: string): boolean => {
  if (!turnStr || !mySide) return false;
  const t = String(turnStr).trim().toUpperCase();
  const me = String(mySide).trim().toUpperCase();
  if (t === me) return true;
  if (gameKey === 'ludo') {
    if (me === 'BLUE' && t === 'YELLOW') return true;
    if (me === 'RED' && t === 'GREEN') return true;
    if (me === 'YELLOW' && t === 'BLUE') return true;
    if (me === 'GREEN' && t === 'RED') return true;
  }
  return false;
};

// Helper to read initial URL search params synchronously on client mount
const getSyncQueryParam = (name: string): string | null => {
  if (typeof window !== 'undefined' && window.location.search) {
    try {
      const params = new URLSearchParams(window.location.search);
      const val = params.get(name);
      if (val && val.trim()) return val.trim();
    } catch (e) {}
  }
  return null;
};

export default function LiveGameResponsivePage() {
  const router = useRouter();
  const { isLush } = useTheme();
  const { id, mode, tournament, tournamentId: queryTourneyId, matchId, side: querySide, opponent: queryOpponent } = router.query;

  const { socket, isConnected } = useSocket();
  const { address } = useAccount();
  const { user } = useUser();

  const gameKey = (typeof id === 'string' ? id : (getSyncQueryParam('id') || 'chess')) as 'chess' | 'checkers' | 'ludo';
  const tournamentId = typeof tournament === 'string' ? tournament : (typeof queryTourneyId === 'string' ? queryTourneyId : (getSyncQueryParam('tournament') || getSyncQueryParam('tournamentId') || null));
  
  const resolveScopedRoomId = (rawId: string | null | undefined, tourneyId: string | null | undefined) => {
    if (!rawId || !rawId.trim()) return '';
    const cleanId = rawId.trim();
    if (tourneyId && !cleanId.startsWith(`tourney_${tourneyId}_`) && !cleanId.startsWith(`${tourneyId}_`)) {
      return `tourney_${tourneyId}_${cleanId}`;
    }
    return cleanId;
  };

  // Synchronously compute active room ID and mode from router query and window search params
  const qMatchId = router.query.matchId || router.query.roomId || router.query.battleId || getSyncQueryParam('matchId') || getSyncQueryParam('roomId') || getSyncQueryParam('battleId');
  const rawActiveRoomId = typeof qMatchId === 'string' && qMatchId.trim()
    ? qMatchId.trim()
    : (typeof router.query.id === 'string' && !['chess', 'checkers', 'ludo'].includes(router.query.id)
      ? router.query.id
      : '');
  const activeRoomId = resolveScopedRoomId(rawActiveRoomId, tournamentId);

  const [matchRoomId, setMatchRoomId] = useState<string>(activeRoomId);

  const rawMode = (typeof mode === 'string' ? mode : (getSyncQueryParam('mode') || '')).toLowerCase();
  const effectiveRoomId = matchRoomId || activeRoomId;
  const matchRoomIdRef = useRef(effectiveRoomId);
  matchRoomIdRef.current = effectiveRoomId;

  const isEventForCurrentRoom = (eventRoomId?: string | null) => {
    if (!eventRoomId) return true;
    const current = matchRoomIdRef.current;
    if (!current) return true;
    return eventRoomId === current || eventRoomId.endsWith(current) || current.endsWith(eventRoomId);
  };

  const isPractice = (rawMode === 'practice' || rawMode === 'ai') || (!effectiveRoomId && !tournamentId && rawMode !== 'live');
  const aiDifficulty = (typeof router.query.difficulty === 'string' ? router.query.difficulty : (getSyncQueryParam('difficulty') || 'medium')) as 'easy' | 'medium' | 'hard';

  // Guard: if someone hits /play?mode=live with no room ID, redirect them to the live matchmaking queue
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentMode = (typeof router.query.mode === 'string' ? router.query.mode : (getSyncQueryParam('mode') || '')).toLowerCase();
    const currentRoom = (typeof router.query.matchId === 'string' ? router.query.matchId : null) || (typeof router.query.roomId === 'string' ? router.query.roomId : null) || (typeof router.query.room === 'string' ? router.query.room : null) || getSyncQueryParam('matchId') || getSyncQueryParam('roomId') || getSyncQueryParam('room') || matchRoomId || activeRoomId;
    if (currentMode === 'live' && !currentRoom) {
      router.replace(`/game/${gameKey}/matchmaking?mode=ranked&platform=discord`);
    }
  }, [router.isReady, router.query.mode, router.query.matchId, router.query.roomId, router.query.room, matchRoomId, activeRoomId, gameKey, router]);

  useEffect(() => {
    if (!router.isReady) return;
    const currentQ = router.query.matchId || router.query.roomId || router.query.room || router.query.battleId || getSyncQueryParam('matchId') || getSyncQueryParam('roomId') || getSyncQueryParam('room') || getSyncQueryParam('battleId');
    const rId = typeof currentQ === 'string' && currentQ.trim()
      ? resolveScopedRoomId(currentQ.trim(), tournamentId)
      : (typeof router.query.id === 'string' && !['chess', 'checkers', 'ludo'].includes(router.query.id)
        ? router.query.id
        : '');
    if (rId && rId !== matchRoomId) setMatchRoomId(rId);
  }, [router.query.matchId, router.query.roomId, router.query.room, router.query.battleId, router.query.id, router.isReady, matchRoomId, tournamentId]);

  // Synchronize Opponent username from URL query if provided
  useEffect(() => {
    const opp = typeof router.query.opponent === 'string' ? router.query.opponent : getSyncQueryParam('opponent');
    if (opp) {
      setOpponentData((prev) => ({
        ...prev,
        username: decodeURIComponent(opp),
      }));
    }
  }, [router.query.opponent, router.isReady]);

  const [playerSide, setPlayerSide] = useState<'WHITE' | 'BLACK' | 'LIGHT' | 'DARK' | 'BLUE' | 'RED' | 'GREEN' | 'YELLOW'>(() => {
    const s = typeof querySide === 'string' ? querySide : getSyncQueryParam('side');
    if (typeof s === 'string') return s.toUpperCase() as any;
    if (id === 'checkers') return 'LIGHT';
    if (id === 'ludo') return 'BLUE';
    return 'WHITE';
  });
  const playerSideRef = useRef(playerSide);
  playerSideRef.current = playerSide;
  const hasAssignedSideRef = useRef(false);

  const [liveUser, setLiveUser] = useState<any>(null);
  const playerName = resolveAppUsername({ liveUser, privyUser: user, address, fallback: 'You' });

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('equipped_nft_avatar') || localStorage.getItem('bsf_user_avatar');
      if (saved) setEquippedNftAvatar(saved);
    }
  }, []);

  // 📱 Screen Wake Lock API: Keep device screen awake during active match
  useEffect(() => {
    let wakeLock: any = null;
    const requestWakeLock = async () => {
      try {
        if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
          wakeLock = await (navigator as any).wakeLock.request('screen');
        }
      } catch (e) {}
    };

    requestWakeLock();
    return () => {
      if (wakeLock) {
        try { wakeLock.release(); } catch (e) {}
      }
    };
  }, []);

  // Synchronize Player Side & Initial Turn when route hydrates
  useEffect(() => {
    const s = typeof querySide === 'string' ? querySide : getSyncQueryParam('side');
    if (typeof s === 'string') {
      const sideUpper = s.toUpperCase() as any;
      setPlayerSide(sideUpper);
      playerSideRef.current = sideUpper;
      setIsPlayerTurn(sideUpper === 'WHITE' || sideUpper === 'LIGHT' || sideUpper === 'BLUE');
    } else {
      // Do NOT overwrite playerSide if already authoritatively assigned (e.g. from socket server or playerSideRef)
      if (hasAssignedSideRef.current) return;
      const current = playerSideRef.current;
      if (current && (current === 'RED' || current === 'DARK' || current === 'BLACK' || current === 'GREEN' || current === 'YELLOW')) {
        return;
      }
      if (id === 'checkers') {
        setPlayerSide('LIGHT');
        setIsPlayerTurn(true);
      } else if (id === 'ludo') {
        setPlayerSide('BLUE');
        setIsPlayerTurn(true);
      } else if (id === 'chess') {
        setPlayerSide('WHITE');
        setIsPlayerTurn(true);
      }
    }
  }, [id, querySide, router.isReady]);

  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser: user, liveUser });

  useEffect(() => {
    if (!effectiveAddress) return;
    const customUsername = resolveAppUsername({ liveUser, privyUser: user, address: effectiveAddress });
    const avatarUrl = resolveAppAvatar({ liveUser, privyUser: user, address: effectiveAddress });
    api.auth.verifyWallet(effectiveAddress, undefined, customUsername, avatarUrl)
      .then((data) => {
        if (data.user) setLiveUser(data.user);
      })
      .catch(console.warn);
  }, [effectiveAddress, user]);

  // Opponent Data State
  const syncOpponent = typeof queryOpponent === 'string' ? queryOpponent : (typeof router.query.opponent === 'string' ? router.query.opponent : getSyncQueryParam('opponent'));
  const [opponentData, setOpponentData] = useState(() => ({
    username: isPractice 
      ? `AI Challenger (${aiDifficulty})` 
      : (syncOpponent ? decodeURIComponent(syncOpponent) : 'Waiting for Opponent...'),
    rating: isPractice ? (aiDifficulty === 'hard' ? 1850 : aiDifficulty === 'medium' ? 1400 : 1000) : 0,
    avatar: '/images/chess_3d.jpg'
  }));

  useEffect(() => {
    if (isPractice) {
      setOpponentData({
        username: `AI Challenger (${aiDifficulty})`,
        rating: aiDifficulty === 'hard' ? 1850 : aiDifficulty === 'medium' ? 1400 : 1000,
        avatar: '/images/chess_3d.jpg',
      });
    }
  }, [isPractice, aiDifficulty]);

  const isOpponentBot = Boolean(
    (opponentData as any)?.isBot ||
    (opponentData?.username && (
      opponentData.username.toLowerCase().startsWith('bot_') ||
      opponentData.username.toLowerCase().startsWith('0xbot_') ||
      opponentData.username.toLowerCase().includes('bot') ||
      opponentData.username.toLowerCase().includes('agent')
    )) ||
    ((opponentData as any)?.userId && (
      String((opponentData as any).userId).toLowerCase().startsWith('bot_') ||
      String((opponentData as any).userId).toLowerCase().startsWith('0xbot_')
    ))
  );

  const isBotActiveMatch = isPractice || (Boolean(tournamentId) && isOpponentBot);

  // Server synced board state
  const [serverFen, setServerFen] = useState<string | undefined>(undefined);
  const [serverCheckersBoard, setServerCheckersBoard] = useState<(CheckersPiece | null)[][] | null>(null);
  const [serverCheckersMove, setServerCheckersMove] = useState<{ from: [number, number]; to: [number, number] } | null>(null);
  const [lastMoveHighlight, setLastMoveHighlight] = useState<{ from?: any; to?: any } | null>(null);

  // Clocks (in seconds)
  const [opponentTime, setOpponentTime] = useState<number>(600);
  const [playerTime, setPlayerTime] = useState<number>(600);
  const [isPlayerTurn, setIsPlayerTurn] = useState<boolean>(
    isPractice ? true : (playerSide === 'WHITE' || playerSide === 'LIGHT' || playerSide === 'BLUE')
  );

  // Helper for correct opponent side clock resolution
  const getOppositeSide = (s: string) => {
    switch (s) {
      case 'WHITE': return 'BLACK';
      case 'BLACK': return 'WHITE';
      case 'LIGHT': return 'DARK';
      case 'DARK': return 'LIGHT';
      case 'BLUE': return 'RED';
      case 'RED': return 'BLUE';
      case 'GREEN': return 'YELLOW';
      case 'YELLOW': return 'GREEN';
      default: return 'BLACK';
    }
  };

  // Responsive Viewport Detection (Guarantees Single Board Component Mount)
  const [isDesktopOrLandscape, setIsDesktopOrLandscape] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mediaQuery = window.matchMedia('(min-width: 768px), (orientation: landscape)');
    const updateMatch = () => setIsDesktopOrLandscape(mediaQuery.matches);
    updateMatch();
    mediaQuery.addEventListener('change', updateMatch);
    return () => mediaQuery.removeEventListener('change', updateMatch);
  }, []);

  // Move History & Live Trajectory Relic Moves
  const [moveHistory, setMoveHistory] = useState<{ num: number; white: string; black: string }[]>([]);
  const [liveBattleMoves, setLiveBattleMoves] = useState<Array<{ from: any; to: any; isCapture?: boolean }>>([]);
  const [isLiveRelicDrawerOpen, setIsLiveRelicDrawerOpen] = useState(false);

  // Ludo specific state
  const [ludoDiceVal, setLudoDiceVal] = useState<number | [number, number] | null>(null);
  const [ludoRemainingDice, setLudoRemainingDice] = useState<number[] | null>(null);
  const ludoRemainingDiceRef = useRef(ludoRemainingDice);
  ludoRemainingDiceRef.current = ludoRemainingDice;
  // Last turn ownership reported by an authoritative source (game:state / game:dice-rolled).
  // The 1s clock tick is only allowed to hold a turn open, never to invent one, so stale
  // dice left on this client can never make it look like our turn.
  const ludoTurnOwnedRef = useRef<boolean>(false);
  const [serverLudoTokens, setServerLudoTokens] = useState<LudoToken[] | null>(null);
  const [isRolling, setIsRolling] = useState<boolean>(false);
  const [ludoCountdown, setLudoCountdown] = useState<number>(45);

  // Dynamic In-Game Customization Drawer
  const [isCustomDrawerOpen, setIsCustomDrawerOpen] = useState(false);
  const [activeTheme, setActiveTheme] = useState<string>('default');
  const [boardBgImage, setBoardBgImage] = useState<string | undefined>(undefined);
  const [boardSkinOpacity, setBoardSkinOpacity] = useState<number>(80);
  const [equippedNftAvatar, setEquippedNftAvatar] = useState<string | undefined>(undefined);
  const activeSkinName = resolveSkinName(boardBgImage);

  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;
  const addressRef = useRef(address);
  addressRef.current = address;
  const userRef = useRef(user);
  userRef.current = user;
  const liveUserRef = useRef(liveUser);
  liveUserRef.current = liveUser;
  const equippedNftAvatarRef = useRef(equippedNftAvatar);
  equippedNftAvatarRef.current = equippedNftAvatar;
  const opponentDataRef = useRef(opponentData);
  opponentDataRef.current = opponentData;
  const tournamentIdRef = useRef(tournamentId);
  tournamentIdRef.current = tournamentId;

  // Tournament Host Collection Skin Lock Detection
  const isTournamentMatch = Boolean(
    router.query.tournament || 
    router.query.tournamentId || 
    router.query.mode === 'tournament'
  );

  const tournamentName = typeof router.query.tournament === 'string' ? router.query.tournament : '';
  const tournamentOfficialSkin = (() => {
    if (!isTournamentMatch) return null;
    const lower = tournamentName.toLowerCase();
    if (lower.includes('starlight') || lower.includes('nygilia')) return { title: 'Starlight by Nygilia', image: '/images/nfts/starlight.png' };
    if (lower.includes('argonaut')) return { title: 'Argonauts', image: '/images/nfts/argonaut.svg' };
    if (lower.includes('blokyz')) return { title: 'Blokyz', image: '/images/nfts/blokyz.png' };
    if (lower.includes('pudgy') || lower.includes('lil')) return { title: 'Lil Pudgys', image: '/images/nfts/lil_pudgy.png' };
    if (lower.includes('mfer')) return { title: 'mfers', image: '/images/nfts/mfer.png' };
    if (lower.includes('fella')) return { title: 'Based Fellas', image: '/images/nfts/based_fella.png' };
    if (lower.includes('punk')) return { title: 'CryptoPunks', image: '/images/nfts/cryptopunk.png' };
    return { title: 'Starlight by Nygilia Tournament Edition', image: '/images/nfts/starlight.png' };
  })();

  // Sync board theme and NFT skin on mount and on live events
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const theme = resolveBoardTheme();
      const skin = tournamentOfficialSkin ? tournamentOfficialSkin.image : resolveBoardSkin();
      const opacity = resolveBoardSkinOpacity();
      const avatar = localStorage.getItem('equipped_nft_avatar') || undefined;
      setActiveTheme(theme);
      setBoardBgImage(skin || undefined);
      setBoardSkinOpacity(opacity);
      setEquippedNftAvatar(avatar);

      const handleSkinUpdate = (e: any) => {
        if (tournamentOfficialSkin) {
          setBoardBgImage(tournamentOfficialSkin.image);
          return;
        }
        if (e.detail) {
          if (typeof e.detail === 'object') {
            if (e.detail.skinUrl !== undefined) setBoardBgImage(e.detail.skinUrl || undefined);
            if (e.detail.opacity !== undefined) setBoardSkinOpacity(e.detail.opacity);
          } else if (typeof e.detail === 'string') {
            setBoardBgImage(e.detail || undefined);
          }
        } else {
          setBoardBgImage(resolveBoardSkin() || undefined);
          setBoardSkinOpacity(resolveBoardSkinOpacity());
        }
      };

      const handleThemeUpdate = (e: any) => {
        const newTheme = e.detail !== undefined ? e.detail : resolveBoardTheme();
        setActiveTheme(newTheme || 'default');
      };

      window.addEventListener('bsf_board_skin_updated', handleSkinUpdate);
      window.addEventListener('bsf_theme_updated', handleThemeUpdate);

      return () => {
        window.removeEventListener('bsf_board_skin_updated', handleSkinUpdate);
        window.removeEventListener('bsf_theme_updated', handleThemeUpdate);
      };
    }
  }, [tournamentOfficialSkin]);

  // Emotes Tray State
  const [isEmotesOpen, setIsEmotesOpen] = useState(false);
  const [activeEmote, setActiveEmote] = useState<string | null>(null);

  // In-Game Text Chat Drawer State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const handleSendChat = (message: string) => {
    if (!socket || !message.trim()) return;
    socket.emit('game:send-chat', {
      roomId: matchRoomId,
      message: message.trim(),
      sender: playerName,
    });
  };

  // Voice Chat Floating Bar State & Hook
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isVoiceActive, setIsVoiceActive] = useState(false);

  const voiceControls = useWebRTCVoice({
    roomId: matchRoomId || '',
    enabled: !isPractice && Boolean(matchRoomId) && (isVoiceModalOpen || isVoiceActive),
  });

  // In-Game Draw & Resign Confirmation Modals State
  const [isResignModalOpen, setIsResignModalOpen] = useState(false);
  const [isDrawModalOpen, setIsDrawModalOpen] = useState(false);
  const [isDrawOfferedByOpponent, setIsDrawOfferedByOpponent] = useState(false);
  const [isMoveLogModalOpen, setIsMoveLogModalOpen] = useState(false);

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

  // Perimeter Lightning FX State
  const [isCaptureLightningActive, setIsCaptureLightningActive] = useState<boolean>(false);

  // Cinematic VS Match Face-Off Modal State
  const [isVsIntroOpen, setIsVsIntroOpen] = useState(true);

  // Full-Screen Game Over Celebration State
  const [celebrationState, setCelebrationState] = useState<{
    isOpen: boolean;
    isWinner: boolean;
    isDraw: boolean;
    xp: number;
    elo: number;
  }>({
    isOpen: false,
    isWinner: false,
    isDraw: false,
    xp: 50,
    elo: 25,
  });

  const celebrationStateRef = useRef(celebrationState);
  useEffect(() => {
    celebrationStateRef.current = celebrationState;
  }, [celebrationState]);

  // Friend Room Waiting Overlay State & Handlers: Strictly for private friend duels, never for ranked matchmaking queues
  const isRankedMatch = Boolean(
    router.query.matchId ||
    getSyncQueryParam('matchId') ||
    (router.query.mode === 'live' && router.query.matchId) ||
    (effectiveRoomId && (effectiveRoomId.startsWith('chess-') || effectiveRoomId.startsWith('checkers-') || effectiveRoomId.startsWith('ludo-')))
  );

  const isFriendRoom = !isRankedMatch && Boolean(
    router.query.roomId || 
    router.query.room || 
    getSyncQueryParam('roomId') || 
    getSyncQueryParam('room') ||
    router.query.host === 'true'
  ) && !isTournamentMatch && !isPractice;

  const isOpponentConnected = Boolean(
    opponentData.username && 
    opponentData.username !== 'Waiting for Opponent...' && 
    opponentData.username !== 'Waiting...' &&
    opponentData.username !== 'Searching...' &&
    opponentData.username !== ''
  );
  const [isFriendWaitingModalOpen, setIsFriendWaitingModalOpen] = useState<boolean>(true);
  const [hasCopiedRoomCode, setHasCopiedRoomCode] = useState<boolean>(false);
  const [hasCopiedInviteLink, setHasCopiedInviteLink] = useState<boolean>(false);

  // Auto-dismiss friend waiting modal and play fanfare when opponent connects
  useEffect(() => {
    if (isFriendRoom && isOpponentConnected) {
      toast.success(`⚔️ ${opponentData.username} Joined! Starting Match...`, { icon: '🎮' });
      setIsFriendWaitingModalOpen(false);
      setIsVsIntroOpen(true);
    }
  }, [isFriendRoom, isOpponentConnected, opponentData.username]);

  const handleCopyRoomCode = () => {
    const code = String(matchRoomId || router.query.roomId || router.query.room || '').trim();
    if (!code) return;
    navigator.clipboard.writeText(code);
    setHasCopiedRoomCode(true);
    toast.success(`Room Code ${code} copied!`);
    setTimeout(() => setHasCopiedRoomCode(false), 2500);
  };

  const handleShareFriendLink = async () => {
    const code = String(matchRoomId || router.query.roomId || router.query.room || '').trim();
    if (!code || typeof window === 'undefined') return;
    const link = `${window.location.origin}/game/${gameKey}/play?mode=live&roomId=${encodeURIComponent(code)}`;
    
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      try {
        await (navigator as any).share({
          title: `Play ${gameKey.toUpperCase()} on NexPlay`,
          text: `Join my private ${gameKey.toUpperCase()} duel on NexPlay! Room Code: ${code}`,
          url: link,
        });
        return;
      } catch (e) {}
    }

    navigator.clipboard.writeText(link);
    setHasCopiedInviteLink(true);
    toast.success('Invite link copied to clipboard!');
    setTimeout(() => setHasCopiedInviteLink(false), 2500);
  };

  // Sleek Leave Match Confirmation Modal State (replaces native browser alert)
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);

  // Direct In-App NFT Mint Modal State
  const [isDirectMintOpen, setIsDirectMintOpen] = useState(false);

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

  // Accidental Refresh and Navigation Guard for Active Live Matches
  // Live Practice Mode Heatmap Inspector Drawer
  const [isLiveHeatmapOpen, setIsLiveHeatmapOpen] = useState(false);

  useEffect(() => {
    const isLiveMatchInProgress = isConnected && !isPractice && isOpponentConnected && !celebrationState.isOpen;
    if (!isLiveMatchInProgress) return;

    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'You have a live match in progress. Leaving will forfeit your game.';
      return e.returnValue;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isConnected, isPractice, isOpponentConnected, celebrationState.isOpen]);

  const handleCapture = useCallback(({
    capturedPiece,
    isPlayer,
    xPercent,
    yPercent,
  }: {
    capturedPiece: string;
    isPlayer: boolean;
    xPercent?: number;
    yPercent?: number;
  }) => {
    setKillToast({
      isVisible: true,
      attackerName: isPlayer ? playerName : opponentData.username,
      attackerAvatar: isPlayer ? equippedNftAvatar : opponentData.avatar,
      victimPiece: capturedPiece,
      isOpponentKill: !isPlayer,
    });

    // Fast electric perimeter lightning trails
    setIsCaptureLightningActive(true);
    setTimeout(() => setIsCaptureLightningActive(false), 1200);
  }, [playerName, opponentData.username, opponentData.avatar, equippedNftAvatar]);

  const navigateToResult = (query: string) => {
    let fullQuery = query;
    if (tournamentId) {
      const queryParams = new URLSearchParams(query);
      if (!queryParams.has('matchId') && matchRoomId) {
        queryParams.set('matchId', matchRoomId);
      }
      if (!queryParams.has('round') && typeof router.query.round === 'string') {
        queryParams.set('round', router.query.round);
      }
      if (!queryParams.has('tournamentName') && typeof router.query.tournament === 'string') {
        queryParams.set('tournamentName', router.query.tournament);
      }
      fullQuery = queryParams.toString();
    }

    const targetUrl = tournamentId
      ? `/tournaments/${tournamentId}/result?${fullQuery}`
      : `/game/${gameKey}/result?${fullQuery}`;

    router.push(targetUrl).catch(() => {
      window.location.replace(targetUrl);
    });

    // Hard fallback if client-side transition stalls on mobile
    setTimeout(() => {
      if (typeof window !== 'undefined' && window.location.pathname.includes('/play')) {
        window.location.replace(targetUrl);
      }
    }, 500);
  };

  // -----------------------------------------------------------------
  // 🔌 LIVE SOCKET.IO INTEGRATION & RECONNECTION
  // -----------------------------------------------------------------
  useEffect(() => {
    const roomIdToJoin = matchRoomId || effectiveRoomId;
    if (!socket || isPractice || !roomIdToJoin) return;

    // 1. Join or Reconnect to Game Room using stable ref getters
    const getEffectiveAvatar = () => equippedNftAvatarRef.current || resolveAppAvatar({ liveUser: liveUserRef.current, privyUser: userRef.current, address: addressRef.current, fallback: '/assets/heroes/hero_knight.png' });
    const getEffectiveRating = () => liveUserRef.current?.profile?.elo || 1200;

    const checkMatchSessionStatus = async () => {
      const activeRoom = matchRoomIdRef.current || matchRoomId || effectiveRoomId;
      if (!activeRoom || isPractice) return;
      try {
        const data = await api.games.getSession(activeRoom);
        if (data?.session) {
          const { status, loserId, winnerId, loserUserId, winnerUserId, resultType } = data.session as any;
          if (status === 'COMPLETED' || status === 'FORFEITED') {
            const myWallet = (addressRef.current || '').toLowerCase();
            const myUserId = String(liveUserRef.current?.id || liveUserRef.current?.userId || userRef.current?.id || '').toLowerCase();
            const effectiveLoser = String(loserId || loserUserId || '').toLowerCase();
            const effectiveWinner = String(winnerId || winnerUserId || '').toLowerCase();

            const isMeLoser = Boolean(
              (effectiveLoser && myWallet && effectiveLoser === myWallet) ||
              (effectiveLoser && myUserId && effectiveLoser === myUserId)
            );
            const isMeWinner = Boolean(
              (effectiveWinner && myWallet && effectiveWinner === myWallet) ||
              (effectiveWinner && myUserId && effectiveWinner === myUserId)
            );

            const oppParam = encodeURIComponent(opponentDataRef.current.username || 'Opponent');
            const isDraw = resultType === 'DRAW' || status === 'DRAW' || (!winnerId && !loserId && !winnerUserId && !loserUserId && status === 'COMPLETED');
            const outcome = isDraw ? 'draw' : isMeWinner ? 'win' : isMeLoser ? 'loss' : 'loss';
            const reason = status === 'FORFEITED' ? 'forfeit' : 'completed';
            
            // If the user refreshed or joined after the game finished, redirect directly to result & mint page
            navigateToResult(`status=${outcome}&matchId=${encodeURIComponent(activeRoom)}&opponent=${oppParam}&reason=${reason}`);
          }
        }
      } catch (e) {
        // Network might still be connecting on mobile, ignore
      }
    };

    const handleSyncSession = () => {
      const activeRoom = matchRoomIdRef.current || matchRoomId || effectiveRoomId;
      console.log('[Socket] Joining match room on mobile/desktop:', activeRoom);
      if (!activeRoom) return;
      if (socket && !socket.connected) {
        try {
          socket.connect();
        } catch (e) {}
      }
      socket.emit('game:join', {
        roomId: activeRoom,
        token: getAuthToken(),
        username: playerNameRef.current,
        side: playerSideRef.current,
        gameType: gameKey.toUpperCase(),
        avatar: getEffectiveAvatar(),
        rating: getEffectiveRating(),
      });
      checkMatchSessionStatus();
    };

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        handleSyncSession();
      }
    };

    socket.on('connect', handleSyncSession);
    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleSyncSession);
      window.addEventListener('focus', handleSyncSession);
      document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    }
    handleSyncSession();

    // Heartbeat poll every 3.5s to catch background disconnect timeouts on mobile devices
    const sessionPollInterval = setInterval(checkMatchSessionStatus, 3500);

    // 2. Authoritative Server Timer Tick
    socket.on('game:timer', (data: { roomId?: string; timers: Record<string, number>; turn: string; turnCountdown?: number }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      const currentSide = playerSideRef.current;
      if (data.timers) {
        if (data.timers[currentSide] !== undefined) setPlayerTime(data.timers[currentSide]);
        const oppSide = getOppositeSide(currentSide);
        if (data.timers[oppSide] !== undefined) setOpponentTime(data.timers[oppSide]);
      }
      if (typeof data.turnCountdown === 'number') {
        setLudoCountdown(data.turnCountdown);
      }
      const isTurn = resolveIsMyTurn(data.turn, currentSide, gameKey);
      // The 1s clock tick can race a roll we just made (the tick is built from the room's
      // cached turn, not the post-roll state). Hold our turn open only when the last
      // authoritative message said the turn was ours AND we still hold unspent dice — the
      // tick may keep a turn alive, but it must never invent one, or stale dice left over
      // from the opponent's roll would light up our tokens.
      const holdForUnspentDice = gameKey === 'ludo'
        && ludoTurnOwnedRef.current
        && Array.isArray(ludoRemainingDiceRef.current)
        && ludoRemainingDiceRef.current.length > 0;
      setIsPlayerTurn(isTurn || holdForUnspentDice);
    });

    // 3. State & Move Synchronization
    socket.on('game:state', (data: { roomId?: string; state: any; lastMove: any; turn: string; opponent?: any; assignedSide?: string }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setIsRolling(false);
      if (data.assignedSide) {
        hasAssignedSideRef.current = true;
        playerSideRef.current = data.assignedSide as any;
        if ((data.assignedSide as any) !== playerSide) {
          setPlayerSide(data.assignedSide as any);
        }
      }
      const activeSide = playerSideRef.current;

      if (data.state?.fen) {
        setServerFen(data.state.fen);
      }
      if (data.state?.board && Array.isArray(data.state.board)) {
        const converted = data.state.board.map((row: any[]) =>
          row.map((cell: any) => (cell ? { color: cell.color.toLowerCase() as 'light' | 'dark', isKing: !!cell.isKing } : null))
        );
        setServerCheckersBoard(converted);
      }
      if (data.state?.players) {
        setServerLudoTokens(mapServerLudoTokens(data.state.players));
      }
      if (data.state && 'dice' in data.state) {
        const isMyTurn = resolveIsMyTurn(data.turn || data.state.turn, activeSide, gameKey);
        ludoTurnOwnedRef.current = isMyTurn;
        if (isMyTurn) {
          const incomingRemaining = Array.isArray(data.state.remainingDice)
            ? data.state.remainingDice
            : [];
          ludoRemainingDiceRef.current = incomingRemaining;
          setLudoDiceVal(data.state.dice ?? null);
          setLudoRemainingDice(data.state.remainingDice ?? null);
        } else {
          // Not our roll: we may still *display* the opponent's dice, but we hold no
          // unspent dice of our own, so nothing on our board becomes playable.
          ludoRemainingDiceRef.current = [];
          setLudoRemainingDice([]);
          setLudoDiceVal(data.state.dice ?? null);
        }
      }
      if (data.lastMove) {
        if (data.lastMove.captured || data.lastMove.didCapture) {
          playSound('capture');
          handleCapture({
            capturedPiece: typeof data.lastMove.captured === 'string' ? data.lastMove.captured : 'Piece',
            isPlayer: false,
          });
        } else {
          playSound('move');
        }

        if (data.lastMove.from && data.lastMove.to) {
          setLiveBattleMoves((prev) => [
            ...prev,
            {
              from: data.lastMove.from,
              to: data.lastMove.to,
              isCapture: Boolean(data.lastMove.captured),
            },
          ]);
        }

        if (Array.isArray(data.lastMove.from)) {
          setServerCheckersMove({ ...data.lastMove });
          setLastMoveHighlight({ from: data.lastMove.from, to: data.lastMove.to });
          const moveStr = `${data.lastMove.from[0]},${data.lastMove.from[1]} → ${data.lastMove.to[0]},${data.lastMove.to[1]}`;
          setMoveHistory((prev) => {
            const last = prev[prev.length - 1];
            if (last && (last.white === moveStr || last.black === moveStr)) return prev;
            return [
              ...prev,
              { num: prev.length + 1, white: moveStr, black: '...' },
            ];
          });
        } else if (data.lastMove.from && data.lastMove.to) {
          setLastMoveHighlight({ from: data.lastMove.from, to: data.lastMove.to });
          const moveStr = `${data.lastMove.from} → ${data.lastMove.to}`;
          setMoveHistory((prev) => {
            const last = prev[prev.length - 1];
            if (last && (last.white === moveStr || last.black === moveStr)) return prev;
            return [
              ...prev,
              { num: prev.length + 1, white: moveStr, black: '...' },
            ];
          });
        }
      }
      if (data.turn) {
        const isMyTurn = resolveIsMyTurn(data.turn, activeSide, gameKey);
        ludoTurnOwnedRef.current = isMyTurn;
        setIsPlayerTurn(isMyTurn);
      }
      if (data.opponent && data.opponent.username) {
        setDisconnectState({ isDisconnected: false, remainingSecs: 45, username: '' });
        setOpponentData({
          username: data.opponent.username,
          rating: data.opponent.rating || 1200,
          avatar: data.opponent.avatar || '/images/chess_3d.jpg'
        });
        setIsFriendWaitingModalOpen(false);
      }
    });

    socket.on('game:player-joined', (data: { roomId?: string; username: string; rating?: number; avatar?: string; side?: string }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setDisconnectState({ isDisconnected: false, remainingSecs: 45, username: '' });
      if (data.username) {
        setOpponentData({
          username: data.username,
          rating: data.rating || 1200,
          avatar: data.avatar || '/images/chess_3d.jpg'
        });
        setIsFriendWaitingModalOpen(false);
        playSound('win');
        toast.success(`⚔️ @${data.username} Joined! Starting Match...`, { icon: '🎮' });
      }
    });

    // 4. Disconnect & Reconnect Handlers
    socket.on('game:player-disconnected', (data: { roomId?: string; username?: string; gracePeriodSecs?: number }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      const grace = data.gracePeriodSecs || (tournamentIdRef.current ? 45 : 30);
      setDisconnectState({
        isDisconnected: true,
        remainingSecs: grace,
        username: data.username || 'Opponent',
      });
      toast.error(`Opponent disconnected! ${grace}s grace period active...`, { icon: '⚠️', id: 'player-disconnected', duration: 2500 });
    });

    socket.on('game:disconnect-tick', (data: { roomId?: string; remainingSecs: number }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setDisconnectState((prev) => ({ ...prev, remainingSecs: data.remainingSecs }));
    });

    socket.on('game:opponent-reconnected', (data: { roomId?: string; username?: string }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setDisconnectState({ isDisconnected: false, remainingSecs: 45, username: '' });
      toast.dismiss('player-disconnected');
      const oppName = data?.username || opponentDataRef.current.username || 'Opponent';
      toast.success(`Opponent (@${oppName}) reconnected. Game resumed!`, { duration: 2500 });
      playSound('button');
    });

    socket.on('game:reconnected', (data: { roomId?: string; state: any; timers: any }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setDisconnectState({ isDisconnected: false, remainingSecs: 45, username: '' });
      if (data.state?.fen) setServerFen(data.state.fen);
      if (data.state?.board && Array.isArray(data.state.board)) {
        const converted = data.state.board.map((row: any[]) =>
          row.map((cell: any) => (cell ? { color: cell.color.toLowerCase() as 'light' | 'dark', isKing: !!cell.isKing } : null))
        );
        setServerCheckersBoard(converted);
      }
      if (data.state?.players) {
        setServerLudoTokens(mapServerLudoTokens(data.state.players));
      }
      if (data.state && 'dice' in data.state) {
        // Reconnect delivers the full room state to whoever asked for it — including the
        // player whose turn it is NOT. Adopting remainingDice unconditionally here handed
        // a non-roller the roller's unspent dice, which then read as a live turn.
        const isMyTurn = resolveIsMyTurn(data.state.turn, playerSideRef.current, gameKey);
        ludoTurnOwnedRef.current = isMyTurn;
        const incomingRem = isMyTurn ? (Array.isArray(data.state.remainingDice) ? data.state.remainingDice : []) : [];
        ludoRemainingDiceRef.current = incomingRem;
        setLudoDiceVal(data.state.dice ?? null);
        setLudoRemainingDice(isMyTurn ? (data.state.remainingDice ?? null) : []);
      }
      if (data.timers) {
        const activeSide = playerSideRef.current;
        const oppSide = getOppositeSide(activeSide);
        if (data.timers[activeSide] !== undefined) setPlayerTime(data.timers[activeSide]);
        if (data.timers[oppSide] !== undefined) setOpponentTime(data.timers[oppSide]);
      }
      toast.success('Reconnected to live match!', { icon: '⚡' });
    });

    socket.on('game:reconnect-failed', (data: { roomId?: string; reason?: string }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setDisconnectState({ isDisconnected: false, remainingSecs: 45, username: '' });
      toast.error('Match has concluded or expired.', { icon: '🛑' });
      const oppParam = encodeURIComponent(opponentDataRef.current.username || 'Opponent');
      if (tournamentIdRef.current) {
        navigateToResult(`status=loss&opponent=${oppParam}&reason=disconnected`);
      } else {
        setCelebrationState({
          isOpen: true,
          isWinner: false,
          isDraw: false,
          xp: 10,
          elo: -15,
        });
      }
    });

    // 5. Draw Offers & Responses
    socket.on('game:draw-offered', (data?: { roomId?: string }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setIsDrawOfferedByOpponent(true);
      playSound('button');
    });

    socket.on('game:draw-rejected', (data?: { roomId?: string }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setIsDrawOfferedByOpponent(false);
      toast.error('Opponent declined the draw offer', { icon: '❌' });
    });

    // 6. Server Dice Roll (Ludo)
    socket.on('game:dice-rolled', (data: { roomId?: string; dice: number | [number, number]; remainingDice?: number[]; turn: string; rollerSide?: string; autoPassed?: boolean; penalty?: string | null }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setIsRolling(false);
      const currentSide = playerSideRef.current;
      const isMyTurn = resolveIsMyTurn(data.turn, currentSide, gameKey);
      const rollerIsMe = resolveIsMyTurn(data.rollerSide || data.turn, currentSide, gameKey);
      const diceData = data.dice;

      setLudoDiceVal(diceData as any);
      if (rollerIsMe && !data.autoPassed && !data.penalty) {
        const incomingRem = data.remainingDice || (Array.isArray(diceData) ? diceData : [diceData as number]);
        ludoTurnOwnedRef.current = true;
        ludoRemainingDiceRef.current = incomingRem;
        setLudoRemainingDice(incomingRem);
      } else {
        ludoTurnOwnedRef.current = isMyTurn;
        ludoRemainingDiceRef.current = [];
        setLudoRemainingDice([]);
      }

      // If the roll was auto-passed (no valid moves) or penalized
      if (data.autoPassed || data.penalty) {
        setIsPlayerTurn(isMyTurn);
        const diceStr = Array.isArray(diceData) ? `[${diceData.join(', ')}]` : `${diceData}`;
        if (rollerIsMe) {
          const reason = data.penalty ? 'Three doubles penalty!' : `Rolled ${diceStr} — No legal moves (Turn passed)`;
          toast(reason, { icon: '🎲', duration: 1800 });
        } else {
          const oppName = opponentDataRef.current.username || 'Opponent';
          const reason = data.penalty ? `@${oppName} had 3 doubles penalty!` : `@${oppName} rolled ${diceStr} — No moves (Turn passed to you)`;
          toast(reason, { icon: '🎲', duration: 1800 });
        }
        setTimeout(() => {
          setLudoDiceVal(null);
          setLudoRemainingDice(null);
          ludoRemainingDiceRef.current = [];
        }, 1200);
        return;
      }

      setIsPlayerTurn(isMyTurn);
      const diceStr = Array.isArray(diceData) ? `[${diceData.join(', ')}]` : `${diceData}`;
      if (rollerIsMe) {
        toast.success(`You rolled ${diceStr}!`, { icon: '🎲' });
      } else {
        setDisconnectState({ isDisconnected: false, remainingSecs: 45, username: '' });
        const oppName = opponentDataRef.current.username || 'Opponent';
        toast(`@${oppName} rolled ${diceStr}!`, { icon: '🎲' });
      }
    });

    // 6B. Server Move Rejection Handler (Ludo sync recovery)
    socket.on('game:move-rejected', (data: { roomId?: string; reason?: string; message?: string }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setIsRolling(false);
      console.warn('[Ludo] Move rejected by server:', data.reason, data.message);
      toast.error(data.message || 'Invalid move — board syncing...', { icon: '⚠️', duration: 1500 });
      // Request authoritative state resync
      if (socket && matchRoomId) {
        socket.emit('game:request-state', { roomId: matchRoomId });
      }
    });

    // 7. Emote Broadcast
    socket.on('game:receive-emote', (data: { roomId?: string; emoji: string; sender: string }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setDisconnectState({ isDisconnected: false, remainingSecs: 45, username: '' });
      setActiveEmote(data.emoji);
      toast(`${data.sender || 'Opponent'}: ${data.emoji}`, { icon: '💬' });
      setTimeout(() => setActiveEmote(null), 3000);
    });

    // 7B. Chat Message Listener (for unread notification badge & persistent drawer history)
    socket.on('game:receive-chat', (data: { roomId?: string; sender: string; message: string; timestamp?: string }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setDisconnectState({ isDisconnected: false, remainingSecs: 45, username: '' });
      const isMe = data.sender === playerNameRef.current || data.sender === 'You';
      const newMsg: ChatMessage = {
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        sender: isMe ? 'You' : (data.sender || 'Opponent'),
        text: data.message,
        time: new Date(data.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isMe,
      };
      setChatMessages((prev) => [...prev, newMsg]);

      if (!isChatOpen) {
        setUnreadChatCount((prev) => prev + 1);
        playSound('button');
        toast(`💬 ${data.sender || 'Opponent'}: ${data.message}`, { id: 'chat-notification', duration: 3500 });
      }
    });

    // 8. Server-Authoritative Match Settlement
    socket.on('game:settled', (data: {
      roomId?: string;
      outcome: 'win' | 'loss' | 'draw';
      oldElo?: number;
      newElo?: number;
      eloDelta?: number;
      xpGained?: number;
      currentStreak?: number;
    }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setIsRolling(false);
      setIsDrawOfferedByOpponent(false);
      if (tournamentIdRef.current) {
        const oppParam = encodeURIComponent(opponentDataRef.current.username || 'Opponent');
        const ratingParam = data.eloDelta !== undefined ? `&rating=${data.eloDelta}` : '';
        const xpParam = data.xpGained !== undefined ? `&xp=${data.xpGained}` : '';
        const streakParam = data.currentStreak !== undefined ? `&streak=${data.currentStreak}` : '';
        const oldEloParam = data.oldElo !== undefined ? `&oldElo=${data.oldElo}` : '';
        const newEloParam = data.newElo !== undefined ? `&newElo=${data.newElo}` : '';
        const query = `status=${data.outcome}&opponent=${oppParam}${ratingParam}${xpParam}${streakParam}${oldEloParam}${newEloParam}`;
        navigateToResult(query);
      } else {
        setCelebrationState({
          isOpen: true,
          isWinner: data.outcome === 'win',
          isDraw: data.outcome === 'draw',
          xp: data.xpGained !== undefined ? data.xpGained : (data.outcome === 'win' ? 50 : data.outcome === 'draw' ? 20 : 10),
          elo: data.eloDelta !== undefined ? data.eloDelta : (data.outcome === 'win' ? 25 : data.outcome === 'draw' ? 0 : -15),
        });
      }
    });

    // 9. Match Completion / Forfeit / Draw Toast & Fallback Redirection
    socket.on('game:finished', (data: { roomId?: string; winnerSide: string | null; winnerUserId?: string | null; reason: string }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setIsRolling(false);
      setIsDrawOfferedByOpponent(false);
      const isDraw = ['DRAW_ACCEPTED', 'STALEMATE', 'THREEFOLD_REPETITION', '50_MOVE_RULE', '40_MOVE_RULE_DRAW', 'INSUFFICIENT_MATERIAL', 'DRAW'].includes(data.reason) || 
                     (!data.winnerSide && !['RESIGNATION', 'TIMEOUT', 'DISCONNECT_TIMEOUT', 'CHECKMATE', 'WIN'].includes(data.reason));
      const currentSide = playerSideRef.current;
      const myWallet = (addressRef.current || '').toLowerCase();
      const myUserId = String(liveUserRef.current?.id || liveUserRef.current?.userId || userRef.current?.id || '').toLowerCase();
      const winnerId = String(data?.winnerUserId || '').toLowerCase();

      const isWinner = (winnerId && (winnerId === myWallet || winnerId === myUserId)) ||
        data.winnerSide === currentSide || 
        (gameKey === 'ludo' && (
          (currentSide === 'BLUE' && data.winnerSide === 'YELLOW') ||
          (currentSide === 'RED' && data.winnerSide === 'GREEN') ||
          (currentSide === 'YELLOW' && data.winnerSide === 'BLUE') ||
          (currentSide === 'GREEN' && data.winnerSide === 'RED')
        ));
      const outcome = isDraw ? 'draw' : isWinner ? 'win' : 'loss';

      if (isDraw) {
        toast('🤝 Match ended in a Draw!', { icon: '🤝' });
      } else {
        toast.success(isWinner ? '🎉 Victory! Opponent Resigned / Match Concluded!' : 'Game Over: Match completed');
      }

      // Disarm beforeunload leave alert since match has legally completed
      setCelebrationState({
        isOpen: true,
        isWinner,
        isDraw,
        xp: isWinner ? 100 : isDraw ? 20 : 10,
        elo: isWinner ? 30 : isDraw ? 0 : -15,
      });

      if (tournamentIdRef.current) {
        // Disarm any lingering route guards or exit prompts
        setIsLeaveModalOpen(false);
      }
    });

    socket.on('game:forfeit', (data: { roomId?: string; forfeitedUser?: string; winnerUserId?: string | null; winnerSide?: string | null; reason?: string }) => {
      if (!isEventForCurrentRoom(data?.roomId)) return;
      setIsRolling(false);
      setIsDrawOfferedByOpponent(false);
      setDisconnectState({ isDisconnected: false, remainingSecs: 45, username: '' });
      const myWallet = (addressRef.current || '').toLowerCase();
      const myUserId = String(liveUserRef.current?.id || liveUserRef.current?.userId || userRef.current?.id || '').toLowerCase();
      const forfeitedTarget = String(data?.forfeitedUser || '').toLowerCase();

      const isMe = Boolean(
        (forfeitedTarget && myWallet && forfeitedTarget === myWallet) ||
        (forfeitedTarget && myUserId && forfeitedTarget === myUserId) ||
        (forfeitedTarget && forfeitedTarget === socket.id?.toLowerCase())
      );

      if (isMe) {
        toast.error('Match forfeited due to disconnection.', { icon: '🛑' });
      } else {
        toast.success('Opponent abandoned match! You win by forfeit!', { icon: '🏆' });
      }

      // Disarm beforeunload leave alert and close any exit modals
      setIsLeaveModalOpen(false);

      setCelebrationState({
        isOpen: true,
        isWinner: !isMe,
        isDraw: false,
        xp: isMe ? 10 : (tournamentIdRef.current ? 100 : 50),
        elo: isMe ? -20 : (tournamentIdRef.current ? 30 : 25),
      });
    });

    socket.on('game:error', (data: { message?: string }) => {
      setIsRolling(false);
      // If celebration modal is open or match is already won, do NOT overwrite with loss or force redirect
      if (celebrationStateRef.current.isOpen || celebrationStateRef.current.isWinner) {
        return;
      }
      if (data?.message && (data.message.includes('already finished') || data.message.includes('not found') || data.message.includes('closed'))) {
        const activeRoom = matchRoomIdRef.current || matchRoomId || effectiveRoomId;
        const oppParam = encodeURIComponent(opponentDataRef.current.username || 'Opponent');
        // Check session or route with current room context
        navigateToResult(`status=win&matchId=${encodeURIComponent(activeRoom || '')}&opponent=${oppParam}&reason=completed`);
      }
    });

    return () => {
      clearInterval(sessionPollInterval);
      socket.off('connect', handleSyncSession);
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleSyncSession);
        window.removeEventListener('focus', handleSyncSession);
        document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      }
      socket.off('game:timer');
      socket.off('game:state');
      socket.off('game:player-joined');
      socket.off('game:player-disconnected');
      socket.off('game:disconnect-tick');
      socket.off('game:opponent-reconnected');
      socket.off('game:reconnected');
      socket.off('game:reconnect-failed');
      socket.off('game:draw-offered');
      socket.off('game:draw-rejected');
      socket.off('game:dice-rolled');
      socket.off('game:move-rejected');
      socket.off('game:receive-emote');
      socket.off('game:receive-chat');
      socket.off('game:settled');
      socket.off('game:finished');
      socket.off('game:forfeit');
      socket.off('game:error');
    };
  }, [socket, matchRoomId, effectiveRoomId, isPractice, router.isReady, gameKey]);

  // Clock countdown & Turn Timer Management
  useEffect(() => {
    // 1. Practice Mode: 100% relaxed without auto-forfeit or ticking sounds
    if (isPractice) {
      if (gameKey === 'ludo') {
        setLudoCountdown(45);
      }
      const interval = setInterval(() => {
        if (isPlayerTurn) {
          setPlayerTime((prev) => (prev > 0 ? prev - 1 : 0));
        } else {
          setOpponentTime((prev) => (prev > 0 ? prev - 1 : 0));
        }
      }, 1000);
      return () => clearInterval(interval);
    }

    // 2. Live Match Mode: Generous 45s turn countdown for Ludo with subtle sound only in final 3s
    if (gameKey === 'ludo') {
      setLudoCountdown(45);
      const interval = setInterval(() => {
        setLudoCountdown((prev) => {
          if (prev <= 1) return 0;
          if (isPlayerTurn && prev <= 4 && prev > 1) {
            playSound('clockTick');
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [isPlayerTurn, gameKey, isPractice]);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins < 10 ? `0${mins}` : mins}:${rem < 10 ? `0${rem}` : rem}`;
  };

  const chessPlayerColor: 'w' | 'b' = playerSide === 'BLACK' ? 'b' : 'w';
  const checkersPlayerColor: 'light' | 'dark' = playerSide === 'DARK' ? 'dark' : 'light';
  const ludoPlayerColor: 'blue' | 'red' | 'green' | 'yellow' = 
    playerSide === 'RED' ? 'red' : 
    playerSide === 'GREEN' ? 'green' : 
    playerSide === 'YELLOW' ? 'yellow' : 'blue';

  // Game End Handler for Practice & Tournament Bot matches
  const handleBotGameEnd = async (winner: 'w' | 'b' | 'draw' | 'red' | 'blue' | 'light' | 'dark') => {
    let isWin = false;
    if (gameKey === 'chess') {
      isWin = (winner === chessPlayerColor);
    } else if (gameKey === 'checkers') {
      isWin = (playerSide === 'DARK' ? winner === 'dark' : winner === 'light');
    } else if (gameKey === 'ludo') {
      isWin = (winner === ludoPlayerColor);
    }
    const isDraw = winner === 'draw';
    const outcome: 0 | 0.5 | 1 = isWin ? 1 : isDraw ? 0.5 : 0;

    let xpEarned = isWin ? 50 : isDraw ? 20 : 10;
    let eloDelta = isWin ? 25 : isDraw ? 0 : -15;

    // If this is a tournament match against a bot, report score to tournament advance API
    if (tournamentIdRef.current) {
      try {
        const token = getAuthToken();
        const effectiveAddr = resolveEffectiveWalletAddress({ address, privyUser: user });
        const targetMatch = matchRoomId || (typeof router.query.matchId === 'string' ? router.query.matchId : 'R1-M1');
        await fetch('/api/tournaments/submit_score', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({
            tournamentId: tournamentIdRef.current,
            matchId: targetMatch,
            score: isWin ? 2500 : 800,
            userWallet: effectiveAddr,
            timeTaken: 120,
            status: isWin ? 'win' : 'loss',
            token: token || undefined,
          })
        });
      } catch (tErr) {
        console.warn('Tournament bot match submit score note:', tErr);
      }

      setCelebrationState({
        isOpen: true,
        isWinner: isWin,
        isDraw,
        xp: isWin ? 100 : 25,
        elo: isWin ? 30 : -10,
      });
      return;
    }

    try {
      const gType = (gameKey.toUpperCase() === 'CHESS' ? 'CHESS' : gameKey.toUpperCase() === 'CHECKERS' ? 'CHECKERS' : 'LUDO') as 'CHESS' | 'CHECKERS' | 'LUDO';
      const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser: user });
      const settlement = await api.games.settlePractice(gType, outcome, effectiveAddress);
      if (settlement?.xpGained !== undefined) xpEarned = settlement.xpGained;
      if (settlement?.eloDelta !== undefined) eloDelta = settlement.eloDelta;
    } catch (err) {
      console.warn('Practice settlement warning:', err);
    }

    setCelebrationState({
      isOpen: true,
      isWinner: isWin,
      isDraw,
      xp: xpEarned,
      elo: eloDelta,
    });
  };

  // Exit Match Handler
  const handleExitGame = () => {
    playSound('button');
    if (isPractice) {
      setIsLeaveModalOpen(true);
    } else {
      setIsResignModalOpen(true);
    }
  };

  const handleConfirmLeavePractice = () => {
    playSound('button');
    toast('Exited practice match');
    if (typeof window !== 'undefined') {
      window.location.href = `/game/${gameKey}`;
    } else {
      router.push(`/game/${gameKey}`);
    }
  };

  // Resign Match
  const handleResign = async () => {
    if (socket && !isPractice) {
      socket.emit('game:resign', { roomId: matchRoomId });
      toast.error('Resigned from match');
      if (tournamentId) {
        const oppParam = encodeURIComponent(opponentData.username || 'Opponent');
        navigateToResult(`status=loss&opponent=${oppParam}&reason=resigned`);
      } else {
        setCelebrationState({
          isOpen: true,
          isWinner: false,
          isDraw: false,
          xp: 10,
          elo: -20,
        });
      }
      return;
    }
    toast('Exited match');
    router.push('/').catch(() => {
      window.location.href = '/';
    });
  };

  // Draw Match
  const handleOfferDraw = () => {
    if (socket && !isPractice) {
      socket.emit('game:offer-draw', { roomId: matchRoomId });
      toast('Draw offer sent to opponent', { icon: '🤝' });
    } else {
      toast.success('AI accepted draw');
      handleBotGameEnd('draw');
    }
  };

  const handleAcceptDraw = () => {
    playSound('button');
    setIsDrawOfferedByOpponent(false);
    if (socket && !isPractice) {
      socket.emit('game:accept-draw', { roomId: matchRoomId });
    }
  };

  const handleRejectDraw = () => {
    playSound('button');
    setIsDrawOfferedByOpponent(false);
    if (socket && !isPractice) {
      socket.emit('game:reject-draw', { roomId: matchRoomId });
    }
  };

  // Rematch
  const handleRematch = () => {
    if (socket && !isPractice) {
      socket.emit('game:join', {
        roomId: matchRoomId,
        userId: address || 'player-user',
        username: playerName,
        side: playerSide,
        gameType: gameKey.toUpperCase(),
        avatar: equippedNftAvatar || user?.farcaster?.pfp || user?.twitter?.profilePictureUrl || null,
        rating: liveUser?.profile?.elo || 1200,
      });
      toast('Rematch requested', { icon: '🔄' });
    } else {
      window.location.reload();
    }
  };

  // Emotes Tray
  const handleSelectEmote = (emote: string) => {
    setActiveEmote(emote);
    setTimeout(() => setActiveEmote(null), 3000);
    if (socket && !isPractice) {
      socket.emit('game:send-emote', { roomId: matchRoomId, emoji: emote, sender: playerName });
    }
  };
  const handleSendEmote = handleSelectEmote;

  // Move Handlers
  const handleChessMove = (move: { from: string; to: string; piece: string; promotion?: string; captured?: boolean }) => {
    setLiveBattleMoves((prev) => [
      ...prev,
      { from: move.from, to: move.to, isCapture: Boolean(move.captured || move.promotion) },
    ]);
    if (isPractice) {
      setMoveHistory((prev) => [
        ...prev,
        { num: prev.length + 1, white: `${move.from} → ${move.to}`, black: '...' },
      ]);
    }
    if (socket && !isPractice) {
      socket.emit('game:move', {
        roomId: matchRoomId,
        clientEventId: `${Date.now()}-${Math.random()}`,
        move,
      });
    }
  };

  const handleCheckersMove = useCallback((from: [number, number], to: [number, number], isJump?: boolean) => {
    setLiveBattleMoves((prev) => [
      ...prev,
      { from, to, isCapture: Boolean(isJump) },
    ]);
    if (isPractice) {
      setMoveHistory((prev) => [
        ...prev,
        { num: prev.length + 1, white: `${from[0]},${from[1]} → ${to[0]},${to[1]}`, black: '...' },
      ]);
    }
    if (socket && !isPractice) {
      socket.emit('game:move', {
        roomId: matchRoomId,
        clientEventId: `${Date.now()}-${Math.random()}`,
        move: { from, to },
      });
    }
  }, [isPractice, socket, matchRoomId]);

  // Roll Ludo Dice
  const handleRollDice = useCallback(() => {
    if (isRolling || !isPlayerTurn || (ludoRemainingDice && ludoRemainingDice.length > 0)) return;
    setIsRolling(true);
    playSound('dice');

    if (socket && !isPractice) {
      socket.emit('game:roll-dice', { roomId: matchRoomId });
      // 2.5s fallback safety timeout to ensure button never stays permanently disabled
      setTimeout(() => setIsRolling(false), 2500);
    } else {
      setTimeout(() => {
        const nextRoll1 = Math.floor(Math.random() * 6) + 1;
        const nextRoll2 = Math.floor(Math.random() * 6) + 1;
        setLudoDiceVal([nextRoll1, nextRoll2]);
        setLudoRemainingDice([nextRoll1, nextRoll2]);
        setIsRolling(false);
      }, 500);
    }
  }, [isRolling, isPlayerTurn, ludoRemainingDice, socket, isPractice, matchRoomId]);

  // Handle Ludo Token Move in Live Multiplayer
  const handleLudoMove = useCallback((move: { side: 'BLUE' | 'RED' | 'GREEN' | 'YELLOW'; tokenId: number; dieValue?: number }) => {
    if (socket && !isPractice) {
      socket.emit('game:move', {
        roomId: matchRoomId,
        clientEventId: `${Date.now()}-${Math.random()}`,
        move: {
          side: move.side,
          tokenId: move.tokenId,
          dieValue: move.dieValue,
        },
      });
    }
  }, [socket, isPractice, matchRoomId]);

  const userRealElo = liveUser?.profile?.elo || 0;
  const userAvatar = equippedNftAvatar || resolveAppAvatar({ liveUser, privyUser: user, address, fallback: '/assets/heroes/hero_knight.png' });

  const isPlayerBlue = ludoPlayerColor === 'blue' || ludoPlayerColor === 'yellow';

  const opponentInfo = {
    username: isPractice 
      ? (aiDifficulty === 'easy' ? 'Apprentice AI' : aiDifficulty === 'hard' ? 'Grandmaster AI' : 'Master AI')
      : (opponentData.username || (syncOpponent ? decodeURIComponent(syncOpponent) : 'Waiting for Opponent...')),
    rating: isPractice 
      ? (aiDifficulty === 'easy' ? '800 Elo' : aiDifficulty === 'hard' ? '2,000 Elo' : '1,400 Elo')
      : (opponentData.rating ? (String(opponentData.rating).includes('Elo') ? opponentData.rating : `${opponentData.rating} Elo`) : '1,200 Elo'),
    avatar: isPractice 
      ? (aiDifficulty === 'easy' ? OPENSEA_CHARACTERS[1].image : aiDifficulty === 'hard' ? OPENSEA_CHARACTERS[0].image : OPENSEA_CHARACTERS[2].image)
      : (opponentData.avatar || OPENSEA_CHARACTERS[1].image),
    timeSecs: opponentTime,
    isTurn: !isPlayerTurn,
    isSpeaking: isVoiceActive && !isPlayerTurn,
    side: isPlayerBlue ? 'RED' : 'BLUE',
  };

  const playerInfo = {
    username: playerName,
    rating: userRealElo ? `${userRealElo.toLocaleString()} Elo` : '1,200 Elo',
    avatar: userAvatar,
    timeSecs: playerTime,
    isTurn: isPlayerTurn,
    isSpeaking: isVoiceActive && isPlayerTurn,
    side: isPlayerBlue ? 'BLUE' : 'RED',
  };

  const ludoExtraPlayers = isPractice ? [
    { 
      username: isPlayerBlue ? 'Emerald AI (P2 Base)' : 'Emerald AI (Your Base)', 
      rating: isPlayerBlue ? 'Green • Paired with Red' : 'Green • Paired with Red (You)', 
      avatar: OPENSEA_CHARACTERS[3].image, 
      timeSecs: 600, 
      isTurn: false,
      side: 'GREEN'
    },
    { 
      username: isPlayerBlue ? 'Solar AI (Your Base)' : 'Solar AI (P2 Base)', 
      rating: isPlayerBlue ? 'Yellow • Paired with Blue (You)' : 'Yellow • Paired with Blue', 
      avatar: OPENSEA_CHARACTERS[4].image, 
      timeSecs: 600, 
      isTurn: false,
      side: 'YELLOW'
    },
  ] : [
    { 
      username: isPlayerBlue ? 'Green (Player 2 Base)' : 'Green (Your Secondary Base)', 
      rating: isPlayerBlue ? 'Green • Paired with Red' : 'Green • Paired with Red (You)', 
      avatar: OPENSEA_CHARACTERS[3].image, 
      timeSecs: 600, 
      isTurn: false,
      side: 'GREEN'
    },
    { 
      username: isPlayerBlue ? 'Yellow (Your Secondary Base)' : 'Yellow (Player 2 Base)', 
      rating: isPlayerBlue ? 'Yellow • Paired with Blue (You)' : 'Yellow • Paired with Blue', 
      avatar: OPENSEA_CHARACTERS[4].image, 
      timeSecs: 600, 
      isTurn: false,
      side: 'YELLOW'
    },
  ];

  const effectivePlayerAvatarStr = useMemo(() => {
    return playerInfo.avatar || OPENSEA_CHARACTERS[0].image;
  }, [playerInfo.avatar]);

  const effectiveOpponentAvatarStr = useMemo(() => {
    return opponentInfo.avatar || OPENSEA_CHARACTERS[1].image;
  }, [opponentInfo.avatar]);

  const handleChessMoveWrapper = useCallback((move: any) => {
    handleChessMove(move);
    setIsPlayerTurn(false);
  }, [handleChessMove]);

  const handleChessBotMoveFinished = useCallback((botMove?: { from: string; to: string; piece?: string; isCapture?: boolean }) => {
    setIsPlayerTurn(true);
    if (botMove) {
      setLiveBattleMoves((prev) => [...prev, botMove]);
      setMoveHistory((prev) => {
        if (prev.length === 0) return prev;
        const last = { ...prev[prev.length - 1], black: `${botMove.from} → ${botMove.to}` };
        return [...prev.slice(0, -1), last];
      });
    }
  }, []);

  const handleCheckersMoveWrapper = useCallback((from: [number, number], to: [number, number], hasNextJump?: boolean) => {
    const isJump = Boolean(hasNextJump || Math.abs(from[0] - to[0]) > 1);
    handleCheckersMove(from, to, isJump);
    if (!hasNextJump) {
      setIsPlayerTurn(false);
    }
  }, [handleCheckersMove]);

  const handleCheckersBotMoveFinished = useCallback((botMove?: { from: [number, number]; to: [number, number]; isCapture?: boolean }) => {
    setIsPlayerTurn(true);
    if (botMove) {
      setLiveBattleMoves((prev) => [...prev, botMove]);
      setMoveHistory((prev) => {
        if (prev.length === 0) return prev;
        const last = { ...prev[prev.length - 1], black: `${botMove.from[0]},${botMove.from[1]} → ${botMove.to[0]},${botMove.to[1]}` };
        return [...prev.slice(0, -1), last];
      });
    }
  }, []);

  const handleCheckersGameEnd = useCallback((winner: 'light' | 'dark') => {
    if (isBotActiveMatch) {
      handleBotGameEnd(winner === 'light' ? 'light' : 'dark');
    }
  }, [isBotActiveMatch, handleBotGameEnd]);

  const handleLudoMoveCompleted = useCallback((newTurn: string) => {
    if (isBotActiveMatch) {
      setIsPlayerTurn(newTurn === ludoPlayerColor);
    }
  }, [isBotActiveMatch, ludoPlayerColor]);

  const handleLudoGameEnd = useCallback((winner: 'blue' | 'red') => {
    if (isBotActiveMatch) {
      handleBotGameEnd(winner === 'blue' ? 'blue' : 'red');
    }
  }, [isBotActiveMatch, handleBotGameEnd]);

  if (!mounted) {
    return (
      <div className={`h-[100dvh] w-full flex flex-col items-center justify-center select-none overflow-hidden font-sans ${
        isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#080C14] text-white'
      }`}>
        <Head>
          <title>NexPlay | In-Game {gameKey.toUpperCase()} Arena</title>
        </Head>
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#22C55E] to-[#00E5FF] p-0.5 shadow-[0_0_25px_rgba(34,197,94,0.5)] animate-pulse mb-3 overflow-hidden">
          <img src="/NEXPLAY_logo.jpg" alt="NexPlay" className="w-full h-full object-cover rounded-[14px]" />
        </div>
        <div className="w-5 h-5 border-2 border-[#22C55E] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const renderGameBoard = () => (
    <>
      <BoardLightningBorder isActive={isCaptureLightningActive} />

      {activeEmote && (
        <div className="absolute top-2 md:top-4 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-2xl bg-black/85 backdrop-blur-md border border-[#FACC15] shadow-[0_0_25px_rgba(250,204,21,0.5)] animate-bounce flex items-center justify-center pointer-events-none">
          {activeEmote.startsWith('http') || activeEmote.startsWith('/') ? (
            <img src={activeEmote} alt="Emote" className="w-14 h-14 sm:w-16 sm:h-16 object-contain rounded-xl drop-shadow-md" />
          ) : (
            <span className="text-2xl sm:text-3xl select-none">{activeEmote}</span>
          )}
        </div>
      )}

      {gameKey === 'chess' && (
        <LandscapeChessBoard
          onGameEnd={isBotActiveMatch ? handleBotGameEnd : undefined}
          onMoveMade={handleChessMoveWrapper}
          onBotMoveFinished={handleChessBotMoveFinished}
          onCapture={handleCapture}
          isBotMatch={isBotActiveMatch}
          playerColor={chessPlayerColor}
          isPlayerTurn={isPlayerTurn}
          propFen={serverFen}
          lastMove={lastMoveHighlight}
          boardBackgroundUrl={boardBgImage}
          boardSkinOpacity={boardSkinOpacity}
          theme={activeTheme}
          aiDifficulty={aiDifficulty}
        />
      )}

      {gameKey === 'checkers' && (
        <LandscapeCheckersBoard
          isPlayerTurn={isPlayerTurn}
          isBotMatch={isBotActiveMatch}
          playerColor={checkersPlayerColor}
          propBoard={serverCheckersBoard}
          propServerMove={serverCheckersMove}
          onMoveMade={handleCheckersMoveWrapper}
          onBotMoveFinished={handleCheckersBotMoveFinished}
          onCapture={handleCapture}
          onGameEnd={handleCheckersGameEnd}
          theme={activeTheme}
          boardBackgroundUrl={boardBgImage}
          boardSkinOpacity={boardSkinOpacity}
          aiDifficulty={aiDifficulty}
        />
      )}

      {gameKey === 'ludo' && (
        <LandscapeLudoBoard
          isBotMatch={isBotActiveMatch}
          isPlayerTurn={isPlayerTurn}
          playerColor={ludoPlayerColor}
          diceVal={ludoDiceVal}
          remainingDice={ludoRemainingDice}
          playerAvatar={effectivePlayerAvatarStr}
          opponentAvatar={effectiveOpponentAvatarStr}
          greenAvatar={OPENSEA_CHARACTERS[3].image}
          yellowAvatar={OPENSEA_CHARACTERS[4].image}
          propTokens={serverLudoTokens}
          onMoveMade={handleLudoMove}
          onRollDice={handleRollDice}
          onCapture={handleCapture}
          onMoveCompleted={handleLudoMoveCompleted}
          onGameEnd={handleLudoGameEnd}
          theme={activeTheme}
          boardBackgroundUrl={boardBgImage}
          boardSkinOpacity={boardSkinOpacity}
          aiDifficulty={aiDifficulty}
        />
      )}
    </>
  );

  return (
    <div className={`h-[100dvh] w-full flex flex-col justify-between overflow-hidden relative select-none font-sans ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#060913] text-white'
    }`}>
      <Head>
        <title>NexPlay | In-Game {gameKey.toUpperCase()} Arena</title>
      </Head>

      {/* 1. COMPACT FIXED IN-GAME TOP BAR */}
      <InGameTopBar
        roomCode={matchRoomId}
        gameTitle={gameKey.toUpperCase()}
        isPractice={isPractice}
        isVoiceActive={voiceControls.isConnected || isVoiceActive || isVoiceModalOpen}
        onToggleVoice={() => {
          setIsVoiceModalOpen((prev) => !prev);
          setIsVoiceActive(true);
        }}
        onOpenChat={() => {
          setIsChatOpen(true);
          setUnreadChatCount(0);
        }}
        onOpenEmotes={() => setIsEmotesOpen(true)}
        onOpenSettings={() => setIsCustomDrawerOpen(true)}
        onExitGame={handleExitGame}
        unreadChatCount={unreadChatCount}
      />

      {/* Interactive Draw Offer Prompt (Fully Clickable & Non-Blocking) */}
      {isDrawOfferedByOpponent && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 p-3.5 sm:p-4 rounded-2xl bg-[#080C14]/95 backdrop-blur-md border border-[#FACC15] shadow-[0_0_25px_rgba(250,204,21,0.35)] animate-in slide-in-from-top-3 flex flex-col items-center gap-2.5 select-none min-w-[280px]">
          <div className="flex items-center gap-2 text-white font-bold text-xs sm:text-sm">
            <span className="text-xl">🤝</span>
            <span>Opponent offered a Draw!</span>
          </div>
          <div className="flex items-center gap-3 w-full justify-center pt-0.5">
            <button
              onClick={() => {
                socket?.emit('game:accept-draw', { roomId: matchRoomId });
                setIsDrawOfferedByOpponent(false);
              }}
              className="px-4 py-1.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-white text-xs font-black shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
              Accept
            </button>
            <button
              onClick={() => {
                socket?.emit('game:reject-draw', { roomId: matchRoomId });
                setIsDrawOfferedByOpponent(false);
              }}
              className="px-4 py-1.5 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-black shadow-lg hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
              Decline
            </button>
          </div>
        </div>
      )}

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
      {/* 2. UNIFIED RESPONSIVE ARENA (Single Persistent Board Slot — Never Unmounts) */}
      {/* ========================================================================= */}
      <main className="flex-1 w-full flex flex-col md:flex-row landscape:flex-row items-center justify-between overflow-hidden relative p-1 sm:p-2">
        
        {/* MOBILE PORTRAIT: Opponent Mini HUD (hidden on desktop/landscape) */}
        <div className="md:hidden landscape:hidden w-full flex flex-col gap-1.5 p-1 z-10 flex-shrink-0">
          <div className={`p-2.5 rounded-2xl border-2 flex items-center justify-between transition-all ${
            !isPlayerTurn 
              ? isLush
                ? 'bg-[#DCFCE7] border-[#22C55E] shadow-[0_0_12px_rgba(34,197,94,0.3)]'
                : 'bg-[#131C31] border-[#2F69FF] shadow-[0_0_12px_rgba(47,105,255,0.3)]' 
              : isLush
                ? 'bg-white border-[#BBF7D0] shadow-sm'
                : 'bg-[#0E1424] border-[#1E293B]'
          }`}>
            <div className="flex items-center gap-2">
              <div className={`w-9 h-9 rounded-xl overflow-hidden bg-black/10 transition-all ${
                opponentInfo.isSpeaking
                  ? 'border-2 border-[#22C55E] ring-2 ring-[#22C55E]/60 shadow-[0_0_12px_rgba(34,197,94,0.7)] animate-pulse'
                  : 'border border-black/10'
              }`}>
                <img src={opponentInfo.avatar} alt={opponentInfo.username} className="w-full h-full object-cover" />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h4 className={`text-xs font-game truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{opponentInfo.username}</h4>
                  {opponentInfo.isSpeaking && (
                    <span className="flex items-center gap-1 text-[8px] font-bold text-[#22C55E] bg-[#22C55E]/15 border border-[#22C55E]/40 px-1.5 py-0.5 rounded-full animate-pulse">
                      <Volume2 className="w-2.5 h-2.5" />
                      <span>Speaking</span>
                    </span>
                  )}
                </div>
                <span className={`text-[10px] font-mono font-bold ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>{String(opponentInfo.rating).replace(/\s*elo/i, '')} Elo</span>
              </div>
            </div>

            <div className={`px-2.5 py-1 rounded-xl border font-mono text-xs font-bold flex items-center gap-1 ${
              !isPlayerTurn 
                ? isLush ? 'bg-[#22C55E] border-[#15803D] text-white shadow-sm' : 'bg-[#2F69FF]/20 border-[#2F69FF] text-white' 
                : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#080C14] border-[#1E293B] text-[#6B7280]'
            }`}>
              <Clock className="w-3 h-3" />
              <span>{formatTime(opponentTime)}</span>
            </div>
          </div>

          {/* Opponent Speaking Notification Banner */}
          {voiceControls.isSpeakingRemote && (
            <div className="flex items-center justify-center -mb-1 z-20">
              <div className="px-3 py-1 rounded-full bg-[#22C55E]/20 border border-[#22C55E]/50 backdrop-blur-md flex items-center gap-2 text-[11px] text-[#22C55E] font-bold shadow-lg animate-pulse">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22C55E]"></span>
                </span>
                <span>@{opponentInfo.username} is speaking...</span>
              </div>
            </div>
          )}
        </div>

        {/* DESKTOP / LANDSCAPE LEFT: In-Game Player HUDs (hidden on mobile portrait) */}
        <div className="hidden md:flex landscape:flex h-full items-center flex-shrink-0">
          <InGamePlayerHUD
            mode={gameKey === 'ludo' ? '4p' : '1v1'}
            opponent={opponentInfo}
            player={playerInfo}
            extraPlayers={ludoExtraPlayers}
          />
        </div>

        {/* PERSISTENT CENTER GAME BOARD: Permanent slot across mobile, desktop & rotation */}
        <div className="my-auto md:my-0 landscape:my-0 flex-1 w-full h-full flex items-center justify-center p-1 sm:p-2 min-w-0 overflow-hidden relative">
          {renderGameBoard()}
        </div>

        {/* DESKTOP / LANDSCAPE RIGHT: Action Controls & Chat/Log (hidden on mobile portrait) */}
        <div className="hidden md:flex landscape:flex h-full items-center flex-shrink-0">
          <InGameRightControls
            gameKey={gameKey}
            currentTurn={isPlayerTurn ? 'player' : 'opponent'}
            isPractice={isPractice}
            onOfferDraw={() => setIsDrawModalOpen(true)}
            onResign={handleExitGame}
            onUndo={() => toast('Undo requested')}
            ludoDiceValue={ludoDiceVal ?? 6}
            isRollingDice={isRolling}
            onRollDice={handleRollDice}
            turnCountdown={ludoCountdown}
            moveHistory={moveHistory}
            chatMessages={chatMessages}
            onSendMessage={handleSendChat}
            onOpenEmotes={() => setIsEmotesOpen(true)}
            liveMoves={liveBattleMoves}
            isTournament={isTournamentMatch}
            onOpenHeatmapModal={() => setIsLiveRelicDrawerOpen(true)}
          />
        </div>

        {/* MOBILE PORTRAIT BOTTOM: Player Mini HUD & Action Buttons (hidden on desktop/landscape) */}
        <div className="md:hidden landscape:hidden w-full flex flex-col gap-1.5 p-1 z-10 flex-shrink-0">
          {/* Player Mini HUD */}
          <div className={`p-2.5 rounded-2xl border-2 flex items-center justify-between transition-all ${
            isPlayerTurn 
              ? isLush
                ? 'bg-[#DCFCE7] border-[#22C55E] shadow-[0_0_12px_rgba(34,197,94,0.3)]'
                : 'bg-[#131C31] border-[#22C55E] shadow-[0_0_12px_rgba(34,197,94,0.3)]' 
              : isLush
                ? 'bg-white border-[#BBF7D0] shadow-sm'
                : 'bg-[#0E1424] border-[#1E293B]'
          }`}>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl overflow-hidden bg-black/10 border-2 border-[#22C55E]">
                <img src={playerInfo.avatar} alt={playerInfo.username} className="w-full h-full object-cover" />
              </div>
              <div>
                <div className="flex items-center gap-1">
                  <h4 className={`text-xs font-game truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{playerInfo.username}</h4>
                  <span className="text-[8px] font-game text-[#22C55E] bg-[#22C55E]/15 border border-[#22C55E]/30 px-1 rounded">YOU</span>
                </div>
                <span className={`text-[10px] font-mono font-bold ${isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'}`}>
                  {playerInfo.rating.toString().includes('Elo') ? playerInfo.rating : `${playerInfo.rating} Elo`}
                </span>
              </div>
            </div>

            <div className={`px-2.5 py-1 rounded-xl border font-mono text-xs font-bold flex items-center gap-1 ${
              isPlayerTurn 
                ? isLush ? 'bg-[#22C55E] border-[#15803D] text-white shadow-sm' : 'bg-[#22C55E]/20 border-[#22C55E] text-white' 
                : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]' : 'bg-[#080C14] border-[#1E293B] text-[#6B7280]'
            }`}>
              <Clock className="w-3 h-3" />
              <span>{formatTime(playerTime)}</span>
            </div>
          </div>

          {/* Portrait Bottom Action Controls */}
          <div className="pt-1 flex items-center gap-2">
            {gameKey === 'ludo' ? (
              <button
                onClick={handleRollDice}
                disabled={isRolling || !isPlayerTurn || (ludoRemainingDice != null && ludoRemainingDice.length > 0)}
                className={`flex-1 py-2.5 rounded-2xl text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:scale-95 disabled:opacity-50 ${
                  isLush ? 'game-pill-btn game-pill-green' : 'bg-gradient-to-r from-[#2F69FF] to-[#00E5FF] text-white'
                }`}
              >
                <img src={isLush ? "/assets/cartoon_ui/green/play.png" : "/assets/cartoon_ui/blue/play.png"} alt="Roll" className="w-5 h-5 object-contain" />
                <span>
                  {isRolling
                    ? 'Rolling...'
                    : ludoRemainingDice && ludoRemainingDice.length > 0
                    ? `Move Piece (${ludoRemainingDice.join(', ')})`
                    : 'Roll Dice'}
                </span>
              </button>
            ) : (
              <button
                onClick={() => setIsMoveLogModalOpen(true)}
                className={`flex-1 py-2.5 rounded-2xl border-2 text-xs font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm transition-all active:scale-95 ${
                  isLush 
                    ? 'bg-white border-[#BBF7D0] text-[#0F172A] hover:border-[#22C55E]' 
                    : 'bg-[#0E1424] hover:bg-[#131F38] border-[#1E293B] text-white hover:border-[#2F69FF]'
                }`}
              >
                <img src={isLush ? "/assets/cartoon_ui/green/menu.png" : "/assets/cartoon_ui/blue/menu.png"} alt="Log" className="w-4 h-4 object-contain" />
                <span>Moves Log</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsLiveRelicDrawerOpen(true)}
              className={`px-3 py-2.5 rounded-2xl border-2 text-xs font-game uppercase tracking-wider flex items-center gap-1.5 active:scale-95 transition-all shadow-sm ${
                isLush 
                  ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100' 
                  : 'bg-[#181105] hover:bg-[#2A1E08] border-[#F59E0B]/50 text-[#FBBF24]'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
              <span>Relic</span>
            </button>

            <button
              onClick={() => setIsDrawModalOpen(true)}
              className={`px-3 py-2.5 rounded-2xl border-2 text-xs font-game uppercase tracking-wider flex items-center gap-1.5 active:scale-95 transition-all shadow-sm ${
                isLush 
                  ? 'bg-white border-[#BBF7D0] text-[#0F172A] hover:border-[#22C55E]' 
                  : 'bg-[#0E1424] hover:bg-[#131F38] border-[#1E293B] text-white'
              }`}
            >
              <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Draw" className="w-4 h-4 object-contain" />
              Draw
            </button>

            <button
              type="button"
              onClick={handleExitGame}
              className={`px-3 py-2.5 rounded-2xl border-2 text-xs font-game uppercase tracking-wider flex items-center gap-1.5 active:scale-95 transition-all shadow-sm cursor-pointer touch-manipulation ${
                isLush 
                  ? 'bg-[#FEE2E2] border-[#FCA5A5] text-[#DC2626] hover:bg-[#FECACA]' 
                  : 'bg-[#EF4444]/15 hover:bg-[#EF4444]/25 border-[#EF4444]/40 text-[#EF4444]'
              }`}
            >
              <img src="/assets/cartoon_ui/red/close.png" alt="Exit" className="w-4 h-4 object-contain pointer-events-none select-none" />
              {isPractice ? 'Leave Game' : 'Resign'}
            </button>
          </div>
        </div>

      </main>
      {/* 3. DRAWERS & MODALS */}
      <InGameCustomizationDrawer
        isOpen={isCustomDrawerOpen}
        onClose={() => setIsCustomDrawerOpen(false)}
        gameKey={gameKey}
        currentTheme={activeTheme}
        onSelectTheme={setActiveTheme}
        onSelectSkin={(skinUrl) => setBoardBgImage(skinUrl || undefined)}
        onOpenDirectMint={() => setIsDirectMintOpen(true)}
        isTournamentLocked={isTournamentMatch}
        lockedSkinTitle={tournamentOfficialSkin?.title}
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
        messages={chatMessages}
        onSendMessage={handleSendChat}
      />

      <VoiceChatModal
        isOpen={isVoiceModalOpen}
        onClose={() => setIsVoiceModalOpen(false)}
        roomCode={matchRoomId || ''}
        opponentName={opponentInfo.username || 'Opponent'}
        voiceControls={voiceControls}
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

      {/* Sleek Leave Confirmation Modal */}
      <LeaveConfirmationModal
        isOpen={isLeaveModalOpen}
        isPractice={isPractice}
        onClose={() => setIsLeaveModalOpen(false)}
        onConfirmLeave={handleConfirmLeavePractice}
      />

      {/* Developer Match Debug HUD (Toggle with Ctrl+Shift+D or bottom button) */}
      <GameDebugTray
        gameKey={gameKey}
        isPlayerTurn={isPlayerTurn}
        playerSide={playerSide}
        currentTurn={gameKey === 'ludo' ? (isPlayerTurn ? playerSide : opponentInfo.side) : (isPlayerTurn ? playerSide : (playerSide === 'WHITE' ? 'BLACK' : playerSide === 'LIGHT' ? 'DARK' : 'WHITE'))}
        diceValue={ludoDiceVal}
        remainingDice={ludoRemainingDice}
        tokens={serverLudoTokens}
        roomId={matchRoomId}
        isPractice={isPractice}
      />

      {/* Resign Confirmation Modal */}
      {isResignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none animate-fadeIn">
          <div className="relative z-10 w-full max-w-sm rounded-[32px] bg-gradient-to-b from-[#1E1114] via-[#140A0D] to-[#080405] border-4 border-[#EF4444] shadow-[0_0_50px_rgba(239,68,68,0.5)] p-6 text-center overflow-hidden space-y-4">
            <div className="w-16 h-16 mx-auto flex items-center justify-center">
              <img src="/assets/cartoon_ui/red/close.png" alt="Resign" className="w-14 h-14 object-contain drop-shadow-xl" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl font-black text-white uppercase tracking-wider font-display">
                RESIGN MATCH?
              </h3>
              <p className="text-xs text-[#A0AEC0] px-2 leading-relaxed">
                Are you sure you want to resign? This will immediately end the match as a loss (-16 Elo).
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => setIsResignModalOpen(false)}
                className="py-3 px-4 rounded-2xl bg-[#0E1424] hover:bg-[#131F38] border border-[#1E293B] text-white font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <img src="/assets/cartoon_ui/blue/backward.png" alt="Cancel" className="w-5 h-5 object-contain" />
                Cancel
              </button>

              <button
                onClick={() => {
                  setIsResignModalOpen(false);
                  handleResign();
                }}
                className="py-3 px-4 rounded-2xl bg-gradient-to-r from-[#EF4444] to-[#DC2626] hover:from-[#DC2626] hover:to-[#B91C1C] text-white font-black text-xs shadow-[0_0_20px_rgba(239,68,68,0.6)] flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <img src="/assets/cartoon_ui/red/close.png" alt="Resign" className="w-5 h-5 object-contain" />
                Resign
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offer Draw Modal */}
      {isDrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none animate-fadeIn">
          <div className="relative z-10 w-full max-w-sm rounded-[32px] bg-gradient-to-b from-[#101B33] via-[#0E1526] to-[#080C14] border-4 border-[#2F69FF] shadow-[0_0_50px_rgba(47,105,255,0.5)] p-6 text-center overflow-hidden space-y-4">
            <div className="w-16 h-16 mx-auto flex items-center justify-center">
              <img src="/assets/cartoon_ui/blue/check.png" alt="Draw" className="w-14 h-14 object-contain drop-shadow-xl" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl font-black text-white uppercase tracking-wider font-display">
                OFFER A DRAW?
              </h3>
              <p className="text-xs text-[#A0AEC0] px-2 leading-relaxed">
                Send a draw proposal to your opponent. If accepted, the game ends evenly with 0 Elo change.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => setIsDrawModalOpen(false)}
                className="py-3 px-4 rounded-2xl bg-[#0E1424] hover:bg-[#131F38] border border-[#1E293B] text-white font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <img src="/assets/cartoon_ui/blue/backward.png" alt="Cancel" className="w-5 h-5 object-contain" />
                Cancel
              </button>

              <button
                onClick={() => {
                  setIsDrawModalOpen(false);
                  handleOfferDraw();
                }}
                className="py-3 px-4 rounded-2xl bg-gradient-to-r from-[#2F69FF] to-[#00E5FF] hover:opacity-95 text-white font-black text-xs shadow-[0_0_20px_rgba(47,105,255,0.7)] flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <img src="/assets/cartoon_ui/blue/check.png" alt="Offer" className="w-5 h-5 object-contain" />
                Send Offer
              </button>
            </div>

            <div className="pt-1">
              <button
                onClick={() => {
                  setIsDrawModalOpen(false);
                  setIsResignModalOpen(true);
                }}
                className="text-[11px] text-[#94A3B8] hover:text-[#EF4444] underline font-game transition-colors"
              >
                Or concede match immediately
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Opponent Draw Offer Incoming Modal */}
      {isDrawOfferedByOpponent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none animate-fadeIn">
          <div className="relative z-10 w-full max-w-sm rounded-[32px] bg-gradient-to-b from-[#101B33] via-[#0E1526] to-[#080C14] border-4 border-[#2F69FF] shadow-[0_0_50px_rgba(47,105,255,0.5)] p-6 text-center overflow-hidden space-y-4">
            <div className="w-16 h-16 mx-auto flex items-center justify-center">
              <img src="/assets/cartoon_ui/blue/check.png" alt="Draw Offer" className="w-14 h-14 object-contain drop-shadow-xl" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl font-black text-white uppercase tracking-wider font-display">
                DRAW OFFERED
              </h3>
              <p className="text-xs text-[#A0AEC0] px-2 leading-relaxed">
                @{opponentData.username || opponentInfo.username || 'Opponent'} is proposing to end this match in an even Draw.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={handleRejectDraw}
                className="py-3 px-4 rounded-2xl bg-[#0E1424] hover:bg-[#131F38] border border-[#1E293B] text-white font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <img src="/assets/cartoon_ui/red/close.png" alt="Decline" className="w-5 h-5 object-contain" />
                Decline
              </button>

              <button
                onClick={handleAcceptDraw}
                className="py-3 px-4 rounded-2xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] hover:opacity-95 text-white font-black text-xs shadow-[0_0_20px_rgba(34,197,94,0.7)] flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <img src="/assets/cartoon_ui/green/check.png" alt="Accept" className="w-5 h-5 object-contain" />
                Accept Draw
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🤝 Waiting for Friend to Join Private Room Modal */}
      {isFriendRoom && isFriendWaitingModalOpen && !isOpponentConnected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none animate-fadeIn">
          <div className="w-full max-w-sm rounded-[32px] bg-gradient-to-b from-[#131F38] via-[#0E1726] to-[#080C14] border-2 border-[#3B82F6]/60 p-6 space-y-5 shadow-[0_0_50px_rgba(59,130,246,0.3)] text-center relative overflow-hidden">
            {/* Cartoon Header Accents */}
            <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-24 bg-[#3B82F6]/20 rounded-full blur-2xl pointer-events-none" />
            
            <div className="flex justify-between items-center pb-2 border-b border-[#1E293B]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-500/40 flex items-center justify-center">
                  <Users className="w-4 h-4 text-blue-400" />
                </div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider font-display text-left">
                  PRIVATE MATCH
                </h3>
              </div>
              <button
                onClick={() => setIsFriendWaitingModalOpen(false)}
                className="text-xs text-[#A0AEC0] hover:text-white px-2 py-1 rounded-lg bg-[#0E1424] border border-[#1E293B] active:scale-95 transition-all"
                title="Minimize and view board"
              >
                Minimize
              </button>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-black text-white uppercase tracking-wide font-display">
                WAITING FOR FRIEND
              </h2>
              <p className="text-xs text-[#A0AEC0] leading-relaxed">
                Share this room code or direct link with your friend to start playing instantly.
              </p>
            </div>

            {/* Room Code Card */}
            <div className="bg-[#0A0F1D] border-2 border-dashed border-[#3B82F6]/50 rounded-2xl p-4 space-y-2 relative group">
              <span className="text-[10px] uppercase font-bold text-blue-400 tracking-wider">
                ROOM CODE
              </span>
              <div className="flex items-center justify-center gap-3">
                <span className="font-mono text-3xl font-black text-white tracking-[0.25em] pl-2 drop-shadow-[0_0_12px_rgba(59,130,246,0.8)]">
                  {matchRoomId || router.query.roomId || router.query.room || '------'}
                </span>
                <button
                  onClick={handleCopyRoomCode}
                  className="p-2 rounded-xl bg-[#131F38] hover:bg-[#1E2E52] border border-[#2F69FF]/50 text-blue-400 active:scale-90 transition-transform shadow-md"
                  title="Copy Room Code"
                >
                  {hasCopiedRoomCode ? <Check className="w-5 h-5 text-green-400" /> : <Copy className="w-5 h-5 text-blue-400" />}
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-1">
              <button
                onClick={handleShareFriendLink}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#3B82F6] to-[#1D4ED8] hover:opacity-95 text-white font-black text-sm uppercase tracking-wider shadow-[0_0_25px_rgba(59,130,246,0.6)] flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                {hasCopiedInviteLink ? <Check className="w-4 h-4 text-white" /> : <Share2 className="w-4 h-4 text-white" />}
                {hasCopiedInviteLink ? 'Link Copied!' : 'Share Invite Link'}
              </button>

              <button
                onClick={() => {
                  router.push(`/game/${gameKey}/play?mode=practice&difficulty=medium`);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0E1424] hover:bg-[#131F38] border border-[#1E293B] text-[#A0AEC0] hover:text-white font-bold text-xs flex items-center justify-center gap-2 active:scale-95 transition-all"
              >
                <Bot className="w-4 h-4 text-gray-400" />
                Play vs AI Bot Instead
              </button>
            </div>

            {/* Pulsing Status Radar */}
            <div className="flex items-center justify-center gap-2 text-[11px] text-[#A0AEC0] font-medium pt-1">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-ping inline-block" />
              <span>Listening for friend connection...</span>
            </div>
          </div>
        </div>
      )}

      {/* Portrait Move History Modal */}
      {isMoveLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md select-none animate-fadeIn">
          <div className="w-full max-w-sm rounded-[32px] bg-gradient-to-b from-[#131F38] to-[#080C14] border-2 border-[#2F69FF]/50 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-2 border-b border-[#1E293B]">
              <h3 className="text-sm font-black text-white uppercase tracking-wider font-display">
                MOVE HISTORY LOG
              </h3>
              <button
                onClick={() => setIsMoveLogModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
              >
                <img src="/assets/cartoon_ui/blue/close.png" alt="Close" className="w-full h-full object-contain" />
              </button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 font-mono text-xs">
              {moveHistory.length === 0 ? (
                <p className="text-center text-xs text-[#A0AEC0] py-6">No moves made yet.</p>
              ) : (
                moveHistory.map((m) => (
                  <div key={m.num} className="flex items-center justify-between py-1.5 px-3 rounded-xl bg-[#0E1424] border border-[#1E293B]/80">
                    <span className="text-[#60A5FA] font-bold w-6">{m.num}.</span>
                    <span className="text-white flex-1 text-center font-semibold">{m.white}</span>
                    <span className="text-[#A0AEC0] flex-1 text-center">{m.black}</span>
                  </div>
                ))
              )}
            </div>

            <button
              onClick={() => setIsMoveLogModalOpen(false)}
              className="w-full py-3 rounded-2xl bg-[#0E1424] hover:bg-[#131F38] border border-[#1E293B] text-white font-bold text-xs transition-colors"
            >
              Close Log
            </button>
          </div>
        </div>
      )}

      {/* ⚡ Cinematic VS Match Face-Off Screen */}
      <MatchVsIntroModal
        isOpen={isVsIntroOpen}
        onComplete={() => setIsVsIntroOpen(false)}
        player={{
          username: playerName,
          avatarUrl: equippedNftAvatar || playerInfo.avatar,
          level: liveUser?.profile?.level || 1,
          rating: typeof liveUser?.profile?.elo === 'number' ? liveUser.profile.elo : 1200,
        }}
        opponent={{
          username: isPractice
            ? opponentInfo.username
            : (opponentData.username && opponentData.username !== 'Waiting...' ? opponentData.username : opponentInfo.username),
          avatarUrl: opponentInfo.avatar,
          level: isPractice ? (aiDifficulty === 'hard' ? 10 : aiDifficulty === 'easy' ? 1 : 5) : 1,
          rating: isPractice
            ? (aiDifficulty === 'hard' ? 2000 : aiDifficulty === 'easy' ? 800 : 1400)
            : (typeof opponentData.rating === 'number' && opponentData.rating > 0 ? opponentData.rating : 1200),
        }}
        gameTitle={isPractice ? `BOT PRACTICE: ${gameKey.toUpperCase()}` : `${gameKey.toUpperCase()} ARENA`}
      />

      {/* 🎉 Full-Screen Victory / Defeat Celebration Stage */}
      <GameOverCelebrationModal
        isOpen={celebrationState.isOpen}
        isWinner={celebrationState.isWinner}
        isDraw={celebrationState.isDraw}
        matchId={effectiveRoomId}
        xpEarned={celebrationState.xp}
        eloChange={celebrationState.elo}
        gameName={gameKey.toUpperCase()}
        opponentName={opponentData.username || opponentInfo.username || 'Opponent'}
        subTitle={tournamentId ? `Tournament Match • ${celebrationState.isWinner ? 'Victory!' : 'Eliminated'}` : undefined}
        playAgainLabel={tournamentId ? 'VIEW TOURNAMENT BRACKET' : undefined}
        closeLabel={tournamentId ? 'TOURNAMENT LOBBY' : undefined}
        onPlayAgain={() => {
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          if (tournamentId) {
            router.push(`/tournaments/${tournamentId}/bracket`);
          } else if (isPractice) {
            window.location.href = `/game/${gameKey}/play?mode=practice&difficulty=${aiDifficulty}`;
          } else {
            router.push(`/game/${gameKey}/matchmaking`);
          }
        }}
        onClose={() => {
          setCelebrationState(prev => ({ ...prev, isOpen: false }));
          if (tournamentId) {
            router.push(`/tournaments/${tournamentId}`);
          } else if (typeof window !== 'undefined') {
            window.location.href = '/';
          } else {
            router.push('/');
          }
        }}
      />

      {/* Floating Live Heatmap Pill during Gameplay */}
      <div className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40">
        <button
          type="button"
          onClick={() => setIsLiveRelicDrawerOpen(true)}
          className={`px-3.5 py-2 rounded-full border-2 text-xs font-mono font-bold flex items-center gap-2 shadow-lg backdrop-blur-md transition-all hover:scale-105 active:scale-95 group ${
            isLush
              ? 'bg-white/95 hover:bg-emerald-50 border-[#22C55E] text-[#15803D] shadow-[0_4px_16px_rgba(34,197,94,0.25)]'
              : 'bg-[#0E1424]/90 hover:bg-[#131F38] border-[#10B981]/60 text-[#34D399] shadow-[0_4px_20px_rgba(16,185,129,0.3)]'
          }`}
        >
          <Flame className={`w-4 h-4 animate-pulse group-hover:scale-110 transition-transform ${isLush ? 'text-[#16A34A]' : 'text-emerald-400'}`} />
          <span>TapeOut Circuit</span>
          <span className={`px-1.5 py-0.2 rounded-full text-[10px] border ${
            isLush
              ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]'
              : 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30'
          }`}>
            {liveBattleMoves.length}
          </span>
        </button>
      </div>

      {/* Live Heatmap Relic Modal / Drawer */}
      {isLiveRelicDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md animate-fadeIn">
          <div className={`relative w-full max-w-sm max-h-[92vh] overflow-y-auto rounded-3xl border-2 p-4 sm:p-5 shadow-2xl scrollbar-thin scrollbar-thumb-emerald-500/20 ${
            isLush
              ? 'bg-white border-[#22C55E] text-[#0F172A]'
              : 'bg-[#090D16] border-[#10B981]/50 text-white'
          }`}>
            <div className={`flex items-center justify-between pb-3 mb-3 border-b ${
              isLush ? 'border-[#BBF7D0]' : 'border-white/10'
            }`}>
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
                  isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' : 'bg-emerald-950/60 border-emerald-500/40 text-emerald-400'
                }`}>
                  <Flame className="w-4 h-4 animate-pulse" />
                </div>
                <div>
                  <h3 className={`text-xs font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                    TapeOut Silicon Netlist
                  </h3>
                  <p className={`text-[10px] font-mono ${isLush ? 'text-[#166534]' : 'text-gray-400'}`}>
                    BBROYGBIV logic gate trajectory
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsLiveRelicDrawerOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
              >
                <img src="/assets/cartoon_ui/red/close.png" alt="Close" className="w-full h-full object-contain" />
              </button>
            </div>

            <MoveTrajectoryRelicCard
              gameKey={gameKey}
              liveMoves={liveBattleMoves}
              isTournament={isTournamentMatch}
              isDraw={false}
            />
          </div>
        </div>
      )}

      </>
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
