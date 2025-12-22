import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Play, RotateCcw, Trophy, Zap, AlertTriangle } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';

const OBSTACLE_SPEED = 6;
const PLAYER_SPEED = 24;
const SPAWN_RATE = 800;

interface Obstacle {
    x: number;
    y: number;
    width: number;
    height: number;
    speed: number;
    color: string;
    isBonus?: boolean;
}

const ObstacleGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [gameState, setGameState] = useState<'start' | 'playing' | 'gameover'>('start');
    const [score, setScore] = useState(0);
    const [highScore, setHighScore] = useState(0);

    const requestRef = useRef<number>();
    const playerRef = useRef({ x: 150, y: 500, width: 30, height: 30 });
    const obstaclesRef = useRef<Obstacle[]>([]);
    const lastSpawnTime = useRef(0);
    const scoreRef = useRef(0);

    useEffect(() => {
        const stored = localStorage.getItem('obstacle_highscore');
        if (stored) setHighScore(parseInt(stored));
    }, []);

    const startGame = () => {
        setGameState('playing');
        setScore(0);
        scoreRef.current = 0;
        playerRef.current = { x: 150, y: 500, width: 30, height: 30 };
        obstaclesRef.current = [];
        lastSpawnTime.current = performance.now();
        requestRef.current = requestAnimationFrame(gameLoop);
    };

    const handleInput = (e: React.KeyboardEvent) => {
        if (gameState !== 'playing') return;
        const canvasWidth = canvasRef.current?.width || 300;
        if (e.key === 'ArrowLeft') {
            playerRef.current.x = Math.max(0, playerRef.current.x - PLAYER_SPEED);
        } else if (e.key === 'ArrowRight') {
            playerRef.current.x = Math.min(canvasWidth - playerRef.current.width, playerRef.current.x + PLAYER_SPEED);
        }
    };

    const moveLeft = () => {
        if (gameState !== 'playing') return;
        playerRef.current.x = Math.max(0, playerRef.current.x - PLAYER_SPEED * 1.5);
    };

    const moveRight = () => {
        if (gameState !== 'playing') return;
        const canvasWidth = canvasRef.current?.width || 300;
        playerRef.current.x = Math.min(canvasWidth - playerRef.current.width, playerRef.current.x + PLAYER_SPEED * 1.5);
    };

    const gameLoop = (time: number) => {
        if (!canvasRef.current) return;
        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;
        const canvas = canvasRef.current;

        // Clear canvas with trail effect? No, clean clear for crispness
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Spawn Obstacles
        if (time - lastSpawnTime.current > SPAWN_RATE - Math.min(scoreRef.current * 1.5, 400)) {
            const width = Math.random() * 60 + 20;
            const x = Math.random() * (canvas.width - width);
            const isBonus = Math.random() > 0.9;

            obstaclesRef.current.push({
                x,
                y: -50,
                width: isBonus ? 20 : width,
                height: isBonus ? 20 : 20,
                speed: OBSTACLE_SPEED + (scoreRef.current * 0.04),
                color: isBonus ? '#fbbf24' : (Math.random() > 0.5 ? '#f43f5e' : '#ec4899'),
                isBonus
            });
            lastSpawnTime.current = time;
        }

        // Draw Player (Glowing Ship)
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#3b82f6';
        ctx.fillStyle = '#60a5fa';

        // Simple ship shape
        ctx.beginPath();
        ctx.moveTo(playerRef.current.x + 15, playerRef.current.y); // Top
        ctx.lineTo(playerRef.current.x + 30, playerRef.current.y + 30); // Right
        ctx.lineTo(playerRef.current.x + 15, playerRef.current.y + 20); // Notch
        ctx.lineTo(playerRef.current.x, playerRef.current.y + 30); // Left
        ctx.fill();

        ctx.shadowBlur = 0;

        // Update & Draw Obstacles
        for (let i = obstaclesRef.current.length - 1; i >= 0; i--) {
            const obs = obstaclesRef.current[i];
            obs.y += obs.speed;

            ctx.shadowBlur = 10;
            ctx.shadowColor = obs.color;
            ctx.fillStyle = obs.color;

            if (obs.isBonus) {
                // Draw circle for bonus
                ctx.beginPath();
                ctx.arc(obs.x + 10, obs.y + 10, 8, 0, Math.PI * 2);
                ctx.fill();
            } else {
                ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
            }

            ctx.shadowBlur = 0;

            // Collision Detection
            if (
                playerRef.current.x < obs.x + obs.width &&
                playerRef.current.x + playerRef.current.width > obs.x &&
                playerRef.current.y < obs.y + obs.height &&
                playerRef.current.height + playerRef.current.y > obs.y
            ) {
                if (obs.isBonus) {
                    scoreRef.current += 50;
                    obstaclesRef.current.splice(i, 1);
                    // play sound or visual effect
                } else {
                    gameOver();
                    return;
                }
            }

            // Remove off-screen
            if (obs.y > canvas.height) {
                obstaclesRef.current.splice(i, 1);
                scoreRef.current += 10;
                setScore(scoreRef.current);
            }
        }

        requestRef.current = requestAnimationFrame(gameLoop);
    };

    const gameOver = async () => {
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
        setGameState('gameover');

        if (scoreRef.current > highScore) {
            setHighScore(scoreRef.current);
            localStorage.setItem('obstacle_highscore', scoreRef.current.toString());
            toast.success("New High Score!", { icon: '🏆' });
        } else {
            // toast.error("Crashed!", { icon: '💥' });
        }

        if (address) {
            try {
                await submitGameScore({
                    // team_id: "arcade_multiplier", 
                    player_wallet: address,
                    score: scoreRef.current,
                    sport: "obstacle",
                    game_type: "obstacle",
                    battleId: router.query.battleId as string
                });
            } catch (e) {
                console.error("Failed to submit score", e);
            }
        }
    };

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-[#0f1021] text-gray-900 dark:text-white font-sans flex flex-col items-center overflow-hidden relative touch-none transition-colors duration-300" onKeyDown={handleInput} tabIndex={0}>
            <Head>
                <title>Dodge It | Base Fantasy</title>
            </Head>
            <Toaster position="top-center" />

            {/* Background Ambience */}
            <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-[-20%] left-[20%] w-[600px] h-[600px] bg-blue-200 dark:bg-blue-900/10 rounded-full blur-[100px] transition-colors"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-red-200 dark:bg-red-900/10 rounded-full blur-[100px] transition-colors"></div>
            </div>

            {/* Header */}
            <div className="relative z-10 w-full max-w-md flex justify-between items-center p-4 md:p-6">
                <button onClick={() => router.push('/game')} className="p-3 bg-white hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10 rounded-xl transition-all border border-gray-200 dark:border-white/5 shadow-sm">
                    <ArrowLeft className="text-gray-600 dark:text-gray-400 hover:text-black dark:hover:text-white" />
                </button>
                <div className="flex flex-col items-end">
                    <div className="text-xs text-blue-600 dark:text-blue-400 font-bold uppercase tracking-widest">High Score</div>
                    <div className="text-xl font-black text-gray-900 dark:text-white">{highScore}</div>
                </div>
            </div>

            {/* Game Container */}
            <div className="relative z-10 mt-2 md:mt-4 w-full max-w-[340px] px-2 md:px-0">
                <div className="absolute -inset-1 bg-gradient-to-b from-blue-500 to-purple-600 rounded-2xl opacity-20 blur"></div>
                <div className="relative bg-white dark:bg-[#131426] p-1 rounded-2xl border border-gray-200 dark:border-white/10 shadow-2xl transition-colors overflow-hidden">
                    {/* Canvas keeps its own dark theme as it's space content */}
                    <div className="flex justify-center">
                        <canvas
                            ref={canvasRef}
                            width={320}
                            height={550}
                            className="bg-[#0b0c17] rounded-xl max-w-full h-auto"
                        />
                    </div>

                    {/* In-Game Score Overlay */}
                    <div className="absolute top-6 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/40 backdrop-blur-md px-4 py-2 rounded-full border border-white/5">
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                        <span className="font-mono font-bold text-2xl text-white tracking-widest">{score}</span>
                    </div>
                </div>

                {/* Start Screen */}
                {gameState === 'start' && (
                    <div className="absolute inset-x-2 md:inset-0 top-0 bottom-0 bg-white/60 dark:bg-black/80 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center p-4 md:p-6 text-center animate-fadeIn transition-colors z-20">
                        <div className="w-16 h-16 md:w-20 md:h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mb-4 md:mb-6 shadow-[0_0_30px_rgba(59,130,246,0.5)] transform rotate-3">
                            <Zap className="w-8 h-8 md:w-10 md:h-10 text-white" />
                        </div>
                        <h1 className="text-3xl md:text-4xl font-black mb-2 text-gray-900 dark:text-white italic tracking-tighter">HYPER DODGE</h1>
                        <p className="text-gray-600 dark:text-gray-400 text-sm mb-6 md:mb-8 max-w-[200px] leading-relaxed">
                            Tap left/right to evade incoming data streams.
                        </p>
                        <button
                            onClick={startGame}
                            className="w-full bg-gray-900 dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 py-3 md:py-4 rounded-xl font-black text-base md:text-lg uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-lg"
                        >
                            Ignite Engine
                        </button>
                    </div>
                )}

                {/* Game Over Screen */}
                {gameState === 'gameover' && (
                    <div className="absolute inset-x-2 md:inset-0 top-0 bottom-0 bg-red-900/90 backdrop-blur-md rounded-2xl flex flex-col items-center justify-center p-4 md:p-6 text-center animate-fadeIn z-20">
                        <AlertTriangle className="w-12 h-12 md:w-16 md:h-16 text-red-200 mb-4 animate-bounce" />
                        <h2 className="text-2xl md:text-3xl font-black mb-1 text-white uppercase tracking-widest">Systems Failed</h2>
                        <div className="text-sm font-bold text-red-300 mb-6 md:mb-8 uppercase opacity-75">Final Score: {score}</div>

                        <div className="space-y-3 w-full">
                            <button
                                onClick={startGame}
                                className="w-full py-3 md:py-4 bg-white text-red-900 rounded-xl font-black uppercase tracking-widest hover:bg-gray-200 transition-colors flex items-center justify-center gap-2"
                            >
                                <RotateCcw className="w-5 h-5" /> Reboot
                            </button>
                            <button
                                onClick={() => router.push(router.query.battleId ? `/battle/${router.query.battleId}` : '/game')}
                                className="w-full py-3 md:py-4 bg-black/40 text-white border border-white/10 rounded-xl font-bold uppercase tracking-widest hover:bg-black/60 transition-colors"
                            >
                                Abort
                            </button>
                        </div>
                    </div>
                )}

                {/* Touch Controls Overlay */}
                {gameState === 'playing' && (
                    <div className="absolute inset-0 flex z-30">
                        <div className="flex-1 active:bg-blue-500/5 active:transition-none transition-colors" onTouchStart={(e) => { e.preventDefault(); moveLeft(); }} onClick={moveLeft}></div>
                        <div className="flex-1 active:bg-blue-500/5 active:transition-none transition-colors" onTouchStart={(e) => { e.preventDefault(); moveRight(); }} onClick={moveRight}></div>
                    </div>
                )}
            </div>

            <div className="mt-8 flex items-center gap-4 text-xs font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest">
                <span> Tap Left </span>
                <div className="w-1 h-1 rounded-full bg-gray-400 dark:bg-gray-700"></div>
                <span> Tap Right </span>
            </div>

        </div>
    );
};

export default ObstacleGame;
