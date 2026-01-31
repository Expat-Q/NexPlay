import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, ArrowRight, Play, RotateCcw, Trophy, Zap, AlertTriangle, Shield, Pause } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import GameRulesModal from '@/components/game/GameRulesModal';
import { useResponsiveSize } from '@/hooks/useResponsiveSize';
import { ViewportManager } from '@/utils/ViewportManager';
import { TouchManager } from '@/utils/TouchManager';
import { GamePageLayout } from '@/components/GamePageLayout';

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
    const responsive = useResponsiveSize();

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

    // Responsive canvas dimensions
    const [canvasDimensions, setCanvasDimensions] = useState({ width: 340, height: 600 });

    // Initialize viewport and responsive canvas
    useEffect(() => {
        ViewportManager.setViewportMeta(ViewportManager.getGameViewportConfig());

        const updateCanvasSize = () => {
            // Reserve space for header, but we want a immersive feel
            // GamePageLayout header is approx 60px.
            const availableHeight = responsive.height - 60;

            const gameDimensions = responsive.calculateCanvasDimensions(
                { width: responsive.width, height: availableHeight },
                340 / 600, // Aspect ratio target
                Math.min(responsive.width * 0.95, 400), // Max width
                0 // Margin handled by layout
            );

            setCanvasDimensions({
                width: Math.round(gameDimensions.width),
                height: Math.round(gameDimensions.height)
            });

            // Update player position to be relative to new canvas size
            playerRef.current.x = gameDimensions.width / 2 - 15;
            playerRef.current.y = gameDimensions.height - 100;
        };

        updateCanvasSize();
        ViewportManager.addOrientationChangeListener(updateCanvasSize);

        return () => {
            ViewportManager.removeOrientationChangeListener(updateCanvasSize);
            ViewportManager.cleanup();
        };
    }, [responsive.width, responsive.height]);

    // Setup touch controls
    useEffect(() => {
        const leftControl = document.querySelector('[data-obstacle-left]');
        const rightControl = document.querySelector('[data-obstacle-right]');

        if (leftControl && rightControl) {
            TouchManager.setupTouchTargets([leftControl as HTMLElement, rightControl as HTMLElement]);

            // Add gesture recognition for better touch response
            TouchManager.addGestureRecognition(leftControl as HTMLElement, {
                onTap: () => moveLeft(),
                onHold: () => {
                    // Continuous movement on hold
                    const interval = setInterval(moveLeft, 50);
                    setTimeout(() => clearInterval(interval), 200);
                }
            });

            TouchManager.addGestureRecognition(rightControl as HTMLElement, {
                onTap: () => moveRight(),
                onHold: () => {
                    // Continuous movement on hold
                    const interval = setInterval(moveRight, 50);
                    setTimeout(() => clearInterval(interval), 200);
                }
            });
        }

        return () => {
            TouchManager.clearTouchTargets();
        };
    }, [gameState]);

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
        TouchManager.provideFeedback('tap');
    };

    const moveRight = () => {
        if (gameState !== 'playing' || isPaused) return;
        const canvasWidth = canvasDimensions.width;
        playerRef.current.x = Math.min(canvasWidth - playerRef.current.width, playerRef.current.x + PLAYER_SPEED);
        TouchManager.provideFeedback('tap');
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

        // Upgraded Ship
        ctx.fillStyle = "#3b82f6"; // Blue Body
        ctx.strokeStyle = "#60a5fa"; // Light Blue Edge
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(0, -15); // Nose
        ctx.lineTo(12, 12); // Right Wing
        ctx.lineTo(0, 8);   // Engine
        ctx.lineTo(-12, 12); // Left Wing
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cockpit
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.moveTo(0, -5);
        ctx.lineTo(3, 5);
        ctx.lineTo(-3, 5);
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
                // Asteroid (Rock)
                ctx.beginPath();
                ctx.arc(0, 0, obs.width / 2, 0, Math.PI * 2);
                ctx.fillStyle = '#4b5563'; // Gray-600
                ctx.fill();

                // Craters (Detail)
                ctx.fillStyle = '#374151'; // Gray-700
                ctx.beginPath();
                ctx.arc(-obs.width / 4, -obs.height / 4, obs.width / 5, 0, Math.PI * 2);
                ctx.arc(obs.width / 3, obs.height / 5, obs.width / 6, 0, Math.PI * 2);
                ctx.fill();

                // Highlight
                ctx.strokeStyle = '#6b7280'; // Gray-500
                ctx.lineWidth = 2;
                ctx.stroke();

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

    const spacing = responsive.getResponsiveSpacing();
    const fontSizes = responsive.getResponsiveFontSizes();

    // Define Header for GamePageLayout
    const GameHeader = (
        <div className="w-full flex justify-between items-center">
            <div className="flex items-center gap-2">
                <button
                    onClick={() => router.back()}
                    className="w-10 h-10 bg-white/5 hover:bg-white/10 rounded-lg flex items-center justify-center text-white active:scale-95 transition-all"
                >
                    <ArrowLeft size={20} />
                </button>
                <div className="flex flex-col">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">Score</span>
                    <span className="text-xl font-black text-white font-mono leading-none">{score}</span>
                </div>
            </div>

            <div className="flex items-center gap-2">
                {gameState === 'playing' && (
                    <button
                        onClick={togglePause}
                        className="w-10 h-10 bg-white/5 hover:bg-white/10 rounded-lg flex items-center justify-center text-white active:scale-95 transition-all">
                        {isPaused ? <Play size={20} fill="currentColor" /> : <Pause size={20} fill="currentColor" />}
                    </button>
                )}
                <div className="flex flex-col items-end px-3 py-1 bg-white/5 rounded-lg border border-white/5">
                    <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">High Score</span>
                    <span className="text-sm font-black font-mono text-white leading-none">{highScore}</span>
                </div>
            </div>
        </div>
    );

    return (
        <GamePageLayout
            title="Hyper Dodge"
            header={GameHeader}
            className="bg-[#0a0b1e]"
        >
            <div className="w-full h-full flex flex-col items-center relative"
                onKeyDown={handleInput}
                tabIndex={0}
                style={{ outline: 'none' }} // Remove focus outline
            >
                {/* Background Effects */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-30">
                    <div className="absolute top-[-20%] left-[20%] w-[300px] h-[300px] bg-blue-600/20 rounded-full blur-[80px]"></div>
                    <div className="absolute bottom-[-10%] right-[-10%] w-[300px] h-[300px] bg-purple-600/20 rounded-full blur-[80px]"></div>
                </div>

                {/* Main Canvas Area */}
                <div className="relative z-10 w-full flex-1 flex flex-col justify-center items-center p-4">
                    <div className="relative bg-[#0a0a16] rounded-2xl border border-white/10 shadow-2xl overflow-hidden ring-1 ring-white/5 mx-auto"
                        style={{
                            width: canvasDimensions.width + 8,
                            height: canvasDimensions.height + 8,
                            padding: 4
                        }}>

                        <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/5 to-transparent pointer-events-none rounded-t-2xl"></div>

                        <div className="bg-black/50 rounded-xl overflow-hidden relative w-full h-full">
                            <canvas
                                ref={canvasRef}
                                width={canvasDimensions.width}
                                height={canvasDimensions.height}
                                className="bg-[#0b0c17] w-full h-full object-contain"
                            />

                            {isPaused && (
                                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-30">
                                    <div className="text-white italic tracking-widest uppercase font-black text-2xl">Paused</div>
                                </div>
                            )}

                            <div className={`absolute top-4 right-4 transition-all duration-300 ${hasShield ? 'opacity-100 scale-100' : 'opacity-0 scale-50'}`}>
                                <div className="bg-blue-500/20 backdrop-blur-md rounded-full border border-blue-400/50 shadow-[0_0_20px_rgba(59,130,246,0.3)] p-2">
                                    <Shield className="w-4 h-4 text-blue-400" fill="currentColor" />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Controls Hint */}
                    <div className="flex justify-between items-center text-gray-500 uppercase tracking-widest opacity-50 mt-4 w-full max-w-xs text-[10px] font-bold">
                        <span>Tap Left</span>
                        <div className="w-10 h-[1px] bg-gradient-to-r from-transparent via-gray-700 to-transparent"></div>
                        <span>Tap Right</span>
                    </div>
                </div>

                {/* Start Screen Overlay */}
                {gameState === 'start' && (
                    <div className="absolute inset-0 bg-[#050510]/80 backdrop-blur-xl z-40 flex flex-col items-center justify-center p-8 animate-in fade-in duration-300">
                        <div className="relative mb-8 group">
                            <div className="absolute inset-0 bg-blue-500 blur-[60px] opacity-20 group-hover:opacity-40 transition-opacity"></div>
                            <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-violet-600 rounded-2xl flex items-center justify-center shadow-2xl ring-4 ring-white/10 transform -rotate-6 group-hover:rotate-0 transition-transform duration-500">
                                <Zap className="w-10 h-10 text-white fill-white" />
                            </div>
                        </div>

                        <h1 className="text-4xl font-black text-white mb-2 italic tracking-tighter drop-shadow-lg text-center">
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">HYPER</span> DODGE
                        </h1>
                        <p className="text-gray-400 font-medium mb-8 tracking-wide text-sm">AVOID. SURVIVE. CONQUER.</p>

                        <button
                            onClick={startGame}
                            className="w-full max-w-xs bg-white text-black py-3 rounded-xl font-black text-lg uppercase tracking-widest hover:scale-105 active:scale-95 transition-all shadow-lg"
                        >
                            Start Mission
                        </button>

                        <button
                            onClick={() => setShowRules(true)}
                            className="mt-4 text-xs font-bold text-gray-500 hover:text-white uppercase tracking-widest transition-colors"
                        >
                            View Mission Briefing
                        </button>
                    </div>
                )}

                {/* Game Over Overlay */}
                {gameState === 'gameover' && (
                    <div className="absolute inset-0 bg-[#0a0b1e]/95 backdrop-blur-xl z-50 flex flex-col items-center justify-center p-8 animate-in zoom-in-95 duration-300">
                        <div className="w-20 h-20 bg-blue-500/20 rounded-full flex items-center justify-center mb-6 ring-4 ring-blue-500/30 shadow-[0_0_50px_rgba(59,130,246,0.3)]">
                            <span className="text-3xl">🚀</span>
                        </div>

                        <h2 className="text-2xl font-black text-white italic tracking-widest mb-1 text-center bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400">
                            MISSION REPORT
                        </h2>

                        <div className="text-center mb-8 relative mt-6">
                            <div className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-1">Final Score</div>
                            <div className="text-6xl font-black text-white font-mono tracking-tighter drop-shadow-2xl">{score}</div>
                        </div>

                        <div className="w-full max-w-xs space-y-3">
                            <button onClick={startGame} className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-xl font-black uppercase tracking-widest flex items-center justify-center gap-3 hover:scale-105 transition-transform shadow-lg">
                                <RotateCcw className="w-5 h-5" /> Retry Mission
                            </button>
                            <button onClick={() => router.push('/game')} className="w-full py-3 bg-white/5 text-gray-300 border border-white/10 rounded-xl font-bold uppercase tracking-widest hover:bg-white/10 transition-colors">
                                Return to Base
                            </button>
                        </div>
                    </div>
                )}

                {/* Touch Controls Layer (Invisible but active) */}
                {gameState === 'playing' && !isPaused && (
                    <div className="absolute inset-x-0 bottom-0 top-0 z-20 flex pointer-events-none">
                        {/* Only active in the bottom half to avoid blocking header interactions if any */}
                        <div className="absolute bottom-0 w-full h-[30%] flex pointer-events-auto">
                            <div
                                data-obstacle-left
                                className="flex-1 active:bg-white/5 transition-colors"
                                onTouchStart={(e) => { e.preventDefault(); moveLeft(); }}
                                onClick={moveLeft}
                            />
                            <div
                                data-obstacle-right
                                className="flex-1 active:bg-white/5 transition-colors"
                                onTouchStart={(e) => { e.preventDefault(); moveRight(); }}
                                onClick={moveRight}
                            />
                        </div>
                    </div>
                )}

                <GameRulesModal
                    isOpen={showRules}
                    onClose={() => setShowRules(false)}
                    rules={[
                        {
                            icon: <div className="w-8 h-8 rounded-full bg-yellow-500/20 flex items-center justify-center"><div className="w-3 h-3 rounded-full bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.5)]"></div></div>,
                            title: "Gold Orb",
                            description: "+50 Points",
                            color: "yellow"
                        },
                        {
                            icon: <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center"><Shield className="w-4 h-4 text-blue-500" /></div>,
                            title: "Shield",
                            description: "Protects 1 hit",
                            color: "blue"
                        },
                        {
                            icon: <div className="w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center"><div className="w-5 h-3 bg-red-500 rounded-sm"></div></div>,
                            title: "Avoid",
                            description: "Don't crash!",
                            color: "red"
                        }
                    ]}
                />
            </div>
        </GamePageLayout>
    );
};

export default ObstacleGame;
