import React, { useRef, useEffect, useState } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';

const SnookerGame = () => {
    const sceneRef = useRef(null);
    const engineRef = useRef(null);
    const renderRef = useRef(null);
    const cueBallRef = useRef(null);
    const scriptLoadedRef = useRef(false);

    const [score, setScore] = useState(0);
    const [shotPower, setShotPower] = useState(0);
    const [isAiming, setIsAiming] = useState(true);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [showSpinControl, setShowSpinControl] = useState(false);
    const [spinX, setSpinX] = useState(0);
    const [spinY, setSpinY] = useState(0);
    const [cursorStyle, setCursorStyle] = useState('grab');
    const [timeLeft, setTimeLeft] = useState(300);
    const [gameActive, setGameActive] = useState(false);
    const [gameOver, setGameOver] = useState(false);

    const aimAngleRef = useRef(Math.PI / 2);
    const shotPowerRef = useRef(0);
    const spinXRef = useRef(0);
    const spinYRef = useRef(0);
    const isDraggingCueRef = useRef(false);
    const aimLockedRef = useRef(false);
    const dragStartAngleRef = useRef(0);
    const lastDragPosRef = useRef({ x: 0, y: 0 });
    const ballsMovingRef = useRef(false);
    const cameraShakeRef = useRef({ x: 0, y: 0 });
    const canvasRectRef = useRef(null);

    const TABLE_WIDTH = 360;
    const TABLE_HEIGHT = 640;
    const BALL_RADIUS = 8;
    const scoreRef = useRef(0);

    useEffect(() => {
        scoreRef.current = score;
    }, [score]);

    useEffect(() => {
        shotPowerRef.current = shotPower;
        spinXRef.current = spinX;
        spinYRef.current = spinY;
    }, [shotPower, spinX, spinY]);

    useEffect(() => {
        if (!gameActive) return;
        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    setGameActive(false);
                    setGameOver(true);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [gameActive]);

    const formatTime = (seconds) => {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    const getWindowCoords = (e, rect) => {
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;

        const x = ((clientX - rect.left) / rect.width) * TABLE_WIDTH;
        const y = ((clientY - rect.top) / rect.height) * TABLE_HEIGHT;
        return { x, y };
    };

    const handleCanvasStart = (e) => {
        e.preventDefault();
        if (ballsMovingRef.current || !renderRef.current) return;

        const rect = renderRef.current.canvas.getBoundingClientRect();
        canvasRectRef.current = rect;

        const { x, y } = getWindowCoords(e, rect);
        const ball = cueBallRef.current?.position;
        if (!ball) return;

        // Start Rotate
        isDraggingCueRef.current = true;
        aimLockedRef.current = true;

        // Immediate angle update on touch start
        const dx = x - ball.x;
        const dy = y - ball.y;
        aimAngleRef.current = Math.atan2(dy, dx);
    };

    const handleWindowMove = (e) => {
        if (!isDraggingCueRef.current || ballsMovingRef.current || !canvasRectRef.current) return;
        if (e.cancelable) e.preventDefault();

        const { x, y } = getWindowCoords(e, canvasRectRef.current);
        const ball = cueBallRef.current?.position;
        if (!ball) return;

        // Simply rotate based on finger position relative to ball
        const dx = x - ball.x;
        const dy = y - ball.y;
        aimAngleRef.current = Math.atan2(dy, dx);
    };

    const handleWindowEnd = () => {
        isDraggingCueRef.current = false;
        aimLockedRef.current = false;

        // Fire Shot Logic (Merged)
        const power = shotPowerRef.current;
        if (power > 5 && window.Matter && cueBallRef.current) {
            const { Vector, Body } = window.Matter;
            const force = Math.pow(power / 100, 1.1) * 0.045; // Adjusted force scaler
            const angle = aimAngleRef.current;

            const direction = { x: Math.cos(angle), y: Math.sin(angle) };
            const forceVector = Vector.mult(direction, force);
            Body.applyForce(cueBallRef.current, cueBallRef.current.position, forceVector);

            if (Math.abs(spinYRef.current) > 0.1) {
                Body.setAngularVelocity(cueBallRef.current, spinYRef.current * 0.5);
            }

            setIsAiming(false);
        }

        // Always reset power on release
        setShotPower(0);
        shotPowerRef.current = 0;
    };

    useEffect(() => {
        if (!renderRef.current) return;
        const canvas = renderRef.current.canvas;

        canvas.addEventListener('mousedown', handleCanvasStart);
        canvas.addEventListener('touchstart', handleCanvasStart, { passive: false });

        return () => {
            canvas.removeEventListener('mousedown', handleCanvasStart);
            canvas.removeEventListener('touchstart', handleCanvasStart);
        };
    }, [renderRef.current]);

    useEffect(() => {
        if (!sceneRef.current || scriptLoadedRef.current) return;

        const cleanup = () => {
            if (engineRef.current && window.Matter) {
                const Matter = window.Matter;
                Matter.Engine.clear(engineRef.current);
                if (renderRef.current) {
                    Matter.Render.stop(renderRef.current);
                    if (renderRef.current.canvas) renderRef.current.canvas.remove();
                }
                engineRef.current = null;
                renderRef.current = null;
            }
            if (sceneRef.current) {
                sceneRef.current.innerHTML = '';
            }
        };

        const init = () => {
            cleanup();
            initGame();
            setGameActive(true);
        };

        if (window.Matter) {
            init();
            return cleanup;
        }

        const existingScript = document.querySelector('script[src*="matter"]');
        if (existingScript) {
            if (window.Matter) {
                init();
            } else {
                existingScript.addEventListener('load', () => {
                    scriptLoadedRef.current = true;
                    init();
                });
            }
            return cleanup;
        }

        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/matter-js/0.19.0/matter.min.js';
        script.async = true;
        script.onload = () => {
            scriptLoadedRef.current = true;
            init();
        };
        document.body.appendChild(script);

        return cleanup;
    }, []);

    const initGame = () => {
        if (!window.Matter) return;

        const Matter = window.Matter;
        const { Engine, Render, Runner, Bodies, Composite, Events, Body, Vector } = Matter;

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
                background: '#16a085'
            }
        });
        renderRef.current = render;

        const ballPhys = {
            restitution: 0.92,
            friction: 0.008,
            frictionAir: 0.015,
            density: 0.05
        };

        const cushionPhys = {
            isStatic: true,
            restitution: 0.85,
            render: { fillStyle: '#5d4037' }
        };

        const cushionThickness = 25;
        const cushions = [
            Bodies.rectangle(TABLE_WIDTH / 2, cushionThickness / 2, TABLE_WIDTH - 60, cushionThickness, cushionPhys),
            Bodies.rectangle(TABLE_WIDTH / 2, TABLE_HEIGHT - cushionThickness / 2, TABLE_WIDTH - 60, cushionThickness, cushionPhys),
            Bodies.rectangle(cushionThickness / 2, TABLE_HEIGHT / 2, cushionThickness, TABLE_HEIGHT - 60, cushionPhys),
            Bodies.rectangle(TABLE_WIDTH - cushionThickness / 2, TABLE_HEIGHT / 2, cushionThickness, TABLE_HEIGHT - 60, cushionPhys)
        ];

        const POCKET_RADIUS = 16;
        const pocketOpts = {
            isStatic: true,
            isSensor: true,
            render: { fillStyle: '#000000' },
            label: 'pocket'
        };

        const pockets = [
            Bodies.circle(30, 30, POCKET_RADIUS, pocketOpts),
            Bodies.circle(TABLE_WIDTH - 30, 30, POCKET_RADIUS, pocketOpts),
            Bodies.circle(30, TABLE_HEIGHT / 2, POCKET_RADIUS - 2, pocketOpts),
            Bodies.circle(TABLE_WIDTH - 30, TABLE_HEIGHT / 2, POCKET_RADIUS - 2, pocketOpts),
            Bodies.circle(30, TABLE_HEIGHT - 30, POCKET_RADIUS, pocketOpts),
            Bodies.circle(TABLE_WIDTH - 30, TABLE_HEIGHT - 30, POCKET_RADIUS, pocketOpts)
        ];

        const createBall = (x, y, color, label) =>
            Bodies.circle(x, y, BALL_RADIUS, {
                ...ballPhys,
                render: { fillStyle: color },
                label: label || 'ball'
            });

        const balls = [];
        const startX = TABLE_WIDTH / 2;
        const startY = 150;
        const rows = 5;
        const cols = [
            '#fdd835', // 1 - Yellow
            '#2196f3', // 2 - Blue
            '#f44336', // 3 - Red
            '#9c27b0', // 4 - Purple
            '#ff9800', // 5 - Orange
            '#4caf50', // 6 - Green
            '#795548', // 7 - Brown
            '#000000', // 8 - Black
            '#fdd835', // 9
            '#2196f3', // 10
            '#f44336', // 11
            '#9c27b0', // 12
            '#ff9800', // 13
            '#4caf50', // 14
            '#795548'  // 15
        ];

        let ballIdx = 0;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c <= r; c++) {
                const x = startX + (c * (BALL_RADIUS * 2 + 1)) - (r * (BALL_RADIUS + 0.5));
                const y = startY + (r * (BALL_RADIUS * 1.8)); // 1.8 for tight stack
                balls.push(createBall(x, y, cols[ballIdx % cols.length], `ball_${ballIdx}`));
                ballIdx++;
            }
        }

        const cueBall = createBall(TABLE_WIDTH / 2, TABLE_HEIGHT - 150, '#fafafa', 'ball_cue');
        cueBallRef.current = cueBall;

        Composite.add(engine.world, [...cushions, ...pockets, cueBall, ...balls]);

        Events.on(engine, 'afterUpdate', () => {
            const allBalls = Composite.allBodies(engine.world).filter(b => b.circleRadius);
            const anyMoving = allBalls.some(b => Vector.magnitude(b.velocity) > 0.05);

            if (anyMoving) {
                ballsMovingRef.current = true;
            } else if (ballsMovingRef.current) {
                setTimeout(() => {
                    ballsMovingRef.current = false;
                    setIsAiming(true);
                }, 200);
            }

            cameraShakeRef.current.x *= 0.85;
            cameraShakeRef.current.y *= 0.85;
        });

        Events.on(engine, 'collisionStart', (event) => {
            event.pairs.forEach(pair => {
                const { bodyA, bodyB } = pair;

                if (bodyA.circleRadius && bodyB.circleRadius) {
                    const relVel = Vector.sub(bodyA.velocity, bodyB.velocity);
                    const impactForce = Vector.magnitude(relVel);

                    if (impactForce > 1) {
                        cameraShakeRef.current = {
                            x: (Math.random() - 0.5) * impactForce * 0.5,
                            y: (Math.random() - 0.5) * impactForce * 0.5
                        };
                    }
                }

                const pocket = bodyA.label === 'pocket' ? bodyA : (bodyB.label === 'pocket' ? bodyB : null);
                const ball = pocket === bodyA ? bodyB : bodyA;

                if (pocket && ball.circleRadius && ball.label && ball.label.includes('ball_')) {
                    setTimeout(() => {
                        Composite.remove(engine.world, ball);

                        if (ball.label !== 'ball_cue') {
                            setScore(s => s + 1);
                            setTimeLeft(t => Math.min(t + 5, 300));
                        } else {
                            setTimeout(() => {
                                const newCueBall = createBall(TABLE_WIDTH / 2, TABLE_HEIGHT - 150, '#fafafa', 'ball_cue');
                                cueBallRef.current = newCueBall;
                                Composite.add(engine.world, newCueBall);
                            }, 500);
                        }
                    }, 50);
                }
            });
        });

        Events.on(render, 'afterRender', () => {
            const ctx = render.context;
            if (!ctx || !cueBallRef.current) return;

            ctx.save();
            ctx.translate(cameraShakeRef.current.x, cameraShakeRef.current.y);

            const pocketPositions = [
                { x: 30, y: 30, r: 20 },
                { x: TABLE_WIDTH - 30, y: 30, r: 20 },
                { x: 30, y: TABLE_HEIGHT / 2, r: 18 },
                { x: TABLE_WIDTH - 30, y: TABLE_HEIGHT / 2, r: 18 },
                { x: 30, y: TABLE_HEIGHT - 30, r: 20 },
                { x: TABLE_WIDTH - 30, y: TABLE_HEIGHT - 30, r: 20 }
            ];

            pocketPositions.forEach(pocket => {
                ctx.beginPath();
                ctx.arc(pocket.x, pocket.y, pocket.r + 2, 0, Math.PI * 2);
                ctx.fillStyle = '#2c1810';
                ctx.fill();

                const pocketGrad = ctx.createRadialGradient(
                    pocket.x, pocket.y, 0,
                    pocket.x, pocket.y, pocket.r
                );
                pocketGrad.addColorStop(0, '#000000');
                pocketGrad.addColorStop(0.7, '#1a1a1a');
                pocketGrad.addColorStop(1, '#000000');

                ctx.beginPath();
                ctx.arc(pocket.x, pocket.y, pocket.r, 0, Math.PI * 2);
                ctx.fillStyle = pocketGrad;
                ctx.fill();

                ctx.beginPath();
                ctx.arc(pocket.x - pocket.r / 3, pocket.y - pocket.r / 3, pocket.r, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(139, 69, 19, 0.3)';
                ctx.lineWidth = 2;
                ctx.stroke();
            });

            Composite.allBodies(engine.world).forEach(body => {
                if (body.circleRadius && body.label && body.label.includes('ball_')) {
                    const { x, y } = body.position;
                    const r = body.circleRadius;

                    ctx.beginPath();
                    ctx.arc(x + 1, y + 1, r, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(0,0,0,0.3)';
                    ctx.fill();

                    const grad = ctx.createRadialGradient(
                        x - r / 3, y - r / 3, r / 6,
                        x, y, r
                    );
                    const color = body.render.fillStyle;
                    grad.addColorStop(0, '#ffffff');
                    grad.addColorStop(0.15, color);
                    grad.addColorStop(1, '#000000');

                    ctx.beginPath();
                    ctx.arc(x, y, r, 0, Math.PI * 2);
                    ctx.fillStyle = grad;
                    ctx.fill();

                    ctx.beginPath();
                    ctx.arc(x - r / 3, y - r / 3, r / 3, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
                    ctx.fill();
                }
            });

            if (isAiming && !ballsMovingRef.current) {
                const ball = cueBallRef.current.position;
                const angle = aimAngleRef.current;
                const power = shotPowerRef.current;

                const { Query, Composite, Vector } = window.Matter;
                const start = ball;
                const maxDist = 800;
                const end = {
                    x: start.x + Math.cos(angle) * maxDist,
                    y: start.y + Math.sin(angle) * maxDist
                };

                const bodies = Composite.allBodies(engine.world);
                const collisions = Query.ray(bodies, start, end, 3); // 3 = ray width

                let closestDist = maxDist;
                let hitPoint = end;
                let hitBody = null;

                // Find closest hit
                collisions.forEach((col: any) => {
                    // Ignore cue ball, sensors, or invalid collisions
                    if (!col || !col.body || !col.point) return;
                    if (col.body.label === 'cue_ball' || col.body.isSensor) return;

                    // Calculate distance
                    const d = Math.sqrt(Math.pow(col.point.x - start.x, 2) + Math.pow(col.point.y - start.y, 2));
                    if (d < closestDist) {
                        closestDist = d;
                        hitPoint = col.point;
                        hitBody = col.body;
                    }
                });

                // Adjust hitpoint back by ball radius so ghost ball doesn't clip
                // Actually, ray hit point is surface. Ghost ball center should be radius away.
                // Vector from hitpoint back to start.
                const dx = start.x - hitPoint.x;
                const dy = start.y - hitPoint.y;
                const len = Math.sqrt(dx * dx + dy * dy);
                const offset = BALL_RADIUS;

                let ghostX = hitPoint.x;
                let ghostY = hitPoint.y;

                if (len > 0 && closestDist < maxDist) {
                    ghostX += (dx / len) * offset;
                    ghostY += (dy / len) * offset;
                }

                ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
                ctx.lineWidth = 2;
                ctx.setLineDash([]); // Solid line
                ctx.beginPath();
                ctx.moveTo(start.x, start.y);
                ctx.lineTo(ghostX, ghostY);
                ctx.stroke();

                // Draw Ghost Ball & Deflection at impact
                if (closestDist < maxDist) {
                    // Ghost Ball
                    ctx.beginPath();
                    ctx.arc(ghostX, ghostY, BALL_RADIUS, 0, Math.PI * 2);
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
                    ctx.lineWidth = 2;
                    ctx.stroke();

                    // Deflection Line (Prediction)
                    if (hitBody && hitBody.position) {
                        const targetX = hitBody.position.x;
                        const targetY = hitBody.position.y;

                        // Vector from Ghost Center to Target Center
                        // This is the direction the target ball will travel
                        let impactDx = targetX - ghostX;
                        let impactDy = targetY - ghostY;
                        const impactLen = Math.sqrt(impactDx * impactDx + impactDy * impactDy);

                        if (impactLen > 0) {
                            const predictLen = 100; // How long the line is
                            const impactEndX = targetX + (impactDx / impactLen) * predictLen;
                            const impactEndY = targetY + (impactDy / impactLen) * predictLen;

                            ctx.beginPath();
                            ctx.moveTo(targetX, targetY);
                            ctx.lineTo(impactEndX, impactEndY);
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)'; // Solid white per user image
                            ctx.lineWidth = 2;
                            ctx.stroke();

                            // Optional: Small circle at impact normal on target ball?
                            // User's image has a white ring on the target ball.
                            ctx.beginPath();
                            ctx.arc(targetX, targetY, BALL_RADIUS + 2, 0, Math.PI * 2);
                            ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
                            ctx.lineWidth = 1;
                            ctx.stroke();
                        }
                    }
                }

                const basePullback = 30;
                const powerPullback = power * 3;
                const totalPullback = basePullback + powerPullback;

                const stickStart = {
                    x: ball.x - Math.cos(angle) * totalPullback,
                    y: ball.y - Math.sin(angle) * totalPullback
                };
                const stickEnd = {
                    x: stickStart.x - Math.cos(angle) * 200,
                    y: stickStart.y - Math.sin(angle) * 200
                };

                ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
                ctx.lineWidth = 9;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(stickStart.x + 2, stickStart.y + 2);
                ctx.lineTo(stickEnd.x + 2, stickEnd.y + 2);
                ctx.stroke();

                const gradient = ctx.createLinearGradient(stickStart.x, stickStart.y, stickEnd.x, stickEnd.y);
                gradient.addColorStop(0, '#d4a574');
                gradient.addColorStop(0.5, '#a67c52');
                gradient.addColorStop(1, '#6d4c41');

                ctx.beginPath();
                ctx.moveTo(stickStart.x, stickStart.y);
                ctx.lineTo(stickEnd.x, stickEnd.y);
                ctx.lineWidth = 8;
                ctx.strokeStyle = gradient;
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(stickStart.x, stickStart.y, 5, 0, Math.PI * 2);
                ctx.fillStyle = '#e3f2fd';
                ctx.fill();
            }

            ctx.restore();
        });

        Render.run(render);
        const runner = Runner.create();
        Runner.run(runner, engine);
    };

    return (
        <div className="h-[100dvh] w-full bg-gradient-to-b from-gray-200 to-gray-300 flex flex-col items-center justify-between p-2 overflow-hidden touch-none">
            <div className="w-full max-w-md mb-2 flex justify-between items-center px-4 py-2">
                <button
                    onClick={() => window.history.back()}
                    className="p-2 bg-white rounded-full shadow-lg hover:shadow-xl transition-all"
                >
                    <ArrowLeft className="w-5 h-5 text-gray-700" />
                </button>

                <div className="flex items-center gap-4">
                    <div className="text-center">
                        <div className="text-xs text-gray-600 font-bold">Time</div>
                        <div className={`text-xl font-black ${timeLeft < 10 ? 'text-red-500 animate-pulse' : 'text-gray-800'}`}>
                            {formatTime(timeLeft)}
                        </div>
                    </div>
                    <div className="text-center">
                        <div className="text-xs text-gray-600 font-bold">Score</div>
                        <div className="text-xl font-black text-gray-800">{score}</div>
                    </div>
                </div>

                <button
                    onClick={() => setSoundEnabled(!soundEnabled)}
                    className="p-2 bg-white rounded-full shadow-lg hover:shadow-xl transition-all"
                >
                    {soundEnabled ? <Volume2 className="w-5 h-5 text-gray-700" /> : <VolumeX className="w-5 h-5 text-red-500" />}
                </button>
            </div>

            <div className="w-full max-w-md flex gap-3 items-center justify-center">
                <div className="flex-shrink-0 relative h-64 w-8 flex items-center justify-center">
                    <div className="absolute inset-0 bg-gray-800 rounded-full border-2 border-gray-600 shadow-inner">
                        <div
                            className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-red-600 via-orange-500 to-yellow-400 rounded-full transition-all duration-75"
                            style={{ height: `${shotPower}%` }}
                        >
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full shadow-lg border-4 border-gray-400 z-10" />
                        </div>
                    </div>
                    <input
                        type="range"
                        min="0"
                        max="100"
                        step="1"
                        value={shotPower}
                        onChange={(e) => {
                            if (isAiming) {
                                setShotPower(parseInt(e.target.value));
                                shotPowerRef.current = parseInt(e.target.value);
                            }
                        }}
                        className="absolute w-64 h-8 opacity-0 cursor-pointer -rotate-90 origin-center"
                        style={{ transform: 'rotate(-90deg)' }}
                    />
                </div>

                <div className="relative flex-1">
                    <div
                        ref={sceneRef}
                        className="rounded-2xl overflow-hidden shadow-2xl border-[12px] border-[#3e2723] ring-4 ring-gray-400"
                        style={{ cursor: cursorStyle }}
                    />

                    {!isAiming && (
                        <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                            <div className="bg-black/60 backdrop-blur-sm px-6 py-3 rounded-full">
                                <span className="text-white font-bold text-sm">Shot in play...</span>
                            </div>
                        </div>
                    )}
                </div>

                <div className="flex-shrink-0">
                    <button
                        onClick={() => setShowSpinControl(!showSpinControl)}
                        className="w-14 h-14 bg-white rounded-full shadow-2xl flex items-center justify-center border-4 border-gray-300 hover:scale-105 transition-transform"
                    >
                        <div className="relative w-10 h-10 bg-gray-100 rounded-full border-2 border-gray-400">
                            <div
                                className="absolute w-2 h-2 bg-red-500 rounded-full shadow-lg transition-transform duration-200"
                                style={{
                                    left: '50%',
                                    top: '50%',
                                    transform: `translate(calc(-50% + ${spinX * 15}px), calc(-50% + ${spinY * 15}px))`
                                }}
                            />
                        </div>
                    </button>
                </div>
            </div>

            {showSpinControl && (
                <div className="w-full max-w-md mt-3 bg-white rounded-xl shadow-2xl p-4">
                    <div className="text-xs font-bold text-gray-700 mb-3">Spin Control</div>
                    <div className="space-y-3">
                        <div>
                            <div className="text-[10px] text-gray-600 mb-1">Side Spin (Left ← → Right)</div>
                            <input
                                type="range"
                                min="-100"
                                max="100"
                                value={spinX * 100}
                                onChange={(e) => setSpinX(Number(e.target.value) / 100)}
                                className="w-full h-2 bg-gray-300 rounded-lg appearance-none cursor-pointer"
                            />
                            <div className="flex justify-between text-[9px] text-gray-500 mt-1">
                                <span>Left</span>
                                <span>Center</span>
                                <span>Right</span>
                            </div>
                        </div>
                        <div>
                            <div className="text-[10px] text-gray-600 mb-1">Top/Back Spin (Back ↓ ↑ Top)</div>
                            <input
                                type="range"
                                min="-100"
                                max="100"
                                value={spinY * 100}
                                onChange={(e) => setSpinY(Number(e.target.value) / 100)}
                                className="w-full h-2 bg-gray-300 rounded-lg appearance-none cursor-pointer"
                            />
                            <div className="flex justify-between text-[9px] text-gray-500 mt-1">
                                <span>Backspin</span>
                                <span>Normal</span>
                                <span>Topspin</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="w-full max-w-md mt-4 bg-white/90 rounded-xl p-4 shadow-lg">
                <div className="text-xs font-bold text-gray-700 mb-2">How to Play</div>
                <div className="text-xs text-gray-600 space-y-1">
                    <p>• <strong>Tap anywhere</strong> on table to aim</p>
                    <p>• <strong>Drag back</strong> to charge power (watch orange bar)</p>
                    <p>• <strong>Release</strong> to shoot!</p>
                    <p>• Pocket balls to score & gain +5s bonus time</p>
                    <p>• Use spin control for advanced shots</p>
                </div>
            </div>

            {gameOver && (
                <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
                    <div className="bg-white rounded-2xl p-8 max-w-md mx-4 text-center">
                        <h2 className="text-3xl font-black mb-4">Game Over!</h2>
                        <p className="text-5xl font-black text-blue-600 mb-2">{score}</p>
                        <p className="text-gray-600 mb-6">Final Score</p>
                        <button
                            onClick={() => window.location.reload()}
                            className="bg-blue-600 text-white px-8 py-3 rounded-full font-bold hover:bg-blue-700 transition"
                        >
                            Play Again
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SnookerGame;