import React from 'react';
import { Users, Gamepad2, Trophy, Clock, Check, Crown } from 'lucide-react';
import Button from '@/components/ui/Button';

// 1. GAME CARD (Board 01)
export interface GameCardProps {
  id?: string;
  title: string;
  subtitle: string;
  imageSrc: string;
  activePlayers?: string;
  totalPlays?: string;
  onPlay?: () => void;
}

export function GameCard({
  title,
  subtitle,
  imageSrc,
  activePlayers = "12.4K",
  totalPlays = "12.4K",
  onPlay,
}: GameCardProps) {
  return (
    <div className="rounded-2xl bg-[#0E1424] border border-[#1E293B] hover:border-[#2F69FF]/50 transition-all p-3 flex flex-col justify-between shadow-card-subtle">
      {/* 3D Game Banner */}
      <div className="w-full h-32 rounded-xl overflow-hidden bg-[#080C14] mb-3 relative">
        <img
          src={imageSrc}
          alt={title}
          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
        />
      </div>

      <div className="space-y-1 mb-3">
        <h3 className="text-sm font-bold text-white leading-tight">{title}</h3>
        <p className="text-[11px] text-[#A0AEC0]">{subtitle}</p>

        {/* Stats Row */}
        <div className="flex items-center gap-3 text-[11px] text-[#6B7280] pt-1">
          <span className="flex items-center gap-1">
            <Users className="w-3 h-3 text-[#A0AEC0]" /> {activePlayers}
          </span>
          <span className="flex items-center gap-1">
            <Gamepad2 className="w-3 h-3 text-[#A0AEC0]" /> {totalPlays}
          </span>
        </div>
      </div>

      <Button variant="primary" size="sm" fullWidth onClick={onPlay}>
        Play
      </Button>
    </div>
  );
}

// 2. TOURNAMENT CARD (Board 01)
export interface TournamentCardProps {
  title: string;
  prizePool: string;
  startsIn: string;
  imageSrc?: string;
  onView?: () => void;
}

export function TournamentCard({
  title,
  prizePool = "500 USDC",
  startsIn = "02 : 14 : 35",
  imageSrc = "/images/gold_trophy.jpg",
  onView,
}: TournamentCardProps) {
  return (
    <div className="rounded-2xl bg-[#0E1424] border border-[#1E293B] hover:border-[#2F69FF]/50 transition-all p-3 flex flex-col justify-between shadow-card-subtle">
      <div className="w-full h-32 rounded-xl overflow-hidden bg-[#080C14] mb-3 flex items-center justify-center relative">
        <img
          src={imageSrc}
          alt={title}
          className="w-full h-full object-contain p-2"
        />
      </div>

      <div className="space-y-1 mb-3">
        <h3 className="text-sm font-bold text-white">{title}</h3>
        <div className="flex items-center justify-between text-[11px] text-[#A0AEC0]">
          <span>Prize Pool</span>
          <span className="font-semibold text-white">{prizePool}</span>
        </div>
        <div className="flex items-center justify-between text-[11px] text-[#6B7280]">
          <span>Starts in</span>
          <span className="font-mono text-[#FACC15] font-semibold">{startsIn}</span>
        </div>
      </div>

      <Button variant="primary" size="sm" fullWidth onClick={onView}>
        View
      </Button>
    </div>
  );
}

// 3. NFT CARD (Board 01)
export interface NFTCardProps {
  name: string;
  tokenId: string;
  project: string;
  price: string;
  imageSrc: string;
}

export function NFTCard({
  name,
  tokenId,
  project,
  price,
  imageSrc,
}: NFTCardProps) {
  return (
    <div className="rounded-2xl bg-[#0E1424] border border-[#1E293B] p-3 shadow-card-subtle">
      <div className="w-full h-32 rounded-xl overflow-hidden bg-[#080C14] mb-2.5">
        <img src={imageSrc} alt={name} className="w-full h-full object-cover" />
      </div>
      <div className="space-y-0.5">
        <h4 className="text-xs font-bold text-white">{name} <span className="text-[#6B7280]">#{tokenId}</span></h4>
        <div className="flex items-center justify-between text-[11px] text-[#A0AEC0]">
          <span>{project}</span>
          <span className="font-semibold text-white">{price}</span>
        </div>
      </div>
    </div>
  );
}

// 4. PROJECT CARD (Board 01)
export interface ProjectCardProps {
  name: string;
  holders: string;
  floor: string;
  onView?: () => void;
}

export function ProjectCard({
  name,
  holders = "12.4K Holders",
  floor = "0.42 ETH",
  onView,
}: ProjectCardProps) {
  return (
    <div className="rounded-2xl bg-[#0E1424] border border-[#1E293B] p-3 flex flex-col justify-between shadow-card-subtle">
      <div className="w-full h-24 rounded-xl bg-[#131C31] flex items-center justify-center text-xl font-black text-[#2F69FF] mb-2.5">
        {name.slice(0, 2).toUpperCase()}
      </div>
      <div className="space-y-0.5 mb-2.5">
        <h4 className="text-xs font-bold text-white">{name}</h4>
        <p className="text-[10px] text-[#6B7280]">{holders}</p>
        <div className="flex items-center justify-between text-[11px] pt-1">
          <span className="text-[#6B7280]">Floor</span>
          <span className="font-semibold text-white">{floor}</span>
        </div>
      </div>
      <Button variant="primary" size="sm" fullWidth onClick={onView}>
        View
      </Button>
    </div>
  );
}

// 5. PLAYER CARD (Board 01)
export interface PlayerCardProps {
  username: string;
  level: number;
  rating: number;
  winRate: number;
  avatarSrc?: string;
  onChallenge?: () => void;
}

export function PlayerCard({
  username,
  level = 18,
  rating = 1240,
  winRate = 68,
  avatarSrc,
  onChallenge,
}: PlayerCardProps) {
  return (
    <div className="rounded-2xl bg-[#0E1424] border border-[#1E293B] p-3.5 flex flex-col justify-between shadow-card-subtle text-center">
      <div className="relative w-12 h-12 rounded-full bg-[#131C31] mx-auto mb-2 border border-[#1E293B] flex items-center justify-center">
        <span className="text-sm font-bold text-white">{username.slice(0, 2).toUpperCase()}</span>
        <div className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22C55E] border-2 border-[#0E1424]" />
      </div>

      <div className="space-y-0.5 mb-3">
        <h4 className="text-xs font-bold text-white">@{username}</h4>
        <span className="text-[10px] font-semibold text-[#2F69FF] block">Level {level}</span>
        <div className="flex items-center justify-center gap-3 text-[11px] text-[#A0AEC0] pt-1">
          <span>{rating} Rating</span>
          <span>•</span>
          <span>{winRate}% Win Rate</span>
        </div>
      </div>

      <Button variant="primary" size="sm" fullWidth onClick={onChallenge}>
        Challenge
      </Button>
    </div>
  );
}

// 6. ACHIEVEMENT CARD (Board 01)
export interface AchievementCardProps {
  title: string;
  description: string;
  xpReward: number;
  isCompleted?: boolean;
}

export function AchievementCard({
  title = "First Victory",
  description = "Win your first match",
  xpReward = 100,
  isCompleted = true,
}: AchievementCardProps) {
  return (
    <div className="rounded-2xl bg-[#0E1424] border border-[#1E293B] p-3.5 flex flex-col justify-between shadow-card-subtle text-center">
      <div className="w-12 h-12 rounded-2xl bg-[#FACC15]/10 border border-[#FACC15]/30 flex items-center justify-center mx-auto mb-2 text-[#FACC15]">
        <Crown className="w-6 h-6" />
      </div>

      <div className="space-y-1 mb-2">
        <h4 className="text-xs font-bold text-white">{title}</h4>
        <p className="text-[10px] text-[#6B7280]">{description}</p>
      </div>

      <div className="pt-2 border-t border-[#1E293B] flex items-center justify-between text-[11px]">
        <span className="text-[#22C55E] font-medium flex items-center gap-1">
          <Check className="w-3 h-3" /> Completed
        </span>
        <span className="text-[#FACC15] font-semibold">+{xpReward} $NEX</span>
      </div>
    </div>
  );
}
