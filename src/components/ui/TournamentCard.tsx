import React from 'react';
import Link from 'next/link';
import CyberButton from './CyberButton';
import { Trophy, Users, Clock, Flame, Shield } from 'lucide-react';
import { formatPrizeBadge } from '@/lib/tournamentUtils';

export interface TournamentCardProps {
  id: string;
  title: string;
  subtitle?: string;
  game: string;
  prizePool: string;
  currentPlayers: number;
  maxPlayers: number;
  startsIn?: string;
  isLive?: boolean;
  isNFTGated?: boolean;
  entryFee?: string;
  bannerImage?: string;
  onRegister?: () => void;
}

export default function TournamentCard({
  id,
  title,
  subtitle,
  game,
  prizePool,
  currentPlayers,
  maxPlayers,
  startsIn = 'Starts in 2h',
  isLive = false,
  isNFTGated = false,
  entryFee = 'Free Entry',
  bannerImage = '/images/arcade_3d.jpg',
  onRegister,
}: TournamentCardProps) {
  const fillPercentage = Math.min(100, Math.round((currentPlayers / maxPlayers) * 100));

  return (
    <div className="relative group overflow-hidden rounded-3xl bg-cyber-surface border border-cyber-purple/30 hover:border-cyber-purple-bright/60 transition-all duration-300 shadow-cyber-card hover:shadow-neon-purple/30">
      
      {/* Background Banner with Cyber Gradient Overlay */}
      <div className="relative h-44 w-full overflow-hidden bg-gradient-to-br from-purple-950 via-cyber-surface to-black">
        <div 
          className="absolute inset-0 bg-cover bg-center opacity-40 group-hover:scale-105 transition-transform duration-500"
          style={{ backgroundImage: `url(${bannerImage})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-cyber-surface via-cyber-surface/60 to-transparent" />

        {/* Top Badges */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-2">
            {isLive ? (
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/20 border border-red-500/50 text-red-400 font-extrabold text-xs tracking-wider uppercase animate-pulse">
                <Flame className="w-3.5 h-3.5" /> LIVE
              </span>
            ) : (
              <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyber-purple/20 border border-cyber-purple/40 text-purple-300 font-extrabold text-xs tracking-wider uppercase">
                <Clock className="w-3.5 h-3.5" /> {startsIn}
              </span>
            )}

            {isNFTGated && (
              <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 font-bold text-xs">
                <Shield className="w-3 h-3" /> NFT Gated
              </span>
            )}
          </div>

          <div className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-xs font-bold text-gray-300">
            {entryFee}
          </div>
        </div>

        {/* Prize Pool Floating Badge */}
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between z-10">
          <div>
            <span className="text-[10px] font-black tracking-widest text-purple-300/80 uppercase">Total Prize Pool</span>
            <div 
              className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 flex items-center gap-1.5 drop-shadow-[0_0_12px_rgba(245,158,11,0.4)] truncate max-w-[240px] sm:max-w-[320px]"
              title={prizePool}
            >
              <Trophy className="w-6 h-6 text-yellow-400 flex-shrink-0" />
              <span className="truncate">{formatPrizeBadge(prizePool)}</span>
            </div>
          </div>
          
          <div className="text-right">
            <span className="text-xs font-bold text-purple-300 px-2.5 py-1 rounded-lg bg-purple-900/40 border border-purple-500/30 uppercase tracking-wider">
              {game}
            </span>
          </div>
        </div>
      </div>

      {/* Card Content Body */}
      <div className="p-5 space-y-4">
        <div>
          <h3 className="text-xl font-black text-white group-hover:text-purple-300 transition-colors uppercase tracking-tight">
            {title}
          </h3>
          {subtitle && (
            <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{subtitle}</p>
          )}
        </div>

        {/* Player Capacity Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-gray-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-purple-400" /> Players Joined
            </span>
            <span className="text-purple-300">
              {currentPlayers} <span className="text-gray-500">/ {maxPlayers}</span>
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-purple-950/60 overflow-hidden border border-white/5 p-0.5">
            <div 
              className="h-full rounded-full bg-gradient-to-r from-purple-600 via-purple-400 to-cyan-400 transition-all duration-500 shadow-[0_0_10px_rgba(168,85,247,0.5)]"
              style={{ width: `${fillPercentage}%` }}
            />
          </div>
        </div>

        {/* Action Button */}
        <div className="pt-2">
          <Link href={`/tournaments/${id}`} className="w-full block">
            <CyberButton 
              variant={isLive ? "cyan" : "purple"} 
              size="md" 
              fullWidth
            >
              {isLive ? "Spectate Match ➔" : "Register Now ➔"}
            </CyberButton>
          </Link>
        </div>
      </div>

    </div>
  );
}
