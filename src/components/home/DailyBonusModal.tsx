import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Clock, Flame, Trophy, Crown, Gift } from 'lucide-react';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import toast from 'react-hot-toast';

export interface DailyBonusModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentStreak: number;
  isClaimedToday: boolean;
  onClaimReward?: (reward: { type: 'nex' | 'skin' | 'none'; amount?: number; label: string }) => Promise<void>;
}

interface RouletteSlot {
  id: string;
  type: 'nex' | 'skin' | 'none';
  amount?: number;
  label: string;
  sublabel: string;
  bgGradient: [string, string];
  textColor: string;
}

const ROULETTE_SLOTS: RouletteSlot[] = [
  { id: 'nex_20', type: 'nex', amount: 20, label: '20 $NEX', sublabel: 'COINS', bgGradient: ['#10B981', '#047857'], textColor: '#FFFFFF' },
  { id: 'none', type: 'none', label: 'NO REWARD', sublabel: 'TRY AGAIN', bgGradient: ['#374151', '#1F2937'], textColor: '#E5E7EB' },
  { id: 'nex_50', type: 'nex', amount: 50, label: '50 $NEX', sublabel: 'COINS', bgGradient: ['#3B82F6', '#1D4ED8'], textColor: '#FFFFFF' },
  { id: 'skin', type: 'skin', label: 'NFT SKIN', sublabel: 'LOOT DROP', bgGradient: ['#A855F7', '#7E22CE'], textColor: '#FFFFFF' },
  { id: 'nex_75', type: 'nex', amount: 75, label: '75 $NEX', sublabel: 'COINS', bgGradient: ['#F59E0B', '#B45309'], textColor: '#FFFFFF' },
  { id: 'nex_100', type: 'nex', amount: 100, label: '100 $NEX', sublabel: 'JACKPOT', bgGradient: ['#E11D48', '#9F1239'], textColor: '#FEF08A' },
];

export default function DailyBonusModal({
  isOpen,
  onClose,
  currentStreak = 1,
  isClaimedToday = false,
  onClaimReward,
}: DailyBonusModalProps) {
  const { isLush } = useTheme();
  const [isSpinning, setIsSpinning] = useState(false);
  const [rotation, setRotation] = useState<number>(0);
  const [wonPrize, setWonPrize] = useState<RouletteSlot | null>(null);
  const [hasSpun, setHasSpun] = useState<boolean>(isClaimedToday);
  const [timeLeft, setTimeLeft] = useState<string>('00:00:00');
  const spinAudioIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setHasSpun(isClaimedToday);
  }, [isClaimedToday]);

  // Countdown timer to midnight UTC
  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      const nextReset = new Date();
      nextReset.setUTCHours(24, 0, 0, 0);
      const diff = nextReset.getTime() - now.getTime();

      if (diff <= 0) {
        setTimeLeft('READY NOW');
        return;
      }

      const h = String(Math.floor(diff / (1000 * 60 * 60))).padStart(2, '0');
      const m = String(Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))).padStart(2, '0');
      const s = String(Math.floor((diff % (1000 * 60)) / 1000)).padStart(2, '0');
      setTimeLeft(`${h}:${m}:${s}`);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleStartSpin = () => {
    if (isSpinning || hasSpun) return;
    setIsSpinning(true);
    setWonPrize(null);
    playSound('dice');

    // Pick random winning slot index (0 to 5)
    const targetIdx = Math.floor(Math.random() * ROULETTE_SLOTS.length);
    const sliceDeg = 360 / ROULETTE_SLOTS.length; // 60 deg
    const sliceMid = targetIdx * sliceDeg + sliceDeg / 2; // slice center angle
    
    // Calculate rotation so that the target slice aligns exactly with top pointer (0 deg / 12 o'clock)
    const extraSpins = 360 * 6; // 6 full rotations
    const targetStopAngle = (360 - sliceMid) % 360;
    const currentAngleMod = rotation % 360;
    const delta = (targetStopAngle - currentAngleMod + 360) % 360;
    const finalRotation = rotation + extraSpins + delta;

    setRotation(finalRotation);

    // Audio ticking simulation
    let tickCount = 0;
    const totalTicks = 28;
    const playTick = () => {
      playSound('button');
      tickCount++;
      if (tickCount < totalTicks) {
        const delay = 70 + (tickCount * tickCount * 0.4);
        spinAudioIntervalRef.current = setTimeout(playTick, delay);
      }
    };
    spinAudioIntervalRef.current = setTimeout(playTick, 80);

    // Conclude spin animation after 4.5 seconds
    setTimeout(() => {
      if (spinAudioIntervalRef.current) clearTimeout(spinAudioIntervalRef.current);
      const result = ROULETTE_SLOTS[targetIdx];
      setWonPrize(result);
      setIsSpinning(false);
      setHasSpun(true);

      if (result.type === 'none') {
        playSound('button');
        toast('No Reward this round! Better luck on your next daily spin.');
      } else {
        playSound('win');
        toast.success(`You Won ${result.label}!`, { duration: 5000 });
      }

      if (onClaimReward) {
        onClaimReward({ type: result.type, amount: result.amount, label: result.label });
      }
    }, 4500);
  };

  if (!isOpen) return null;

  // SVG dimensions for the circular roulette wheel
  const SIZE = 280;
  const CENTER = SIZE / 2;
  const RADIUS = 126;
  const SLICE_COUNT = ROULETTE_SLOTS.length;
  const SLICE_DEG = 360 / SLICE_COUNT;

  // Helper to convert polar to cartesian coordinates
  const polarToCartesian = (cx: number, cy: number, r: number, angleInDegrees: number) => {
    const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
    return {
      x: cx + r * Math.cos(angleInRadians),
      y: cy + r * Math.sin(angleInRadians),
    };
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 select-none transition-opacity">
        {/* Backdrop Click */}
        <div className="absolute inset-0" onClick={onClose} />

        {/* Roulette Machine Modal */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 15 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.9, opacity: 0, y: 15 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          style={{ willChange: 'transform, opacity' }}
          className={`relative z-10 w-full max-w-sm rounded-[32px] p-5 text-center overflow-hidden border-4 shadow-2xl transform-gpu ${
            isLush 
              ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F0FDF4] to-[#DCFCE7] border-[#22C55E] shadow-[0_0_30px_rgba(34,197,94,0.3)] text-[#0F172A]' 
              : 'bg-gradient-to-b from-[#182848] via-[#0E1A33] to-[#080E1C] border-[#FACC15] shadow-[0_0_30px_rgba(250,204,21,0.3)] text-white'
          }`}
        >
          {/* Header Ambient Glow */}
          <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-64 h-24 rounded-full blur-2xl pointer-events-none bg-[#FACC15]/25" />

          {/* Close Button */}
          <button
            onClick={() => {
              playSound('button');
              onClose();
            }}
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full flex items-center justify-center hover:scale-110 active:scale-90 transition-transform drop-shadow z-30"
          >
            <img src={isLush ? "/assets/cartoon_ui/green/close.png" : "/assets/cartoon_ui/blue/close.png"} alt="Close" className="w-full h-full object-contain" />
          </button>

          {/* Modal Header */}
          <div className="space-y-1 pt-1 pb-2">
            <h2 className="text-2xl sm:text-3xl font-black font-game uppercase tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-[#FACC15] via-[#FDE047] to-[#FEF08A] drop-shadow-md flex items-center justify-center gap-2">
              <span>LUCKY ROULETTE</span>
            </h2>
            <div className={`flex items-center justify-center gap-1.5 text-xs font-game font-bold ${
              isLush ? 'text-[#B45309]' : 'text-[#FDE047]'
            }`}>
              <Flame className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B]" />
              <span>Streak: {currentStreak} Days • Daily $NEX Spin</span>
            </div>
          </div>

          {/* 🎡 CIRCULAR ROULETTE WHEEL */}
          <div className="relative my-3 flex items-center justify-center">
            
            {/* Outer Golden Ring / Casino Frame */}
            <div className="relative w-[288px] h-[288px] rounded-full p-2 bg-gradient-to-br from-[#FACC15] via-[#B45309] to-[#FACC15] shadow-[0_0_35px_rgba(250,204,21,0.45)] border-4 border-[#78350F] flex items-center justify-center">
              
              {/* Outer Casino Stud Lights */}
              {Array.from({ length: 18 }).map((_, i) => {
                const angle = (i * 360) / 18;
                const pos = polarToCartesian(144, 144, 137, angle);
                return (
                  <div
                    key={`stud-${i}`}
                    className="absolute w-2 h-2 rounded-full bg-white shadow-[0_0_6px_#FFFFFF] border border-[#78350F]"
                    style={{
                      left: `${pos.x - 4}px`,
                      top: `${pos.y - 4}px`,
                    }}
                  />
                );
              })}

              {/* Rotating Wheel Container */}
              <div 
                className="w-full h-full rounded-full overflow-hidden"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: isSpinning ? 'transform 4.5s cubic-bezier(0.15, 0.9, 0.2, 1)' : 'none',
                }}
              >
                <svg
                  width={SIZE}
                  height={SIZE}
                  viewBox={`0 0 ${SIZE} ${SIZE}`}
                  className="w-full h-full"
                >
                  <defs>
                    {ROULETTE_SLOTS.map((slot) => (
                      <linearGradient
                        key={`grad-${slot.id}`}
                        id={`slot-grad-${slot.id}`}
                        x1="0%"
                        y1="0%"
                        x2="100%"
                        y2="100%"
                      >
                        <stop offset="0%" stopColor={slot.bgGradient[0]} />
                        <stop offset="100%" stopColor={slot.bgGradient[1]} />
                      </linearGradient>
                    ))}
                  </defs>

                  {/* Draw 6 Slices */}
                  {ROULETTE_SLOTS.map((slot, idx) => {
                    const startAngle = idx * SLICE_DEG;
                    const endAngle = (idx + 1) * SLICE_DEG;
                    const midAngle = startAngle + SLICE_DEG / 2;

                    const p1 = polarToCartesian(CENTER, CENTER, RADIUS, startAngle);
                    const p2 = polarToCartesian(CENTER, CENTER, RADIUS, endAngle);

                    const pathData = `
                      M ${CENTER} ${CENTER}
                      L ${p1.x} ${p1.y}
                      A ${RADIUS} ${RADIUS} 0 0 1 ${p2.x} ${p2.y}
                      Z
                    `;

                    return (
                      <g key={slot.id}>
                        {/* Slice Path */}
                        <path
                          d={pathData}
                          fill={`url(#slot-grad-${slot.id})`}
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />

                        {/* High-Contrast Bold Slice Text (Oriented Radially) */}
                        <g transform={`translate(${CENTER}, ${CENTER}) rotate(${midAngle}) translate(0, -${RADIUS * 0.62})`}>
                          <text
                            x="0"
                            y="-4"
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={slot.textColor}
                            fontSize="13"
                            fontWeight="900"
                            fontFamily="var(--font-game, 'Fredoka', 'Lilita One', sans-serif)"
                            letterSpacing="0.5"
                            stroke="#000000"
                            strokeWidth="1.2"
                            paintOrder="stroke fill"
                          >
                            {slot.label}
                          </text>
                          {slot.sublabel && (
                            <text
                              x="0"
                              y="10"
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill={slot.textColor}
                              fillOpacity="0.9"
                              fontSize="8.5"
                              fontWeight="800"
                              fontFamily="var(--font-mono, monospace)"
                              letterSpacing="1"
                              stroke="#000000"
                              strokeWidth="0.6"
                              paintOrder="stroke fill"
                            >
                              {slot.sublabel}
                            </text>
                          )}
                        </g>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Center Golden Hub Pin */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-14 h-14 rounded-full bg-gradient-to-b from-[#FDE047] via-[#F59E0B] to-[#78350F] p-1 shadow-2xl border-2 border-white flex items-center justify-center">
                  <div className="w-full h-full rounded-full bg-gradient-to-b from-[#0E1A33] to-[#080E1C] flex items-center justify-center border border-[#FACC15]">
                    <span className="text-xs font-black font-game text-[#FACC15] tracking-wider">
                      {isSpinning ? '...' : 'SPIN'}
                    </span>
                  </div>
                </div>
              </div>

            </div>

            {/* 📍 Top Flapper / Pointer Indicator (at 12 o'clock, pointing down into the winning slice) */}
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.8)]">
              <svg width="28" height="32" viewBox="0 0 28 32">
                <polygon
                  points="14,30 2,4 26,4"
                  fill="#FACC15"
                  stroke="#78350F"
                  strokeWidth="2.5"
                />
                <circle cx="14" cy="10" r="4" fill="#FFFFFF" />
              </svg>
            </div>
          </div>

          {/* Prize Win Banner */}
          {wonPrize && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={`p-2.5 rounded-2xl border my-2 flex items-center justify-center gap-2 font-game text-xs shadow-md ${
                wonPrize.type === 'none'
                  ? 'bg-gray-800/90 border-gray-600 text-gray-300'
                  : 'bg-emerald-950/90 border-emerald-500 text-emerald-200'
              }`}
            >
              <Sparkles className="w-4 h-4 text-[#FACC15]" />
              <span>Result: {wonPrize.type === 'none' ? 'No Reward this time' : `+${wonPrize.label} Awarded!`}</span>
            </motion.div>
          )}

          {/* Spin / Action CTA */}
          <div className="pt-2 space-y-2.5">
            {!hasSpun ? (
              <button
                disabled={isSpinning}
                onClick={handleStartSpin}
                className="game-pill-btn game-pill-gold w-full py-3.5 text-sm font-black shadow-xl flex items-center justify-center gap-2 active:scale-95 disabled:opacity-60 transition-transform"
              >
                <img src="/assets/cartoon_ui/yellow/star.png" alt="Spin" className="w-6 h-6 object-contain filter drop-shadow" />
                <span>{isSpinning ? 'Roulette Spinning...' : 'SPIN THE ROULETTE!'}</span>
              </button>
            ) : (
              <div className={`py-3 px-4 rounded-2xl border font-game text-xs flex items-center justify-center gap-2 shadow-inner ${
                isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' : 'bg-[#131F38] border-[#1E293B] text-[#22C55E]'
              }`}>
                <img src={isLush ? "/assets/cartoon_ui/green/check.png" : "/assets/cartoon_ui/blue/check.png"} alt="Done" className="w-5 h-5 object-contain" />
                <span>Today&apos;s Daily Spin Completed!</span>
              </div>
            )}

            {/* Next Reset Countdown */}
            <div className={`flex items-center justify-center gap-1.5 text-[11px] font-mono font-bold tracking-wider pt-0.5 ${
              isLush ? 'text-[#166534]' : 'text-[#A0AEC0]'
            }`}>
              <Clock className="w-3.5 h-3.5" />
              <span>NEXT SPIN IN {timeLeft}</span>
            </div>
          </div>

        </motion.div>
      </div>
    </AnimatePresence>
  );
}
