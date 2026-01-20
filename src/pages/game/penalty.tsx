import React, { useState, useRef, useEffect, useMemo } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Canvas, useFrame } from '@react-three/fiber';
import { Text, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { useAccount } from 'wagmi';
import { getSquadsByOwner, submitGameScore } from '@/lib/backendApi';
import { toast, Toaster } from 'react-hot-toast';

// Types
type GameState = 'loading_squads' | 'select_squad' | 'intro' | 'aim' | 'power' | 'kicking' | 'result' | 'finished';

// 3D Components

const Goal = () => {
    return (
        <group position={[0, 0, -10]}>
            {/* Posts */}
            <mesh position={[-3.6, 1.2, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.08, 0.08, 2.4]} />
                <meshStandardMaterial color="white" roughness={0.1} />
            </mesh>
            <mesh position={[3.6, 1.2, 0]} castShadow receiveShadow>
                <cylinderGeometry args={[0.08, 0.08, 2.4]} />
                <meshStandardMaterial color="white" roughness={0.1} />
            </mesh>
            {/* Crossbar */}
            <mesh position={[0, 2.4, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.08, 0.08, 7.3]} />
                <meshStandardMaterial color="white" roughness={0.1} />
            </mesh>
            {/* Net */}
            <mesh position={[0, 1.2, -1]}>
                <boxGeometry args={[7.4, 2.4, 1.5]} />
                <meshStandardMaterial color="#dddddd" opacity={0.15} transparent wireframe />
            </mesh>
        </group>
    );
};

const Ball = ({ position, velocity, isKicking }: { position: [number, number, number], velocity: [number, number, number], isKicking: boolean }) => {
    const meshRef = useRef<THREE.Mesh>(null);

    useFrame((state, delta) => {
        if (isKicking && meshRef.current) {
            meshRef.current.position.x += velocity[0] * delta;
            meshRef.current.position.y += velocity[1] * delta;
            meshRef.current.position.z += velocity[2] * delta;

            meshRef.current.rotation.x += velocity[2] * delta; // Spin based on speed
        }
    });

    return (
        <mesh ref={meshRef} position={position} castShadow>
            <sphereGeometry args={[0.22, 32, 32]} />
            <meshStandardMaterial color="white" roughness={0.5} />
            {/* Pentagons */}
            <mesh rotation={[1, 1, 0]}>
                <sphereGeometry args={[0.225, 6, 5]} />
                <meshStandardMaterial color="#111" wireframe transparent opacity={0.8} />
            </mesh>
        </mesh>
    );
};

const HumanoidGoalkeeper = ({ position, targetX }: { position: [number, number, number], targetX: number }) => {
    const groupRef = useRef<THREE.Group>(null);
    const bodyRef = useRef<THREE.Mesh>(null);
    const headRef = useRef<THREE.Mesh>(null);

    useFrame((state, delta) => {
        if (groupRef.current) {
            // Lerp to target X
            groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetX, delta * 3);

            // Simple "breathing" animation
            if (targetX === 0) {
                groupRef.current.position.y = 0.9 + Math.sin(state.clock.elapsedTime * 2) * 0.02;
            } else {
                // Dive tilt
                const tilt = targetX > 0 ? -0.5 : 0.5;
                groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, tilt, delta * 5);
                groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, 0.4, delta * 5); // Go low on dive
            }
        }
    });

    return (
        <group ref={groupRef} position={position}>
            {/* Head */}
            <mesh ref={headRef} position={[0, 0.6, 0]} castShadow>
                <sphereGeometry args={[0.15, 16, 16]} />
                <meshStandardMaterial color="#ffccaa" />
            </mesh>
            {/* Body */}
            <mesh ref={bodyRef} position={[0, 0, 0]} castShadow>
                <boxGeometry args={[0.4, 0.8, 0.25]} />
                <meshStandardMaterial color="#ff3333" />
            </mesh>
            {/* Arms */}
            <mesh position={[-0.3, 0.2, 0]} rotation={[0, 0, 0.2]}>
                <capsuleGeometry args={[0.08, 0.6, 4, 8]} />
                <meshStandardMaterial color="#ff3333" />
            </mesh>
            <mesh position={[0.3, 0.2, 0]} rotation={[0, 0, -0.2]}>
                <capsuleGeometry args={[0.08, 0.6, 4, 8]} />
                <meshStandardMaterial color="#ff3333" />
            </mesh>
            {/* Legs */}
            <mesh position={[-0.15, -0.6, 0]}>
                <capsuleGeometry args={[0.09, 0.7, 4, 8]} />
                <meshStandardMaterial color="#111" />
            </mesh>
            <mesh position={[0.15, -0.6, 0]}>
                <capsuleGeometry args={[0.09, 0.7, 4, 8]} />
                <meshStandardMaterial color="#111" />
            </mesh>
        </group>
    );
};

const Field = () => {
    return (
        <group>
            {/* Grass */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
                <planeGeometry args={[30, 50]} />
                <meshStandardMaterial color="#2d8a3a" roughness={0.8} />
            </mesh>
            {/* Lines */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -10]}>
                <planeGeometry args={[20, 0.1]} />
                <meshBasicMaterial color="#ffffff" opacity={0.6} transparent />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -2.5]}>
                <planeGeometry args={[10, 0.1]} />
                <meshBasicMaterial color="#ffffff" opacity={0.6} transparent />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-5, 0.01, -6.25]}>
                <planeGeometry args={[0.1, 7.5]} />
                <meshBasicMaterial color="#ffffff" opacity={0.6} transparent />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[5, 0.01, -6.25]}>
                <planeGeometry args={[0.1, 7.5]} />
                <meshBasicMaterial color="#ffffff" opacity={0.6} transparent />
            </mesh>
        </group>
    );
};

const PenaltyGame = () => {
    const router = useRouter();
    const { address, isConnected } = useAccount();

    const [gameState, setGameState] = useState<GameState>('loading_squads');
    const [rounds, setRounds] = useState(0);
    const [score, setScore] = useState(0);
    const [maxRounds] = useState(5);

    const [ballPos, setBallPos] = useState<[number, number, number]>([0, 0.22, 8]);
    const [ballVel, setBallVel] = useState<[number, number, number]>([0, 0, 0]);
    const [keeperPos, setKeeperPos] = useState<[number, number, number]>([0, 0.9, -9.5]);
    const [keeperTarget, setKeeperTarget] = useState(0);

    const [aim, setAim] = useState({ x: 0, y: 0.5 });
    const [power, setPower] = useState(0);
    const powerRef = useRef(0);
    const powerDirectionRef = useRef(1);

    const [userSquads, setUserSquads] = useState<any[]>([]);
    const [selectedSquadId, setSelectedSquadId] = useState<string | null>(null);

    // Initial Load - Fetch Squads
    useEffect(() => {
        if (!isConnected || !address) {
            setGameState('intro'); // Just play for fun if not connected
            return;
        }

        const fetchSquads = async () => {
            try {
                const squads = await getSquadsByOwner(address);
                if (squads && squads.length > 0) {
                    setUserSquads(squads);
                    setGameState('select_squad');
                } else {
                    // No squads, alert user but let them play or redirect
                    setGameState('intro');
                }
            } catch (e) {
                console.error("Failed to fetch squads", e);
                setGameState('intro');
            }
        };

        fetchSquads();
    }, [address, isConnected]);

    const selectSquad = (id: string) => {
        setSelectedSquadId(id);
        setGameState('intro');
    };

    // Power meter animation
    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (gameState === 'power') {
            interval = setInterval(() => {
                setPower(p => {
                    let next = p + (2.5 * powerDirectionRef.current);
                    if (next >= 100) { next = 100; powerDirectionRef.current = -1; }
                    if (next <= 0) { next = 0; powerDirectionRef.current = 1; }
                    powerRef.current = next;
                    return next;
                });
            }, 16);
        }
        return () => clearInterval(interval);
    }, [gameState]);

    const handleInteraction = () => {
        if (gameState === 'intro') {
            setGameState('aim');
        } else if (gameState === 'aim') {
            setGameState('power');
        } else if (gameState === 'power') {
            kick();
        }
    };

    const handleMouseMove = (e: any) => {
        if (gameState === 'aim') {
            const x = (e.clientX / window.innerWidth) * 2 - 1;
            const y = -(e.clientY / window.innerHeight) * 2 + 1;
            // Limit aim
            const aimX = Math.max(-3.5, Math.min(3.5, x * 5));
            const aimY = Math.max(0.1, Math.min(2.5, y * 3));
            setAim({ x: aimX, y: aimY });
        }
    };

    const kick = () => {
        if (gameState !== 'power') return;
        setGameState('kicking');

        const pwr = powerRef.current;
        const speed = 18 + (pwr / 100) * 12; // 18-30 m/s

        // Target calculation
        const targetX = aim.x;
        const targetY = aim.y;

        const dist = 17.5; // Z=8 to Z=-9.5
        const time = dist / speed;

        const vx = targetX / time;
        const vy = (targetY - 0.22) / time + (0.5 * 9.8 * time); // Arc compensation roughly
        const vz = -speed;

        setBallVel([vx, vy, vz]);

        // Keeper Logic
        // Keeper reacts based on difficulty (could be tied to squad rank)
        // For now, random but biased towards ball if power is low
        const reactionError = (100 - pwr) * 0.02; // More power = harder to save
        const keeperDive = targetX + (Math.random() - 0.5) * reactionError;
        setKeeperTarget(keeperDive);

        setTimeout(() => {
            resolveRound(targetX, keeperDive);
        }, 1200);
    };

    const resolveRound = (ballX: number, keeperX: number) => {
        const isSaved = Math.abs(ballX - keeperX) < 0.8; // Hit box
        const isPost = Math.abs(ballX) > 3.5 && Math.abs(ballX) < 3.7;
        const isMiss = Math.abs(ballX) > 3.6 || aim.y > 2.4;

        let points = 0;
        let msg = "MISS";

        if (!isMiss && !isSaved) {
            points = 100 + Math.floor(powerRef.current) + (Math.abs(ballX) > 2.5 ? 50 : 0); // Bonus for corners
            msg = "GOAL!";
            setScore(s => s + points);
        } else if (isSaved) {
            msg = "SAVED!";
        }

        setRounds(r => r + 1);

        if (rounds + 1 >= maxRounds) {
            setGameState('finished');
            submitFinalScore(score + points);
        } else {
            setGameState('result');
            setTimeout(() => {
                resetBall();
                setGameState('aim');
            }, 2000);
        }
    };

    const resetBall = () => {
        setBallPos([0, 0.22, 8]);
        setBallVel([0, 0, 0]);
        setKeeperPos([0, 0.9, -9.5]);
        setKeeperTarget(0);
        setPower(0);
        setAim({ x: 0, y: 0.5 });
    };

    const submitFinalScore = async (finalScore: number) => {
        // If in battle mode, we don't strictly need a squad ID, but if we have one, send it.
        const battleId = router.query.battleId as string;

        if (!selectedSquadId && !battleId) return;

        try {
            await submitGameScore({
                team_id: selectedSquadId ? selectedSquadId.replace('squad_', '') : 'pvp_battle_mode',
                player_wallet: address,
                score: finalScore,
                sport: "football",
                battleId: battleId
            });
            if (battleId) {
                toast.success("Battle Score Submitted! ⚔️");
            }
        } catch (e) {
            console.error("Score submit failed", e);
        }
    };

    // Render Squad Selection
    if (gameState === 'loading_squads') {
        return <div className="h-screen bg-black flex items-center justify-center text-white">Loading Arena...</div>;
    }

    if (gameState === 'select_squad') {
        return (
            <div className="h-screen bg-[#0a0b1e] flex flex-col items-center justify-center p-6 text-white relative overflow-hidden">
                <div className="absolute inset-0 bg-blue-600/10 pointer-events-none"></div>
                <h1 className="text-4xl font-black mb-8 z-10">Select Active Squad</h1>
                <p className="text-gray-400 mb-8 z-10 max-w-md text-center">
                    Choose which squad will represent you in the Arena. The points you earn will boost this squad&apos;s ranking.
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl z-10">
                    {userSquads.map(s => (
                        <button
                            key={s.team_id}
                            onClick={() => selectSquad(s.team_id)}
                            className="p-6 bg-[#13152A] border border-white/10 rounded-2xl hover:border-blue-500 hover:bg-white/5 transition-all text-left group"
                        >
                            <div className="font-bold text-xl group-hover:text-blue-400">{s.team_name}</div>
                            <div className="text-sm text-gray-500 uppercase tracking-wider mt-1">{s.sport}</div>
                        </button>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="h-[100dvh] w-full bg-black relative overflow-hidden text-sm md:text-base touch-none" onMouseMove={handleMouseMove}>
            <Head>
                <title>Penalty Shootout | Base Miniapp</title>
                <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=0" />
            </Head>
            <Toaster position="top-center" />

            <Canvas shadows camera={{ position: [0, 2, 13], fov: 45 }}>
                <ambientLight intensity={0.4} />
                <directionalLight position={[10, 20, 10]} intensity={1.2} castShadow shadow-mapSize={[1024, 1024]} />
                <fog attach="fog" args={['#111', 10, 40]} />

                <Field />
                <Goal />
                <HumanoidGoalkeeper position={keeperPos} targetX={keeperTarget} />
                <Ball position={ballPos} velocity={ballVel} isKicking={gameState === 'kicking' || gameState === 'result'} />
            </Canvas>

            {/* UI Overlay */}
            <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-6">

                {/* Header */}
                <div className="flex justify-between w-full max-w-5xl mx-auto pointer-events-auto">
                    <button onClick={() => router.push(router.query.battleId ? `/battle/${router.query.battleId}` : '/leaderboard')} className="px-4 py-2 bg-white/10 rounded-full text-white font-bold backdrop-blur hover:bg-white/20">
                        {router.query.battleId ? "Exit Battle" : "Exit Arena"}
                    </button>
                    <div className="flex gap-8">
                        <div className="text-center">
                            <div className="text-xs text-gray-400 font-bold uppercase">Score</div>
                            <div className="text-2xl font-black text-white font-mono">{score}</div>
                        </div>
                        <div className="text-center">
                            <div className="text-xs text-gray-400 font-bold uppercase">Round</div>
                            <div className="text-2xl font-black text-white font-mono">{rounds + 1}/{maxRounds}</div>
                        </div>
                    </div>
                </div>

                {/* Center Message */}
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
                    {gameState === 'intro' && (
                        <div className="animate-pulse">
                            <h1 className="text-5xl md:text-7xl font-black text-white drop-shadow-[0_4px_4px_rgba(0,0,0,0.5)]">READY?</h1>
                            <p className="text-xl text-blue-300 mt-2 font-bold">TAP TO START</p>
                        </div>
                    )}
                    {gameState === 'result' && (
                        <h1 className="text-6xl font-black text-white drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)] animate-bounce">
                            Wait...
                        </h1>
                    )}
                </div>

                {/* Aim Reticle */}
                {gameState === 'aim' && (
                    <div
                        className="absolute w-12 h-12 border-2 border-white rounded-full -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-80"
                        style={{
                            left: `${((aim.x / 5) + 1) / 2 * 100}%`,
                            top: `${((-aim.y / 3) + 1) / 2 * 100}%`
                        }}
                    >
                        <div className="w-1 h-1 bg-red-500 rounded-full absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"></div>
                    </div>
                )}

                {/* Controls */}
                <div className="w-full max-w-md mx-auto pointer-events-auto mb-4 md:mb-10 px-4 pb-safe">
                    {gameState === 'aim' && (
                        <button
                            onClick={handleInteraction}
                            className="w-full py-4 bg-blue-600 rounded-2xl text-white font-black text-xl shadow-lg shadow-blue-600/30 hover:bg-blue-500 active:scale-95 transition-all"
                        >
                            LOCK AIM
                        </button>
                    )}

                    {gameState === 'intro' && (
                        <button
                            onClick={handleInteraction}
                            className="w-full py-4 bg-green-600 rounded-2xl text-white font-black text-xl shadow-lg shadow-green-600/30 hover:bg-green-500 active:scale-95 transition-all"
                        >
                            START
                        </button>
                    )}

                    {gameState === 'power' && (
                        <div className="w-full" onClick={handleInteraction}>
                            <div className="h-10 bg-gray-900 rounded-full border-2 border-white overflow-hidden relative mb-4 cursor-pointer">
                                <div
                                    className="h-full bg-gradient-to-r from-green-500 via-yellow-400 to-red-600"
                                    style={{ width: `${power}%` }}
                                ></div>
                                <div className="absolute top-0 bottom-0 w-1 bg-white" style={{ left: `${power}%` }}></div>
                            </div>
                            <button
                                className="w-full py-6 bg-red-600 rounded-2xl text-white font-black text-2xl shadow-lg shadow-red-600/40 hover:bg-red-500 active:scale-95 transition-all animate-pulse"
                            >
                                KICK!
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* Game Over Screen */}
            {gameState === 'finished' && (
                <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center pointer-events-auto z-50">
                    <h1 className="text-6xl font-black text-white mb-2">FINISHED</h1>
                    <div className="text-5xl text-yellow-500 font-bold mb-8 drop-shadow-lg">{score} PTS</div>
                    <div className="bg-[#13152A] p-6 rounded-2xl border border-white/10 mb-8 max-w-sm w-full">
                        <div className="flex justify-between items-center mb-4">
                            <span className="text-gray-400">Total Rounds</span>
                            <span className="text-white font-bold">{maxRounds}</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-gray-400">Difficulty Bonus</span>
                            <span className="text-green-400 font-bold">+0</span>
                        </div>
                    </div>
                    <button
                        onClick={() => {
                            if (router.query.battleId) {
                                router.push(`/battle/${router.query.battleId}`);
                            } else {
                                router.push('/leaderboard');
                            }
                        }}
                        className="px-10 py-4 bg-white text-black font-bold text-xl rounded-full hover:bg-gray-200 hover:scale-105 transition-all"
                    >
                        {router.query.battleId ? "Return to Battle" : "Return to Leaderboard"}
                    </button>
                </div>
            )}
        </div>
    );
};

export default PenaltyGame;
