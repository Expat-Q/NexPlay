import React, { useRef, useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';

// Simple Top-Down 8-Ball Snooker (GamePigeon Style)
const SnookerGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [score, setScore] = useState(0);
    const [shots, setShots] = useState(0);
    const [gameState, setGameState] = useState<'aim' | 'power' | 'moving' | 'end'>('aim');
    const [power, setPower] = useState(0);

    // Game Physics State (Simplified)
    const balls = useRef<any[]>([]);
    const cueBallIndex = useRef(0);
    const cueAngle = useRef(0);

    // Init
    useEffect(() => {
        initTable();
        const interval = setInterval(gameLoop, 16);
        return () => clearInterval(interval);
    }, []);

    const initTable = () => {
        // Table 400x700
        // Cue Ball
        balls.current = [{ x: 200, y: 550, color: 'white', vx: 0, vy: 0, r: 10 }]; // 0 is Cue

        // Rack of 6 balls (Triangle)
        let startY = 200;
        let startX = 200;
        const colors = ['red', 'yellow', 'red', 'black', 'yellow', 'red'];
        let idx = 0;
        // Row 1
        balls.current.push({ x: startX, y: startY, color: colors[idx++] || 'red', vx: 0, vy: 0, r: 10 });
        // Row 2
        balls.current.push({ x: startX - 11, y: startY - 20, color: colors[idx++] || 'yellow', vx: 0, vy: 0, r: 10 });
        balls.current.push({ x: startX + 11, y: startY - 20, color: colors[idx++] || 'red', vx: 0, vy: 0, r: 10 });
    };

    const gameLoop = () => {
        if (!canvasRef.current) return;
        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;

        // Clear
        ctx.fillStyle = '#2d8a3a'; // Felt Green
        ctx.fillRect(0, 0, 400, 700);

        // Pockets
        ctx.fillStyle = '#111';
        [[0, 0], [400, 0], [0, 350], [400, 350], [0, 700], [400, 700]].forEach(([x, y]) => {
            ctx.beginPath(); css: ctx.arc(x, y, 25, 0, Math.PI * 2); ctx.fill();
        });

        // Update Physics
        let isMoving = false;
        balls.current.forEach(b => {
            if (!b.active && b.color !== 'white') return; // Skip potted balls

            b.x += b.vx;
            b.y += b.vy;
            b.vx *= 0.98; // Friction
            b.vy *= 0.98;

            if (Math.abs(b.vx) > 0.1 || Math.abs(b.vy) > 0.1) isMoving = true;

            // Walls
            if (b.x < 10 || b.x > 390) b.vx *= -1;
            if (b.y < 10 || b.y > 690) b.vy *= -1;

            // Pockets (Simple)
            if ((b.x < 25 && b.y < 25) || (b.x > 375 && b.y < 25) || (b.x < 25 && b.y > 675)) {
                // Potted
                if (b.color === 'white') {
                    // Scratch - Respawn
                    b.x = 200; b.y = 500; b.vx = 0; b.vy = 0;
                } else {
                    b.active = false;
                    b.x = -100; // Remove from play
                    setScore(s => s + 100);
                }
            }
        });

        // Collisions (Naive O(N^2))
        for (let i = 0; i < balls.current.length; i++) {
            for (let j = i + 1; j < balls.current.length; j++) {
                const b1 = balls.current[i];
                const b2 = balls.current[j];
                const dx = b2.x - b1.x;
                const dy = b2.y - b1.y;
                const dist = Math.sqrt(dx * dx + dy * dy);

                if (dist < 20) {
                    // Collision Response (Elastic-ish)
                    const angle = Math.atan2(dy, dx);
                    const speed1 = Math.sqrt(b1.vx * b1.vx + b1.vy * b1.vy);
                    const speed2 = Math.sqrt(b2.vx * b2.vx + b2.vy * b2.vy);

                    b1.vx = -Math.cos(angle) * speed2 * 0.8;
                    b1.vy = -Math.sin(angle) * speed2 * 0.8;
                    b2.vx = Math.cos(angle) * speed1 * 0.8;
                    b2.vy = Math.sin(angle) * speed1 * 0.8;

                    // Separate slightly to prevent stick
                    b2.x += Math.cos(angle);
                    b2.y += Math.sin(angle);
                }
            }
        }

        // State Management
        if (!isMoving && gameState === 'moving') {
            setGameState('aim');
        }

        // Draw Balls
        balls.current.forEach(b => {
            if (b.x < 0) return;
            ctx.beginPath();
            ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
            ctx.fillStyle = b.color;
            ctx.fill();
            ctx.strokeStyle = '#0004';
            ctx.stroke();
            // Shine
            ctx.beginPath();
            ctx.arc(b.x - 3, b.y - 3, 3, 0, Math.PI * 2);
            ctx.fillStyle = '#fff6';
            ctx.fill();
        });

        // Draw Aim Line
        if (gameState === 'aim' || gameState === 'power') {
            const cue = balls.current[0];
            const endX = cue.x + Math.sin(cueAngle.current) * 300;
            const endY = cue.y - Math.cos(cueAngle.current) * 300;

            ctx.beginPath();
            ctx.moveTo(cue.x, cue.y);
            ctx.lineTo(endX, endY);
            ctx.strokeStyle = '#fff8';
            ctx.setLineDash([5, 5]);
            ctx.stroke();
            ctx.setLineDash([]);
        }
    };

    const handleInteract = (e: any) => {
        if (gameState === 'moving') return;

        // If clicking/tapping, set power or shoot
        if (gameState === 'aim') {
            setGameState('power');
            setPower(0);
            const interval = setInterval(() => {
                setPower(p => {
                    if (p >= 100) return 0;
                    return p + 5;
                });
            }, 50);
            // Store interval ID in a ref ideally, but for now relies on mouseUp to clear? 
            // Actually better strictly controlled for this demo
            (window as any).powerInterval = interval;
        } else if (gameState === 'power') {
            clearInterval((window as any).powerInterval);
            setGameState('moving');
            setShots(s => s + 1);
            shoot(power);
        }
    };

    const handleMouseMove = (e: any) => {
        if (gameState !== 'aim' || !canvasRef.current) return;
        const rect = canvasRef.current.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        const cue = balls.current[0];
        const dx = mouseX - cue.x;
        const dy = mouseY - cue.y;
        cueAngle.current = Math.atan2(dx, -dy); // Adjusted for vertical
    };

    const shoot = (pwr: number) => {
        const force = 10 + (pwr / 5);
        balls.current[0].vx = Math.sin(cueAngle.current) * force;
        balls.current[0].vy = -Math.cos(cueAngle.current) * force;
    };

    const endGame = async () => {
        if (address && router.query.battleId) {
            await submitGameScore({
                player_wallet: address,
                score: score * 10, // Multiplier
                sport: "snooker",
                game_type: "snooker",
                battleId: router.query.battleId as string
            });
            toast.success("Game Over! Score Submitted.");
            router.push(`/battle/${router.query.battleId}`);
        }
    };

    return (
        <div className="min-h-screen bg-black flex flex-col items-center justify-center">
            <Head><title>8-Ball Snooker</title></Head>
            <Toaster />

            <div className="w-full max-w-md flex justify-between p-4 text-white">
                <button onClick={() => router.back()}><ArrowLeft /></button>
                <div className="font-bold">Score: {score}</div>
                <button onClick={endGame} className="text-red-500 font-bold">End Game</button>
            </div>

            <canvas
                ref={canvasRef}
                width={400}
                height={700}
                className="bg-[#2d8a3a] rounded-xl shadow-lg cursor-crosshair touch-none max-h-[80vh]"
                onMouseMove={handleMouseMove}
                onClick={handleInteract}
            />

            {gameState === 'power' && (
                <div className="absolute bottom-10 w-64 h-8 bg-gray-800 rounded-full overflow-hidden border-2 border-white">
                    <div className="h-full bg-gradient-to-r from-green-500 to-red-600 transition-all" style={{ width: `${power}%` }}></div>
                </div>
            )}

            <div className="mt-4 text-gray-500 text-xs">
                {gameState === 'aim' ? "TAP TO AIM & POWER" : gameState === 'power' ? "TAP TO SHOOT" : "WAITING..."}
            </div>
        </div>
    );
};

export default SnookerGame;
