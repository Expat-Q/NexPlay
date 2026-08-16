
import React, { createContext, useContext, useEffect, useState, useRef, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAccount } from 'wagmi';
import { toast } from 'react-hot-toast';
import { useUser } from '@privy-io/react-auth';
import { useRouter } from 'next/router';

interface SocketContextType {
    socket: Socket | null;
    isConnected: boolean;
    isSearching: boolean;
    joinLobby: (gameId: string) => void;
    leaveLobby: () => void;
    openModeSelect: (gameId: string) => void;
}

const SocketContext = createContext<SocketContextType>({
    socket: null,
    isConnected: false,
    isSearching: false,
    joinLobby: (gameId: string) => { },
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

    const { address } = useAccount();
    const { user } = useUser(); // Get simplified Privy user
    const router = useRouter();

    // Use refs to avoid stale closures in socket event handlers
    const routerRef = useRef(router);
    const selectedGameIdRef = useRef(selectedGameId);
    const lastJoinedRoomRef = useRef<string | null>(null);
    useEffect(() => { routerRef.current = router; }, [router]);
    useEffect(() => { selectedGameIdRef.current = selectedGameId; }, [selectedGameId]);

    useEffect(() => {
        const envUrl = process.env.NEXT_PUBLIC_SOCKET_URL || process.env.NEXT_PUBLIC_BACKEND_API_URL || process.env.NEXT_PUBLIC_BACKEND_URL || process.env.NEXT_PUBLIC_API_URL;
        const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
        
        let url = `http://${host}:8080`;
        if (envUrl) {
            url = envUrl.replace(/\/+$/, '');
        } else if (host !== 'localhost' && host !== '127.0.0.1' && !host.startsWith('192.168.') && !host.startsWith('10.')) {
            // Default production Render backend fallback
            url = 'https://base-miniapp-v2.onrender.com';
        }

        console.log(`[Socket] Connecting to: ${url}`);
        const socketInstance = io(url, {
            autoConnect: true,
            reconnection: true,
            reconnectionAttempts: 10,
            timeout: 10000,
            transports: ['websocket', 'polling']
        });

        socketInstance.on('connect_error', (err) => {
            console.warn('[Socket] Connection error for', url, err.message);
        });

        socketInstance.on('connect', () => {
            console.log('[Socket] Connected:', socketInstance.id);
            setIsConnected(true);
        });

        socketInstance.on('disconnect', () => {
            console.log('[Socket] Disconnected');
            setIsConnected(false);
            setIsSearching(false);
        });

        socketInstance.on('match_found', (data) => {
            console.log('[Socket] Match Found:', data);
            setIsSearching(false);
            setSearchingGameId(null);
            toast.success("Opponent Found! Starting Battle...");
            const { roomId, opponent, gameId, side } = data;

            // Track room for reconnection
            setLastJoinedRoom(roomId);
            lastJoinedRoomRef.current = roomId;

            const sideParam = side ? `&side=${side}` : '';
            // Redirect to Game Page
            if (gameId === 'chess') {
                routerRef.current.push(`/game/chess/play?mode=live&id=${roomId}${sideParam}`);
            } else if (gameId === 'checkers') {
                routerRef.current.push(`/game/checkers/play?mode=live&id=${roomId}${sideParam}`);
            } else {
                routerRef.current.push(`/game/ludo/play?mode=live&id=${roomId}&opponent=${opponent?.username || 'Opponent'}${sideParam}`);
            }
        });

        socketInstance.on('matchmaking:matched', (data: { roomId: string; gameType: string; player1: any; player2: any }) => {
            console.log('[Socket] Dynamic Elo Match Found:', data);
            setIsSearching(false);
            setSearchingGameId(null);
            toast.success("Opponent Found! Starting Arena...");

            // Track room for reconnection
            setLastJoinedRoom(data.roomId);
            lastJoinedRoomRef.current = data.roomId;

            const game = data.gameType.toLowerCase();
            routerRef.current.push(`/game/${game}/play?mode=live&id=${data.roomId}`);
        });

        // Fixed: match backend event name 'game:opponent-reconnected'
        socketInstance.on('game:opponent-reconnected', (data) => {
            const currentPath = routerRef.current.pathname;
            if (currentPath === '/game' || currentPath === '/battle') {
                toast.success("Opponent reconnected! Redirecting...");
                setTimeout(() => {
                    const gameId = selectedGameIdRef.current || 'chess';
                    const room = lastJoinedRoomRef.current;
                    if (gameId === 'chess') routerRef.current.push(`/game/chess/play?mode=live&id=${room}`);
                    else if (gameId === 'checkers') routerRef.current.push(`/game/checkers/play?mode=live&id=${room}`);
                    else routerRef.current.push(`/game/ludo/play?mode=live&id=${room}`);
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

    const openModeSelect = (gameId: string) => {
        setSelectedGameId(gameId);
        setShowModeSelect(true);
    };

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
            const response = await fetch(`${BACKEND_URL}/api/mongo/battles/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    creator_wallet: address,
                    game_type: selectedGameId,
                    opponent_username: opponentUsername || undefined,
                    creator_username: user?.farcaster?.username || user?.twitter?.username || address?.slice(0, 6)
                })
            });
            const data = await response.json();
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

    const joinLobby = (gameId: string) => {
        if (!socket || !isConnected) {
            toast.error("Connecting to server...");
            socket?.connect();
            // Don't return, let it try to emit if connect is fast enough or handled by queue
        }
        if (!address) {
            toast.error("Please connect wallet first.");
            return;
        }

        setIsSearching(true);
        setSearchingGameId(gameId);
        socket?.emit('join_lobby', {
            wallet: address,
            username: user?.farcaster?.username || user?.twitter?.username || address.slice(0, 6) || 'Player',
            avatar: user?.farcaster?.pfp || user?.twitter?.profilePictureUrl || null,
            gameId // Pass gameId to server
        });
    };

    const leaveLobby = () => {
        if (socket) {
            socket.emit('leave_lobby');
        }
        setIsSearching(false);
        setSearchingGameId(null);
    };

    const getGameTitle = (id: string | null) => {
        if (!id) return '';
        if (id === 'chess') return 'Chess Master';
        if (id === 'checkers') return 'Checkers Royale';
        if (id === 'ludo') return 'Ludo Legends';
        return id.charAt(0).toUpperCase() + id.slice(1);
    };

    return (
        <SocketContext.Provider value={{ socket, isConnected, isSearching, joinLobby, leaveLobby, openModeSelect }}>
            {children}
            <GameModeModal
                isOpen={showModeSelect}
                onClose={() => setShowModeSelect(false)}
                onSelectMode={handleModeSelect}
                gameTitle={getGameTitle(selectedGameId)}
                onCreateInvite={handleCreateInvite}
            />
            <MatchmakingOverlay
                isSearching={isSearching}
                onCancel={leaveLobby}
                gameId={searchingGameId || undefined}
            />
        </SocketContext.Provider>
    );
};
