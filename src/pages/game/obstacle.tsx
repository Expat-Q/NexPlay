import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Play, RotateCcw, Trophy } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';

const OBSTACLE_SPEED = 5;
const PLAYER_SPEED = 20; // Increased for better response
const SPAWN_RATE = 1000; // ms

interface Obstacle {
    x: number;
    y: number;
    width: number;
    height: number;
    speed: number;
    color: string;
}

const ObstacleGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [gameState, setGameState] = useState<'start' | 'playing' | 'gameover'>('start');
    const [score, setScore] = useState(0);
    const [highScore, setHighScore] = useState(0);

    // Game Loop Refs
    const requestRef = useRef<number>();
    const playerRef = useRef({ x: 150, y: 500, width: 30, height: 30 });
    const obstaclesRef = useRef<Obstacle[]>([]);
    const lastSpawnTime = useRef(0);
    const scoreRef = useRef(0);

    // Sound effects (optional placeholder)
    // const playSound = (type: 'jump' | 'hit') => {}

    useEffect(() => {
        const stored = localStorage.getItem('obstacle_highscore');
        if (stored) setHighScore(parseInt(stored));
    }, []);

    const startGame = () => {
        setGameState('playing');
        setScore(0);
        scoreRef.current = 0;
        playerRef.current = { x: 150, y: 500, width: 30, height: 30 }; // Reset position centered-ish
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

    // Touch controls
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

        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Spawn Obstacles
        if (time - lastSpawnTime.current > SPAWN_RATE - (scoreRef.current * 2)) { // Difficulty increases
            const width = Math.random() * 50 + 20;
            const x = Math.random() * (canvas.width - width);
            obstaclesRef.current.push({
                x,
                y: -50,
                width,
                height: 30,
                speed: OBSTACLE_SPEED + (scoreRef.current * 0.05),
                color: Math.random() > 0.5 ? '#ef4444' : '#f59e0b' // Red or Orange
            });
            lastSpawnTime.current = time;
        }

        // Update & Draw Player
        ctx.fillStyle = '#3b82f6'; // Blue
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#3b82f6';
        // Draw a triangle somewhat
        ctx.beginPath();
        ctx.moveTo(playerRef.current.x + playerRef.current.width / 2, playerRef.current.y);
        ctx.lineTo(playerRef.current.x + playerRef.current.width, playerRef.current.y + playerRef.current.height);
        ctx.lineTo(playerRef.current.x, playerRef.current.y + playerRef.current.height);
        ctx.fill();
        ctx.shadowBlur = 0;


        // Update & Draw Obstacles
        for (let i = obstaclesRef.current.length - 1; i >= 0; i--) {
            const obs = obstaclesRef.current[i];
            obs.y += obs.speed;

            // Draw
            ctx.fillStyle = obs.color;
            ctx.shadowBlur = 10;
            ctx.shadowColor = obs.color;
            ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
            ctx.shadowBlur = 0;

            // Collision Detection
            if (
                playerRef.current.x < obs.x + obs.width &&
                playerRef.current.x + playerRef.current.width > obs.x &&
                playerRef.current.y < obs.y + obs.height &&
                playerRef.current.height + playerRef.current.y > obs.y
            ) {
                gameOver();
                return;
            }

            // Remove off-screen and add score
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
            toast.error("Crashed!", { icon: '💥' });
        }

        // Submit Score
        if (address) {
            try {
                await submitGameScore({
                    team_id: "arcade_multiplier", // Using special ID for arcade accumulation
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
        <div className="min-h-screen bg-[#0a0b1e] text-white flex flex-col items-center p-4 touch-none" onKeyDown={handleInput} tabIndex={0}>
            <Head>
                <title>Obstacle Avoid | Arcade</title>
            </Head>
            <Toaster />

            {/* Header */}
            <div className="w-full max-w-md flex justify-between items-center mb-6 z-10">
                <button onClick={() => router.push('/game')} className="p-2 bg-white/10 rounded-full hover:bg-white/20">
                    <ArrowLeft />
                </button>
                <div className="flex flex-col items-end">
                    <div className="text-xs text-gray-400 font-bold uppercase">High Score</div>
                    <div className="text-xl font-black text-yellow-400">{highScore}</div>
                </div>
            </div>

            {/* Game Container */}
            <div className="relative">
                <canvas
                    ref={canvasRef}
                    width={320}
                    height={550}
                    className="bg-slate-900 rounded-xl border-2 border-slate-700 shadow-2xl"
                />

                {/* Score Overlay */}
                <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/50 backdrop-blur px-4 py-1 rounded-full border border-white/10">
                    <span className="font-mono font-bold text-2xl">{score}</span>
                </div>

                {/* Start Screen */}
                {gameState === 'start' && (
                    <div className="absolute inset-0 bg-black/80 backdrop-blur-sm rounded-xl flex flex-col items-center justify-center p-6 text-center">
                        <div className="w-16 h-16 bg-yellow-500 rounded-full flex items-center justify-center mb-4 animate-bounce">
                            <Play className="w-8 h-8 text-black ml-1" />
                        </div>
                        <h1 className="text-3xl font-black mb-2">DODGE IT</h1>
                        <p className="text-gray-400 text-sm mb-6">
                            Use Arrow Keys or Tap sides to move.<br />Avoid the falling blocks.
                        </p>
                        <button
                            onClick={startGame}
                            className="px-8 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition-all shadow-lg hover:shadow-blue-500/40"
                        >
                            Start Game
                        </button>
                    </div>
                )}

                {/* Game Over Screen */}
                {gameState === 'gameover' && (
                    <div className="absolute inset-0 bg-red-900/90 backdrop-blur-md rounded-xl flex flex-col items-center justify-center p-6 text-center animate-fadeIn">
                        <div className="text-6xl mb-2">💥</div>
                        <h2 className="text-3xl font-black mb-1">CRASHED!</h2>
                        <div className="text-lg font-bold text-red-200 mb-6">Score: {score}</div>

                        <div className="flex gap-4">
                            <button
                                onClick={startGame}
                                className="px-6 py-3 bg-white text-red-900 rounded-xl font-bold hover:bg-gray-200 transition-colors flex items-center gap-2"
                            >
                                <RotateCcw className="w-4 h-4" /> Try Again
                            </button>
                            <button
                                onClick={() => router.push(router.query.battleId ? `/battle/${router.query.battleId}` : '/game')}
                                className="px-6 py-3 bg-black/30 text-white rounded-xl font-bold hover:bg-black/50 transition-colors"
                            >
                                Exit
                            </button>
                        </div>
                    </div>
                )}

                {/* Touch Controls Overlay (Invisible) */}
                {gameState === 'playing' && (
                    <div className="absolute inset-0 flex z-20">
                        <div className="flex-1 active:bg-white/5 active:transition-none transition-colors" onTouchStart={moveLeft} onClick={moveLeft}></div>
                        <div className="flex-1 active:bg-white/5 active:transition-none transition-colors" onTouchStart={moveRight} onClick={moveRight}></div>
                    </div>
                )}
            </div>

            <div className="mt-6 text-center text-xs text-gray-500">
                Tap Left/Right to controls
            </div>

        </div>
    );
};

export default ObstacleGame;
