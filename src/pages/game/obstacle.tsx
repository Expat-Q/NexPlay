import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Play } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';

const ObstacleGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const requestRef = useRef<number>();

    const [gameState, setGameState] = useState<'start' | 'playing' | 'end'>('start');
    const [score, setScore] = useState(0);

    // Game Constants
    const PLAYER_SIZE = 30;
    const OBSTACLE_WIDTH = 40;
    const OBSTACLE_HEIGHT = 40;
    const GAME_WIDTH = 350;
    const GAME_HEIGHT = 500;

    // Game State Mutable Refs
    const playerX = useRef(GAME_WIDTH / 2);
    const obstacles = useRef<{ x: number, y: number, speed: number, color: string }[]>([]);
    const frameCount = useRef(0);
    const gameSpeed = useRef(3);
    const currentScore = useRef(0);

    // Initialize/Reset
    const initGame = () => {
        setGameState('playing');
        setScore(0);
        currentScore.current = 0;
        playerX.current = GAME_WIDTH / 2;
        obstacles.current = [];
        frameCount.current = 0;
        gameSpeed.current = 3;

        // Start Loop
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
        requestRef.current = requestAnimationFrame(gameLoop);
    };

    const gameLoop = () => {
        if (gameState === 'end') return;

        try {
            update();
            draw();
        } catch (e) {
            console.error("Game Loop Error:", e);
        }

        if (gameState === 'playing') {
            requestRef.current = requestAnimationFrame(gameLoop);
        }
    };

    const update = () => {
        if (gameState !== 'playing') return;

        frameCount.current++;

        // Add Score
        if (frameCount.current % 10 === 0) {
            currentScore.current += 1;
            setScore(currentScore.current);
        }

        // Increase Speed
        if (frameCount.current % 500 === 0) {
            gameSpeed.current += 0.5;
        }

        // Spawn Obstacles
        if (frameCount.current % 40 === 0) {
            const colors = ['#ef4444', '#f59e0b', '#3b82f6', '#10b981']; // Red, Amber, Blue, Emerald
            obstacles.current.push({
                x: Math.random() * (GAME_WIDTH - OBSTACLE_WIDTH),
                y: -OBSTACLE_HEIGHT,
                speed: gameSpeed.current + (Math.random() * 2),
                color: colors[Math.floor(Math.random() * colors.length)]
            });
        }

        // Update Obstacles & Collision
        for (let i = obstacles.current.length - 1; i >= 0; i--) {
            const obs = obstacles.current[i];
            obs.y += obs.speed;

            // Remove off-screen
            if (obs.y > GAME_HEIGHT) {
                obstacles.current.splice(i, 1);
                continue;
            }

            // Collision Detection (RectAABB)
            const pX = playerX.current - PLAYER_SIZE / 2;
            const pY = GAME_HEIGHT - 60 - PLAYER_SIZE / 2;

            if (
                pX < obs.x + OBSTACLE_WIDTH &&
                pX + PLAYER_SIZE > obs.x &&
                pY < obs.y + OBSTACLE_HEIGHT &&
                pY + PLAYER_SIZE > obs.y
            ) {
                gameOver();
                return;
            }
        }
    };

    const draw = () => {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;

        // Clear
        ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

        // Draw Player (Variables)
        const pX = playerX.current;
        const pY = GAME_HEIGHT - 60;

        // Draw Player (Triangle/Ship)
        ctx.fillStyle = '#00ffcc';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#00ffcc';
        ctx.beginPath();
        ctx.moveTo(pX, pY - PLAYER_SIZE / 2);
        ctx.lineTo(pX - PLAYER_SIZE / 2, pY + PLAYER_SIZE / 2);
        ctx.lineTo(pX + PLAYER_SIZE / 2, pY + PLAYER_SIZE / 2);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;

        // Draw Obstacles (Rectangles)
        obstacles.current.forEach(obs => {
            ctx.fillStyle = obs.color;
            ctx.shadowBlur = 5;
            ctx.shadowColor = obs.color;
            ctx.fillRect(obs.x, obs.y, OBSTACLE_WIDTH, OBSTACLE_HEIGHT);
            ctx.shadowBlur = 0;

            // Inner detail
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.fillRect(obs.x + 5, obs.y + 5, OBSTACLE_WIDTH - 10, OBSTACLE_HEIGHT - 10);
        });
    };

    const gameOver = () => {
        setGameState('end');
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
        if (navigator.vibrate) navigator.vibrate(200);
        submitScore(currentScore.current);
    };

    const submitScore = async (finalScore: number) => {
        if (!address) return;
        try {
            await submitGameScore({
                team_id: "arcade_multiplier",
                player_wallet: address,
                score: finalScore,
                sport: "obstacle",
                game_type: "obstacle"
            });
        } catch (e) { console.error(e); }
    };

    const handleTouch = (e: React.TouchEvent | React.MouseEvent) => {
        const isTouch = 'touches' in e;
        const clientX = isTouch ? (e as React.TouchEvent).touches[0].clientX : (e as React.MouseEvent).clientX;
        const canvas = canvasRef.current;
        if (!canvas) return;

        const rect = canvas.getBoundingClientRect();
        const x = clientX - rect.left;

        // Clamp
        playerX.current = Math.max(PLAYER_SIZE / 2, Math.min(GAME_WIDTH - PLAYER_SIZE / 2, x));
    };

    return (
        <div className="min-h-screen bg-black text-white font-sans flex flex-col items-center justify-center relative overflow-hidden text-center">
            <Head>
                <title>Obstacle Avoid | Arcade</title>
            </Head>
            <Toaster />

            {/* Header */}
            <div className="absolute top-6 left-6 right-6 flex justify-between items-center z-10 w-full max-w-md mx-auto">
                <button onClick={() => router.push('/game')} className="p-2 bg-white/10 rounded-full hover:bg-white/20">
                    <ArrowLeft />
                </button>
                <div className="text-xl font-mono text-yellow-400 font-bold">{score}</div>
                <div className="w-10"></div>
            </div>

            {/* Game Canvas Container */}
            <div
                className="relative cursor-none touch-none"
                onTouchMove={handleTouch}
                onMouseMove={(e) => gameState === 'playing' && handleTouch(e)}
            >
                <div className="border-x-2 border-white/10 h-[500px]">
                    <canvas
                        ref={canvasRef}
                        width={GAME_WIDTH}
                        height={GAME_HEIGHT}
                        className="bg-gradient-to-b from-[#1a1b2e] to-black"
                    />
                </div>

                {gameState === 'start' && (
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center">
                        <div className="w-16 h-16 bg-cyan-400 rounded-full flex items-center justify-center mb-4 animate-pulse">
                            <Play className="text-black fill-current ml-1" />
                        </div>
                        <h2 className="text-2xl font-bold mb-2">Neon Dodge</h2>
                        <p className="text-gray-400 text-sm mb-6">Drag to move. Avoid blocks.</p>
                        <button
                            onClick={initGame}
                            className="px-8 py-3 bg-white text-black font-bold rounded-full hover:scale-105 transition-transform"
                        >
                            PLAY
                        </button>
                    </div>
                )}

                {gameState === 'end' && (
                    <div className="absolute inset-0 bg-red-900/80 backdrop-blur-md flex flex-col items-center justify-center">
                        <h2 className="text-4xl font-black mb-2">CRASHED!</h2>
                        <div className="text-6xl font-mono font-bold text-white mb-8">{score}</div>
                        <button
                            onClick={initGame}
                            className="px-8 py-3 bg-white text-black font-bold rounded-full hover:scale-105 transition-transform mb-4"
                        >
                            TRY AGAIN
                        </button>
                        <button
                            onClick={() => router.push('/game')}
                            className="text-sm text-gray-300 hover:text-white"
                        >
                            Exit
                        </button>
                    </div>
                )}
            </div>

            <div className="mt-8 text-gray-600 text-xs">
                Playing as {address ? `${address.slice(0, 6)}...` : 'Guest'}
            </div>
        </div>
    );
};

export default ObstacleGame;
