import React, { useRef, useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Trophy, Volume2, VolumeX, RotateCcw, Circle } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { playSound } from '@/utils/sound';
import Matter from 'matter-js';

const SnookerGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const sceneRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<Matter.Engine | null>(null);
    const renderRef = useRef<Matter.Render | null>(null);

    // --- COMING SOON PLACEHOLDER (Disable for User Request) ---
    return (
        <div className="min-h-screen bg-[#0a0b1e] flex flex-col items-center justify-center p-6 text-white text-center">
            <div className="w-full max-w-md bg-[#13152A] rounded-3xl p-10 border border-white/10 shadow-2xl flex flex-col items-center">
                <div className="w-24 h-24 bg-gray-800 rounded-full flex items-center justify-center mb-6">
                    <span className="text-4xl">🎱</span>
                </div>
                <h1 className="text-3xl font-black mb-2 uppercase tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-blue-500">
                    Snooker
                </h1>
                <h2 className="text-xl font-bold text-gray-400 mb-6 uppercase tracking-wider">Coming Soon</h2>
                <p className="text-gray-500 mb-8">
                    We are putting the final touches on the physics engine. Stay polished!
                </p>
                <button
                    onClick={() => router.push('/game')}
                    className="px-8 py-3 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-colors font-bold uppercase tracking-widest text-sm"
                >
                    Back to Arcade
                </button>
            </div>
        </div>
    );


    // Game State
    const [score, setScore] = useState(0);
    const [break_, setBreak] = useState(0);
    const [gameOver, setGameOver] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [shotPower, setShotPower] = useState(0);
    const [isAiming, setIsAiming] = useState(true);
    const [spinX, setSpinX] = useState(0); // -1 to 1 (left to right)
    const [spinY, setSpinY] = useState(0); // -1 to 1 (backspin to topspin)
    const [targetBall, setTargetBall] = useState<'red' | 'color'>('red');
    const [redsRemaining, setRedsRemaining] = useState(15);

    // Refs
    const cueBallRef = useRef<Matter.Body | null>(null);
    const aimAngleRef = useRef(Math.PI / 2);
    const shotPowerRef = useRef(0);
    const spinXRef = useRef(0);
    const spinYRef = useRef(0);
    const isDraggingCueRef = useRef(false);
    const dragStartPosRef = useRef({ x: 0, y: 0 });
    const ballsMovingRef = useRef(false);
    const currentBreakRef = useRef(0);

    // Config
    const TABLE_WIDTH = 360;
    const TABLE_HEIGHT = 640;
    const BALL_RADIUS = 8;
    const POCKET_RADIUS = 18;

    const playFx = (type: string) => {
        if (!soundEnabled) return;
        const mapping: any = {
            'hit': 'move',
            'pocket': 'capture',
            'collision': 'move'
        };
        playSound(mapping[type] || 'move');
    };

    // Sync refs with state
    useEffect(() => {
        shotPowerRef.current = shotPower;
        spinXRef.current = spinX;
        spinYRef.current = spinY;
    }, [shotPower, spinX, spinY]);

    useEffect(() => {
        if (!sceneRef.current) return;

        const Engine = Matter.Engine;
        const Render = Matter.Render;
        const Runner = Matter.Runner;
        const Bodies = Matter.Bodies;
        const Composite = Matter.Composite;
        const Events = Matter.Events;
        const Body = Matter.Body;
        const Vector = Matter.Vector;

        // Create engine with realistic settings
        const engine = Engine.create();
        engine.gravity.y = 0;
        engine.positionIterations = 12;
        engine.velocityIterations = 12;
        engineRef.current = engine;

        const render = Render.create({
            element: sceneRef.current,
            engine: engine,
            options: {
                width: TABLE_WIDTH,
                height: TABLE_HEIGHT,
                wireframes: false,
                background: '#1b5e20'
            }
        });
        renderRef.current = render;

        // Realistic ball physics with reduced air resistance
        const ballPhys = {
            restitution: 0.95,
            friction: 0.001,
            frictionAir: 0.002, // Very low air resistance for fast cloth
            frictionStatic: 0.01,
            density: 0.05,
            slop: 0.05
        };

        // Wall/Cushion physics with proper bounce
        const cushionPhys = {
            isStatic: true,
            restitution: 0.85,
            friction: 0.05,
            render: { fillStyle: '#4a2c2a' }
        };

        // Create cushions (Rails)
        const cushionThickness = 25;
        const cushions = [
            Bodies.rectangle(TABLE_WIDTH / 2, cushionThickness / 2, TABLE_WIDTH - 60, cushionThickness, cushionPhys), // Top
            Bodies.rectangle(TABLE_WIDTH / 2, TABLE_HEIGHT - cushionThickness / 2, TABLE_WIDTH - 60, cushionThickness, cushionPhys), // Bottom
            Bodies.rectangle(cushionThickness / 2, TABLE_HEIGHT / 2, cushionThickness, TABLE_HEIGHT - 60, cushionPhys), // Left
            Bodies.rectangle(TABLE_WIDTH - cushionThickness / 2, TABLE_HEIGHT / 2, cushionThickness, TABLE_HEIGHT - 60, cushionPhys) // Right
        ];

        // Create pockets
        const pocketOpts = {
            isStatic: true,
            isSensor: true,
            render: { fillStyle: '#000' },
            label: 'pocket'
        };

        const pockets = [
            Bodies.circle(30, 30, POCKET_RADIUS, pocketOpts),
            Bodies.circle(TABLE_WIDTH - 30, 30, POCKET_RADIUS, pocketOpts),
            Bodies.circle(30, TABLE_HEIGHT / 2, POCKET_RADIUS - 3, pocketOpts),
            Bodies.circle(TABLE_WIDTH - 30, TABLE_HEIGHT / 2, POCKET_RADIUS - 3, pocketOpts),
            Bodies.circle(30, TABLE_HEIGHT - 30, POCKET_RADIUS, pocketOpts),
            Bodies.circle(TABLE_WIDTH - 30, TABLE_HEIGHT - 30, POCKET_RADIUS, pocketOpts)
        ];

        // Ball positions (proper snooker layout)
        const baulkY = TABLE_HEIGHT - 120;
        const blackSpot = { x: TABLE_WIDTH / 2, y: 60 };
        const pinkSpot = { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT * 0.3 };
        const blueSpot = { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT / 2 };

        const createBall = (x: number, y: number, color: string, label: string) =>
            Bodies.circle(x, y, BALL_RADIUS, {
                ...ballPhys,
                render: { fillStyle: color },
                label
            });

        const balls: Matter.Body[] = [];

        // Color balls
        balls.push(createBall(blackSpot.x, blackSpot.y, '#1a1a1a', 'ball_black'));
        balls.push(createBall(pinkSpot.x, pinkSpot.y, '#e91e63', 'ball_pink'));
        balls.push(createBall(blueSpot.x, blueSpot.y, '#2962ff', 'ball_blue'));
        balls.push(createBall(TABLE_WIDTH / 2 - 70, baulkY, '#43a047', 'ball_green'));
        balls.push(createBall(TABLE_WIDTH / 2, baulkY, '#795548', 'ball_brown'));
        balls.push(createBall(TABLE_WIDTH / 2 + 70, baulkY, '#fbc02d', 'ball_yellow'));

        // Triangle of reds
        const triangleStartY = pinkSpot.y + BALL_RADIUS * 3;
        let rY = triangleStartY;
        for (let row = 0; row < 5; row++) {
            const ballsInRow = row + 1;
            const rowWidth = (ballsInRow - 1) * BALL_RADIUS * 2;
            let rX = TABLE_WIDTH / 2 - rowWidth / 2;

            for (let i = 0; i < ballsInRow; i++) {
                balls.push(createBall(rX, rY, '#c62828', 'ball_red'));
                rX += BALL_RADIUS * 2;
            }
            rY += BALL_RADIUS * Math.sqrt(3);
        }

        // Cue ball
        const cueBall = createBall(TABLE_WIDTH / 2, baulkY + 50, '#f5f5f5', 'ball_cue');
        cueBallRef.current = cueBall;

        Composite.add(engine.world, [...cushions, ...pockets, cueBall, ...balls]);

        // Track ball movement
        let checkStopTimer: any = null;
        Events.on(engine, 'afterUpdate', () => {
            const allBalls = Composite.allBodies(engine.world).filter(b => b.label.includes('ball_'));
            const anyMoving = allBalls.some(b => Vector.magnitude(b.velocity) > 0.05);

            if (anyMoving) {
                ballsMovingRef.current = true;
                if (checkStopTimer) clearTimeout(checkStopTimer);
            } else if (ballsMovingRef.current) {
                // Balls just stopped
                if (!checkStopTimer) {
                    checkStopTimer = setTimeout(() => {
                        ballsMovingRef.current = false;
                        setIsAiming(true);
                        checkStopTimer = null;

                        // End of turn - update break
                        if (currentBreakRef.current > 0) {
                            setBreak(currentBreakRef.current);
                        }
                    }, 200);
                }
            }
        });

        // Collision detection
        Events.on(engine, 'collisionStart', (event) => {
            event.pairs.forEach(pair => {
                const { bodyA, bodyB } = pair;

                // Ball-to-ball collision sound
                if (bodyA.label.includes('ball_') && bodyB.label.includes('ball_')) {
                    playFx('collision');
                }

                // Pocket detection
                const pocket = bodyA.label === 'pocket' ? bodyA : (bodyB.label === 'pocket' ? bodyB : null);
                const ball = pocket === bodyA ? bodyB : bodyA;

                if (pocket && ball.label.includes('ball_')) {
                    const ballType = ball.label.split('_')[1];

                    // Cue ball potted - foul
                    if (ballType === 'cue') {
                        toast.error('Foul! Cue ball potted (-4 pts)');
                        setScore(s => Math.max(0, s - 4));
                        currentBreakRef.current = 0;

                        // Respawn cue ball
                        setTimeout(() => {
                            Body.setPosition(ball, { x: TABLE_WIDTH / 2, y: baulkY + 50 });
                            Body.setVelocity(ball, { x: 0, y: 0 });
                            Body.setAngularVelocity(ball, 0);
                        }, 100);
                        return;
                    }

                    // Valid pot
                    playFx('pocket');

                    if (ballType === 'red') {
                        if (targetBall === 'red') {
                            setScore(s => s + 1);
                            currentBreakRef.current += 1;
                            setRedsRemaining(r => r - 1);
                            setTargetBall('color');
                            toast.success('+1 point!');
                            Composite.remove(engine.world, ball);
                        } else {
                            toast.error('Foul! Wrong ball (-4 pts)');
                            setScore(s => Math.max(0, s - 4));
                            currentBreakRef.current = 0;
                        }
                    } else {
                        // Color ball
                        const points: any = {
                            yellow: 2, green: 3, brown: 4,
                            blue: 5, pink: 6, black: 7
                        };
                        const pts = points[ballType] || 0;

                        if (targetBall === 'color') {
                            setScore(s => s + pts);
                            currentBreakRef.current += pts;
                            setTargetBall('red');
                            toast.success(`+${pts} points!`);

                            // Respawn color ball
                            const spots: any = {
                                black: blackSpot,
                                pink: pinkSpot,
                                blue: blueSpot,
                                brown: { x: TABLE_WIDTH / 2, y: baulkY },
                                green: { x: TABLE_WIDTH / 2 - 70, y: baulkY },
                                yellow: { x: TABLE_WIDTH / 2 + 70, y: baulkY }
                            };

                            setTimeout(() => {
                                Body.setPosition(ball, spots[ballType]);
                                Body.setVelocity(ball, { x: 0, y: 0 });
                                Body.setAngularVelocity(ball, 0);
                            }, 100);
                        } else {
                            toast.error('Foul! Wrong ball (-4 pts)');
                            setScore(s => Math.max(0, s - 4));
                            currentBreakRef.current = 0;

                            // Still respawn
                            const spots: any = {
                                black: blackSpot,
                                pink: pinkSpot,
                                blue: blueSpot,
                                brown: { x: TABLE_WIDTH / 2, y: baulkY },
                                green: { x: TABLE_WIDTH / 2 - 70, y: baulkY },
                                yellow: { x: TABLE_WIDTH / 2 + 70, y: baulkY }
                            };

                            setTimeout(() => {
                                Body.setPosition(ball, spots[ballType]);
                                Body.setVelocity(ball, { x: 0, y: 0 });
                                Body.setAngularVelocity(ball, 0);
                            }, 100);
                        }
                    }
                }
            });
        });

        // Custom rendering
        Events.on(render, 'afterRender', () => {
            const ctx = render.context;
            if (!ctx || !cueBallRef.current) return;

            // Draw table markings
            ctx.strokeStyle = 'rgba(255,255,255,0.15)';
            ctx.lineWidth = 1;

            // Baulk line
            ctx.beginPath();
            ctx.moveTo(30, baulkY);
            ctx.lineTo(TABLE_WIDTH - 30, baulkY);
            ctx.stroke();

            // D semi-circle
            ctx.beginPath();
            ctx.arc(TABLE_WIDTH / 2, baulkY, 50, Math.PI, 0);
            ctx.stroke();

            // Spots
            const drawSpot = (x: number, y: number) => {
                ctx.beginPath();
                ctx.arc(x, y, 2, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255,255,255,0.3)';
                ctx.fill();
            };
            drawSpot(blackSpot.x, blackSpot.y);
            drawSpot(pinkSpot.x, pinkSpot.y);
            drawSpot(blueSpot.x, blueSpot.y);

            // Draw balls with 3D effect
            Composite.allBodies(engine.world).forEach(body => {
                if (body.label.includes('ball_')) {
                    const { x, y } = body.position;
                    const r = BALL_RADIUS;

                    // Shadow
                    ctx.beginPath();
                    ctx.arc(x + 1, y + 1, r, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(0,0,0,0.3)';
                    ctx.fill();

                    // Ball with gradient
                    const grad = ctx.createRadialGradient(
                        x - r / 3, y - r / 3, r / 5,
                        x, y, r
                    );
                    const color = body.render.fillStyle as string;
                    grad.addColorStop(0, '#fff');
                    grad.addColorStop(0.15, color);
                    grad.addColorStop(1, '#000');

                    ctx.beginPath();
                    ctx.arc(x, y, r, 0, Math.PI * 2);
                    ctx.fillStyle = grad;
                    ctx.fill();

                    // Outline
                    ctx.strokeStyle = 'rgba(0,0,0,0.2)';
                    ctx.lineWidth = 0.5;
                    ctx.stroke();
                }
            });

            // Draw aiming line when ready
            if (isAiming && !ballsMovingRef.current) {
                const ball = cueBallRef.current.position;
                const angle = aimAngleRef.current;
                const power = shotPowerRef.current;

                // Aim line
                ctx.beginPath();
                ctx.moveTo(ball.x, ball.y);
                const lineLength = 300 + power * 2;
                ctx.lineTo(
                    ball.x + Math.cos(angle) * lineLength,
                    ball.y + Math.sin(angle) * lineLength
                );
                ctx.strokeStyle = `rgba(255, 255, 255, ${0.2 + power / 200})`;
                ctx.lineWidth = 2;
                ctx.setLineDash([10, 5]);
                ctx.stroke();
                ctx.setLineDash([]);

                // Cue stick - pulled back based on power
                const basePullback = 30; // Minimum distance from ball
                const powerPullback = power * 2.5; // Additional pullback based on power
                const totalPullback = basePullback + powerPullback;

                const stickStart = {
                    x: ball.x - Math.cos(angle) * totalPullback,
                    y: ball.y - Math.sin(angle) * totalPullback
                };
                const stickEnd = {
                    x: stickStart.x - Math.cos(angle) * 180, // Shortened from 250 for better visibility
                    y: stickStart.y - Math.sin(angle) * 180
                };

                // Stick shaft (gradient for 3D effect)
                const gradient = ctx.createLinearGradient(stickStart.x, stickStart.y, stickEnd.x, stickEnd.y);
                gradient.addColorStop(0, '#a67c52');
                gradient.addColorStop(0.5, '#8d6e63');
                gradient.addColorStop(1, '#6d4c41');

                ctx.beginPath();
                ctx.moveTo(stickStart.x, stickStart.y);
                ctx.lineTo(stickEnd.x, stickEnd.y);
                ctx.lineWidth = 6;
                ctx.strokeStyle = gradient;
                ctx.lineCap = 'round';
                ctx.stroke();

                // Cue tip (white chalk)
                ctx.beginPath();
                ctx.arc(stickStart.x, stickStart.y, 4, 0, Math.PI * 2);
                ctx.fillStyle = '#e8f4f8';
                ctx.fill();
                ctx.strokeStyle = '#b0bec5';
                ctx.lineWidth = 1;
                ctx.stroke();

                // Power indicator glow on stick when charged
                if (power > 20) {
                    ctx.save();
                    ctx.shadowBlur = 15;
                    ctx.shadowColor = `rgba(255, 215, 0, ${power / 100})`;
                    ctx.beginPath();
                    ctx.arc(stickStart.x, stickStart.y, 6, 0, Math.PI * 2);
                    ctx.strokeStyle = `rgba(255, 215, 0, ${power / 150})`;
                    ctx.lineWidth = 2;
                    ctx.stroke();
                    ctx.restore();
                }

                // Draw drag instruction when not pulling
                if (power === 0 && isDraggingCueRef.current) {
                    ctx.save();
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
                    ctx.font = 'bold 12px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.fillText('← Pull back to charge', ball.x, ball.y - 40);
                    ctx.restore();
                }
            }
        });

        // Input handling - Pull cue stick to shoot
        const handleCanvasStart = (e: MouseEvent | TouchEvent) => {
            if (ballsMovingRef.current) return;

            const rect = render.canvas.getBoundingClientRect();
            const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
            const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

            const x = ((clientX - rect.left) / rect.width) * TABLE_WIDTH;
            const y = ((clientY - rect.top) / rect.height) * TABLE_HEIGHT;

            const ball = cueBallRef.current?.position;
            if (!ball) return;

            // Check if clicking near the cue ball (within reasonable distance)
            const dx = x - ball.x;
            const dy = y - ball.y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            if (distance < 150) { // Start dragging if close to ball
                isDraggingCueRef.current = true;
                dragStartPosRef.current = { x, y };

                // Set initial aim angle
                const angle = Math.atan2(dy, dx);
                aimAngleRef.current = angle;
            }
        };

        const handleCanvasMove = (e: MouseEvent | TouchEvent) => {
            if (!isDraggingCueRef.current || ballsMovingRef.current) return;

            const rect = render.canvas.getBoundingClientRect();
            const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
            const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

            const x = ((clientX - rect.left) / rect.width) * TABLE_WIDTH;
            const y = ((clientY - rect.top) / rect.height) * TABLE_HEIGHT;

            const ball = cueBallRef.current?.position;
            if (!ball) return;

            // Update aim direction based on drag
            const dx = x - ball.x;
            const dy = y - ball.y;
            aimAngleRef.current = Math.atan2(dy, dx);

            // Calculate pull-back distance for power
            const pullDx = x - dragStartPosRef.current.x;
            const pullDy = y - dragStartPosRef.current.y;
            const pullDistance = Math.sqrt(pullDx * pullDx + pullDy * pullDy);

            // Power is based on how far back you pull (opposite direction of aim)
            // Power is based on how far back you pull (opposite direction of aim)
            const pullAngle = Math.atan2(pullDy, pullDx);
            let angleDiff = Math.abs(pullAngle - aimAngleRef.current);
            // Normalize angle diff
            if (angleDiff > Math.PI) angleDiff = 2 * Math.PI - angleDiff;

            // Allow pulling anywhere "behind" the ball (within 90 degrees of opposite vector)
            // Opposite is aim + PI.
            // If dragging away from aim, good.
            let power = 0;
            if (angleDiff > Math.PI * 0.5) {
                // Increased sensitivity: / 1.5 (was / 2) for easier power
                power = Math.min(pullDistance / 1.5, 100);
            }

            setShotPower(Math.floor(power));
            shotPowerRef.current = Math.floor(power);
        };

        const handleCanvasEnd = () => {
            if (!isDraggingCueRef.current || !cueBallRef.current) return;
            isDraggingCueRef.current = false;

            const power = shotPowerRef.current;

            if (power > 5) {
                // Shoot!
                // Increased Force: 0.25 (was 0.15) for much faster shots
                const force = (power / 100) * 0.25;
                const angle = aimAngleRef.current;

                const direction = { x: Math.cos(angle), y: Math.sin(angle) };
                const forceVector = Vector.mult(direction, force);

                Body.applyForce(cueBallRef.current, cueBallRef.current.position, forceVector);

                // Apply spin effect
                if (Math.abs(spinYRef.current) > 0.1) {
                    Body.setAngularVelocity(cueBallRef.current, spinYRef.current * 0.5);
                }

                playFx('hit');
                setIsAiming(false);
                currentBreakRef.current = 0;
            }

            setShotPower(0);
            shotPowerRef.current = 0;
        };

        render.canvas.addEventListener('mousedown', handleCanvasStart);
        render.canvas.addEventListener('mousemove', handleCanvasMove);
        render.canvas.addEventListener('mouseup', handleCanvasEnd);
        // Removed mouseleave to prevent cancelling shot if dragging off canvas
        render.canvas.addEventListener('touchstart', handleCanvasStart);
        render.canvas.addEventListener('touchmove', handleCanvasMove);
        render.canvas.addEventListener('touchend', handleCanvasEnd);

        Render.run(render);
        const runner = Runner.create();
        Runner.run(runner, engine);

        return () => {
            Render.stop(render);
            Runner.stop(runner);
            if (render.canvas) render.canvas.remove();
            Composite.clear(engine.world, false);
            Engine.clear(engine);
        };
    }, []);

    // Power control handlers - REMOVED (now using stick on canvas)
    // Spin control handlers remain the same

    const handleReset = () => {
        if (engineRef.current) {
            Matter.Composite.clear(engineRef.current.world, false);
            Matter.Engine.clear(engineRef.current);
        }
        window.location.reload();
    };

    return (
        <div className="min-h-screen bg-gradient-to-b from-[#0d1b2a] to-[#1b263b] flex flex-col items-center justify-center p-4">
            <Head><title>Pro Snooker</title></Head>
            <Toaster position="top-center" />

            {/* Header */}
            <div className="w-full max-w-md mb-4 flex justify-between items-center text-white">
                <button
                    onClick={() => router.push('/game')}
                    className="p-3 bg-white/10 rounded-full hover:bg-white/20 transition-all"
                >
                    <ArrowLeft className="w-5 h-5" />
                </button>
                <div className="font-bold text-xl tracking-wider flex items-center gap-2">
                    <span className="text-green-400">●</span> PRO SNOOKER
                </div>
                <button
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className="p-3 bg-white/10 rounded-full hover:bg-white/20 transition-all"
                >
                    {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-red-400" />}
                </button>
            </div>

            {/* Score Panel */}
            <div className="w-full max-w-md bg-gradient-to-r from-emerald-900/40 to-green-900/40 backdrop-blur-sm border border-white/10 rounded-xl p-4 mb-4">
                <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                        <div className="text-xs text-gray-400 uppercase tracking-wider mb-1">Score</div>
                        <div className="text-2xl font-black text-white">{score}</div>
                    </div>
                    <div>
                        <div className="text-xs text-gray-400 uppercase tracking-wider mb-1">Break</div>
                        <div className="text-2xl font-black text-yellow-400">{break_}</div>
                    </div>
                    <div>
                        <div className="text-xs text-gray-400 uppercase tracking-wider mb-1">Target</div>
                        <div className={`text-sm font-bold uppercase px-2 py-1 rounded ${targetBall === 'red' ? 'bg-red-500 text-white' : 'bg-gradient-to-r from-yellow-500 to-purple-500 text-white'
                            }`}>
                            {targetBall === 'red' ? 'Red' : 'Color'}
                        </div>
                    </div>
                </div>
                <div className="mt-3 pt-3 border-t border-white/10">
                    <div className="flex justify-between items-center text-xs">
                        <span className="text-gray-400">Reds Remaining:</span>
                        <span className="text-white font-bold">{redsRemaining}</span>
                    </div>
                </div>
            </div>

            {/* Game Table */}
            <div className="relative">
                <div
                    ref={sceneRef}
                    className="rounded-xl overflow-hidden shadow-2xl border-8 border-[#4a2c2a] ring-4 ring-black/50"
                />

                {/* Overlay when balls moving */}
                {!isAiming && (
                    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                        <div className="bg-black/60 backdrop-blur-sm px-6 py-3 rounded-full">
                            <span className="text-white font-bold text-sm">Shot in play...</span>
                        </div>
                    </div>
                )}
            </div>

            {/* Controls */}
            <div className="w-full max-w-md mt-4 space-y-4">
                {/* Power Indicator (Read-only) */}
                <div className="bg-gradient-to-r from-green-900/30 to-emerald-900/30 backdrop-blur-sm border border-green-500/20 rounded-xl p-4 shadow-lg">
                    <div className="flex items-center justify-between mb-3">
                        <div>
                            <span className="text-xs text-green-400 uppercase tracking-wider font-bold">⚡ Shot Power</span>
                            <p className="text-[10px] text-gray-500 mt-0.5">Pull the cue stick back on the table</p>
                        </div>
                        <span className="text-2xl font-black text-white">{shotPower}%</span>
                    </div>
                    <div className="h-8 bg-gradient-to-t from-gray-900 to-gray-800 rounded-lg relative overflow-hidden border-2 border-white/10 shadow-inner">
                        <div
                            className="absolute bottom-0 left-0 right-0 bg-gradient-to-r from-green-600 via-yellow-500 to-red-500 transition-all duration-100"
                            style={{ width: `${shotPower}%` }}
                        />
                        <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-white/70 text-xs font-bold uppercase tracking-wider">
                                {shotPower === 0 ? 'Ready to shoot' : `${shotPower}% Charged`}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Spin Control */}
                <div className="bg-gradient-to-r from-purple-900/30 to-blue-900/30 backdrop-blur-sm border border-purple-500/20 rounded-xl p-4 shadow-lg">
                    <div className="mb-3">
                        <div className="text-xs text-purple-400 uppercase tracking-wider font-bold">🎯 Spin Control (Advanced)</div>
                        <p className="text-[10px] text-gray-500 mt-0.5">Add spin to curve or stop the cue ball</p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <div className="text-[11px] text-gray-400 mb-2 font-semibold">← Side Spin →</div>
                            <input
                                type="range"
                                min="-100"
                                max="100"
                                value={spinX * 100}
                                onChange={(e) => setSpinX(Number(e.target.value) / 100)}
                                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                                disabled={!isAiming}
                            />
                            <div className="flex justify-between text-[9px] text-gray-600 mt-1">
                                <span>◀ Left</span>
                                <span>Right ▶</span>
                            </div>
                        </div>
                        <div>
                            <div className="text-[11px] text-gray-400 mb-2 font-semibold">↑ Top/Back ↓</div>
                            <input
                                type="range"
                                min="-100"
                                max="100"
                                value={spinY * 100}
                                onChange={(e) => setSpinY(Number(e.target.value) / 100)}
                                className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                                disabled={!isAiming}
                            />
                            <div className="flex justify-between text-[9px] text-gray-600 mt-1">
                                <span>Backspin</span>
                                <span>Topspin</span>
                            </div>
                        </div>
                    </div>

                    {/* Spin visualizer */}
                    <div className="mt-4 flex items-center justify-center">
                        <div className="text-center">
                            <div className="text-[10px] text-gray-500 mb-2">Cue Ball Contact Point</div>
                            <div className="relative w-24 h-24 bg-gradient-to-br from-white/20 to-white/5 rounded-full border-2 border-white/30 flex items-center justify-center shadow-lg">
                                <Circle className="w-16 h-16 text-white/20" strokeWidth={1} />
                                {/* Center dot */}
                                <div className="absolute w-1 h-1 bg-white/40 rounded-full" />
                                {/* Contact point */}
                                <div
                                    className="absolute w-3 h-3 bg-red-500 rounded-full shadow-lg transition-all duration-200 ring-2 ring-red-300/50"
                                    style={{
                                        transform: `translate(${spinX * 28}px, ${spinY * 28}px)`
                                    }}
                                />
                            </div>
                            <div className="text-[9px] text-gray-600 mt-2">
                                {spinX === 0 && spinY === 0 ? 'Center hit' : 'Spin applied'}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-3">
                    <button
                        onClick={handleReset}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all"
                    >
                        <RotateCcw className="w-4 h-4 text-gray-400" />
                        <span className="text-sm font-bold text-gray-300">Reset</span>
                    </button>
                    <button
                        onClick={() => {
                            setSpinX(0);
                            setSpinY(0);
                            setShotPower(0);
                        }}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all"
                    >
                        <Circle className="w-4 h-4 text-gray-400" />
                        <span className="text-sm font-bold text-gray-300">Clear Spin</span>
                    </button>
                </div>
            </div>

            {/* Instructions */}
            <div className="w-full max-w-md mt-4 bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/20 rounded-xl p-4">
                <div className="text-xs font-bold text-blue-300 mb-2 uppercase tracking-wider">📖 How to Play</div>
                <div className="text-xs text-blue-200/80 space-y-2">
                    <p><strong className="text-white">1. Aim:</strong> Tap and drag on the table to aim your shot</p>
                    <p><strong className="text-white">2. Power:</strong> Pull the cue stick BACKWARDS (away from target) to charge power</p>
                    <p><strong className="text-white">3. Shoot:</strong> Release to strike! The further you pull, the harder the shot</p>
                    <p><strong className="text-white">4. Spin (Optional):</strong> Use sliders below for advanced spin control</p>
                    <p><strong className="text-white">5. Score:</strong> Pot Reds (1pt) then Colors (2-7pts), repeat!</p>
                </div>
            </div>

            {/* Game Over Modal */}
            {gameOver && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-6">
                    <Trophy className="w-24 h-24 text-yellow-400 mb-6 animate-bounce" />
                    <h2 className="text-4xl font-black text-white mb-4">Frame Complete!</h2>
                    <div className="bg-white/10 rounded-xl p-6 mb-6 text-center">
                        <div className="text-sm text-gray-400 mb-2">Final Score</div>
                        <div className="text-6xl font-black text-yellow-400">{score}</div>
                        <div className="text-sm text-gray-400 mt-2">Highest Break: {break_}</div>
                    </div>
                    <div className="flex gap-4">
                        <button
                            onClick={handleReset}
                            className="px-8 py-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white font-bold rounded-xl hover:scale-105 transition-transform"
                        >
                            Play Again
                        </button>
                        <button
                            onClick={() => router.push('/game')}
                            className="px-8 py-4 bg-white/10 border border-white/20 text-white font-bold rounded-xl hover:bg-white/20 transition-all"
                        >
                            Exit
                        </button>
                    </div>
                </div>
            )}

            <style jsx global>{`
                input[type="range"]::-webkit-slider-thumb {
                    appearance: none;
                    width: 16px;
                    height: 16px;
                    border-radius: 50%;
                    background: linear-gradient(to right, #10b981, #34d399);
                    cursor: pointer;
                    box-shadow: 0 0 8px rgba(16, 185, 129, 0.5);
                }
                input[type="range"]::-moz-range-thumb {
                    width: 16px;
                    height: 16px;
                    border-radius: 50%;
                    background: linear-gradient(to right, #10b981, #34d399);
                    cursor: pointer;
                    border: none;
                    box-shadow: 0 0 8px rgba(16, 185, 129, 0.5);
                }
                input[type="range"]:disabled::-webkit-slider-thumb {
                    background: #4b5563;
                    box-shadow: none;
                }
                input[type="range"]:disabled::-moz-range-thumb {
                    background: #4b5563;
                    box-shadow: none;
                }
            `}</style>
        </div>
    );
};

export default SnookerGame;