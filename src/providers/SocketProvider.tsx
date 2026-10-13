
import React, { createContext, useContext, useEffect, useState, useRef, useMemo, useCallback, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAccount } from 'wagmi';
import { toast } from 'react-hot-toast';
import { useUser } from '@privy-io/react-auth';
import { useRouter } from 'next/router';
import { getAuthToken } from '@/lib/authToken';
import { resolveAppUsername, resolveAppAvatar } from '@/utils/user';

export interface OnlineStats {
    total: number;
    chess: number;
    checkers: number;
    ludo: number;
}

interface SocketContextType {
    socket: Socket | null;
    isConnected: boolean;
    isSearching: boolean;
    onlineStats: OnlineStats;
    joinLobby: (gameId: string, customData?: { username?: string; avatar?: string }) => void;
    leaveLobby: () => void;
    openModeSelect: (gameId: string) => void;
}

const SocketContext = createContext<SocketContextType>({
    socket: null,
    isConnected: false,
    isSearching: false,
    onlineStats: { total: 1, chess: 1, checkers: 1, ludo: 1 },
    joinLobby: (gameId: string, customData?: { username?: string; avatar?: string }) => { },
    leaveLobby: () => { },
    openModeSelect: (gameId: string) => { },
});

export const useSocket = () => useContext(SocketContext);

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_API_URL || 'http://localhost:3000';

import { MatchmakingOverlay } from '@/components/MatchmakingOverlay';
import { GameModeModal } from '@/components/GameModeModal';

export const SocketProvider = ({ children }: { children: ReactNode }) => {
    const [socket, setSocket] = useState<Socket | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isSearching, setIsSearching] = useState(false);
    const [searchingGameId, setSearchingGameId] = useState<string | null>(null);
    const [showModeSelect, setShowModeSelect] = useState(false);
    const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
    const [onlineStats, setOnlineStats] = useState<OnlineStats>({ total: 1, chess: 1, checkers: 1, ludo: 1 });

    const { address } = useAccount();
    const { user } = useUser(); // Get simplified Privy user
    const router = useRouter();

    // Use refs to avoid stale closures in socket event handlers
    const routerRef = useRef(router);
    const selectedGameIdRef = useRef(selectedGameId);
    const lastJoinedRoomRef = useRef<string | null>(null);
    const isSearchingRef = useRef(false);
    const lastQueuePayloadRef = useRef<{ token?: string; gameType: string; username: string; avatar: string } | null>(null);
    useEffect(() => { routerRef.current = router; }, [router]);
    useEffect(() => { selectedGameIdRef.current = selectedGameId; }, [selectedGameId]);

    // Continuously sync real online player statistics
    useEffect(() => {
        let isSubscribed = true;
        const fetchStats = () => {
            fetch('/api/stats/online')
                .then(r => r.json())
                .then(res => {
                    if (isSubscribed && res?.data) {
                        setOnlineStats(res.data);
                    }
                })
                .catch(() => {});
        };

        fetchStats();
        const timer = setInterval(fetchStats, 15000);
        return () => {
            isSubscribed = false;
            clearInterval(timer);
        };
    }, []);

    useEffect(() => {
        const envUrl = process.env.NEXT_PUBLIC_SOCKET_URL || process.env.NEXT_PUBLIC_BACKEND_API_URL || process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL;
        const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
        
        let url = `http://${host}:8080`;
        if (envUrl) {
            url = envUrl.replace(/\/+$/, '');
        } else if (host !== 'localhost' && host !== '127.0.0.1' && !host.startsWith('192.168.') && !host.startsWith('10.')) {
            // Default production Render backend fallback
            url = 'https://base-miniapp.onrender.com';
        }

        console.log(`[Socket] Connecting to: ${url}`);
        let hasLoggedError = false;
        const socketInstance = io(url, {
            autoConnect: true,
            reconnection: true,
            reconnectionAttempts: 8,
            reconnectionDelay: 2000,
            reconnectionDelayMax: 10000,
            randomizationFactor: 0.5,
            timeout: 15000,
            transports: ['websocket', 'polling'],
            // The gateway derives player identity from this token instead of trusting a
            // client-supplied userId. Passing a function means it is re-read on every
            // reconnect, so a session opened after the socket connected still applies.
            auth: (cb: (data: Record<string, unknown>) => void) => cb({ token: getAuthToken() }),
        });

        socketInstance.on('connect_error', (err) => {
            if (!hasLoggedError) {
                console.info('[Socket] Server offline or connecting in background at', url);
                hasLoggedError = true;
            }
        });

        socketInstance.on('connect', () => {
            console.log('[Socket] Connected:', socketInstance.id);
            hasLoggedError = false;
            setIsConnected(true);

            // If the socket reconnects while searching, automatically re-emit matchmaking:join
            if (isSearchingRef.current && lastQueuePayloadRef.current) {
                console.log('[Socket] Reconnected while in queue, re-emitting matchmaking:join with', lastQueuePayloadRef.current);
                const freshToken = getAuthToken() || lastQueuePayloadRef.current.token;
                const updatedPayload = {
                    ...lastQueuePayloadRef.current,
                    token: freshToken,
                };
                lastQueuePayloadRef.current = updatedPayload;
                socketInstance.emit('matchmaking:join', updatedPayload);
            }
        });

        socketInstance.on('disconnect', () => {
            console.log('[Socket] Disconnected');
            setIsConnected(false);
            // Notice: do NOT clear isSearchingRef or lastQueuePayloadRef here so auto-reconnection can re-queue!
        });

        socketInstance.on('stats:online', (stats: OnlineStats) => {
            if (stats && typeof stats.total === 'number') {
                setOnlineStats(stats);
            }
        });

        socketInstance.on('matchmaking:matched', (data: { roomId: string; gameType: string; player1: any; player2: any; side?: string }) => {
            console.log('[Socket] Dynamic Elo Match Found:', data);
            isSearchingRef.current = false;
            lastQueuePayloadRef.current = null;
            setIsSearching(false);
            setSearchingGameId(null);
            toast.success("Opponent Found! Starting Arena...");

            // Track room for reconnection
            setLastJoinedRoom(data.roomId);
            lastJoinedRoomRef.current = data.roomId;

            // If not already on the dedicated matchmaking screen (which handles the countdown), navigate directly
            if (!routerRef.current.pathname.includes('/matchmaking')) {
                const game = (data.gameType || 'chess').toLowerCase();
                const sideParam = data.side ? `&side=${data.side}` : '';
                routerRef.current.push(`/game/${game}/play?mode=live&matchId=${data.roomId}${sideParam}`);
            }
        });

        socketInstance.on('matchmaking:queued', (data: { gameType: string; rating: number; queueSize: number }) => {
            console.log(`[Socket] Queued for ${data.gameType} at ${data.rating} Elo (${data.queueSize} waiting)`);
        });

        socketInstance.on('matchmaking:error', (data: { reason?: string; message?: string }) => {
            isSearchingRef.current = false;
            lastQueuePayloadRef.current = null;
            setIsSearching(false);
            setSearchingGameId(null);
            toast.error(data?.message || 'Could not enter matchmaking.');
        });

        socketInstance.on('matchmaking:left', () => {
            isSearchingRef.current = false;
            lastQueuePayloadRef.current = null;
            setIsSearching(false);
            setSearchingGameId(null);
        });

        // The gateway rejects joins without a verified session rather than seating an
        // anonymous player whose result would be unrecordable.
        socketInstance.on('game:auth-required', (data: { message?: string }) => {
            toast.error(data?.message || 'Connect and verify your wallet to play a live match.');
        });

        socketInstance.on('game:room-full', (data: { message?: string }) => {
            toast.error(data?.message || 'That match already has a full roster.');
        });

        // Fixed: match backend event name 'game:opponent-reconnected'
        socketInstance.on('game:opponent-reconnected', (data) => {
            const currentPath = routerRef.current.pathname;
            if (currentPath === '/game' || currentPath === '/battle') {
                toast.success("Opponent reconnected! Redirecting...");
                setTimeout(() => {
                    const gameId = selectedGameIdRef.current || 'chess';
                    const room = lastJoinedRoomRef.current;
                    if (gameId === 'chess') routerRef.current.push(`/game/chess/play?mode=live&matchId=${room}`);
                    else if (gameId === 'checkers') routerRef.current.push(`/game/checkers/play?mode=live&matchId=${room}`);
                    else routerRef.current.push(`/game/ludo/play?mode=live&matchId=${room}`);
                }, 1000);
            }
        });

        // Fixed: match backend event name 'game:player-disconnected'
        // Don't auto-redirect — let the 45-second grace period work
        socketInstance.on('game:player-disconnected', (data) => {
            const currentPath = routerRef.current.pathname;
            if (currentPath.includes('/game/')) {
                const graceSecs = data?.gracePeriodSecs || 45;
                toast.error(`Opponent disconnected! Waiting ${graceSecs}s for reconnection...`, { duration: 5000 });
            }
        });

        setSocket(socketInstance);

        return () => {
            socketInstance.disconnect();
        };
    }, []);

    const [lastJoinedRoom, setLastJoinedRoom] = useState<string | null>(null);

    const openModeSelect = useCallback((gameId: string) => {
        setSelectedGameId(gameId);
        setShowModeSelect(true);
    }, []);

    const handleModeSelect = (mode: 'solo' | 'live') => {
        if (!selectedGameId) return;

        if (mode === 'solo') {
            setShowModeSelect(false);
            setTimeout(() => {
                if (selectedGameId === 'chess') router.push('/game/chess/play?mode=practice');
                else if (selectedGameId === 'checkers') router.push('/game/checkers/play?mode=practice');
                else router.push('/game/ludo/play?mode=practice');
            }, 100);
        } else if (mode === 'live') {
            setShowModeSelect(false);
            joinLobby(selectedGameId);
        }
    };

    const handleCreateInvite = async (opponentUsername: string): Promise<string | null> => {
        if (!selectedGameId || !address) {
            toast.error("Missing information");
            return null;
        }
        try {
            const API_BASE = process.env.NEXT_PUBLIC_API_URL || BACKEND_URL;
            const res = await fetch(`${API_BASE}/api/v1/battles/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    creator_wallet: address,
                    game_type: selectedGameId,
                    opponent_username: opponentUsername || undefined,
                    creator_username: user?.farcaster?.username || user?.twitter?.username || address?.slice(0, 6)
                })
            });
            const data = await res.json();
            if (data.success) {
                const battleId = data.battle_id;
                setLastJoinedRoom(battleId);
                lastJoinedRoomRef.current = battleId;
                // Automatically join the room to wait for opponent
                socket?.emit('join_battle_room', { roomId: battleId, wallet: address });
                return `${window.location.origin}/battle/${battleId}`;
            } else {
                toast.error(data.error || "Failed to create battle");
                return null;
            }
        } catch (err) {
            toast.error("Error creating battle");
            return null;
        }
    };

    const joinLobby = useCallback((gameId: string, customData?: { username?: string; avatar?: string }) => {
        const token = getAuthToken() || 'guest';
        const customUsername = customData?.username || resolveAppUsername({ privyUser: user, address });
        const avatar = customData?.avatar || resolveAppAvatar({ privyUser: user, address, fallback: '/assets/heroes/hero_knight.png' });
        const payload = {
            token,
            gameType: gameId,
            username: customUsername || (address ? address.slice(0, 6) : 'Player'),
            avatar: avatar || '/assets/heroes/hero_knight.png',
        };

        isSearchingRef.current = true;
        lastQueuePayloadRef.current = payload;
        setIsSearching(true);
        setSearchingGameId(gameId);

        if (!socket || !socket.connected) {
            socket?.connect();
            socket?.once('connect', () => {
                socket.emit('matchmaking:join', payload);
            });
            return;
        }

        socket.emit('matchmaking:join', payload);
    }, [socket, user, address]);

    const leaveLobby = useCallback(() => {
        isSearchingRef.current = false;
        lastQueuePayloadRef.current = null;
        if (socket) {
            socket.emit('matchmaking:leave');
        }
        setIsSearching(false);
        setSearchingGameId(null);
    }, [socket]);

    const getGameTitle = (id: string | null) => {
        if (!id) return '';
        if (id === 'chess') return 'Chess Master';
        if (id === 'checkers') return 'Checkers Royale';
        if (id === 'ludo') return 'Ludo Legends';
        return id.charAt(0).toUpperCase() + id.slice(1);
    };

    const contextValue = useMemo(() => ({
        socket,
        isConnected,
        isSearching,
        onlineStats,
        joinLobby,
        leaveLobby,
        openModeSelect,
    }), [socket, isConnected, isSearching, onlineStats, joinLobby, leaveLobby, openModeSelect]);

    return (
        <SocketContext.Provider value={contextValue}>
            {children}
            {showModeSelect && searchingGameId && (
              <GameModeModal
                isOpen={showModeSelect}
                onClose={() => setShowModeSelect(false)}
                onSelectMode={(mode) => handleModeSelect(mode)}
                gameTitle={getGameTitle(searchingGameId)}
                onCreateInvite={handleCreateInvite}
              />
            )}
        </SocketContext.Provider>
    );
};
