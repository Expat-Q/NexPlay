import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Play, RotateCcw, Trophy, Zap, AlertTriangle, Shield } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import GameRulesModal from '@/components/game/GameRulesModal';

const OBSTACLE_SPEED = 3;
const PLAYER_SPEED = 24;
const SPAWN_RATE = 800;

interface Obstacle {
    x: number;
    y: number;
    width: number;
    height: number;
    speed: number;
    color: string;
    type: 'normal' | 'bonus' | 'shield';
}

interface Particle {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    color: string;
    size: number;
}

const ObstacleGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [gameState, setGameState] = useState<'start' | 'playing' | 'gameover'>('start');
    const [score, setScore] = useState(0);
    const [highScore, setHighScore] = useState(0);
    const [hasShield, setHasShield] = useState(false);
    const [showRules, setShowRules] = useState(false);

    const requestRef = useRef<number>();
    const playerRef = useRef({ x: 150, y: 500, width: 30, height: 30 });
    const obstaclesRef = useRef<Obstacle[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const lastSpawnTime = useRef(0);
    const scoreRef = useRef(0);
    const shieldRef = useRef(false);

    useEffect(() => {
        const stored = localStorage.getItem('obstacle_highscore');
        if (stored) setHighScore(parseInt(stored));

        // Show rules on first load
        const hasSeenRules = localStorage.getItem('has_seen_obstacle_rules');
        if (!hasSeenRules) {
            setShowRules(true);
            localStorage.setItem('has_seen_obstacle_rules', 'true');
        }
    }, []);

    const spawnParticles = (x: number, y: number, color: string, count: number = 10) => {
        for (let i = 0; i < count; i++) {
            particlesRef.current.push({
                x,
                y,
                vx: (Math.random() - 0.5) * 10,
                vy: (Math.random() - 0.5) * 10,
                life: 1.0,
                color,
                size: Math.random() * 4 + 2
            });
        }
    };

    const startGame = () => {
        setGameState('playing');
        setScore(0);
        setHasShield(false);
        scoreRef.current = 0;
        shieldRef.current = false;
        playerRef.current = { x: 150, y: 500, width: 30, height: 30 };
        obstaclesRef.current = [];
        particlesRef.current = [];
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

        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Spawn Obstacles
        // Spawn rate increases with score (capped at 400ms min spawn rate)
        if (time - lastSpawnTime.current > Math.max(SPAWN_RATE - (scoreRef.current * 2), 400)) {
            const width = Math.random() * 60 + 20;
            const x = Math.random() * (canvas.width - width);
            const rand = Math.random();
            let type: 'normal' | 'bonus' | 'shield' = 'normal';
            if (rand > 0.95) type = 'shield';
            else if (rand > 0.85) type = 'bonus';

            obstaclesRef.current.push({
                x,
                y: -50,
                width: type === 'normal' ? width : 20,
                height: 20,
                // Speed increases with score (capped at max +12 speed)
                speed: OBSTACLE_SPEED + Math.min(scoreRef.current * 0.05, 12),
                color: type === 'bonus' ? '#fbbf24' : (type === 'shield' ? '#3b82f6' : (Math.random() > 0.5 ? '#f43f5e' : '#ec4899')),
                type
            });
            lastSpawnTime.current = time;
        }

        // Draw Player
        ctx.shadowBlur = 20;
        ctx.shadowColor = shieldRef.current ? '#3b82f6' : '#60a5fa';
        ctx.fillStyle = shieldRef.current ? '#3b82f6' : '#60a5fa';

        // Shield Aura
        if (shieldRef.current) {
            ctx.beginPath();
            ctx.arc(playerRef.current.x + 15, playerRef.current.y + 15, 25, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(59, 130, 246, ${0.5 + Math.sin(time / 200) * 0.3})`;
            ctx.lineWidth = 3;
            ctx.stroke();
        }

        // Ship
        ctx.beginPath();
        ctx.moveTo(playerRef.current.x + 15, playerRef.current.y);
        ctx.lineTo(playerRef.current.x + 30, playerRef.current.y + 30);
        ctx.lineTo(playerRef.current.x + 15, playerRef.current.y + 20);
        ctx.lineTo(playerRef.current.x, playerRef.current.y + 30);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Update & Draw Particles
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
            const p = particlesRef.current[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.05;
            p.size *= 0.95;

            if (p.life <= 0) {
                particlesRef.current.splice(i, 1);
                continue;
            }

            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1.0;
        }

        // Update & Draw Obstacles
        for (let i = obstaclesRef.current.length - 1; i >= 0; i--) {
            const obs = obstaclesRef.current[i];
            obs.y += obs.speed;

            ctx.shadowBlur = 10;
            ctx.shadowColor = obs.color;
            ctx.fillStyle = obs.color;

            // Draw rounded obstacle for all types
            const radius = obs.width / 2;
            ctx.beginPath();
            ctx.arc(obs.x + radius, obs.y + radius, radius, 0, Math.PI * 2);
            ctx.fill();

            // Inner styling based on type
            if (obs.type === 'bonus' || obs.type === 'shield') {
                ctx.fillStyle = 'rgba(255,255,255,0.7)';
                ctx.beginPath();
                ctx.arc(obs.x + radius - 3, obs.y + radius - 3, radius / 3, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = obs.color; // Reset
            } else {
                // Formatting for normal obstacles
                ctx.fillStyle = 'rgba(0,0,0,0.2)';
                ctx.beginPath();
                ctx.arc(obs.x + radius, obs.y + radius, radius * 0.7, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = obs.color; // Reset
            }
            ctx.shadowBlur = 0;

            // Collision
            if (
                playerRef.current.x < obs.x + obs.width &&
                playerRef.current.x + playerRef.current.width > obs.x &&
                playerRef.current.y < obs.y + obs.height &&
                playerRef.current.height + playerRef.current.y > obs.y
            ) {
                if (obs.type === 'bonus') {
                    scoreRef.current += 50;
                    spawnParticles(obs.x, obs.y, '#fbbf24', 8);
                    obstaclesRef.current.splice(i, 1);
                } else if (obs.type === 'shield') {
                    shieldRef.current = true;
                    setHasShield(true);
                    spawnParticles(obs.x, obs.y, '#3b82f6', 15);
                    obstaclesRef.current.splice(i, 1);
                    toast.success("Shield Activated!", { icon: '🛡️', duration: 1000 });
                } else {
                    if (shieldRef.current) {
                        shieldRef.current = false;
                        setHasShield(false);
                        spawnParticles(obs.x, obs.y, '#3b82f6', 20); // Shield break effect
                        obstaclesRef.current.splice(i, 1); // Destroy obstacle too
                        // Shake effect (visual only, implied)
                    } else {
                        spawnParticles(playerRef.current.x + 15, playerRef.current.y + 15, '#ef4444', 30);
                        gameOver();
                        return;
                    }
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
        }

        if (address) {
            try {
                await submitGameScore({
                    player_wallet: address,
                    score: scoreRef.current,
                    sport: "obstacle",
                    game_type: "obstacle",
                    battleId: router.query.battleId as string
                });
            } catch (e) { console.error("Score submit failed", e); }
        }
    };

    return (
        <div className="h-[100dvh] w-full bg-gray-50 dark:bg-[#0f1021] text-gray-900 dark:text-white font-sans flex flex-col items-center justify-center overflow-hidden relative touch-none transition-colors duration-300" onKeyDown={handleInput} tabIndex={0}>
            <Head>
                <title>Dodge It | Base Fantasy</title>
            </Head>
            <Toaster position="top-center" />

            {/* Background Ambience */}
            <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-[-20%] left-[20%] w-[600px] h-[600px] bg-blue-200 dark:bg-blue-900/10 rounded-full blur-[100px] transition-colors"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-red-200 dark:bg-red-900/10 rounded-full blur-[100px] transition-colors"></div>
            </div>

            {/* Header - Absolute Top */}
            <div className="absolute top-0 left-0 w-full z-10 flex justify-between items-center p-4">
                <button onClick={() => router.push('/game')} className="p-3 bg-white/80 dark:bg-white/5 backdrop-blur-sm rounded-xl transition-all border border-gray-200 dark:border-white/5 shadow-sm">
                    <ArrowLeft className="text-gray-600 dark:text-gray-400" />
                </button>
                <div className="flex gap-4">
                    <button onClick={() => setShowRules(true)} className="px-4 py-2 bg-white/10 backdrop-blur-md rounded-full border border-white/10 text-xs font-bold uppercase tracking-wider hover:bg-white/20 transition-all">
                        Rules
                    </button>
                    <div className="flex flex-col items-end">
                        <div className="text-xs text-blue-600 dark:text-blue-400 font-bold uppercase tracking-widest">High Score</div>
                        <div className="text-xl font-black">{highScore}</div>
                    </div>
                </div>
            </div>

            {/* Game Container - Centered */}
            <div className="relative z-10 w-full max-w-[340px] px-2 md:px-0">
                <div className="absolute -inset-1 bg-gradient-to-b from-blue-500 to-purple-600 rounded-2xl opacity-20 blur"></div>
                <div className="relative bg-white dark:bg-[#131426] p-1 rounded-2xl border border-gray-200 dark:border-white/10 shadow-2xl transition-colors overflow-hidden">
                    <div className="flex justify-center">
                        <canvas
                            ref={canvasRef}
                            width={320}
                            height={550}
                            className="bg-[#0b0c17] rounded-xl max-w-full h-auto shadow-inner"
                        />
                    </div>

                    {/* HUD Overlay */}
                    <div className="absolute top-4 left-4 right-4 flex justify-between items-start pointer-events-none">
                        {/* Shield Icon */}
                        <div className={`transition-all duration-300 ${hasShield ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`}>
                            <div className="p-2 bg-blue-500/20 backdrop-blur-md rounded-full border border-blue-400/30">
                                <Shield className="w-5 h-5 text-blue-400 animate-pulse" fill="currentColor" />
                            </div>
                        </div>
                    </div>

                    {/* In-Game Score Overlay */}
                    <div className="absolute top-6 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/40 backdrop-blur-md px-4 py-2 rounded-full border border-white/5 pointer-events-none">
                        <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                        <span className="font-mono font-bold text-2xl text-white tracking-widest">{score}</span>
                    </div>
                </div>

                {/* Start Screen */}
                {gameState === 'start' && (
                    <div className="absolute inset-x-2 top-0 bottom-0 bg-white/60 dark:bg-black/90 backdrop-blur-sm rounded-2xl flex flex-col items-center justify-center p-6 text-center animate-fadeIn z-20">
                        <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(59,130,246,0.5)] transform rotate-3">
                            <Zap className="w-10 h-10 text-white" />
                        </div>
                        <h1 className="text-4xl font-black mb-2 text-gray-900 dark:text-white italic tracking-tighter">HYPER DODGE</h1>
                        <p className="text-gray-600 dark:text-gray-400 text-sm mb-8 max-w-[200px] leading-relaxed">
                            Tap left/right to evade. Collect <span className="text-yellow-500 font-bold">Gold</span> for points and <span className="text-blue-500 font-bold">Blue</span> for shields.
                        </p>
                        <button
                            onClick={startGame}
                            className="w-full bg-gray-900 dark:bg-white text-white dark:text-black hover:bg-gray-800 dark:hover:bg-gray-200 py-4 rounded-xl font-black text-lg uppercase tracking-widest transition-all hover:scale-105 active:scale-95 shadow-lg"
                        >
                            Ignite Engine
                        </button>
                    </div>
                )}

                {/* Game Over Screen */}
                {gameState === 'gameover' && (
                    <div className="absolute inset-x-2 top-0 bottom-0 bg-red-900/95 backdrop-blur-md rounded-2xl flex flex-col items-center justify-center p-6 text-center animate-fadeIn z-20">
                        <AlertTriangle className="w-16 h-16 text-white mb-4 animate-bounce" />
                        <h2 className="text-3xl font-black mb-1 text-white uppercase tracking-widest">Systems Failed</h2>
                        <div className="text-xl font-bold text-red-200 mb-8">Score: {score}</div>
                        <div className="space-y-3 w-full">
                            <button onClick={startGame} className="w-full py-4 bg-white text-red-900 rounded-xl font-black uppercase tracking-widest flex justify-center gap-2 hover:bg-gray-100">
                                <RotateCcw className="w-5 h-5" /> Reboot
                            </button>
                            <button onClick={() => router.push('/game')} className="w-full py-4 bg-black/40 text-white border border-white/10 rounded-xl font-bold uppercase tracking-widest hover:bg-black/60">
                                Abort
                            </button>
                        </div>
                    </div>
                )}

                {/* Touch Controls Overlay */}
                {gameState === 'playing' && (
                    <div className="absolute inset-0 flex z-30">
                        <div className="flex-1 active:bg-blue-500/5 transition-colors" onTouchStart={(e) => { e.preventDefault(); moveLeft(); }} onClick={moveLeft}></div>
                        <div className="flex-1 active:bg-blue-500/5 transition-colors" onTouchStart={(e) => { e.preventDefault(); moveRight(); }} onClick={moveRight}></div>
                    </div>
                )}
            </div>

            <div className="mt-8 flex items-center gap-4 text-xs font-bold text-gray-600 dark:text-gray-400 uppercase tracking-widest opacity-60">
                <span> Tap Left </span>
                <div className="w-1 h-1 rounded-full bg-gray-400 dark:bg-gray-700"></div>
                <span> Tap Right </span>
            </div>

            <GameRulesModal isOpen={showRules} onClose={() => setShowRules(false)} />
        </div>
    );
};

export default ObstacleGame;
