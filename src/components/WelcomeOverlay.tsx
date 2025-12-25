

import { usePrivy } from "@privy-io/react-auth";
import { useEffect, useState } from "react";

export default function WelcomeOverlay() {
    const [show, setShow] = useState(false);
    const { login } = usePrivy();

    useEffect(() => {
        setShow(true);
    }, []);

    return (
        <div className={`fixed inset-0 z-50 flex items-center justify-center bg-[#0a0b1e] text-white transition-opacity duration-1000 ${show ? 'opacity-100' : 'opacity-0'}`}>

            {/* Dynamic Background */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-blue-600/20 rounded-full blur-[120px] animate-pulse"></div>
                <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-purple-600/20 rounded-full blur-[120px] animate-pulse delay-1000"></div>
            </div>

            <div className="relative z-10 max-w-2xl px-6 text-center">
                {/* Animated Entrance */}
                <div className="animate-fade-in-up">
                    <div className="inline-block px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-blue-300 mb-8 uppercase tracking-[0.2em] shadow-[0_0_20px_rgba(59,130,246,0.5)]">
                        Base Sport Fantasy
                    </div>

                    <h1 className="text-5xl md:text-7xl font-black mb-6 tracking-tight leading-tight">
                        Welcome to the <br />
                        <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 animate-gradient-x">
                            Arena
                        </span>
                    </h1>

                    <p className="text-xl text-gray-400 mb-12 max-w-lg mx-auto leading-relaxed">
                        Connect your wallet to draft legendary squads, battle friends, and earn on-chain glory.
                    </p>

                    <div className="flex flex-col items-center gap-6 animate-fade-in-up delay-200">
                        <div className="transform hover:scale-105 transition-transform duration-300 hover:shadow-[0_0_40px_rgba(59,130,246,0.4)] rounded-xl">
                            <button
                                onClick={login}
                                className="px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-bold rounded-xl shadow-lg hover:shadow-cyan-500/50 transition-all"
                            >
                                Enter the Game
                            </button>
                        </div>

                        <p className="text-xs text-gray-600 uppercase tracking-widest font-mono">
                            Powered by Base
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
