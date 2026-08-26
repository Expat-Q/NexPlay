import { X, Loader2, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface MatchmakingOverlayProps {
    isSearching: boolean;
    onCancel: () => void;
    gameId?: string;
}

export const MatchmakingOverlay = ({ isSearching, onCancel, gameId }: MatchmakingOverlayProps) => {
    if (!isSearching) return null;

    const gameNames = {
        'chess': 'Chess Master',
        'checkers': 'Checkers Royale',
        'ludo': 'Ludo Legends'
    };

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md">
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="relative bg-[#13152A] p-8 rounded-[2.5rem] border border-white/10 shadow-2xl w-full max-w-sm text-center overflow-hidden"
                >
                    {/* Animated Background Pulse */}
                    <div className="absolute inset-0 bg-blue-500/5 animate-pulse"></div>

                    <div className="relative z-10 flex flex-col items-center">
                        <div className="relative mb-8">
                            <div className="absolute inset-0 bg-blue-500/20 blur-2xl rounded-full"></div>
                            <div className="relative w-24 h-24 rounded-full border-4 border-blue-500/30 flex items-center justify-center">
                                <Loader2 className="w-12 h-12 text-blue-500 animate-spin" />
                            </div>
                        </div>

                        <h2 className="text-3xl font-black text-white mb-2 uppercase tracking-tighter italic">
                            Searching
                        </h2>
                        <p className="text-blue-400 font-bold mb-4 flex items-center gap-2">
                            {gameNames[gameId as keyof typeof gameNames] || gameId}
                        </p>

                        <div className="bg-white/5 rounded-2xl p-4 mb-8 w-full border border-white/5">
                            <p className="text-gray-400 text-sm font-medium">
                                Matching you with a global opponent...
                            </p>
                        </div>

                        <button
                            onClick={onCancel}
                            className="group flex items-center justify-center gap-2.5 w-full py-3.5 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-2xl font-black transition-all border border-red-500/30 active:scale-95 shadow-md"
                        >
                            <img src="/assets/cartoon_ui/red/close.png" alt="Cancel" className="w-5 h-5 object-contain filter drop-shadow group-hover:scale-110 transition-transform" />
                            CANCEL SEARCH
                        </button>

                        <div className="mt-6 flex items-center gap-2 text-xs font-bold text-gray-500 uppercase tracking-widest">
                            <Zap size={14} className="text-yellow-500" />
                            Base Arena Global Matchmaking
                        </div>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};
