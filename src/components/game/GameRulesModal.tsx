import React from 'react';
import { X } from 'lucide-react';

export interface GameRule {
    icon: React.ReactNode;
    title: string;
    description: string;
    color: string; // e.g. "yellow", "blue", "red" for styling
}

interface GameRulesModalProps {
    isOpen: boolean;
    onClose: () => void;
    title?: string;
    rules: GameRule[];
}

const GameRulesModal: React.FC<GameRulesModalProps> = ({
    isOpen,
    onClose,
    title = "GAME GUIDE",
    rules
}) => {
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

                <h2 className="text-2xl font-black mb-6 text-center italic tracking-tight">{title}</h2>

                <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                    {rules.map((rule, idx) => (
                        <div key={idx} className="flex items-center gap-4 p-3 rounded-xl bg-gray-50 dark:bg-white/5 border border-gray-100 dark:border-white/5">
                            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0`}>
                                {rule.icon}
                            </div>
                            <div>
                                <div className={`font-bold`}>{rule.title}</div>
                                <div className="text-xs text-gray-500 dark:text-gray-400">{rule.description}</div>
                            </div>
                        </div>
                    ))}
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
