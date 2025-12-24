import React from 'react';
import { X, Shield, Zap, Skull } from 'lucide-react';

interface GameRulesModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const GameRulesModal: React.FC<GameRulesModalProps> = ({ isOpen, onClose }) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
            <div className="bg-white dark:bg-[#13152A] w-full max-w-sm rounded-3xl p-6 relative border border-gray-200 dark:border-white/10 shadow-2xl">
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 p-2 bg-gray-100 dark:bg-white/5 rounded-full hover:bg-gray-200 dark:hover:bg-white/10 transition-colors"
                >
                    <X className="w-5 h-5 text-gray-500" />
                </button>

                <h2 className="text-2xl font-black mb-6 text-center italic tracking-tight">GAME GUIDE</h2>

                <div className="space-y-4">
                    <div className="flex items-center gap-4 p-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/5">
                        <div className="w-10 h-10 rounded-full bg-yellow-500/20 flex items-center justify-center">
                            <div className="w-4 h-4 rounded-full bg-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.5)]"></div>
                        </div>
                        <div>
                            <div className="font-bold text-yellow-600 dark:text-yellow-400">Gold Orb</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">+50 Points to score</div>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 p-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/5">
                        <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                            <Shield className="w-5 h-5 text-blue-500" />
                        </div>
                        <div>
                            <div className="font-bold text-blue-600 dark:text-blue-400">Shield Core</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">Protects from one crash</div>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 p-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/5">
                        <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                            <div className="w-6 h-4 bg-red-500 rounded-sm"></div>
                        </div>
                        <div>
                            <div className="font-bold text-red-600 dark:text-red-400">Obstacles</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">Avoid at all costs!</div>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 p-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/5">
                        <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center">
                            <Zap className="w-5 h-5 text-purple-500" />
                        </div>
                        <div>
                            <div className="font-bold text-purple-600 dark:text-purple-400">Velocity</div>
                            <div className="text-xs text-gray-500 dark:text-gray-400">Speed increases as you score</div>
                        </div>
                    </div>
                </div>

                <button
                    onClick={onClose}
                    className="w-full mt-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold uppercase tracking-widest shadow-lg shadow-blue-500/20 transition-all"
                >
                    Got it
                </button>
            </div>
        </div>
    );
};

export default GameRulesModal;
