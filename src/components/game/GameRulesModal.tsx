import React from 'react';
import { useTheme } from '@/providers/ThemeProvider';
import { playSound } from '@/utils/sound';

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
    const { isLush } = useTheme();
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[260] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn select-none">
            <div className={`w-full max-w-sm rounded-[32px] p-6 relative border-4 shadow-2xl ${
                isLush 
                    ? 'bg-gradient-to-b from-white via-[#F0FDF4] to-[#DCFCE7] border-[#22C55E] text-[#0F172A]' 
                    : 'bg-gradient-to-b from-[#182848] via-[#0E1A33] to-[#080E1C] border-[#2F69FF] text-white'
            }`}>
                <button
                    onClick={() => {
                        playSound('button');
                        onClose();
                    }}
                    className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center hover:scale-110 active:scale-90 transition-transform"
                >
                    <img src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/blue/close.png"} alt="Close" className="w-full h-full object-contain filter drop-shadow" />
                </button>

                <h2 className={`text-2xl font-game mb-5 text-center uppercase tracking-wide ${
                    isLush ? 'text-[#15803D]' : 'text-white'
                }`}>{title}</h2>

                <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                    {rules.map((rule, idx) => (
                        <div key={idx} className={`flex items-center gap-3.5 p-3 rounded-2xl border ${
                            isLush ? 'bg-white border-[#BBF7D0] shadow-sm' : 'bg-[#0E1626] border-[#1E293B]'
                        }`}>
                            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                                isLush ? 'bg-[#F0FDF4] border border-[#BBF7D0]' : 'bg-[#1E293B]'
                            }`}>
                                {rule.icon}
                            </div>
                            <div>
                                <div className={`font-game text-xs uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{rule.title}</div>
                                <div className={`text-[11px] pt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>{rule.description}</div>
                            </div>
                        </div>
                    ))}
                </div>

                <button
                    onClick={() => {
                        playSound('button');
                        onClose();
                    }}
                    className="w-full mt-6 py-3.5 game-pill-btn game-pill-green text-xs shadow-lg"
                >
                    GOT IT
                </button>
            </div>
        </div>
    );
};

export default GameRulesModal;
