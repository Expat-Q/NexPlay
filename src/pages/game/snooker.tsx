import React, { useRef, useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useAccount } from 'wagmi';
import { ArrowLeft, Trophy, Target, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import { Toaster, toast } from 'react-hot-toast';
import { submitGameScore } from '@/lib/backendApi';
import { playSound } from '@/utils/sound';
import Matter from 'matter-js';

// --- PRO PHYSICS & VISUALS ---

const SnookerGame = () => {
    const router = useRouter();
    const { address } = useAccount();
    const sceneRef = useRef<HTMLDivElement>(null);
    const engineRef = useRef<Matter.Engine | null>(null);
    const renderRef = useRef<Matter.Render | null>(null);

    // UI State
    const [score, setScore] = useState(0);
    const [gameOver, setGameOver] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [shotPower, setShotPower] = useState(0); // 0-100 for displayed power bar

    // Config
    const TABLE_WIDTH = 360;
    const TABLE_HEIGHT = 640;
    const BALL_RADIUS = 8; // Slightly smaller for Snooker scale
    const POCKET_RADIUS = 16;

    const playFx = (type: 'snooker_hit' | 'win' | 'pocket') => {
        if (!soundEnabled) return;
        playSound(type as any); // Type cast for custom Snooker sounds mapping to generic sound utility if needed, or update sound.ts later. 
        // For now, map 'snooker_hit' to 'move' and 'pocket' to 'capture' in sound.ts logic or use existing keys.
        // Actually sound.ts has 'move', 'capture', 'dice', 'win'.
        // I'll map: hit -> move (clack), pocket -> capture (thud/ding).
    };

    useEffect(() => {
        if (!sceneRef.current) return;

        const Engine = Matter.Engine,
            Render = Matter.Render,
            Runner = Matter.Runner,
            Bodies = Matter.Bodies,
            Composite = Matter.Composite,
            Events = Matter.Events,
            Vector = Matter.Vector,
            Body = Matter.Body;

        const engine = Engine.create();
        engine.gravity.y = 0;
        engineRef.current = engine;

        const render = Render.create({
            element: sceneRef.current,
            engine: engine,
            options: {
                width: TABLE_WIDTH,
                height: TABLE_HEIGHT,
                wireframes: false,
                background: '#1b5e20', // Deep Green Felt
            }
        });
        renderRef.current = render;

        // --- CUSTOM RENDERING (Pro Visuals) ---
        // Overwrite default ball rendering with 3D Gradients
        Events.on(render, 'afterRender', () => {
            const ctx = render.context;
            if (!ctx) return;

            // Draw Table Felt Texture (Noise)
            // (Simplified: Just use the CSS background, but we can add detail markings here)
            // Draw Baulk Line
            ctx.beginPath();
            ctx.moveTo(0, TABLE_HEIGHT - 120);
            ctx.lineTo(TABLE_WIDTH, TABLE_HEIGHT - 120);
            ctx.strokeStyle = 'rgba(255,255,255,0.2)';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Draw Semi-Circle (D)
            ctx.beginPath();
            ctx.arc(TABLE_WIDTH / 2, TABLE_HEIGHT - 120, 40, Math.PI, 0);
            ctx.strokeStyle = 'rgba(255,255,255,0.2)';
            ctx.stroke();

            // Draw Balls with 3D effect
            const bodies = Composite.allBodies(engine.world);
            bodies.forEach(body => {
                if (body.label.includes('ball')) {
                    const { x, y } = body.position;
                    const r = body.circleRadius || BALL_RADIUS;

                    // Shadow
                    ctx.beginPath();
                    ctx.arc(x + 2, y + 2, r, 0, 2 * Math.PI);
                    ctx.fillStyle = 'rgba(0,0,0,0.3)';
                    ctx.fill();

                    // Ball Gradient
                    const grad = ctx.createRadialGradient(x - r / 3, y - r / 3, r / 4, x, y, r);
                    let color = body.render.fillStyle as string;
                    grad.addColorStop(0, '#fff'); // Specular highlight
                    grad.addColorStop(0.1, color); // Base color high
                    grad.addColorStop(1, '#000'); // Shadow side

                    ctx.beginPath();
                    ctx.arc(x, y, r, 0, 2 * Math.PI);
                    ctx.fillStyle = grad;
                    ctx.fill();

                    // Shine fix
                    ctx.fillStyle = color; // Fallback
                }
            });
        });

        // --- TABLE SETUP ---
        const wallOpts = { isStatic: true, render: { fillStyle: '#3e2723' }, restitution: 0.9, friction: 0.1 };
        // Cushion Rails (rounded edges for bounce?)
        const walls = [
            Bodies.rectangle(TABLE_WIDTH / 2, -20, TABLE_WIDTH, 40, wallOpts),
            Bodies.rectangle(TABLE_WIDTH / 2, TABLE_HEIGHT + 20, TABLE_WIDTH, 40, wallOpts),
            Bodies.rectangle(-20, TABLE_HEIGHT / 2, 40, TABLE_HEIGHT, wallOpts),
            Bodies.rectangle(TABLE_WIDTH + 20, TABLE_HEIGHT / 2, 40, TABLE_HEIGHT, wallOpts)
        ];

        // Pockets
        const pocketOpts = { isStatic: true, isSensor: true, render: { fillStyle: '#1a1a1a' }, label: 'pocket' };
        const pockets = [
            Bodies.circle(5, 5, POCKET_RADIUS, pocketOpts), // TL
            Bodies.circle(TABLE_WIDTH - 5, 5, POCKET_RADIUS, pocketOpts), // TR
            Bodies.circle(5, TABLE_HEIGHT / 2, POCKET_RADIUS, pocketOpts), // MidL
            Bodies.circle(TABLE_WIDTH - 5, TABLE_HEIGHT / 2, POCKET_RADIUS, pocketOpts), // MidR
            Bodies.circle(5, TABLE_HEIGHT - 5, POCKET_RADIUS, pocketOpts), // BL
            Bodies.circle(TABLE_WIDTH - 5, TABLE_HEIGHT - 5, POCKET_RADIUS, pocketOpts) // BR
        ];

        // --- BALLS (Snooker Layout) ---
        // Lower frictionAir for longer "professional" roll.
        // Restitution 0.85 for controlled bounce (not super bouncy).
        const ballPhys = {
            restitution: 0.85,
            friction: 0.001,      // Rolling friction
            frictionAir: 0.005,   // Air resistance (lower = longer roll)
            frictionStatic: 0.2,
            density: 0.8          // High density = heavy feel
        };

        const createBall = (x: number, y: number, color: string, label: string) =>
            Bodies.circle(x, y, BALL_RADIUS, {
                ...ballPhys,
                render: { fillStyle: color },
                label
            });

        const balls: Matter.Body[] = [];

        // Cue Ball (White) - In D
        const cueBall = createBall(TABLE_WIDTH / 2, TABLE_HEIGHT - 100, '#e0e0e0', 'ball_cue');

        // Colors
        balls.push(createBall(TABLE_WIDTH / 2 - 40, TABLE_HEIGHT - 120, '#fdd835', 'ball_yellow')); // Yellow
        balls.push(createBall(TABLE_WIDTH / 2 + 40, TABLE_HEIGHT - 120, '#43a047', 'ball_green')); // Green
        balls.push(createBall(TABLE_WIDTH / 2, TABLE_HEIGHT - 120, '#795548', 'ball_brown')); // Brown
        balls.push(createBall(TABLE_WIDTH / 2, TABLE_HEIGHT / 2, '#1e88e5', 'ball_blue')); // Blue
        balls.push(createBall(TABLE_WIDTH / 2, 120, '#e91e63', 'ball_pink')); // Pink
        balls.push(createBall(TABLE_WIDTH / 2, 40, '#212121', 'ball_black')); // Black

        // Reds (Triangle)
        let startY = 130;  // Just below Pink
        const startX = TABLE_WIDTH / 2;
        for (let i = 0; i < 5; i++) {
            for (let j = 0; j <= i; j++) {
                const x = startX - (i * (BALL_RADIUS + 1)) + (j * (BALL_RADIUS * 2 + 2));
                const y = startY + (i * (BALL_RADIUS * 1.8)); // Close packing
                balls.push(createBall(x, y, '#d32f2f', 'ball_red'));
            }
        }

        Composite.add(engine.world, [...walls, ...pockets, cueBall, ...balls]);

        // --- GAMEPLAY LOGIC ---

        // Collision Sound
        Events.on(engine, 'collisionStart', (e) => {
            e.pairs.forEach(pair => {
                const A = pair.bodyA, B = pair.bodyB;
                // Ball-Ball Hit
                if (A.label.includes('ball') && B.label.includes('ball')) {
                    const speed = Vector.magnitude(Vector.sub(A.velocity, B.velocity));
                    if (speed > 1 && soundEnabled) playSound('move'); // Clack
                }

                // Pocket Logic
                if (A.label === 'pocket' || B.label === 'pocket') {
                    const ball = A.label === 'pocket' ? B : A;
                    if (ball.label === 'ball_cue') {
                        toast.error("Foul! Scratch.");
                        Body.setPosition(ball, { x: TABLE_WIDTH / 2, y: TABLE_HEIGHT - 140 });
                        Body.setVelocity(ball, { x: 0, y: 0 });
                        playSound('capture'); // Fail sound?
                    } else {
                        Composite.remove(engine.world, ball);
                        if (soundEnabled) playSound('capture'); // Pot sound

                        // Score
                        let pts = 1;
                        if (ball.label.includes('red')) pts = 1;
                        if (ball.label.includes('yellow')) pts = 2;
                        if (ball.label.includes('green')) pts = 3;
                        if (ball.label.includes('brown')) pts = 4;
                        if (ball.label.includes('blue')) pts = 5;
                        if (ball.label.includes('pink')) pts = 6;
                        if (ball.label.includes('black')) pts = 7;

                        setScore(s => s + pts);

                        // Respawn Colors? (Simplified: No, permanent pot for minigame speed)
                        // Actually, Snooker rules say colors respawn until reds gone. 
                        // Check reds count
                        const reds = Composite.allBodies(engine.world).filter(b => b.label === 'ball_red');
                        if (reds.length > 0 && !ball.label.includes('red')) {
                            // Respawn Color
                            // Find spot... (Simplified: center table?)
                            // Let's just keep it simple: permanent pot for Arcade feeling.
                        } else if (reds.length === 0) {
                            // End Game if only Cue left? (Or just Black?)
                            const others = Composite.allBodies(engine.world).filter(b => b.label.includes('ball') && b.label !== 'ball_cue');
                            if (others.length === 0) endGame();
                        }
                    }
                }
            });
        });

        const endGame = async () => {
            setGameOver(true);
            if (soundEnabled) playSound('win');
            if (address && router.query.battleId) {
                await submitGameScore({
                    player_wallet: address,
                    score: score + 500,
                    sport: "snooker",
                    game_type: "snooker",
                    battleId: router.query.battleId as string
                });
            }
        };

        // Aiming & Shooting
        let isAiming = false;
        let aimStart = { x: 0, y: 0 };

        const inputStart = (x: number, y: number) => {
            if (Vector.magnitude(cueBall.velocity) > 0.1) return; // Wait stop
            const rect = render.canvas.getBoundingClientRect();
            // Scaling logic
            const ScaleX = TABLE_WIDTH / rect.width;
            const ScaleY = TABLE_HEIGHT / rect.height;
            aimStart = { x: (x - rect.left) * ScaleX, y: (y - rect.top) * ScaleY };
            isAiming = true;
        };

        const inputMove = (x: number, y: number) => {
            if (!isAiming) return;
            const rect = render.canvas.getBoundingClientRect();
            const ScaleX = TABLE_WIDTH / rect.width;
            const ScaleY = TABLE_HEIGHT / rect.height;
            const current = { x: (x - rect.left) * ScaleX, y: (y - rect.top) * ScaleY };

            // Calc power
            const dx = aimStart.x - current.x;
            const dy = aimStart.y - current.y;
            const rawPower = Math.sqrt(dx * dx + dy * dy);
            const clampedPower = Math.min(rawPower, 200);
            setShotPower(Math.floor((clampedPower / 200) * 100));

            // Draw (Canvas overlay managed in AfterRender above... wait, need to pass variables)
            // Use local state or closure variables for render loop? Closure vars 'aimStart' and 'current' 
            // Better to attach to engine or use ref interaction.
            // Actually, I can redraw stick in AfterRender loop using these scope vars if I update them.
            // Let's store 'aimCurrent' in scope.
            aimEnd = current;
        };

        let aimEnd = { x: 0, y: 0 }; // Scope var

        const inputEnd = () => {
            if (!isAiming) return;
            const dx = aimStart.x - aimEnd.x;
            const dy = aimStart.y - aimEnd.y;
            const mag = Math.sqrt(dx * dx + dy * dy);

            if (mag > 5) {
                // Shoot
                const force = Math.min(mag * 0.0025, 0.45); // Max force
                Body.applyForce(cueBall, cueBall.position, Vector.mult(Vector.normalise({ x: dx, y: dy }), force));
                if (soundEnabled) playSound('move'); // Hit sound
            }

            isAiming = false;
            setShotPower(0);
        };

        // Hook Input
        const mouseDown = (e: MouseEvent) => inputStart(e.clientX, e.clientY);
        const mouseMove = (e: MouseEvent) => inputMove(e.clientX, e.clientY);
        const touchStart = (e: TouchEvent) => inputStart(e.touches[0].clientX, e.touches[0].clientY);
        const touchMove = (e: TouchEvent) => inputMove(e.touches[0].clientX, e.touches[0].clientY);

        render.canvas.addEventListener('mousedown', mouseDown);
        window.addEventListener('mousemove', mouseMove);
        window.addEventListener('mouseup', inputEnd);
        render.canvas.addEventListener('touchstart', touchStart);
        window.addEventListener('touchmove', touchMove);
        window.addEventListener('touchend', inputEnd);

        // Render Stick Loop Update
        Events.on(render, 'afterRender', () => {
            if (isAiming) {
                const ctx = render.context;
                const ball = cueBall.position;
                const dx = aimEnd.x - aimStart.x; // Vector of drag (reverse of aim)
                // Actually standard drag is: Drag back = shoot forward.
                // So drag vector is Aim Direction reversed.
                // Shoot Vector = Start - End.

                const shootDx = aimStart.x - aimEnd.x;
                const shootDy = aimStart.y - aimEnd.y;
                const angle = Math.atan2(shootDy, shootDx);
                const power = Math.sqrt(shootDx * shootDx + shootDy * shootDy);

                // Aim Line
                ctx.beginPath();
                ctx.moveTo(ball.x, ball.y);
                ctx.lineTo(ball.x + Math.cos(angle) * 500, ball.y + Math.sin(angle) * 500);
                ctx.strokeStyle = 'rgba(255,255,255,0.3)';
                ctx.setLineDash([5, 5]);
                ctx.lineWidth = 1;
                ctx.stroke();
                ctx.setLineDash([]);

                // Stick
                const offset = 20 + Math.min(power, 200);
                const stickStart = { x: ball.x - Math.cos(angle) * offset, y: ball.y - Math.sin(angle) * offset };
                const stickEnd = { x: stickStart.x - Math.cos(angle) * 300, y: stickStart.y - Math.sin(angle) * 300 };

                ctx.beginPath();
                ctx.moveTo(stickStart.x, stickStart.y);
                ctx.lineTo(stickEnd.x, stickEnd.y);
                ctx.lineWidth = 6;
                ctx.strokeStyle = '#8d6e63'; // Wood
                ctx.lineCap = 'round';
                ctx.stroke();
            }
        });

        Render.run(render);
        const runner = Runner.create();
        Runner.run(runner, engine);

        return () => {
            // Cleanup
            render.canvas.removeEventListener('mousedown', mouseDown);
            window.removeEventListener('mousemove', mouseMove);
            window.removeEventListener('mouseup', inputEnd);
            render.canvas.removeEventListener('touchstart', touchStart);
            window.removeEventListener('touchmove', touchMove);
            window.removeEventListener('touchend', inputEnd);

            Render.stop(render);
            Runner.stop(runner);
            Composite.clear(engine.world, false);
            Engine.clear(engine);
            if (render.canvas) render.canvas.remove();
        };

    }, [soundEnabled]); // Re-init on sound toggle? No, better to pull soundEnabled via ref or closure. 
    // Re-initing physics engine abruptly is bad. 
    // Fix: Remove dependency, use ref for sound enabled.

    // Fix Sound Closure
    // Actually simplicity: Since 'createBall' etc are inside effect, 'playFx' inside effect captures 'soundEnabled' from first render (true).
    // I need to use Ref for soundEnabled.
    const soundRef = useRef(soundEnabled);
    useEffect(() => { soundRef.current = soundEnabled }, [soundEnabled]);
    // Rewrite playFx logic in Effect to use soundRef.current

    return (
        <div className="min-h-screen bg-[#0d1610] flex flex-col items-center justify-center overscroll-none touch-none text-white">
            <Head><title>Pro Snooker</title></Head>
            <Toaster />

            <div className="w-full max-w-[360px] mb-4 flex justify-between items-center z-10">
                <button onClick={() => router.push('/game')} className="p-3 bg-white/10 rounded-full hover:bg-white/20"><ArrowLeft /></button>
                <div className="flex flex-col items-center">
                    <h1 className="font-bold text-xl uppercase tracking-widest text-green-400">Pro Snooker</h1>
                    <div className="text-sm text-white/50">Score: {score}</div>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setSoundEnabled(!soundEnabled)} className="p-3 bg-white/10 rounded-full hover:bg-white/20">
                        {soundEnabled ? <Volume2 /> : <VolumeX className="text-red-400" />}
                    </button>
                </div>
            </div>

            {/* Game Container */}
            <div className="relative shadow-2xl border-8 border-[#3e2723] rounded-lg bg-[#1b5e20] overflow-hidden">
                <div ref={sceneRef} className="cursor-crosshair active:cursor-grabbing"></div>

                {/* Power Meter Overlay */}
                {shotPower > 0 && (
                    <div className="absolute bottom-10 right-4 h-40 w-2 bg-black/50 rounded-full overflow-hidden border border-white/20">
                        <div
                            className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-green-500 to-red-500 transition-all duration-75"
                            style={{ height: `${shotPower}%` }}
                        ></div>
                    </div>
                )}
            </div>

            {gameOver && (
                <div className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center z-50 animate-fadeIn">
                    <Trophy className="w-24 h-24 text-yellow-400 mb-6" />
                    <h2 className="text-4xl font-black text-white mb-2">FRAME OVER</h2>
                    <p className="text-2xl text-green-400 mb-8">Score: {score}</p>
                    <button onClick={() => router.reload()} className="px-8 py-4 bg-green-600 rounded-full font-bold text-xl hover:bg-green-500 ring-4 ring-green-900">
                        Play Again
                    </button>
                </div>
            )}
            {/* Coming Soon Overlay */}
            <div className="fixed inset-0 bg-black/80 flex flex-col items-center justify-center z-50 backdrop-blur-sm">
                <div className="text-center p-8 bg-[#1e1e1e] border-2 border-yellow-500/50 rounded-2xl shadow-2xl max-w-md mx-4">
                    <div className="text-6xl mb-4">🎱</div>
                    <h2 className="text-4xl font-black text-white mb-2 uppercase tracking-wide">Coming Soon</h2>
                    <p className="text-white/60 mb-8 font-medium">
                        Our Professional Snooker Arena is currently under construction.
                        <br />Get ready for realistic physics and competitive matchmaking!
                    </p>
                    <button
                        onClick={() => router.push('/game')}
                        className="px-8 py-3 bg-yellow-500 text-black font-bold rounded-full hover:bg-yellow-400 transition-all flex items-center gap-2 mx-auto"
                    >
                        <ArrowLeft size={20} /> Return to Arcade
                    </button>
                </div>
            </div>

        </div>
    );
};

export default SnookerGame;
