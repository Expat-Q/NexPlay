
import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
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

    useEffect(() => {
        // Init Socket with robustness
        const isLocal = typeof window !== 'undefined' && window.location.hostname === 'localhost';
        const url = isLocal ? 'http://localhost:3000' : BACKEND_URL;

        console.log(`[Socket] Connecting to: ${url}`);
        const socketInstance = io(url, {
            autoConnect: true,
            reconnection: true,
            reconnectionAttempts: 5,
            timeout: 10000,
            transports: ['websocket', 'polling'] // Try websocket first to avoid polling 404s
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
            const { roomId, opponent, gameId } = data;

            // Redirect to Game Page
            if (gameId === 'chess') {
                router.push(`/game/chess?mode=live&id=${roomId}`);
            } else if (gameId === 'checkers') {
                router.push(`/game/checkers?mode=live&id=${roomId}`);
            } else {
                router.push(`/game/connect4?mode=live&id=${roomId}&opponent=${opponent.username || 'Opponent'}`);
            }
        });

        socketInstance.on('opponent_reconnected', (data) => {
            // If we are waiting in an invite room, redirect to game
            // We can detect this by checking if searchingGameId is null but we are in a room
            // Or better, check if we are on the game hub / battle arena but waiting for an invite
            if (router.pathname === '/game' || router.pathname === '/battle') {
                // Determine gameId from selectedGameId (which is still set)
                toast.success("Opponent joined! Redirecting...");
                setTimeout(() => {
                    const gameId = selectedGameId || 'chess';
                    if (gameId === 'chess') router.push(`/game/chess?mode=live&id=${lastJoinedRoom}`);
                    else if (gameId === 'checkers') router.push(`/game/checkers?mode=live&id=${lastJoinedRoom}`);
                    else router.push(`/game/connect4?mode=live&id=${lastJoinedRoom}`);
                }, 1000);
            }
        });

        socketInstance.on('opponent_disconnected', () => {
            // Only show disconnect toast if we are actually in a game
            if (router.pathname.includes('/game/')) {
                toast.error("Opponent disconnected!");
                setTimeout(() => router.push('/battle'), 2000);
            }
        });

        setSocket(socketInstance);

        return () => {
            socketInstance.disconnect();
        };
    }, []); // Removed specific redirect on disconnect to be more context-aware

    const [lastJoinedRoom, setLastJoinedRoom] = useState<string | null>(null);

    const openModeSelect = (gameId: string) => {
        setSelectedGameId(gameId);
        setShowModeSelect(true);
    };

    const handleModeSelect = (mode: 'solo' | 'live') => {
        if (!selectedGameId) return;

        if (mode === 'solo') {
            setShowModeSelect(false);
            // Fix paths to match file structure
            setTimeout(() => {
                if (selectedGameId === 'chess') router.push('/game/chess');
                else if (selectedGameId === 'checkers') router.push('/game/checkers');
                else if (selectedGameId === 'connect4') router.push('/game/connect4?id=arcade');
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
        if (id === 'connect4') return 'Connect 4';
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
