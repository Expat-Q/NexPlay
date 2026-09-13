import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Pause, 
  Volume2, 
  VolumeX, 
  Sparkles, 
  Ticket, 
  Handshake, 
  Trophy, 
  Share2, 
  Flame, 
  ExternalLink,
  Maximize2
} from 'lucide-react';
import { playSound } from '@/utils/sound';
import GameSprite from '@/components/ui/GameSprite';
import { useTheme } from '@/providers/ThemeProvider';

interface CollabWlAnnouncementVideoProps {
  onOpenCollabModal?: () => void;
  onHostWlTournament?: () => void;
  className?: string;
}

export default function CollabWlAnnouncementVideo({
  onOpenCollabModal,
  onHostWlTournament,
  className = '',
}: CollabWlAnnouncementVideoProps) {
  const { isLush } = useTheme();
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [activeSlide, setActiveSlide] = useState<0 | 1 | 2>(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animFrameRef = useRef<number | null>(null);

  // Auto-rotate announcement highlights
  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => ((prev + 1) % 3) as 0 | 1 | 2);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  // Cybernetic Web3 Particle & Hologram Canvas Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = canvas.offsetWidth || 480);
    let height = (canvas.height = canvas.offsetHeight || 260);

    const resize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth || 480;
      height = canvas.height = canvas.offsetHeight || 260;
    };
    window.addEventListener('resize', resize);

    // Particle nodes for high-tech battle network
    const particles: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      color: string;
      alpha: number;
    }[] = [];

    const colors = isLush 
      ? ['#22C55E', '#16A34A', '#FACC15', '#38BDF8', '#4ADE80'] 
      : ['#00E5FF', '#38BDF8', '#818CF8', '#EC4899', '#FACC15'];

    for (let i = 0; i < 45; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.9,
        vy: (Math.random() - 0.5) * 0.9,
        size: Math.random() * 2.5 + 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: Math.random() * 0.7 + 0.3,
      });
    }

    let time = 0;

    const render = () => {
      if (!isPlaying) {
        animFrameRef.current = requestAnimationFrame(render);
        return;
      }

      time += 0.03;
      ctx.clearRect(0, 0, width, height);

      // 1. Dynamic Cyber Grid & Radial Glow
      const grad = ctx.createRadialGradient(
        width / 2, height / 2, 10,
        width / 2, height / 2, width * 0.7
      );
      if (isLush) {
        grad.addColorStop(0, 'rgba(34, 197, 94, 0.22)');
        grad.addColorStop(0.5, 'rgba(16, 185, 129, 0.08)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        grad.addColorStop(0, 'rgba(0, 229, 255, 0.25)');
        grad.addColorStop(0.4, 'rgba(129, 140, 248, 0.12)');
        grad.addColorStop(1, 'rgba(7, 13, 27, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // 2. Animated Pulse Rings (WL Portal Effect)
      const ringRadius = 45 + Math.sin(time * 2) * 12;
      ctx.save();
      ctx.beginPath();
      ctx.arc(width * 0.82, height * 0.45, ringRadius, 0, Math.PI * 2);
      ctx.strokeStyle = isLush ? 'rgba(34, 197, 94, 0.35)' : 'rgba(0, 229, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.stroke();

      const ringRadius2 = 30 + Math.cos(time * 2.5) * 8;
      ctx.beginPath();
      ctx.arc(width * 0.82, height * 0.45, ringRadius2, 0, Math.PI * 2);
      ctx.strokeStyle = isLush ? 'rgba(234, 179, 8, 0.4)' : 'rgba(236, 72, 153, 0.5)';
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      ctx.stroke();
      ctx.restore();

      // 3. Render and Connect Particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.fill();
        ctx.globalAlpha = 1.0;

        // Connect nearby nodes
        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 65) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = p.color;
            ctx.globalAlpha = (1 - dist / 65) * 0.25;
            ctx.lineWidth = 0.8;
            ctx.stroke();
            ctx.globalAlpha = 1.0;
          }
        }
      }

      // 4. Floating Holographic Cyber Badges
      const floatY = Math.sin(time * 1.8) * 6;
      ctx.save();
      ctx.translate(width * 0.82, height * 0.45 + floatY);
      ctx.rotate(time * 0.2);
      ctx.beginPath();
      ctx.rect(-18, -18, 36, 36);
      ctx.strokeStyle = isLush ? '#16A34A' : '#38BDF8';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      animFrameRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isPlaying, isLush]);

  const toggleAudio = () => {
    setIsMuted(!isMuted);
    playSound('button');
  };

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
    playSound('button');
  };

  return (
    <div className={`rounded-3xl border-2 overflow-hidden shadow-2xl relative select-none transition-all ${
      isLush 
        ? 'bg-gradient-to-br from-white via-[#F0FDF4] to-[#DCFCE7] border-[#86EFAC] text-[#0F172A] shadow-[0_8px_30px_rgba(22,101,52,0.15)]' 
        : 'bg-gradient-to-br from-[#0B132B] via-[#070D1B] to-[#040813] border-[#38BDF8]/50 text-white shadow-[0_0_30px_rgba(0,229,255,0.2)]'
    } ${className}`}>

      {/* Background Animated Video Canvas */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full object-cover" />
        
        {/* Subtle Cyber Grid Overlay */}
        <div 
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage: `linear-gradient(to right, ${isLush ? '#16a34a' : '#38bdf8'} 1px, transparent 1px), linear-gradient(to bottom, ${isLush ? '#16a34a' : '#38bdf8'} 1px, transparent 1px)`,
            backgroundSize: '24px 24px'
          }}
        />

        {/* Ambient Top Glow */}
        <div className={`absolute -top-16 -left-16 w-56 h-56 rounded-full blur-[70px] pointer-events-none ${
          isLush ? 'bg-[#22C55E]/30' : 'bg-[#00E5FF]/25'
        }`} />
        <div className={`absolute -bottom-16 -right-16 w-56 h-56 rounded-full blur-[70px] pointer-events-none ${
          isLush ? 'bg-[#EAB308]/20' : 'bg-[#EC4899]/25'
        }`} />
      </div>

      {/* Video Player Header Bar */}
      <div className="relative z-10 px-4 pt-3.5 pb-2 flex items-center justify-between border-b border-black/5 dark:border-white/10">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/20 border border-red-500/40 text-red-400 text-[9px] font-black uppercase tracking-wider animate-pulse">
            <span className="w-2 h-2 rounded-full bg-red-500 inline-block animate-ping" />
            <span>LIVE ANNOUNCEMENT</span>
          </div>

          <div className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${
            isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' : 'bg-[#00E5FF]/15 border-[#00E5FF]/40 text-[#00E5FF]'
          }`}>
            STUDIO SPOTLIGHT
          </div>
        </div>

        {/* Video Control Buttons */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={togglePlay}
            className={`p-1.5 rounded-xl border backdrop-blur-md transition-all active:scale-95 ${
              isLush ? 'bg-white/80 border-[#BBF7D0] text-[#166534] hover:bg-[#DCFCE7]' : 'bg-black/60 border-white/20 text-white hover:bg-white/10'
            }`}
            title={isPlaying ? 'Pause Animation' : 'Play Animation'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-[#22C55E]" />}
          </button>
          
          <button
            onClick={toggleAudio}
            className={`p-1.5 rounded-xl border backdrop-blur-md transition-all active:scale-95 ${
              isLush ? 'bg-white/80 border-[#BBF7D0] text-[#166534] hover:bg-[#DCFCE7]' : 'bg-black/60 border-white/20 text-white hover:bg-white/10'
            }`}
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5 opacity-60" /> : <Volume2 className="w-3.5 h-3.5 text-[#38BDF8]" />}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 p-4 space-y-3.5">
        
        {/* Dynamic Slide Cards */}
        {activeSlide === 0 && (
          <div className="space-y-1.5 animate-fadeIn">
            <div className="flex items-center gap-2">
              <span className="text-xl">🤝</span>
              <span className={`text-[11px] font-game uppercase tracking-widest ${isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'}`}>
                Cross-Community Wars
              </span>
            </div>
            <h3 className={`text-base sm:text-lg font-game uppercase leading-tight ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              COLLAB TOURNAMENTS &<br />
              <span className={isLush ? 'text-[#15803D]' : 'bg-gradient-to-r from-[#00E5FF] via-[#818CF8] to-[#F43F5E] bg-clip-text text-transparent'}>
                WHITELIST (WL) DROPS
              </span>
            </h3>
            <p className={`text-xs leading-relaxed max-w-[90%] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
              Partner with top NFT collections to host cross-community battles on Base. Reward winning holders with guaranteed project WL spots!
            </p>
          </div>
        )}

        {activeSlide === 1 && (
          <div className="space-y-1.5 animate-fadeIn">
            <div className="flex items-center gap-2">
              <span className="text-xl">🎟️</span>
              <span className={`text-[11px] font-game uppercase tracking-widest ${isLush ? 'text-[#15803D]' : 'text-[#FACC15]'}`}>
                Guaranteed Spot Allocation
              </span>
            </div>
            <h3 className={`text-base sm:text-lg font-game uppercase leading-tight ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              REWARD WINNERS WITH<br />
              <span className={isLush ? 'text-[#B45309]' : 'bg-gradient-to-r from-[#FACC15] via-[#FB923C] to-[#E11D48] bg-clip-text text-transparent'}>
                EXCLUSIVE WL PRIZES
              </span>
            </h3>
            <p className={`text-xs leading-relaxed max-w-[90%] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
              Allocate 5 to 50+ Whitelist spots directly in the tournament creator. Auto-generate viral X (Twitter) & Discord announcement graphics.
            </p>
          </div>
        )}

        {activeSlide === 2 && (
          <div className="space-y-1.5 animate-fadeIn">
            <div className="flex items-center gap-2">
              <span className="text-xl">⚔️</span>
              <span className={`text-[11px] font-game uppercase tracking-widest ${isLush ? 'text-[#15803D]' : 'text-[#EC4899]'}`}>
                3D Gaming Showdown
              </span>
            </div>
            <h3 className={`text-base sm:text-lg font-game uppercase leading-tight ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
              CHESS • CHECKERS • LUDO<br />
              <span className={isLush ? 'text-[#15803D]' : 'bg-gradient-to-r from-[#EC4899] via-[#818CF8] to-[#00E5FF] bg-clip-text text-transparent'}>
                4-WAY COMMUNITY BATTLES
              </span>
            </h3>
            <p className={`text-xs leading-relaxed max-w-[90%] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
              Equip authentic NFT avatars on all 4 board quadrants. Compete on single elimination knockout brackets or open community ladders.
            </p>
          </div>
        )}

        {/* Live Metrics Ticker Pills */}
        <div className="grid grid-cols-3 gap-1.5 pt-1">
          <div className={`p-2 rounded-2xl border text-center ${
            isLush ? 'bg-white/80 border-[#BBF7D0]' : 'bg-black/40 border-white/10'
          }`}>
            <div className="text-[8px] uppercase tracking-wider text-gray-400">COLLABS</div>
            <div className={`text-xs font-black font-mono ${isLush ? 'text-[#15803D]' : 'text-[#00E5FF]'}`}>28+ LIVE</div>
          </div>

          <div className={`p-2 rounded-2xl border text-center ${
            isLush ? 'bg-white/80 border-[#BBF7D0]' : 'bg-black/40 border-white/10'
          }`}>
            <div className="text-[8px] uppercase tracking-wider text-gray-400">WL SPOTS</div>
            <div className={`text-xs font-black font-mono ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`}>350+ DROPPED</div>
          </div>

          <div className={`p-2 rounded-2xl border text-center ${
            isLush ? 'bg-white/80 border-[#BBF7D0]' : 'bg-black/40 border-white/10'
          }`}>
            <div className="text-[8px] uppercase tracking-wider text-gray-400">CHAINS</div>
            <div className={`text-xs font-black font-mono ${isLush ? 'text-[#0F172A]' : 'text-[#EC4899]'}`}>BASE • INK</div>
          </div>
        </div>

        {/* Slide Progress Dots */}
        <div className="flex items-center justify-center gap-1.5 py-1">
          {[0, 1, 2].map((idx) => (
            <button
              key={idx}
              onClick={() => {
                setActiveSlide(idx as 0 | 1 | 2);
                playSound('button');
              }}
              className={`h-1.5 rounded-full transition-all ${
                activeSlide === idx 
                  ? isLush ? 'w-6 bg-[#16A34A]' : 'w-6 bg-[#00E5FF]' 
                  : 'w-1.5 bg-gray-400/40 hover:bg-gray-400'
              }`}
            />
          ))}
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              playSound('button');
              onOpenCollabModal?.();
            }}
            className={`py-3 px-3 rounded-2xl text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition-all ${
              isLush 
                ? 'bg-gradient-to-r from-[#22C55E] to-[#16A34A] text-white shadow-[0_4px_14px_rgba(22,163,74,0.35)]' 
                : 'bg-gradient-to-r from-[#00E5FF] via-[#0284C7] to-[#2563EB] text-white shadow-[0_0_18px_rgba(0,229,255,0.4)] border border-cyan-300/40'
            }`}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Announce Collab & WL</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playSound('button');
              onHostWlTournament?.();
            }}
            className={`py-3 px-3 rounded-2xl text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition-all ${
              isLush 
                ? 'bg-white border-2 border-[#BBF7D0] text-[#15803D] hover:bg-[#F0FDF4]' 
                : 'bg-[#1E293B]/80 hover:bg-[#1E293B] border border-white/20 text-white'
            }`}
          >
            <Ticket className="w-3.5 h-3.5 text-[#FACC15]" />
            <span>Host WL Cup</span>
          </button>
        </div>

      </div>
    </div>
  );
}
