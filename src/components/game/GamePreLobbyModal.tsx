import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/router';
import { 
  Zap, 
  Bot, 
  Users, 
  Coins, 
  Info, 
  ShieldCheck, 
  Sparkles,
  Flame,
  Shield,
  Crown
} from 'lucide-react';
import { playSound } from '@/utils/sound';
import toast from 'react-hot-toast';
import GameRulesModal, { GameRule } from './GameRulesModal';
import { useTheme } from '@/providers/ThemeProvider';
import { useSocket } from '@/providers/SocketProvider';

export interface GameOption {
  id: string;
  name: string;
  tagline: string;
  players: string;
  image: string;
  route: string;
}

export interface GamePreLobbyModalProps {
  isOpen: boolean;
  onClose: () => void;
  game: GameOption | null;
}

const GAME_RULES_DATA: Record<string, GameRule[]> = {
  chess: [
    { icon: <Zap className="w-5 h-5 text-[#00E5FF]" />, title: "FIDE Rules", description: "Standard international chess rules with Castling, En Passant & Pawn Promotion.", color: "blue" },
    { icon: <Bot className="w-5 h-5 text-[#FACC15]" />, title: "Turn Timer", description: "Each player has 3-5 minutes per match with increment timer.", color: "yellow" },
    { icon: <ShieldCheck className="w-5 h-5 text-[#22C55E]" />, title: "Ranked SR", description: "Win matches to earn Skill Rating (SR) and climb from Novice to Master League.", color: "green" }
  ],
  checkers: [
    { icon: <Zap className="w-5 h-5 text-[#00E5FF]" />, title: "Diagonal Movement", description: "Move 1 step diagonally forward on dark squares only.", color: "blue" },
    { icon: <Flame className="w-5 h-5 text-[#EF4444]" />, title: "Multi-Jump Captures", description: "Chain consecutive jump captures in a single turn.", color: "red" },
    { icon: <Sparkles className="w-5 h-5 text-[#FACC15]" />, title: "King Crowning", description: "Reaching the opposite end rank crowns your piece to move in all directions.", color: "yellow" }
  ],
  ludo: [
    { icon: <Zap className="w-5 h-5 text-[#00E5FF]" />, title: "Roll a 6 to Start", description: "Bring tokens out of the Yard to start square by rolling a 6.", color: "blue" },
    { icon: <Flame className="w-5 h-5 text-[#EF4444]" />, title: "Captures & Bonus Turns", description: "Landing on an opponent's token sends it to the yard and gives a bonus roll.", color: "red" },
    { icon: <ShieldCheck className="w-5 h-5 text-[#22C55E]" />, title: "Safe Squares & Finish", description: "Globe/Star tiles are safe zones. First player with 4 finished tokens wins!", color: "green" }
  ]
};

export default function GamePreLobbyModal({
  isOpen,
  onClose,
  game
}: GamePreLobbyModalProps) {
  const router = useRouter();
  const { isLush } = useTheme();
  const { onlineStats } = useSocket();
  const [selectedMode, setSelectedMode] = useState<'ranked' | 'practice' | 'friend' | 'wager'>('ranked');
  const [showAiModal, setShowAiModal] = useState<boolean>(false);
  const [aiDifficulty, setAiDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [friendRoomCode, setFriendRoomCode] = useState<string>('');
  const [isRulesOpen, setIsRulesOpen] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isOpen) {
      document.body.classList.add('modal-open');
      window.dispatchEvent(new CustomEvent('nexplay_modal_active', { detail: { open: true } }));
    } else {
      document.body.classList.remove('modal-open');
      window.dispatchEvent(new CustomEvent('nexplay_modal_active', { detail: { open: false } }));
    }
    return () => {
      document.body.classList.remove('modal-open');
      window.dispatchEvent(new CustomEvent('nexplay_modal_active', { detail: { open: false } }));
    };
  }, [isOpen]);

  if (!isOpen || !game) return null;

  const handleSelectMode = (mode: 'ranked' | 'practice' | 'friend' | 'wager') => {
    if (mode === 'wager') {
      playSound('button');
      toast('High Stakes Wagers coming soon! Smart contract escrow under audit.', { icon: '🛡️' });
      return;
    }
    playSound('tab');
    setSelectedMode(mode);
    if (mode === 'practice') {
      setShowAiModal(true);
    }
  };

  const handleStartMatch = (overrideDifficulty?: 'easy' | 'medium' | 'hard') => {
    playSound('coin');
    const diff = overrideDifficulty || aiDifficulty;
    onClose();
    setShowAiModal(false);

    if (selectedMode === 'ranked') {
      router.push(`/game/${game.id}/matchmaking`);
    } else if (selectedMode === 'practice') {
      router.push(`/game/${game.id}/play?mode=practice&difficulty=${diff}`);
    } else if (selectedMode === 'friend') {
      if (friendRoomCode.trim()) {
        router.push(`/game/${game.id}/play?mode=live&roomId=${friendRoomCode.trim()}`);
      } else {
        const generatedRoom = Math.random().toString(36).substring(2, 8).toUpperCase();
        router.push(`/game/${game.id}/play?mode=live&roomId=${generatedRoom}&host=true`);
      }
    } else if (selectedMode === 'wager') {
      toast('High Stakes Wagers coming soon! Smart contract escrow under audit.', { icon: '🛡️' });
    } else {
      router.push(`/game/${game.id}/play?mode=live`);
    }
  };

  const gameRules = game ? (GAME_RULES_DATA[game.id] || GAME_RULES_DATA.chess) : GAME_RULES_DATA.chess;

  return (
    <>
      <AnimatePresence>
        {isOpen && game && (
          <div key={`prelobby-overlay-${game.id}`} className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/65 select-none transition-opacity">
            
            {/* Backdrop Click */}
            <div className="absolute inset-0" onClick={onClose} />

            {/* Pre-Lobby Sheet Modal */}
            <motion.div
              key={`prelobby-sheet-${game.id}`}
              initial={{ y: '100%', opacity: 0.6 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: '100%', opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              style={{ willChange: 'transform, opacity' }}
              className={`relative z-10 w-full max-w-md rounded-t-[32px] sm:rounded-[32px] p-4 sm:p-5 space-y-3.5 max-h-[90vh] overflow-y-auto transform-gpu ${
                isLush 
                  ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F0FDF4] to-[#DCFCE7] border-t-4 border-[#22C55E] shadow-[0_-8px_30px_rgba(20,83,45,0.25)] text-[#0F172A]' 
                  : 'bg-gradient-to-b from-[#101B33] via-[#0E1526] to-[#080C14] border-t-2 sm:border-2 border-[#2F69FF]/60 shadow-[0_-8px_30px_rgba(0,0,0,0.6)] text-white'
              }`}
            >
              {/* Drag Pill Handle on Mobile */}
              <div className={`w-12 h-1.5 rounded-full mx-auto -mt-1 mb-2 sm:hidden ${isLush ? 'bg-[#86EFAC]' : 'bg-[#1E293B]'}`} />

              {/* Header Bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* 3D Game Thumbnail */}
              <div className={`w-14 h-14 rounded-2xl border-2 overflow-hidden flex-shrink-0 shadow-md ${
                isLush ? 'bg-[#F0FDF4] border-[#22C55E]' : 'bg-[#080C14] border-[#38BDF8]'
              }`}>
                <img src={game.image} alt={game.name} className="w-full h-full object-cover" />
              </div>
              <div>
                <h3 className={`text-xl font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  {game.name}
                </h3>
                <div className="flex items-center gap-1.5 text-xs pt-0.5 font-bold">
                  <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
                  <span className={`text-[11px] font-game uppercase ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                    {(() => {
                      const count = game.id === 'chess' 
                        ? onlineStats?.chess 
                        : game.id === 'checkers' 
                          ? onlineStats?.checkers 
                          : onlineStats?.ludo;
                      return `${count ?? 1} Online`;
                    })()}
                  </span>
                </div>
              </div>
            </div>

            {/* Top Right Controls (Rules Info + Close) */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  playSound('button');
                  setIsRulesOpen(true);
                }}
                className={`w-10 h-10 rounded-2xl border-t border-x shadow-sm active:translate-y-0.5 flex items-center justify-center transition-all ${
                  isLush 
                    ? 'bg-gradient-to-b from-[#E0F2FE] to-[#BAE6FD] border-[#38BDF8] text-[#0284C7]' 
                    : 'bg-gradient-to-b from-[#1E293B] to-[#0F172A] border-[#334155] text-[#38BDF8]'
                }`}
                title="Rules & Guide"
              >
                <Info className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  playSound('button');
                  onClose();
                }}
                className="w-10 h-10 rounded-2xl flex items-center justify-center transition-all p-1.5 active:scale-90"
              >
                <img src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/blue/close.png"} alt="Close" className="w-full h-full object-contain filter drop-shadow" />
              </button>
            </div>
          </div>

          {/* Mode Selection Grid */}
          <div className="space-y-2 pt-1">
            <span className={`text-[11px] font-game uppercase tracking-wider block ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
              Select Game Mode
            </span>

            <div className="grid grid-cols-2 gap-2.5">
              
              {/* 1. Ranked 1v1 Mode */}
              <div
                onClick={() => handleSelectMode('ranked')}
                className={`p-3.5 rounded-3xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between select-none ${
                  selectedMode === 'ranked'
                    ? isLush 
                      ? 'bg-white border-[#22C55E] shadow-[0_0_20px_rgba(34,197,94,0.3)] scale-[1.02]' 
                      : 'bg-gradient-to-b from-[#2563EB]/30 to-[#0E1626] border-[#38BDF8] shadow-[0_0_20px_rgba(56,189,248,0.4)] scale-[1.02]'
                    : isLush 
                      ? 'bg-white/80 border-[#BBF7D0] hover:border-[#86EFAC]' 
                      : 'bg-[#0E1626] border-[#1E293B] hover:border-[#38BDF8]/40 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className={`w-9 h-9 rounded-2xl border flex items-center justify-center ${
                    isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' : 'bg-[#2563EB]/25 border-[#38BDF8]/40 text-[#38BDF8]'
                  }`}>
                    <Zap className="w-4 h-4 fill-current" />
                  </div>
                  {selectedMode === 'ranked' && (
                    <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Selected" className="w-4 h-4 object-contain" />
                  )}
                </div>
                <div className="pt-2">
                  <h4 className={`text-xs font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Live Match</h4>
                  <p className={`text-[10px] pt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Live Matchmaking • SR $NEX</p>
                </div>
              </div>

              {/* 2. Practice Mode */}
              <div
                onClick={() => handleSelectMode('practice')}
                className={`p-3.5 rounded-3xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between select-none ${
                  selectedMode === 'practice'
                    ? isLush 
                      ? 'bg-white border-[#22C55E] shadow-[0_0_20px_rgba(34,197,94,0.3)] scale-[1.02]' 
                      : 'bg-gradient-to-b from-[#2563EB]/30 to-[#0E1626] border-[#38BDF8] shadow-[0_0_20px_rgba(56,189,248,0.4)] scale-[1.02]'
                    : isLush 
                      ? 'bg-white/80 border-[#BBF7D0] hover:border-[#86EFAC]' 
                      : 'bg-[#0E1626] border-[#1E293B] hover:border-[#38BDF8]/40 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-2xl bg-[#FACC15]/20 border border-[#FACC15]/40 flex items-center justify-center text-[#FACC15]">
                    <Bot className="w-4 h-4" />
                  </div>
                  {selectedMode === 'practice' && (
                    <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Selected" className="w-4 h-4 object-contain" />
                  )}
                </div>
                <div className="pt-2">
                  <h4 className={`text-xs font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Practice Mode</h4>
                  <p className={`text-[10px] pt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Solo Training • 3 Bot Levels</p>
                </div>
              </div>

              {/* 3. Play with Friend */}
              <div
                onClick={() => handleSelectMode('friend')}
                className={`p-3.5 rounded-3xl border-2 cursor-pointer transition-all duration-200 flex flex-col justify-between select-none ${
                  selectedMode === 'friend'
                    ? isLush
                      ? 'bg-white border-[#22C55E] shadow-[0_0_20px_rgba(34,197,94,0.3)] scale-[1.02]'
                      : 'bg-gradient-to-b from-[#2563EB]/30 to-[#0E1626] border-[#38BDF8] shadow-[0_0_20px_rgba(56,189,248,0.4)] scale-[1.02]'
                    : isLush
                    ? 'bg-white/80 border-[#BBF7D0] hover:border-[#86EFAC]'
                    : 'bg-[#0E1626] border-[#1E293B] hover:border-[#38BDF8]/40 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className={`w-9 h-9 rounded-2xl border flex items-center justify-center ${
                    isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' : 'bg-[#22C55E]/20 border-[#22C55E]/40 text-[#22C55E]'
                  }`}>
                    <Users className="w-4 h-4" />
                  </div>
                  {selectedMode === 'friend' && (
                    <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Selected" className="w-4 h-4 object-contain" />
                  )}
                </div>
                <div className="pt-2">
                  <h4 className={`text-xs font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>Play Friends</h4>
                  <p className={`text-[10px] pt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>Room Codes • Private Link</p>
                </div>
              </div>

              {/* 4. High Stakes / Wager (Disabled with Coming Soon) */}
              <div
                onClick={() => handleSelectMode('wager')}
                className={`p-3.5 rounded-3xl border-2 opacity-60 cursor-not-allowed flex flex-col justify-between relative overflow-hidden select-none ${
                  isLush ? 'bg-white/40 border-slate-200' : 'bg-[#0E1626]/60 border-[#1E293B]/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className={`w-9 h-9 rounded-2xl flex items-center justify-center ${
                    isLush ? 'bg-purple-100 text-purple-600' : 'bg-[#D946EF]/10 text-[#D946EF]/70'
                  }`}>
                    <Coins className="w-4 h-4" />
                  </div>
                  <span className={`text-[9px] font-game px-2 py-0.5 rounded-full border ${
                    isLush ? 'bg-slate-100 text-slate-500 border-slate-200' : 'bg-[#1E293B] text-[#94A3B8] border-white/10'
                  }`}>
                    Soon
                  </span>
                </div>
                <div className="pt-2">
                  <h4 className={`text-xs font-game uppercase tracking-wide ${isLush ? 'text-[#64748B]' : 'text-white/70'}`}>High Stakes</h4>
                  <p className={`text-[10px] pt-0.5 ${isLush ? 'text-slate-400' : 'text-[#94A3B8]/70'}`}>USDC Escrow Pot</p>
                </div>
              </div>

            </div>
          </div>

          {/* Sub-options for Play with Friends */}
          {selectedMode === 'friend' && (
            <div className={`p-3.5 rounded-3xl border space-y-2 animate-fadeIn ${
              isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#080C14] border-[#1E293B]'
            }`}>
              <span className={`text-[10px] font-game uppercase tracking-wider block ${
                isLush ? 'text-[#166534]' : 'text-[#94A3B8]'
              }`}>
                Join or Create Private Room
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter 6-char room code"
                  value={friendRoomCode}
                  onChange={(e) => setFriendRoomCode(e.target.value.toUpperCase())}
                  maxLength={6}
                  className={`flex-1 border rounded-2xl px-3.5 py-2.5 text-xs font-mono font-bold uppercase outline-none ${
                    isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A] focus:border-[#22C55E]' : 'bg-[#0E1626] border-[#1E293B] text-white focus:border-[#38BDF8]'
                  }`}
                />
                <button
                  onClick={() => handleStartMatch()}
                  className="px-4 py-2.5 rounded-2xl bg-gradient-to-b from-[#38BDF8] to-[#1D4ED8] text-white font-game text-xs shadow-md active:scale-95 touch-target"
                >
                  {friendRoomCode.trim() ? 'Join Room' : 'Create Room'}
                </button>
              </div>
            </div>
          )}

          {/* Action Launch Button (Chunky Dominant 3D CTA) */}
          <div className="pt-2 pb-1">
            <button
              onClick={() => {
                if (selectedMode === 'practice') {
                  setShowAiModal(true);
                } else {
                  handleStartMatch();
                }
              }}
              className={`w-full py-4 px-5 game-pill-btn game-pill-green text-base shadow-xl flex items-center justify-center gap-3 touch-target`}
            >
              <img src={isLush ? "/assets/cartoon_ui/green/play.png" : "/assets/cartoon_ui/blue/play.png"} alt="Start" className="w-6 h-6 object-contain filter drop-shadow" />
              <span>
                {selectedMode === 'ranked' 
                  ? 'ENTER LIVE MATCH' 
                  : selectedMode === 'practice' 
                  ? 'CHOOSE BOT DIFFICULTY' 
                  : selectedMode === 'friend' 
                  ? 'LAUNCH FRIENDS ROOM' 
                  : 'ENTER HIGH STAKES ARENA'}
              </span>
            </button>
          </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ======================================================== */}
      {/* SEPARATE BOT DIFFICULTY MODAL (CARTOON SPRITE BACK BUTTON)*/}
      {/* ======================================================== */}
      <AnimatePresence>
        {showAiModal && game && (
          <div key={`prelobby-ai-modal-${game.id}`} className="fixed inset-0 z-[250] flex items-center justify-center p-4 bg-black/75 select-none transition-opacity">
            <div className={`relative z-10 w-full max-w-sm rounded-[32px] p-5 text-center overflow-hidden border-4 transform-gpu ${
              isLush 
                ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F0FDF4] to-[#DCFCE7] border-[#22C55E] shadow-[0_0_30px_rgba(34,197,94,0.3)] text-[#0F172A]' 
                : 'bg-gradient-to-b from-[#182848] via-[#0E1A33] to-[#080E1C] border-[#2F69FF] shadow-[0_0_30px_rgba(47,105,255,0.4)] text-white'
            }`}>
              
              {/* Cartoon Sprite Back Button */}
              <button
                onClick={() => {
                  playSound('button');
                  setShowAiModal(false);
                }}
                className="absolute top-3.5 left-3.5 w-9 h-9 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform drop-shadow"
              >
                <img src={isLush ? "/assets/cartoon_ui/green/backward.png" : "/assets/cartoon_ui/blue/backward.png"} alt="Back" className="w-full h-full object-contain" />
              </button>

              {/* Close Button */}
              <button
                onClick={() => {
                  playSound('button');
                  setShowAiModal(false);
                }}
                className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
              >
                <img src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/blue/close.png"} alt="Close" className="w-full h-full object-contain" />
              </button>

              {/* Modal Title */}
              <div className="space-y-1 pt-3 pb-3">
                <h2 className={`text-xl sm:text-2xl font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                  BOT DIFFICULTY
                </h2>
                <p className={`text-xs ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                  Choose your AI opponent level for {game.name}
                </p>
              </div>

              {/* 3 Difficulty Cards */}
              <div className="space-y-2.5 my-3 text-left">
                {[
                  { 
                    id: 'easy', 
                    title: 'Apprentice AI', 
                    subtitle: '800 SR',
                    desc: 'Casual speed, occasional mistakes. Ideal for warmups.', 
                    icon: <Shield className="w-5 h-5 text-[#22C55E]" />,
                    color: 'border-[#22C55E]/40 hover:border-[#22C55E]'
                  },
                  { 
                    id: 'medium', 
                    title: 'Master AI', 
                    subtitle: '1400 SR',
                    desc: 'Tactical positional play, solid openings, punish errors.', 
                    icon: <Bot className="w-5 h-5 text-[#38BDF8]" />,
                    color: 'border-[#38BDF8]/50 hover:border-[#38BDF8]'
                  },
                  { 
                    id: 'hard', 
                    title: 'Grandmaster AI', 
                    subtitle: '2000 SR',
                    desc: 'Deep depth calculations, optimal endgame conversion.', 
                    icon: <Crown className="w-5 h-5 text-[#FACC15]" />,
                    color: 'border-[#FACC15]/50 hover:border-[#FACC15]'
                  },
                ].map((diff) => {
                  const isSelected = aiDifficulty === diff.id;
                  return (
                    <div
                      key={diff.id}
                      onClick={() => {
                        playSound('button');
                        setAiDifficulty(diff.id as any);
                      }}
                      className={`p-3.5 rounded-3xl border-2 cursor-pointer transition-all duration-200 flex items-center justify-between gap-3 select-none ${
                        isSelected
                          ? isLush
                            ? 'bg-white border-[#22C55E] shadow-[0_4px_20px_rgba(34,197,94,0.3)] scale-[1.02]'
                            : 'bg-gradient-to-r from-[#2563EB]/30 via-[#131F38] to-[#0E1424] border-[#38BDF8] shadow-[0_0_20px_rgba(56,189,248,0.4)] scale-[1.02]'
                          : isLush
                          ? 'bg-white/80 border-[#BBF7D0] hover:border-[#86EFAC]'
                          : `bg-[#080E1C]/90 ${diff.color} opacity-80`
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center flex-shrink-0 ${
                          isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#131F38] border-white/10'
                        }`}>
                          {diff.icon}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className={`text-xs sm:text-sm font-game uppercase tracking-wide ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{diff.title}</h4>
                            <span className={`text-[10px] font-mono font-bold ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                              • {diff.subtitle}
                            </span>
                          </div>
                          <p className={`text-[10px] pt-0.5 ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>{diff.desc}</p>
                        </div>
                      </div>

                      {isSelected && (
                        <div className="flex-shrink-0">
                          <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Selected" className="w-5 h-5 object-contain" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Launch Practice Match Button */}
              <div className="pt-3">
                <button
                  onClick={() => handleStartMatch(aiDifficulty)}
                  className="w-full py-4 px-4 game-pill-btn game-pill-green text-sm shadow-xl flex items-center justify-center gap-2.5 touch-target"
                >
                  <img src="/assets/cartoon_ui/blue/play.png" alt="Play" className="w-5 h-5 object-contain drop-shadow" />
                  <span>START PRACTICE MATCH</span>
                </button>
              </div>

            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Rules Modal */}
      {game && (
        <GameRulesModal
          isOpen={isRulesOpen}
          onClose={() => setIsRulesOpen(false)}
          title={`${game.name} Guide`}
          rules={gameRules}
        />
      )}
    </>
  );
}
