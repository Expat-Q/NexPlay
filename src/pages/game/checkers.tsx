import React, { useState } from 'react';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { useSocket } from '@/providers/SocketProvider';
import Checkers from '@/components/games/Checkers';
import { GamePageLayout } from '@/components/GamePageLayout';
import { submitGameScore } from '@/lib/backendApi';
import { toast } from 'react-hot-toast';

const CheckersPage = () => {
    const router = useRouter();
    const { id, mode, battleId } = router.query;
    const { address } = useAccount();
    const { socket } = useSocket();
    const isOnline = mode === 'live' || (mode === 'pvp' && !!battleId);

    // Use id (from live search) or battleId (from invite link) as the roomId
    const realRoomId = (id as string)?.replace('live-', '') || (battleId as string);

    const handleGameEnd = async (winner: 'red' | 'black' | 'draw') => {
        if (isOnline) {
            if (winner === 'draw') toast('Game Draw!', { icon: '🤝' });
            else if (winner === 'red' || winner === 'black') toast.success('Game Over!'); // Simplified
            setTimeout(() => router.push('/battle'), 2000);
            return;
        }

        if (address && router.query.battleId) {
            // League/Async Logic
            let score = 0;
            if (winner === 'red') score = 1000; // Win
            else score = 100; // Loss

            await submitGameScore({
                player_wallet: address,
                score: score,
                sport: "checkers",
                game_type: "checkers",
                battleId: router.query.battleId as string
            });
            toast.success("Score Submitted!");
            setTimeout(() => router.push('/battle'), 2000);
        } else {
            // Just local play
            if (winner === 'red') toast.success("You Win!");
            else toast.error("You Lost!");
        }
    };

    return (
        <GamePageLayout title="Checkers Royale">
            <div className="flex-1 flex items-center justify-center p-4">
                <Checkers
                    onGameEnd={handleGameEnd}
                    isBotMatch={!isOnline}
                    isOnline={isOnline}
                    socket={socket}
                    roomId={realRoomId}
                />
            </div>
        </GamePageLayout>
    );
};

export default CheckersPage;