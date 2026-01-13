import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, ArrowRight, Play, RotateCcw, Trophy, Zap, AlertTriangle, Shield, Pause } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import GameRulesModal from '@/components/game/GameRulesModal';

const OBSTACLE_SPEED = 5;
const PLAYER_SPEED = 24;
const SPAWN_RATE = 1200;

interface Obstacle {
    x: number;
    y: number;
    width: number;
    height: number;
    speed: number;
    color: string;
    type: 'normal' | 'bonus' | 'shield';
    rotation: number;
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
    const [isPaused, setIsPaused] = useState(false);

    const requestRef = useRef<number>();
    const playerRef = useRef({ x: 150, y: 500, width: 30, height: 30 });
    const obstaclesRef = useRef<Obstacle[]>([]);
    const particlesRef = useRef<Particle[]>([]);
    const lastSpawnTime = useRef(0);
    const scoreRef = useRef(0);
    const shieldRef = useRef(false);
    const gridOffsetRef = useRef(0);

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

    const spawnParticles = (x: number, y: number, color: string, count: number = 10, speed: number = 10) => {
        for (let i = 0; i < count; i++) {
            particlesRef.current.push({
                x,
                y,
                vx: (Math.random() - 0.5) * speed,
                vy: (Math.random() - 0.5) * speed,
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
        setIsPaused(false);
        scoreRef.current = 0;
        shieldRef.current = false;
        playerRef.current = { x: 150, y: 500, width: 30, height: 30 };
        obstaclesRef.current = [];
        particlesRef.current = [];
        lastSpawnTime.current = performance.now();
        requestRef.current = requestAnimationFrame(gameLoop);
    };

    const handleInput = (e: React.KeyboardEvent) => {
        if (gameState !== 'playing' || isPaused) return;

        if (e.key === 'ArrowLeft' || e.key === 'a') {
            moveLeft();
        } else if (e.key === 'ArrowRight' || e.key === 'd') {
            moveRight();
        }
    };

    const moveLeft = () => {
        if (gameState !== 'playing' || isPaused) return;
        playerRef.current.x = Math.max(0, playerRef.current.x - PLAYER_SPEED);
    };

    const moveRight = () => {
        if (gameState !== 'playing' || isPaused) return;
        const canvasWidth = canvasRef.current?.width || 300;
        playerRef.current.x = Math.min(canvasWidth - playerRef.current.width, playerRef.current.x + PLAYER_SPEED);
    };

    const togglePause = () => {
        if (gameState !== 'playing') return;
        setIsPaused(!isPaused);
        if (isPaused) { // Resuming
            lastSpawnTime.current = performance.now(); // Reset spawn timer to avoid instant spawn bomb
            requestRef.current = requestAnimationFrame(gameLoop);
        } else { // Pausing
            if (requestRef.current) cancelAnimationFrame(requestRef.current);
        }
    };

    const gameLoop = (time: number) => {
        if (!canvasRef.current || isPaused) return;
        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;
        const canvas = canvasRef.current;

        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw Moving Grid Background
        gridOffsetRef.current = (gridOffsetRef.current + OBSTACLE_SPEED) % 40;
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.15)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        // Vertical lines
        for (let x = 0; x <= canvas.width; x += 40) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
        }
        // Horizontal lines
        for (let y = gridOffsetRef.current - 40; y <= canvas.height; y += 40) {
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
        }
        ctx.stroke();


        // Spawn Obstacles
        // Spawn rate increases with score (capped at 400ms min spawn rate)
        if (time - lastSpawnTime.current > Math.max(SPAWN_RATE - (scoreRef.current * 0.8), 400)) {
            const width = Math.random() * 50 + 30;
            const x = Math.random() * (canvas.width - width);
            const rand = Math.random();
            let type: 'normal' | 'bonus' | 'shield' = 'normal';
            if (rand > 0.95) type = 'shield';
            else if (rand > 0.85) type = 'bonus';

            obstaclesRef.current.push({
                x,
                y: -60,
                width: type === 'normal' ? width : 25,
                height: 25,
                // Speed increases with score (Aggressive ramp-up)
                speed: OBSTACLE_SPEED + Math.min(scoreRef.current * 0.08, 15),
                color: type === 'bonus' ? '#fbbf24' : (type === 'shield' ? '#3b82f6' : (Math.random() > 0.5 ? '#f43f5e' : '#d946ef')),
                type,
                rotation: Math.random() * 360
            });
            lastSpawnTime.current = time;
        }

        // Draw Player Ship
        const px = playerRef.current.x;
        const py = playerRef.current.y;

        ctx.save();
        ctx.translate(px + 15, py + 15);

        // Shield Effect
        if (shieldRef.current) {
            ctx.beginPath();
            ctx.arc(0, 0, 30, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(59, 130, 246, 0.2)`;
            ctx.fill();
            ctx.strokeStyle = `rgba(59, 130, 246, ${0.8 + Math.sin(time / 100) * 0.2})`;
            ctx.lineWidth = 2;
            ctx.stroke();
        }

        // Engine Trail
        spawnParticles(px + 15, py + 30, '#3b82f6', 1, 2);

        // Ship Body (Fighter Jet Style)
        ctx.fillStyle = "#fff";
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#3b82f6";

        ctx.beginPath();
        ctx.moveTo(0, -15); // Nose
        ctx.lineTo(10, 10); // Right Wing
        ctx.lineTo(0, 5);   // Center Tail
        ctx.lineTo(-10, 10); // Left Wing
        ctx.closePath();
        ctx.fill();

        ctx.restore();


        // Update & Draw Particles
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
            const p = particlesRef.current[i];
            p.x += p.vx;
            p.y += p.vy;
            p.life -= 0.03;
            p.size *= 0.92;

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
            obs.rotation += 2;

            ctx.save();
            ctx.translate(obs.x + obs.width / 2, obs.y + obs.height / 2);
            ctx.rotate((obs.rotation * Math.PI) / 180);

            ctx.shadowBlur = 15;
            ctx.shadowColor = obs.color;
            ctx.fillStyle = obs.color;

            if (obs.type === 'normal') {
                // Glowing Hexagons
                ctx.beginPath();
                for (let j = 0; j < 6; j++) {
                    ctx.lineTo(obs.width / 2 * Math.cos(j * 2 * Math.PI / 6), obs.width / 2 * Math.sin(j * 2 * Math.PI / 6));
                }
                ctx.closePath();
                ctx.fill();

                // Inner Detail
                ctx.fillStyle = "rgba(0,0,0,0.5)";
                ctx.beginPath();
                ctx.arc(0, 0, obs.width / 4, 0, Math.PI * 2);
                ctx.fill();

            } else {
                // Diamonds for Bonus/Shield
                ctx.rotate(45 * Math.PI / 180);
                ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);

                // Icon
                ctx.fillStyle = "#fff";
                ctx.font = "bold 12px sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.rotate(-45 * Math.PI / 180); // Rotate back for text/icon
                ctx.rotate(-(obs.rotation * Math.PI) / 180); // Counter rotate to keep upright? No, let it spin
                // Actually let's just draw simple shapes
            }

            ctx.restore();
            ctx.shadowBlur = 0;

            // Collision Detection
            const playerRadius = 15;
            const obsRadius = obs.width / 2;
            const dx = (playerRef.current.x + 15) - (obs.x + obs.width / 2);
            const dy = (playerRef.current.y + 15) - (obs.y + obs.height / 2);
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < playerRadius + obsRadius) {
                if (obs.type === 'bonus') {
                    scoreRef.current += 50;
                    spawnParticles(obs.x + obs.width / 2, obs.y + obs.height / 2, '#fbbf24', 20);
                    obstaclesRef.current.splice(i, 1);
                    setScore(scoreRef.current);
                    toast.success("+50", { icon: '⭐', duration: 500, style: { background: '#333', color: '#fff' } });
                } else if (obs.type === 'shield') {
                    shieldRef.current = true;
                    setHasShield(true);
                    spawnParticles(obs.x + obs.width / 2, obs.y + obs.height / 2, '#3b82f6', 20);
                    obstaclesRef.current.splice(i, 1);
                    toast.success("Shield Active!", { icon: '🛡️', duration: 1000, style: { background: '#1e3a8a', color: '#fff' } });
                } else {
                    if (shieldRef.current) {
                        shieldRef.current = false;
                        setHasShield(false);
                        spawnParticles(obs.x + obs.width / 2, obs.y + obs.height / 2, '#3b82f6', 30);
                        obstaclesRef.current.splice(i, 1);
                    } else {
                        spawnParticles(playerRef.current.x + 15, playerRef.current.y + 15, '#ef4444', 50);
                        gameOver();
                        return;
                    }
                }
            }

            // Remove off-screen
            if (obs.y > canvas.height + 50) {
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
            toast.success("NEW HIGH SCORE!", { icon: '🏆', duration: 3000 });
        }

        if (address) {
            try {
                // If in Battle Mode, submit and redirect
                const battleId = router.query.battleId as string;

                await submitGameScore({
                    player_wallet: address,
                    score: scoreRef.current,
                    sport: "obstacle",
                    game_type: "obstacle",
                    battleId: battleId
                });

                if (battleId) {
                    toast.success("Score Submitted! Returning to Lobby...", { duration: 2000 });
                    setTimeout(() => {
                        router.push(`/battle/${battleId}`);
                    }, 2000);
                } else {
                    toast.success("Arcade Score Saved! +5 XP 🚀", { duration: 2000 });
                    setTimeout(() => {
                        router.push('/game');
                    }, 2000);
                }

            } catch (e) {
                console.error("Score submit failed", e);
                toast.error("Failed to submit score. Please try again.");
            }
        }
    };

    return (
        <div className="h-[calc(100vh-210px)] w-full bg-[#050510] text-white font-sans flex flex-col items-center justify-center overflow-hidden relative touch-none select-none outline-none rounded-2xl border border-white/5 shadow-2xl" onKeyDown={handleInput} tabIndex={0}>
            <Head>
                <title>Hyper Dodge</title>
                <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0" />
            </Head>

            <div className="absolute inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-[-20%] left-[20%] w-[300px] h-[300px] bg-blue-600/10 rounded-full blur-[80px]"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[300px] h-[300px] bg-purple-600/10 rounded-full blur-[80px]"></div>
            </div>

            {/* Compact Header */}
            <div className="absolute top-0 left-0 w-full z-20 flex justify-between items-center px-4 py-2 bg-[#050510]/60 backdrop-blur-sm border-b border-white/5">
                <button onClick={() => router.push('/game')} className="p-1.5 bg-white/5 hover:bg-white/10 backdrop-blur-md rounded-lg border border-white/10 transition-all active:scale-95">
                    <ArrowLeft className="text-gray-300 w-5 h-5" />
                </button>

                <div className="flex items-center gap-2">
                    {gameState === 'playing' && (
                        <button onClick={togglePause} className="p-1.5 bg-white/5 hover:bg-white/10 backdrop-blur-md rounded-lg border border-white/10 transition-all active:scale-95">
                            {isPaused ? <Play className="w-4 h-4 fill-white" /> : <Pause className="w-4 h-4 fill-white" />}
                        </button>
                    )}
                    <div className="px-3 py-1 bg-white/5 backdrop-blur-md rounded-lg border border-white/10 flex flex-col items-end">
                        <span className="text-[9px] text-blue-400 font-bold uppercase tracking-widest">High Score</span>
                        <span className="text-sm font-black font-mono">{highScore}</span>
                    </div>
                </div>
            </div>

            <div className="relative z-10 w-full max-w-md px-2 flex-1 flex flex-col justify-center h-full pb-4">
                <div className="relative bg-[#0a0a16] p-1 rounded-2xl border border-white/10 shadow-2xl overflow-hidden ring-1 ring-white/5 flex-1 w-full mx-auto max-h-[600px]">

                    <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/5 to-transparent pointer-events-none rounded-t-2xl"></div>

                    <div className="flex justify-center bg-black/50 rounded-xl overflow-hidden relative h-full w-full items-center">
                        <canvas
                            ref={canvasRef}
                            width={340}
                            height={600}
                            className="bg-[#0b0c17] w-full h-full object-contain shadow-inner"
                        />

                        <div className="absolute top-4 left-0 right-0 flex justify-center pointer-events-none">
                            <div className="flex items-center gap-2 bg-black/60 backdrop-blur-xl px-4 py-1.5 rounded-full border border-white/10 shadow-lg">
                                <div className={`w-1.5 h-1.5 rounded-full ${isPaused ? 'bg-yellow-500' : 'bg-green-500 animate-pulse'}`}></div>
                                <span className="font-mono font-black text-xl text-white tracking-widest leading-none mt-0.5">{score}</span>
                            </div>
                        </div>

                        {isPaused && (
                            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-30">
                                <div className="text-xl font-black text-white italic tracking-widest uppercase">Paused</div>
                            </div>
                        )}

                        <div className={`absolute top-4 right-4 transition-all duration-300 ${hasShield ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`}>
                            <div className="p-2 bg-blue-500/20 backdrop-blur-md rounded-full border border-blue-400/50 shadow-[0_0_20px_rgba(59,130,246,0.3)]">
                                <Shield className="w-4 h-4 text-blue-400" fill="currentColor" />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-4 flex justify-between items-center px-4 text-[9px] font-bold text-gray-500 uppercase tracking-widest opacity-50">
                    <span>Tap Left</span>
                    <div className="w-10 h-[1px] bg-gradient-to-r from-transparent via-gray-700 to-transparent"></div>
                    <span>Tap Right</span>
                </div>
            </div>

            {gameState === 'start' && (
                <div className="absolute inset-0 bg-[#050510]/80 backdrop-blur-xl z-40 flex flex-col items-center justify-center p-8 animate-in fade-in duration-300">
                    <div className="relative mb-12 group">
                        <div className="absolute inset-0 bg-blue-500 blur-[60px] opacity-20 group-hover:opacity-40 transition-opacity"></div>
                        <div className="w-24 h-24 bg-gradient-to-br from-blue-600 to-violet-600 rounded-3xl flex items-center justify-center shadow-2xl ring-4 ring-white/10 transform -rotate-6 group-hover:rotate-0 transition-transform duration-500">
                            <Zap className="w-12 h-12 text-white fill-white" />
                        </div>
                    </div>

                    <h1 className="text-5xl font-black text-white mb-2 italic tracking-tighter drop-shadow-lg text-center">
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">HYPER</span> DODGE
                    </h1>
                    <p className="text-gray-400 font-medium mb-12 tracking-wide">AVOID. SURVIVE. CONQUER.</p>

                    <button
                        onClick={startGame}
                        className="w-full max-w-xs bg-white text-black py-4 rounded-2xl font-black text-xl uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-[0_0_40px_rgba(255,255,255,0.3)]"
                    >
                        Start Mission
                    </button>

                    <button
                        onClick={() => setShowRules(true)}
                        className="mt-6 text-xs font-bold text-gray-500 hover:text-white uppercase tracking-widest transition-colors"
                    >
                        View Mission Briefing
                    </button>
                </div>
            )}

            {gameState === 'gameover' && (
                <div className="absolute inset-0 bg-[#0a0b1e]/95 backdrop-blur-xl z-50 flex flex-col items-center justify-center p-8 animate-in zoom-in-95 duration-300">
                    <div className="w-24 h-24 bg-blue-500/20 rounded-full flex items-center justify-center mb-6 ring-4 ring-blue-500/30 shadow-[0_0_50px_rgba(59,130,246,0.3)]">
                        <span className="text-4xl">🚀</span>
                    </div>

                    <h2 className="text-3xl font-black text-white italic tracking-widest mb-1 text-center bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">
                        MISSION REPORT
                    </h2>
                    <div className="text-blue-200/60 font-medium tracking-[0.3em] text-xs mb-10 uppercase">Simulation Ended</div>

                    <div className="text-center mb-12 relative">
                        <div className="absolute -inset-4 bg-blue-500/10 rounded-xl blur-xl"></div>
                        <div className="relative">
                            <div className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-1">Final Score</div>
                            <div className="text-7xl font-black text-white font-mono tracking-tighter drop-shadow-2xl">{score}</div>
                        </div>
                    </div>

                    <div className="w-full max-w-xs space-y-3">
                        <button onClick={startGame} className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:scale-105 transition-transform shadow-lg shadow-blue-500/25">
                            <RotateCcw className="w-5 h-5" /> Retry Mission
                        </button>
                        <button onClick={() => router.push('/game')} className="w-full py-4 bg-white/5 text-gray-300 border border-white/10 rounded-xl font-bold uppercase tracking-widest hover:bg-white/10 transition-colors">
                            Return to Base
                        </button>
                    </div>
                </div>
            )}

            {gameState === 'playing' && !isPaused && (
                <div className="absolute inset-x-0 bottom-0 top-auto flex z-30 h-32">
                    {/* Left Touch Zone */}
                    <div
                        className="flex-1 active:bg-gradient-to-r from-blue-500/10 to-transparent transition-all flex items-end justify-center pb-4 pl-12 pointer-events-auto"
                        onTouchStart={(e) => { e.preventDefault(); moveLeft(); }}
                        onClick={moveLeft}
                    >
                        <div className="p-4 bg-white/10 rounded-full backdrop-blur-md border border-white/10 shadow-lg active:scale-95 transition-transform group">
                            <ArrowLeft className="w-8 h-8 text-white/70 group-active:text-white" />
                        </div>
                    </div>

                    {/* Right Touch Zone */}
                    <div
                        className="flex-1 active:bg-gradient-to-l from-blue-500/10 to-transparent transition-all flex items-end justify-center pb-4 pr-12 pointer-events-auto"
                        onTouchStart={(e) => { e.preventDefault(); moveRight(); }}
                        onClick={moveRight}
                    >
                        <div className="p-4 bg-white/10 rounded-full backdrop-blur-md border border-white/10 shadow-lg active:scale-95 transition-transform group">
                            <ArrowRight className="w-8 h-8 text-white/70 group-active:text-white" />
                        </div>
                    </div>
                </div>
            )}

            <GameRulesModal isOpen={showRules} onClose={() => setShowRules(false)} />
        </div>
    );
};

export default ObstacleGame;
