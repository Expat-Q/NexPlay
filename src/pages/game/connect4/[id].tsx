
import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';
import Connect4 from '@/components/games/Connect4';
import { toast } from 'react-hot-toast';
import { useAccount } from 'wagmi';
import { submitLeagueScore } from '@/lib/leagueApi';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useSocket } from '@/providers/SocketProvider';

export default function Connect4Page() {
    const router = useRouter();
    const { id, mode, opponent, battleId } = router.query;
    const { address } = useAccount();
    const { socket } = useSocket();
    const isOnline = mode === 'live' || (mode === 'pvp' && !!battleId);
    const realRoomId = (id as string)?.replace('live-', '') || (battleId as string);
    const [submitting, setSubmitting] = useState(false);

    const isArcade = id === 'arcade';

    const handleGameEnd = async (winner: 'red' | 'yellow' | 'draw') => {
        if (isOnline) {
            // For fun battles, we don't submit to league API yet.
            // Just show result and redirect.
            if (winner === 'draw') toast('Game Draw!', { icon: '🤝' });
            else toast.success('Game Over!');
            setTimeout(() => router.push('/battle'), 2000);
            return;
        }

        if (isArcade) {
            if (winner === 'red') toast('You Won!', { icon: '🏆' });
            else if (winner === 'draw') toast('Draw!', { icon: '🤝' });
            else toast('You Lost!', { icon: '😢' });
            setTimeout(() => router.push('/game'), 2000); // Back to Arcade
            return;
        }

        if (!address || !id) return;
        if (submitting) return;

        setSubmitting(true);
        let score = 0;
        if (winner === 'red') score = 20; // Win
        else if (winner === 'draw') score = 10; // Draw
        else score = -5; // Loss

        try {
            await submitLeagueScore({
                matchId: id as string,
                score: score,
                wallet: address
            });
            toast.success('Match Completed! Score Submitted.');
            setTimeout(() => router.push('/league'), 1500);
        } catch (error) {
            console.error(error);
            toast.error('Failed to submit score');
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#0F1116] text-white flex flex-col">
            {/* Header */}
            <div className="p-4 flex items-center gap-4 border-b border-white/5 bg-[#13152A]">
                <Link href="/league" className="p-2 hover:bg-white/5 rounded-full transition-colors">
                    <ArrowLeft size={24} />
                </Link>
                <h1 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                    {isOnline ? `Battle vs ${opponent || 'Opponent'}` : 'Connect 4'}
                </h1>
            </div>

            {/* Game Container */}
            <div className="flex-1 flex items-center justify-center p-4">
                <Connect4
                    onGameEnd={handleGameEnd}
                    isBotMatch={!isOnline}
                    isOnline={isOnline}
                    socket={socket}
                    roomId={realRoomId}
                />
            </div>
        </div>
    );
}
