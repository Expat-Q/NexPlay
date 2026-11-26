import React, { useMemo, useRef, useEffect, useState } from 'react';
import { 
  ShieldCheck, 
  Trophy, 
  Cpu, 
  ExternalLink, 
  Swords, 
  Sparkles, 
  Flame, 
  Crown, 
  Rotate3d, 
  Layers
} from 'lucide-react';
import type { RelicVoucher, RelicMovePoint } from '@/lib/relicClient';
import { useTheme } from '@/providers/ThemeProvider';

export interface MoveTrajectoryRelicCardProps {
  voucher?: RelicVoucher | null;
  tapeName?: string | null;
  gameKey?: string;
  onMint?: () => void;
  isMinting?: boolean;
  mintedTxHash?: string | null;
  isTournament?: boolean;
  isDraw?: boolean;
  liveMoves?: Array<{ from: [number, number] | string; to: [number, number] | string; isCapture?: boolean }>;
}

export default function MoveTrajectoryRelicCard({
  voucher,
  tapeName,
  gameKey = 'checkers',
  onMint,
  isMinting,
  mintedTxHash,
  isTournament = false,
  isDraw = false,
  liveMoves,
}: MoveTrajectoryRelicCardProps) {
  const { isLush } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Rotation references for smooth 60fps drag & orbit
  const rotYRef = useRef(0.45);
  const rotXRef = useRef(0.25);
  const isDraggingRef = useRef(false);
  const lastMousePosRef = useRef({ x: 0, y: 0 });
  const animFrameRef = useRef<number | null>(null);

  // Tier Classification & Color Themes
  // Tier 1: Tournament Champion (Radiant Gold)
  // Tier 2: 1v1 Arena Conquest (Vivid Jade & Mint)
  // Tier 3/4: Stalemate / Draw (Silver & Diamond Ice-White)
  const tier: 1 | 2 | 3 | 4 = isTournament
    ? (isDraw ? 3 : 1)
    : (isDraw ? 4 : 2);

  const TIER_THEMES = {
    1: {
      name: 'TIER I • TOURNAMENT CHAMPION',
      cardBorder: isLush ? 'border-[#F59E0B]' : 'border-[#F59E0B]/80',
      badgeBg: isLush ? 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]' : 'bg-[#F59E0B]/20 text-[#FBBF24] border-[#F59E0B]/50',
      accentText: isLush ? 'text-[#B45309]' : 'text-[#FBBF24]',
      glowColor: 'rgba(245, 158, 11, 0.35)',
      primaryRgb: '245, 158, 11',    // Sovereign Gold
      highlightRgb: '254, 240, 138', // Pale Solar Core
      btnBg: 'bg-gradient-to-r from-[#D97706] via-[#B45309] to-[#F59E0B] text-black font-black shadow-[0_4px_20px_rgba(245,158,11,0.4)]',
      icon: Trophy,
    },
    2: {
      name: 'TIER II • ARENA CONQUEST',
      cardBorder: isLush ? 'border-[#22C55E]' : 'border-[#10B981]/80',
      badgeBg: isLush ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' : 'bg-[#10B981]/20 text-[#34D399] border-[#10B981]/50',
      accentText: isLush ? 'text-[#15803D]' : 'text-[#34D399]',
      glowColor: 'rgba(16, 185, 129, 0.35)',
      primaryRgb: '16, 185, 129',    // Vivid Jade
      highlightRgb: '167, 243, 208', // Crisp Mint Core
      btnBg: 'bg-gradient-to-r from-[#059669] via-[#10B981] to-[#34D399] text-black font-black shadow-[0_4px_20px_rgba(16,185,129,0.4)]',
      icon: Swords,
    },
    3: {
      name: 'TIER III • TOURNAMENT STALEMATE',
      cardBorder: isLush ? 'border-[#0284C7]' : 'border-[#38BDF8]/80',
      badgeBg: isLush ? 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]' : 'bg-[#0284C7]/20 text-[#38BDF8] border-[#0284C7]/50',
      accentText: isLush ? 'text-[#0369A1]' : 'text-[#38BDF8]',
      glowColor: 'rgba(56, 189, 248, 0.35)',
      primaryRgb: '56, 189, 248',    // Glacier Blue
      highlightRgb: '240, 249, 255', // Ice-White
      btnBg: 'bg-gradient-to-r from-[#0284C7] to-[#38BDF8] text-black font-black shadow-[0_4px_20px_rgba(56,189,248,0.4)]',
      icon: ShieldCheck,
    },
    4: {
      name: 'TIER IV • ARENA STALEMATE',
      cardBorder: isLush ? 'border-[#94A3B8]' : 'border-[#64748B]/80',
      badgeBg: isLush ? 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]' : 'bg-white/10 text-gray-300 border-white/20',
      accentText: isLush ? 'text-[#475569]' : 'text-gray-300',
      glowColor: 'rgba(255, 255, 255, 0.25)',
      primaryRgb: '226, 232, 240',   // Pure Silver
      highlightRgb: '255, 255, 255', // Pure White
      btnBg: 'bg-gradient-to-r from-[#475569] to-[#64748B] text-white font-black shadow-[0_4px_20px_rgba(100,116,139,0.4)]',
      icon: Cpu,
    },
  }[tier];

  const TierIcon = TIER_THEMES.icon;

  // Process moves: isolate winner's trajectory and compress into macro keyframes
  const { keyframes, totalMovesCount, totalJumps, totalKings } = useMemo(() => {
    const parseCoord = (raw: any): [number, number] | null => {
      if (!raw) return null;
      if (Array.isArray(raw) && raw.length >= 2) {
        return [Number(raw[1]), Number(raw[0])]; // col, row
      }
      if (typeof raw === 'string' && raw.length >= 2) {
        if (raw.includes(',')) {
          const parts = raw.split(',');
          return [Number(parts[1]), Number(parts[0])];
        }
        const col = raw.toLowerCase().charCodeAt(0) - 97;
        const row = 8 - parseInt(raw[1], 10);
        if (!isNaN(col) && !isNaN(row)) return [col, row];
      }
      return null;
    };

    let rawItems: any[] = [];
    if (liveMoves && liveMoves.length > 0) {
      rawItems = liveMoves;
    } else if (voucher?.moveHistory && Array.isArray(voucher.moveHistory) && voucher.moveHistory.length > 0) {
      rawItems = voucher.moveHistory;
    } else if (voucher?.trajectory && voucher.trajectory.length >= 10) {
      const hex = voucher.trajectory.slice(2);
      for (let i = 0; i < hex.length; i += 8) {
        if (i + 8 <= hex.length) {
          const fX = parseInt(hex.slice(i, i + 2), 16) % 8;
          const fY = parseInt(hex.slice(i + 2, i + 4), 16) % 8;
          const tX = parseInt(hex.slice(i + 4, i + 6), 16) % 8;
          const tY = parseInt(hex.slice(i + 6, i + 8), 16) % 8;
          rawItems.push({ from: [fY, fX], to: [tY, tX] });
        }
      }
    }

    // Filter to winner's trajectory:
    // Every even index (0, 2, 4...) represents the protagonist/player's decisive path
    const winnerMoves: Array<{ col: number; row: number; isJump: boolean; isKing: boolean }> = [];
    let jumps = 0;
    let kings = 0;

    rawItems.forEach((item, idx) => {
      const from = parseCoord(item.from);
      const to = parseCoord(item.to);
      if (!from || !to) return;

      const [fCol, fRow] = from;
      const [tCol, tRow] = to;
      const isJump = Math.abs(tRow - fRow) > 1 || Math.abs(tCol - fCol) > 1 || Boolean(item.isCapture);
      const isKing = tRow === 0 || tRow === 7;

      if (isJump) jumps++;
      if (isKing) kings++;

      // In multiplayer / bot games, filter out odd moves to keep a single harmonious spine
      if (idx % 2 === 0 || idx === rawItems.length - 1) {
        winnerMoves.push({
          col: tCol,
          row: tRow,
          isJump,
          isKing,
        });
      }
    });

    // Compress into 6 to 8 macro control keyframes (avoiding chaotic 80-point zig-zags)
    const points: Array<{ x: number; y: number; z: number; isJump: boolean; isKing: boolean }> = [];

    if (winnerMoves.length === 0) {
      // Default harmonious generative ribbon
      for (let i = 0; i < 7; i++) {
        const u = i / 6;
        const angle = u * Math.PI * 2.2;
        points.push({
          x: Math.cos(angle) * 0.42,
          y: Math.sin(angle * 1.5) * 0.35,
          z: (u - 0.5) * 1.2,
          isJump: i === 2 || i === 4,
          isKing: i === 6,
        });
      }
    } else {
      const numKeyframes = Math.min(8, Math.max(5, Math.floor(winnerMoves.length / 4)));
      for (let k = 0; k < numKeyframes; k++) {
        const moveIdx = Math.min(
          winnerMoves.length - 1,
          Math.floor((k / (numKeyframes - 1)) * (winnerMoves.length - 1))
        );
        const m = winnerMoves[moveIdx];
        // Normalized coordinates in [-0.55, 0.55] space (generous breathing room)
        const x = ((m.col - 3.5) / 3.5) * 0.55;
        const y = ((m.row - 3.5) / 3.5) * 0.55;
        const z = ((k / (numKeyframes - 1)) - 0.5) * 1.1;

        points.push({
          x,
          y,
          z,
          isJump: m.isJump,
          isKing: m.isKing,
        });
      }
    }

    return {
      keyframes: points,
      totalMovesCount: rawItems.length,
      totalJumps: jumps,
      totalKings: kings,
    };
  }, [voucher, liveMoves]);

  // 3D Parametric Wire Sculpture Renderer (Canvas 60fps)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Retina display scaling
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 320;
    const height = canvas.clientHeight || 320;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Cubic Catmull-Rom spline interpolation along macro keyframes
    const sampleCount = 65; // High resolution, smooth continuous spine
    const spine: Array<{ x: number; y: number; z: number; twist: number; width: number }> = [];

    const catmullRom = (p0: number, p1: number, p2: number, p3: number, t: number) => {
      const v0 = (p2 - p0) * 0.5;
      const v1 = (p3 - p1) * 0.5;
      const t2 = t * t;
      const t3 = t * t2;
      return (2 * p1 - 2 * p2 + v0 + v1) * t3 +
             (-3 * p1 + 3 * p2 - 2 * v0 - v1) * t2 +
             v0 * t + p1;
    };

    // Calculate total smooth torsion (2 to 4 gentle, sweeping folds like Image 1)
    const baseRotations = 1.6 + Math.min(2.2, totalJumps * 0.25);

    for (let i = 0; i < sampleCount; i++) {
      const u = (i / (sampleCount - 1)) * (keyframes.length - 1);
      const idx = Math.min(Math.floor(u), keyframes.length - 2);
      const t = u - idx;

      const p0 = keyframes[Math.max(0, idx - 1)];
      const p1 = keyframes[idx];
      const p2 = keyframes[idx + 1];
      const p3 = keyframes[Math.min(keyframes.length - 1, idx + 2)];

      const x = catmullRom(p0.x, p1.x, p2.x, p3.x, t);
      const y = catmullRom(p0.y, p1.y, p2.y, p3.y, t);
      const z = catmullRom(p0.z, p1.z, p2.z, p3.z, t);

      // Parametric progress tNorm in [0, 1]
      const tNorm = i / (sampleCount - 1);

      // Smooth twist angle: continuous, calm, low-frequency rotation
      const twist = tNorm * Math.PI * baseRotations;

      // Ribbon width: starts tapered at 0.2, expands gracefully in mid-body, tapers at finish
      const bellCurve = Math.sin(tNorm * Math.PI);
      const width = 0.22 + bellCurve * 0.32 + (p1.isKing ? 0.15 : 0);

      spine.push({ x, y, z, twist, width });
    }

    // Number of parallel spline strands forming the open sheet lattice (like Image 1)
    const numStrands = 20;

    const render = () => {
      // Gentle auto-orbit when not dragging
      if (!isDraggingRef.current) {
        rotYRef.current += 0.005;
      }

      ctx.clearRect(0, 0, width, height);

      // Deep velvet gallery black backdrop with subtle center vignette
      const bgGrad = ctx.createRadialGradient(width / 2, height / 2, 10, width / 2, height / 2, width * 0.65);
      bgGrad.addColorStop(0, '#050A10');
      bgGrad.addColorStop(0.7, '#020408');
      bgGrad.addColorStop(1, '#000000');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Soft ambient background aura behind the sculpture
      const auraGrad = ctx.createRadialGradient(width / 2, height / 2, 2, width / 2, height / 2, 90);
      auraGrad.addColorStop(0, TIER_THEMES.glowColor);
      auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = auraGrad;
      ctx.fillRect(0, 0, width, height);

      // 3D Perspective & Rotation Matrix
      const cosY = Math.cos(rotYRef.current);
      const sinY = Math.sin(rotYRef.current);
      const cosX = Math.cos(rotXRef.current);
      const sinX = Math.sin(rotXRef.current);

      const fov = 380;
      const cx = width / 2;
      const cy = height / 2;

      // Compute parallel transport frame along spine curve (no flipping / gimbal locks)
      const meshGrid: Array<Array<{ sx: number; sy: number; sz: number; alpha: number }>> = [];

      let prevNx = 0;
      let prevNy = 1;
      let prevNz = 0;

      for (let s = 0; s < spine.length; s++) {
        const pt = spine[s];
        const nextPt = spine[Math.min(spine.length - 1, s + 1)];
        const dx = nextPt.x - pt.x;
        const dy = nextPt.y - pt.y;
        const dz = nextPt.z - pt.z;
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;

        // Tangent vector
        const tx = dx / len;
        const ty = dy / len;
        const tz = dz / len;

        // Parallel transport normal
        let nx = prevNx - tx * (tx * prevNx + ty * prevNy + tz * prevNz);
        let ny = prevNy - ty * (tx * prevNx + ty * prevNy + tz * prevNz);
        let nz = prevNz - tz * (tx * prevNx + ty * prevNy + tz * prevNz);
        const nLen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;
        prevNx = nx;
        prevNy = ny;
        prevNz = nz;

        // Binormal vector
        const bx = ty * nz - tz * ny;
        const by = tz * nx - tx * nz;
        const bz = tx * ny - ty * nx;

        const rowStrands: Array<{ sx: number; sy: number; sz: number; alpha: number }> = [];

        // Generate open sheet across width: v in [-1, 1]
        for (let j = 0; j < numStrands; j++) {
          const v = (j / (numStrands - 1)) * 2 - 1; // -1 to +1

          // Gentle undulating harmonic fold across the ribbon
          const foldHarmonic = Math.sin(v * Math.PI * 1.5 + pt.twist) * 0.12;

          const cosTwist = Math.cos(pt.twist);
          const sinTwist = Math.sin(pt.twist);

          const rVecX = nx * cosTwist + bx * sinTwist;
          const rVecY = ny * cosTwist + by * sinTwist;
          const rVecZ = nz * cosTwist + bz * sinTwist;

          const px = pt.x + rVecX * (v * pt.width) + (bx * foldHarmonic);
          const py = pt.y + rVecY * (v * pt.width) + (by * foldHarmonic);
          const pz = pt.z + rVecZ * (v * pt.width) + (bz * foldHarmonic);

          // 3D Rotation (Y-axis then X-axis)
          const x1 = px * cosY - pz * sinY;
          const z1 = px * sinY + pz * cosY;
          const y2 = py * cosX - z1 * sinX;
          const z2 = py * sinX + z1 * cosX;

          // Camera perspective projection
          const zDist = z2 + 2.6;
          const scale = fov / zDist;
          const sx = cx + x1 * scale * 1.05;
          const sy = cy + y2 * scale * 1.05;

          // Depth-based transparency: foreground is crisp, distant folds fade softly
          const depthAlpha = Math.max(0.12, Math.min(0.9, (1.6 - z2) / 2.0));

          rowStrands.push({ sx, sy, sz: z2, alpha: depthAlpha });
        }
        meshGrid.push(rowStrands);
      }

      // ✨ Additive Screen Blending: Where wire ribbons overlap, light accumulates additively!
      ctx.globalCompositeOperation = 'lighter';

      // 1. Draw Longitudinal Wire Strands (Thin, gossamer filaments running lengthwise)
      ctx.lineWidth = 0.65;
      for (let j = 0; j < numStrands; j++) {
        ctx.beginPath();
        for (let s = 0; s < meshGrid.length; s++) {
          const p = meshGrid[s][j];
          if (s === 0) {
            ctx.moveTo(p.sx, p.sy);
          } else {
            ctx.lineTo(p.sx, p.sy);
          }
        }
        const midAlpha = meshGrid[Math.floor(meshGrid.length / 2)][j].alpha;
        ctx.strokeStyle = `rgba(${TIER_THEMES.primaryRgb}, ${midAlpha * 0.35})`;
        ctx.stroke();
      }

      // 2. Draw Latitudinal Cross-Ribs (Creating the architectural woven mesh lattice like Image 1)
      const ribStep = 2; // Clean, evenly spaced cross-ribs
      ctx.lineWidth = 0.5;
      for (let s = 0; s < meshGrid.length; s += ribStep) {
        ctx.beginPath();
        for (let j = 0; j < numStrands; j++) {
          const p = meshGrid[s][j];
          if (j === 0) {
            ctx.moveTo(p.sx, p.sy);
          } else {
            ctx.lineTo(p.sx, p.sy);
          }
        }
        const alpha = meshGrid[s][Math.floor(numStrands / 2)].alpha;
        ctx.strokeStyle = `rgba(${TIER_THEMES.highlightRgb}, ${alpha * 0.28})`;
        ctx.stroke();
      }

      // 3. Highlight Outer Edge Filaments (Crisp luminous silhouette contours)
      const edgeStrands = [0, numStrands - 1];
      ctx.lineWidth = 1.3;
      edgeStrands.forEach((idx) => {
        ctx.beginPath();
        for (let s = 0; s < meshGrid.length; s++) {
          const p = meshGrid[s][idx];
          if (s === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        }
        ctx.strokeStyle = `rgba(${TIER_THEMES.highlightRgb}, 0.75)`;
        ctx.stroke();
      });

      // 4. Decisive Apex Crown Point (Glowing crest where victory lands)
      if (meshGrid.length > 0) {
        const apexRow = meshGrid[meshGrid.length - 1];
        const apexPt = apexRow[Math.floor(numStrands / 2)];

        const apexGlow = ctx.createRadialGradient(apexPt.sx, apexPt.sy, 1, apexPt.sx, apexPt.sy, 22);
        apexGlow.addColorStop(0, `rgba(${TIER_THEMES.highlightRgb}, 0.95)`);
        apexGlow.addColorStop(0.4, `rgba(${TIER_THEMES.primaryRgb}, 0.6)`);
        apexGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.fillStyle = apexGlow;
        ctx.beginPath();
        ctx.arc(apexPt.sx, apexPt.sy, 22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(apexPt.sx, apexPt.sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Restore normal composite operation for other elements
      ctx.globalCompositeOperation = 'source-over';

      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [keyframes, TIER_THEMES, totalJumps]);

  // Interactive 3D Drag Orbit Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    isDraggingRef.current = true;
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - lastMousePosRef.current.x;
    const dy = e.clientY - lastMousePosRef.current.y;
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };

    rotYRef.current += dx * 0.01;
    rotXRef.current = Math.max(-1.1, Math.min(1.1, rotXRef.current + dy * 0.01));
  };

  const handleMouseUp = () => {
    isDraggingRef.current = false;
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      isDraggingRef.current = true;
      lastMousePosRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDraggingRef.current || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - lastMousePosRef.current.x;
    const dy = e.touches[0].clientY - lastMousePosRef.current.y;
    lastMousePosRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };

    rotYRef.current += dx * 0.01;
    rotXRef.current = Math.max(-1.1, Math.min(1.1, rotXRef.current + dy * 0.01));
  };

  const handleTouchEnd = () => {
    isDraggingRef.current = false;
  };

  return (
    <div className={`relative w-full max-w-md mx-auto rounded-3xl p-5 border-2 ${TIER_THEMES.cardBorder} shadow-2xl overflow-hidden font-sans select-none transition-colors duration-300 ${
      isLush
        ? 'bg-gradient-to-b from-[#FFFFFF] via-[#F4FBF7] to-[#ECFDF5] text-[#0F172A]'
        : 'bg-gradient-to-b from-[#090E17] via-[#040810] to-[#020408] text-white'
    }`}>
      {/* Ambient Corner Atmosphere */}
      <div
        className="absolute -top-12 -right-12 w-48 h-48 rounded-full blur-3xl pointer-events-none opacity-25"
        style={{ background: isLush ? '#86EFAC' : `rgb(${TIER_THEMES.primaryRgb})` }}
      />
      <div
        className="absolute -bottom-12 -left-12 w-48 h-48 rounded-full blur-3xl pointer-events-none opacity-20"
        style={{ background: isLush ? '#FEF08A' : `rgb(${TIER_THEMES.highlightRgb})` }}
      />

      {/* 🏛️ Museum Header & Match Metadata */}
      <div className={`relative flex items-center justify-between pb-3 border-b z-10 ${
        isLush ? 'border-[#BBF7D0]' : 'border-white/10'
      }`}>
        <div className="flex items-center gap-2.5">
          <div className={`w-9 h-9 rounded-2xl ${TIER_THEMES.badgeBg} border flex items-center justify-center shadow-md`}>
            <TierIcon className="w-4 h-4" />
          </div>
          <div>
            <span className={`text-[10px] font-mono font-bold tracking-wider uppercase block ${TIER_THEMES.accentText}`}>
              {TIER_THEMES.name}
            </span>
            <h4 className={`text-xs font-black tracking-tight ${isLush ? 'text-[#0F172A]' : 'text-gray-100'}`}>
              3D Algorithmic Wire Sculpture
            </h4>
          </div>
        </div>

        <div className="text-right">
          <span className={`text-[9px] font-mono block uppercase ${isLush ? 'text-[#166534]' : 'text-gray-400'}`}>
            NEXPLAY SCULPTURE
          </span>
          <p className={`text-xs font-bold font-game uppercase ${isLush ? 'text-[#0F172A]' : 'text-gray-200'}`}>
            {voucher?.gameType || (gameKey ? gameKey.toUpperCase() : 'CHECKERS')}
          </p>
        </div>
      </div>

      {/* 📊 Sculpture Telemetry Metric Strip */}
      <div className="grid grid-cols-3 gap-2 my-3">
        <div className={`p-2 rounded-2xl border text-center shadow-sm ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-white/5 border-white/10'
        }`}>
          <span className={`text-[9px] font-mono block uppercase ${isLush ? 'text-[#166534]' : 'text-gray-400'}`}>
            MATCH TOTAL
          </span>
          <span className={`text-xs font-mono font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
            {totalMovesCount} Turns
          </span>
        </div>

        <div className={`p-2 rounded-2xl border text-center shadow-sm ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-white/5 border-white/10'
        }`}>
          <span className={`text-[9px] font-mono block uppercase ${isLush ? 'text-[#166534]' : 'text-gray-400'}`}>
            TORSION FOLDS
          </span>
          <span className="text-xs font-mono font-bold text-[#F59E0B] flex items-center justify-center gap-1">
            <Swords className="w-3 h-3 text-[#F59E0B]" />
            <span>{totalJumps} Jumps</span>
          </span>
        </div>

        <div className={`p-2 rounded-2xl border text-center shadow-sm ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-white/5 border-white/10'
        }`}>
          <span className={`text-[9px] font-mono block uppercase ${isLush ? 'text-[#166534]' : 'text-gray-400'}`}>
            APEX CROWNING
          </span>
          <span className="text-xs font-mono font-bold text-[#22C55E] flex items-center justify-center gap-1">
            <Crown className="w-3 h-3 text-[#22C55E]" />
            <span>{totalKings} Kings</span>
          </span>
        </div>
      </div>

      {/* 🔮 Option A: Black Gallery Viewport with Generous Breathing Room */}
      <div
        className={`relative my-2 rounded-2xl border overflow-hidden shadow-2xl cursor-grab active:cursor-grabbing ${
          isLush
            ? 'bg-black border-[#86EFAC]'
            : 'bg-black border-white/15'
        }`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <canvas
          ref={canvasRef}
          className="w-full h-80 block select-none touch-none"
        />

        {/* HUD Stamp Over Canvas */}
        <div className={`absolute top-3 right-3 px-2.5 py-1 rounded-xl ${TIER_THEMES.badgeBg} border text-[10px] font-mono font-bold flex items-center gap-1.5 shadow-md backdrop-blur-md`}>
          <Flame className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
          <span>{voucher?.winningMove || (totalMovesCount > 0 ? `${totalMovesCount} Moves Live` : 'Parametric Mesh')}</span>
        </div>

        {/* 3D Orbit Interaction Pill */}
        <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-xl bg-black/80 border border-white/15 flex items-center gap-2 text-[9px] font-mono text-gray-300 backdrop-blur-md">
          <Rotate3d className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
          <span>Drag to Rotate Manifold</span>
        </div>

        {/* Wire Lattice Dimension Stamp */}
        <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded-lg bg-black/80 border border-white/10 text-[8px] font-mono text-gray-400">
          <span>PARAMETRIC SHEET</span>
        </div>
      </div>

      {/* 📜 Museum Plaque: On-Chain Audit & Digital Seal */}
      <div className="space-y-2 mb-4 text-xs font-mono">
        <div className={`flex items-center justify-between p-2 rounded-xl border ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-white/5 border-white/10'
        }`}>
          <span className={isLush ? 'text-[#166534]' : 'text-gray-400'}>Referee Netlist:</span>
          <span className={`font-bold ${TIER_THEMES.accentText}`}>
            {(voucher as any)?.circuitId || 'NEXPLAY_REFEREE_CIRCUIT_V1'}
          </span>
        </div>

        <div className={`flex items-center justify-between p-2 rounded-xl border ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-white/5 border-white/10'
        }`}>
          <span className={isLush ? 'text-[#166534]' : 'text-gray-400'}>Victor / Held By:</span>
          <span className={`font-bold ${TIER_THEMES.accentText}`}>
            {tapeName || (voucher?.winner ? `${voucher.winner.slice(0, 6)}...${voucher.winner.slice(-4)}` : 'Live Player')}
          </span>
        </div>

        <div className={`flex items-center justify-between p-2 rounded-xl border ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-white/5 border-white/10'
        }`}>
          <span className={isLush ? 'text-[#166534]' : 'text-gray-400'}>Digital Seal:</span>
          <span className={`text-[10px] truncate max-w-[200px] ${isLush ? 'text-[#0F172A]' : 'text-gray-300'}`}>
            {voucher?.signature ? `${voucher.signature.slice(0, 14)}...${voucher.signature.slice(-10)}` : (liveMoves ? 'Live Telemetry Stream' : 'Certified Circuit')}
          </span>
        </div>
      </div>

      {/* 🚀 Mint Action Button / OKX Explorer Link (Minting paused for now per user instruction) */}
      {mintedTxHash ? (
        <a
          href={`https://www.okx.com/web3/explorer/xlayer-test/tx/${mintedTxHash}`}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-game text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg hover:brightness-110 transition active:scale-98"
        >
          <Trophy className="w-4 h-4 text-amber-300" />
          <span>View Relic on OKX X Layer Explorer</span>
          <ExternalLink className="w-3.5 h-3.5 ml-1" />
        </a>
      ) : null}
    </div>
  );
}
