import React, { useRef, useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Trophy, Target } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import Matter from 'matter-js';

// Realistic Physics with Matter.js
const SnookerGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const sceneRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<Matter.Engine | null>(null);
    const renderRef = useRef<Matter.Render | null>(null);
    const [score, setScore] = useState(0);
    const [gameOver, setGameOver] = useState(false);
    const [power, setPower] = useState(0);
    const [isAiming, setIsAiming] = useState(false);

    // Game Config
    const TABLE_WIDTH = 360; // Mobile friendly width
    const TABLE_HEIGHT = 640;
    const BALL_RADIUS = 10;
    const POCKET_RADIUS = 18;

    useEffect(() => {
        if (!sceneRef.current) return;

        // 1. Setup Matter.js Engine
        const Engine = Matter.Engine,
            Render = Matter.Render,
            Runner = Matter.Runner,
            Bodies = Matter.Bodies,
            Composite = Matter.Composite,
            Events = Matter.Events,
            Vector = Matter.Vector;

        const engine = Engine.create();
        engine.gravity.y = 0; // Top-down view, no gravity
        engineRef.current = engine;

        const render = Render.create({
            element: sceneRef.current,
            engine: engine,
            options: {
                width: TABLE_WIDTH,
                height: TABLE_HEIGHT,
                wireframes: false,
                background: '#2e7d32', // Green Felt
                showAngleIndicator: false
            }
        });
        renderRef.current = render;

        // 2. Create Table Boundaries (Cushions)
        const wallOptions = { isStatic: true, render: { fillStyle: '#3f2e18' }, restitution: 0.8 };
        const walls = [
            Bodies.rectangle(TABLE_WIDTH / 2, 0, TABLE_WIDTH, 40, wallOptions), // Top
            Bodies.rectangle(TABLE_WIDTH / 2, TABLE_HEIGHT, TABLE_WIDTH, 40, wallOptions), // Bottom
            Bodies.rectangle(0, TABLE_HEIGHT / 2, 40, TABLE_HEIGHT, wallOptions), // Left
            Bodies.rectangle(TABLE_WIDTH, TABLE_HEIGHT / 2, 40, TABLE_HEIGHT, wallOptions) // Right
        ];

        // Pockets (Sensors)
        const pocketOptions = { isStatic: true, isSensor: true, render: { fillStyle: '#000' }, label: 'pocket' };
        // Adjust positions to be inside cushion corners
        const pockets = [
            Bodies.circle(25, 25, POCKET_RADIUS, pocketOptions), // Top Left
            Bodies.circle(TABLE_WIDTH - 25, 25, POCKET_RADIUS, pocketOptions), // Top Right
            Bodies.circle(25, TABLE_HEIGHT / 2, POCKET_RADIUS, pocketOptions), // Mid Left
            Bodies.circle(TABLE_WIDTH - 25, TABLE_HEIGHT / 2, POCKET_RADIUS, pocketOptions), // Mid Right
            Bodies.circle(25, TABLE_HEIGHT - 25, POCKET_RADIUS, pocketOptions), // Bot Left
            Bodies.circle(TABLE_WIDTH - 25, TABLE_HEIGHT - 25, POCKET_RADIUS, pocketOptions), // Bot Right
        ];

        // 3. Create Balls
        const ballOptions = { restitution: 0.9, friction: 0.005, frictionAir: 0.02, density: 0.05 };

        // Cue Ball
        const cueBall = Bodies.circle(TABLE_WIDTH / 2, TABLE_HEIGHT - 100, BALL_RADIUS, {
            ...ballOptions,
            render: { fillStyle: '#fff' },
            label: 'cueball'
        });

        // Rack of Reds (Triangle)
        const redBalls: Matter.Body[] = [];
        let startY = 200;
        const startX = TABLE_WIDTH / 2;
        for (let i = 0; i < 5; i++) {
            for (let j = 0; j <= i; j++) {
                const x = startX - (i * (BALL_RADIUS + 1)) + (j * (BALL_RADIUS * 2 + 2));
                const y = startY - (i * (BALL_RADIUS * 2 - 2)); // Tight pack
                const isBlack = (i === 2 && j === 1); // 8-ball pos
                redBalls.push(Bodies.circle(x, y, BALL_RADIUS, {
                    ...ballOptions,
                    render: { fillStyle: isBlack ? '#000' : '#d32f2f' },
                    label: isBlack ? 'blackball' : 'redball'
                }));
            }
        }

        Composite.add(engine.world, [...walls, ...pockets, cueBall, ...redBalls]);

        // 4. Collision Logic (Scoring)
        Events.on(engine, 'collisionStart', (event) => {
            const pairs = event.pairs;
            pairs.forEach((pair) => {
                const bodyA = pair.bodyA;
                const bodyB = pair.bodyB;

                if (bodyA.label === 'pocket' || bodyB.label === 'pocket') {
                    const ball = bodyA.label === 'pocket' ? bodyB : bodyA;

                    if (ball.label === 'cueball') {
                        // Scratch! Reset.
                        Body.setPosition(ball, { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT - 100 });
                        Body.setVelocity(ball, { x: 0, y: 0 });
                        toast.error("Scratch!");
                    } else if (ball.label === 'redball' || ball.label === 'blackball') {
                        // Potted!
                        Composite.remove(engine.world, ball);
                        setScore(s => s + (ball.label === 'blackball' ? 700 : 100));
                        toast.success(ball.label === 'blackball' ? "Black Ball! +700" : "Potted! +100");

                        // Check win
                        const remaining = Composite.allBodies(engine.world).filter(b => b.label === 'redball' || b.label === 'blackball');
                        if (remaining.length === 0) {
                            handleGameOver();
                        }
                    }
                }
            });
        });

        const Body = Matter.Body;

        // Mouse Control (Custom for "Pull to Shoot")
        let startPoint: Matter.Vector | null = null;

        const handleMouseDown = (e: MouseEvent | TouchEvent) => {
            // Check if cue ball is moving
            if (Matter.Vector.magnitude(cueBall.velocity) > 0.5) return;

            const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
            const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;

            // Allow drag anywhere to aim relative to ball? Or drag ON ball?
            // "GamePigeon" style: Drag ANYWHERE on screen to pull back.
            setIsAiming(true);
            startPoint = { x: clientX, y: clientY };
        };

        const handleMouseMove = (e: MouseEvent | TouchEvent) => {
            if (!startPoint) return;
            const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
            const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;

            const dist = Math.sqrt(Math.pow(clientX - startPoint.x, 2) + Math.pow(clientY - startPoint.y, 2));
            setPower(Math.min(dist, 200)); // Cap power visually
        };

        const handleMouseUp = (e: MouseEvent | TouchEvent) => {
            if (!startPoint) return;
            const clientX = 'changedTouches' in e ? e.changedTouches[0].clientX : (e as MouseEvent).clientX;
            const clientY = 'changedTouches' in e ? e.changedTouches[0].clientY : (e as MouseEvent).clientY;

            // Calculate Force Vector (Reverse of drag)
            // Drag DOWN to shoot UP.
            const dx = startPoint.x - clientX;
            const dy = startPoint.y - clientY;

            const mag = Math.sqrt(dx * dx + dy * dy);
            if (mag > 10) {
                const forceMag = Math.min(mag * 0.0008, 0.05); // Tune force
                const forceVector = Vector.normalise({ x: dx, y: dy });
                Body.applyForce(cueBall, cueBall.position, Vector.mult(forceVector, forceMag));
            }

            setIsAiming(false);
            setPower(0);
            startPoint = null;
        };

        // Attach listeners to Scene
        sceneRef.current.addEventListener('mousedown', handleMouseDown);
        sceneRef.current.addEventListener('mousemove', handleMouseMove);
        sceneRef.current.addEventListener('mouseup', handleMouseUp);
        sceneRef.current.addEventListener('touchstart', handleMouseDown);
        sceneRef.current.addEventListener('touchmove', handleMouseMove);
        sceneRef.current.addEventListener('touchend', handleMouseUp);

        Render.run(render);
        const runner = Runner.create();
        Runner.run(runner, engine);

        return () => {
            Render.stop(render);
            Runner.stop(runner);
            Composite.clear(engine.world, false);
            Engine.clear(engine);
            if (render.canvas) render.canvas.remove();
            render.canvas = null!;
            render.context = null!;
            render.textures = {};
        };
    }, []);

    const handleGameOver = async () => {
        setGameOver(true);
        if (address && router.query.battleId) {
            await submitGameScore({
                player_wallet: address,
                score: score + 500, // Bonus for clearing
                sport: "snooker",
                game_type: "snooker",
                battleId: router.query.battleId as string
            });
        }
    }

    return (
        <div className="min-h-screen bg-[#1a1c2e] flex flex-col items-center justify-center overscroll-none touch-none">
            <Head><title>Pro Snooker</title></Head>
            <Toaster />

            <div className="absolute top-4 left-4 z-10 w-full pr-8 flex justify-between items-center text-white pointer-events-none">
                <button onClick={() => router.back()} className="p-2 bg-white/10 rounded-full pointer-events-auto">
                    <ArrowLeft />
                </button>
                <div className="font-bold text-xl drop-shadow-md">Score: <span className="text-yellow-400">{score}</span></div>
            </div>

            {/* Game Container */}
            <div className="relative shadow-2xl border-8 border-[#5d4037] rounded-lg bg-[#2e7d32] overflow-hidden">
                <div ref={sceneRef} className="cursor-crosshair w-[360px] h-[640px]"></div>

                {/* Visual Power Overlay */}
                {isAiming && (
                    <div className="absolute bottom-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">
                        <div className="w-1 h-20 bg-black/50 rounded-full overflow-hidden relative">
                            <div
                                style={{ height: `${(power / 200) * 100}%` }}
                                className="absolute bottom-0 w-full bg-gradient-to-t from-yellow-500 to-red-600 transition-all duration-75"
                            ></div>
                        </div>
                        <Target className="text-white animate-pulse" />
                    </div>
                )}
            </div>

            {/* Game Over Modal */}
            {gameOver && (
                <div className="absolute inset-0 bg-black/80 z-50 flex items-center justify-center p-6 animate-fadeIn">
                    <div className="bg-[#1a1c2e] p-8 rounded-3xl text-center border border-white/10 shadow-2xl">
                        <Trophy className="w-20 h-20 text-yellow-500 mx-auto mb-6" />
                        <h2 className="text-3xl font-black text-white mb-2">Table Cleared!</h2>
                        <div className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-500 mb-8">
                            {score} pts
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

            <div className="mt-4 text-gray-500 text-xs text-center px-6">
                Drag anywhere to aim & shoot. Clear all reds.<br />
                Avoid scratching the white ball!
            </div>
        </div>
    );
};

export default SnookerGame;
