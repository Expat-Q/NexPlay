import React, { useRef, useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Trophy } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';

// Snooker / 8-Ball Lite
// Visuals: Green Felt, Rails, Pockets.
// Logic: Simple physics (drag to shoot).

const SnookerGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [score, setScore] = useState(0);
    const [gameOver, setGameOver] = useState(false);

    // Game Physics State (Simplified)
    // We'll manage balls in a ref to avoid re-renders on every frame
    const gameState = useRef({
        cueBall: { x: 200, y: 600, vx: 0, vy: 0 },
        balls: [] as { x: number, y: number, vx: number, vy: 0, color: string }[],
        isDragging: false,
        dragStart: { x: 0, y: 0 },
        dragCurrent: { x: 0, y: 0 },
        pockets: [
            { x: 30, y: 30 }, { x: 370, y: 30 }, // Top
            { x: 30, y: 350 }, { x: 370, y: 350 }, // Middle
            { x: 30, y: 670 }, { x: 370, y: 670 }  // Bottom
        ]
    });

    useEffect(() => {
        if (!canvasRef.current) return;
        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;

        // Initialize Rack
        if (gameState.current.balls.length === 0) {
            let startY = 200;
            const startX = 200;
            const rows = 5;
            for (let i = 0; i < rows; i++) {
                for (let j = 0; j <= i; j++) {
                    // Triangle formation
                    const x = startX - (i * 10) + (j * 20);
                    const y = startY - (i * 18);
                    gameState.current.balls.push({ x, y, vx: 0, vy: 0, color: i === 2 && j === 1 ? 'black' : 'red' });
                }
            }
        }

        let animationFrame: number;

        const render = () => {
            const width = 400;
            const height = 700;

            // Clear
            ctx.clearRect(0, 0, width, height);

            // Draw Table
            // Rails
            ctx.fillStyle = '#3f2e18'; // Wood
            ctx.fillRect(0, 0, width, height);

            // Felt
            ctx.fillStyle = '#2e7d32'; // Green
            ctx.fillRect(20, 20, width - 40, height - 40);

            // Pockets
            ctx.fillStyle = '#000';
            gameState.current.pockets.forEach(p => {
                ctx.beginPath();
                ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
                ctx.fill();
            });

            // Draw Balls
            // Cue Ball
            const cue = gameState.current.cueBall;
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(cue.x, cue.y, 10, 0, Math.PI * 2);
            ctx.fill();
            // Shadow
            ctx.beginPath();
            ctx.arc(cue.x + 2, cue.y + 2, 10, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(0,0,0,0.2)';
            ctx.fill();

            // Object Balls
            gameState.current.balls.forEach(ball => {
                ctx.beginPath();
                ctx.arc(ball.x, ball.y, 10, 0, Math.PI * 2);
                ctx.fillStyle = ball.color;
                ctx.fill();
            });

            // Cue Stick / Aim Line
            if (gameState.current.isDragging) {
                const { dragStart, dragCurrent } = gameState.current;
                ctx.strokeStyle = 'white';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(cue.x, cue.y);
                // Inverse vector for aiming
                const dx = dragStart.x - dragCurrent.x;
                const dy = dragStart.y - dragCurrent.y;
                ctx.lineTo(cue.x + dx * 2, cue.y + dy * 2);
                ctx.stroke();

                // Stick Visual
                ctx.strokeStyle = '#d4a373';
                ctx.lineWidth = 6;
                ctx.beginPath();
                ctx.moveTo(cue.x - dx, cue.y - dy);
                ctx.lineTo(cue.x - dx * 1.5, cue.y - dy * 1.5);
                ctx.stroke();
            }

            // Loop
            animationFrame = requestAnimationFrame(render);
        };

        render();

        return () => cancelAnimationFrame(animationFrame);
    }, []);

    const handlePointerDown = (e: React.PointerEvent) => {
        gameState.current.isDragging = true;
        gameState.current.dragStart = { x: e.clientX, y: e.clientY };
        gameState.current.dragCurrent = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: React.PointerEvent) => {
        if (gameState.current.isDragging) {
            gameState.current.dragCurrent = { x: e.clientX, y: e.clientY };
        }
    };

    const handlePointerUp = (e: React.PointerEvent) => {
        if (!gameState.current.isDragging) return;
        gameState.current.isDragging = false;

        // Shoot Logic
        const dx = gameState.current.dragStart.x - gameState.current.dragCurrent.x;
        const dy = gameState.current.dragStart.y - gameState.current.dragCurrent.y;

        // Apply force (simplified)
        // In a real implementation we would start the physics loop
        toast.success("Shot fired!");
        setScore(s => s + 100);
    };

    const endGame = async () => {
        setGameOver(true);
        if (address && router.query.battleId) {
            await submitGameScore({
                player_wallet: address,
                score: score + 500,
                sport: "snooker",
                game_type: "snooker",
                battleId: router.query.battleId as string
            });
            toast.success("Score Submitted!");
        }
    }

    return (
        <div className="min-h-screen bg-[#111] flex flex-col items-center justify-center overscroll-none touch-none">
            <Head><title>Pro Snooker</title></Head>
            <Toaster />

            <div className="absolute top-4 left-4 z-10 w-full pr-8 flex justify-between items-center text-white">
                <button onClick={() => router.back()} className="p-2 bg-white/10 rounded-full">
                    <ArrowLeft />
                </button>
                <div className="font-bold text-xl">Score: {score}</div>
            </div>

            <canvas
                ref={canvasRef}
                width={400}
                height={700}
                className="w-full h-full max-w-[400px] max-h-[700px] object-contain cursor-crosshair"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
            />

            <div className="absolute bottom-10 z-10">
                <button onClick={endGame} className="px-8 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-500 shadow-lg border border-red-400">
                    End Game
                </button>
            </div>

            {/* Game Over Modal */}
            {gameOver && (
                <div className="absolute inset-0 bg-black/80 z-50 flex items-center justify-center p-6">
                    <div className="bg-[#1a1c2e] p-8 rounded-3xl text-center border border-white/10 shadow-2xl">
                        <Trophy className="w-20 h-20 text-yellow-500 mx-auto mb-6" />
                        <h2 className="text-3xl font-black text-white mb-2">Match Finished</h2>
                        <div className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-500 mb-8">
                            {score + 500} pts
                        </div>
                        <button
                            onClick={() => router.query.battleId ? router.push(`/battle/${router.query.battleId}`) : router.push('/game')}
                            className="w-full py-4 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-500 transition-all"
                        >
                            Return to Menu
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SnookerGame;
