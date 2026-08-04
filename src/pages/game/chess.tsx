import React from "react";
import ChessGame from "@/components/games/Chess";
import { GamePageLayout } from "@/components/GamePageLayout";
import { submitGameScore } from "@/lib/backendApi";
import { toast } from "react-hot-toast";
import { useRouter } from "next/router";
import { useAccount } from "wagmi";
import { useSocket } from "@/providers/SocketProvider";

const ChessPage = () => {
    const router = useRouter();
    const { id, mode, battleId } = router.query;
    const { address } = useAccount();
    const { socket } = useSocket();
    const isOnline = mode === 'live' || (mode === 'pvp' && !!battleId);
    const realRoomId = (id as string)?.replace('live-', '') || (battleId as string);

    const handleGameEnd = async (winner: 'w' | 'b' | 'draw') => {
        if (isOnline) {
            if (winner === 'draw') toast('Game Draw!', { icon: '🤝' });
            else if (winner === 'w' || winner === 'b') toast.success('Game Over!');
            setTimeout(() => router.push('/battle'), 2000);
            return;
        }

        if (address && router.query.battleId) {
            let score = 0;
            if (winner === 'w') score = 1000;
            else if (winner === 'draw') score = 500;
            else score = 100;

            await submitGameScore({
                player_wallet: address,
                score: score,
                sport: "chess",
                game_type: "chess",
                battleId: router.query.battleId as string
            });
            toast.success("Score Submitted!");
            setTimeout(() => router.push('/battle'), 2000);
        } else {
            if (winner === 'w') toast.success("You Win!");
            else toast.error("You Lost!");
        }
    };

    return (
        <GamePageLayout title="Chess Master">
            <div className="flex-1 w-full flex flex-col items-center justify-center relative select-none">
                <ChessGame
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

export default ChessPage;