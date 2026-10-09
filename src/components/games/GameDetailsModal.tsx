import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, 
  Users, 
  Gamepad2, 
  Trophy, 
  Clock, 
  Zap, 
  Bot, 
  Swords, 
  ShieldCheck, 
  ChevronRight,
  Sparkles
} from 'lucide-react';
import Button from '@/components/ui/Button';
import { useRouter } from 'next/router';

export interface GameDetails {
  id: string;
  name: string;
  category: string;
  image: string;
  players: string;
  plays: string;
  elo: number;
  description: string;
  rules: string[];
}

export interface GameDetailsModalProps {
  game: GameDetails | null;
  isOpen: boolean;
  onClose: () => void;
}

export default function GameDetailsModal({
  game,
  isOpen,
  onClose,
}: GameDetailsModalProps) {
  const router = useRouter();
  const [selectedMode, setSelectedMode] = useState<'ranked' | 'casual' | 'bot'>('ranked');
  const [selectedTime, setSelectedTime] = useState<'2m' | '5m' | '10m'>('5m');
  const [selectedStake, setSelectedStake] = useState<string>('Free');

  if (!game) return null;

  const handleStartGame = () => {
    onClose();
    router.push(`/game/${game.id}?mode=${selectedMode}&time=${selectedTime}&stake=${selectedStake}`);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/80"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-md bg-[#080C14] border-t sm:border border-[#1E293B] rounded-t-3xl sm:rounded-3xl max-h-[90vh] overflow-y-auto z-10 p-5 space-y-4 text-white shadow-2xl font-sans transform-gpu"
          >
            {/* Header / Close button */}
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-[#2F69FF] uppercase tracking-wider bg-[#0E1424] px-3 py-1 rounded-lg border border-[#1E293B]">
                {game.category}
              </span>
              <button
                onClick={onClose}
                className="p-1.5 rounded-xl bg-[#0E1424] border border-[#1E293B] text-[#A0AEC0] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3D Game Banner & Title */}
            <div className="w-full h-36 rounded-2xl overflow-hidden bg-[#080C14] border border-[#1E293B] relative">
              <img
                src={game.image}
                alt={game.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#080C14] via-transparent to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                <div>
                  <h2 className="text-xl font-bold text-white">{game.name}</h2>
                  <p className="text-xs text-[#A0AEC0]">{game.description}</p>
                </div>
                <span className="text-xs font-bold text-[#FACC15] bg-[#0E1424]/90 px-2.5 py-1 rounded-lg border border-[#1E293B] flex items-center gap-1">
                  <Trophy className="w-3 h-3 text-[#FACC15]" /> Elo {game.elo}
                </span>
              </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] flex items-center gap-2.5">
                <Users className="w-4 h-4 text-[#2F69FF]" />
                <div>
                  <span className="text-[10px] text-[#6B7280] block">Active Players</span>
                  <span className="text-xs font-bold text-white">{game.players}</span>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0E1424] border border-[#1E293B] flex items-center gap-2.5">
                <Gamepad2 className="w-4 h-4 text-[#22C55E]" />
                <div>
                  <span className="text-[10px] text-[#6B7280] block">Total Matches</span>
                  <span className="text-xs font-bold text-white">{game.plays}</span>
                </div>
              </div>
            </div>

            {/* 1. Mode Selector */}
            <div className="space-y-1.5 text-left">
              <label className="text-xs font-bold text-white uppercase tracking-wider">
                Select Game Mode
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'ranked', label: 'Ranked', icon: Swords, desc: '1v1 Elo' },
                  { id: 'casual', label: 'Casual', icon: Sparkles, desc: 'Friendly' },
                  { id: 'bot', label: 'Practice', icon: Bot, desc: 'Vs AI Bot' },
                ].map((mode) => {
                  const Icon = mode.icon;
                  const isSelected = selectedMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      onClick={() => setSelectedMode(mode.id as any)}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        isSelected
                          ? 'bg-[#2F69FF] border-[#2F69FF] text-white shadow-sm'
                          : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0] hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 mx-auto mb-1" />
                      <div className="text-xs font-bold">{mode.label}</div>
                      <div className={`text-[10px] ${isSelected ? 'text-white/80' : 'text-[#6B7280]'}`}>
                        {mode.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Match Time / Pace */}
            <div className="space-y-1.5 text-left">
              <label className="text-xs font-bold text-white uppercase tracking-wider">
                Clock Format
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: '2m', label: '2m Blitz', desc: 'Fast' },
                  { id: '5m', label: '5m Rapid', desc: 'Standard' },
                  { id: '10m', label: '10m Classic', desc: 'Strategic' },
                ].map((time) => {
                  const isSelected = selectedTime === time.id;
                  return (
                    <button
                      key={time.id}
                      onClick={() => setSelectedTime(time.id as any)}
                      className={`p-2 rounded-xl border text-center transition-all ${
                        isSelected
                          ? 'bg-[#131C31] border-[#2F69FF] text-white'
                          : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0]'
                      }`}
                    >
                      <div className="text-xs font-bold text-white">{time.label}</div>
                      <div className="text-[10px] text-[#6B7280]">{time.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Stakes Selection */}
            <div className="space-y-1.5 text-left">
              <label className="text-xs font-bold text-white uppercase tracking-wider">
                Entry Stake
              </label>
              <div className="grid grid-cols-4 gap-2">
                {['Free', '1 USDC', '5 USDC', '10 USDC'].map((stake) => {
                  const isSelected = selectedStake === stake;
                  return (
                    <button
                      key={stake}
                      onClick={() => setSelectedStake(stake)}
                      className={`py-2 rounded-xl border text-xs font-semibold transition-all ${
                        isSelected
                          ? 'bg-[#2F69FF] border-[#2F69FF] text-white'
                          : 'bg-[#0E1424] border-[#1E293B] text-[#A0AEC0] hover:text-white'
                      }`}
                    >
                      {stake}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Quick Rules Overview */}
            <div className="p-3 rounded-xl bg-[#0E1424] border border-[#1E293B] text-left space-y-1.5">
              <span className="text-[11px] font-bold text-[#A0AEC0] uppercase tracking-wider block">
                Game Rules
              </span>
              <ul className="text-xs text-[#6B7280] space-y-1">
                {game.rules.map((rule, idx) => (
                  <li key={idx} className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2F69FF]" />
                    {rule}
                  </li>
                ))}
              </ul>
            </div>

            {/* Action CTA Button */}
            <div className="pt-2">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={handleStartGame}
              >
                Find Match • {selectedMode.toUpperCase()}
              </Button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
