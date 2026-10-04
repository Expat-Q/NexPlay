import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { 
  Trophy, 
  Clock, 
  Users, 
  ShieldCheck, 
  Sparkles, 
  ExternalLink,
  GitBranch,
  Flame,
  Swords,
  Coins,
  CheckCircle2,
  RefreshCw
} from 'lucide-react';
import GameBackButton from '@/components/ui/GameBackButton';
import { BottomNav } from '@/components/ui/Navigation';
import { useAccount } from 'wagmi';
import { useUser } from '@privy-io/react-auth';
import { api } from '@/lib/api';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';
import ThemeToggle from '@/components/ui/ThemeToggle';
import { resolveEffectiveWalletAddress } from '@/utils/user';
import toast from 'react-hot-toast';
import { formatPrizeBadge } from '@/lib/tournamentUtils';

export default function TournamentDetailsPage() {
  const router = useRouter();
  const { id } = router.query;
  const tournamentId = typeof id === 'string' ? id : '';
  const { address } = useAccount();
  const { user: privyUser } = useUser();
  const { isLush } = useTheme();

  const [activeTab, setActiveTab] = useState<'about' | 'rules' | 'prizes' | 'participants'>('about');
  const [tournament, setTournament] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const effectiveAddress = resolveEffectiveWalletAddress({ address, privyUser });

  useEffect(() => {
    if (!tournamentId) return;
    setLoading(true);

    let localTourney: any = null;
    if (tournamentId === 'tourney_lil_pudgys_16') {
      localTourney = {
        id: 'tourney_lil_pudgys_16',
        title: 'LILPUDGYS',
        name: 'LILPUDGYS',
        description: 'Official community cup hosted by LilPudgys on Base. Battle in 3D Chess 16-player single elimination brackets to earn $500 USDC and exclusive honors.',
        game: 'Chess 3D • 16-Player Single Elimination',
        gameKey: 'chess',
        gameType: 'CHESS',
        status: 'UPCOMING',
        registeredCount: 1,
        maxPlayers: 16,
        entryFee: 'Free for NFT Holders',
        prizePool: '500 USDC',
        startTime: 'Upcoming',
        image: '/images/nfts/lil_pudgy.png',
        bannerImage: '/images/nfts/lil_pudgy.png',
        format: '16-Player Single Elimination',
        guildName: 'LilPudgys',
        guildBadge: '🏆',
        contractAddress: '0x524cAB2ec69124574082676e6F654a18df49A048',
        openSeaUrl: 'https://opensea.io/collection/lilpudgys',
        isNftGated: true,
      };
    } else {
      try {
        const stored = typeof window !== 'undefined' ? localStorage.getItem('bsf_created_tournaments') : null;
        if (stored) {
          const list = JSON.parse(stored);
          localTourney = list.find((t: any) => t.id === tournamentId || t._id === tournamentId);
        }
      } catch (e) {}
    }

    if (localTourney) {
      setTournament(localTourney);
      setLoading(false);
    }

    fetch(`/api/tournaments/${tournamentId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.tournament) {
          setTournament(data.tournament);
        }
      })
      .catch((err) => console.warn('Tournament fetch error:', err))
      .finally(() => setLoading(false));
  }, [tournamentId]);

  if (loading) {
    return (
      <div className={`min-h-screen flex flex-col items-center justify-center space-y-2 select-none ${
        isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#070D1B] text-white'
      }`}>
        <RefreshCw className={`w-8 h-8 animate-spin ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
        <p className={`text-xs ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>Loading tournament arena...</p>
      </div>
    );
  }

  const tournamentTitle = tournament?.name || tournament?.title || 'Tournament Arena';
  const tournamentGame = tournament?.game || `${tournament?.gameType || 'CHESS'} • ${tournament?.format || 'Elimination'}`;
  const tournamentImage = tournament?.bannerImage || tournament?.image || (tournament?.gameType === 'LUDO' ? '/images/ludo_3d.jpg' : tournament?.gameType === 'CHECKERS' ? '/images/checkers_3d.jpg' : '/images/chess_3d.jpg');
  const isLive = String(tournament?.status).toUpperCase() === 'LIVE';

  // Safe prize parsing helper supporting composite prizes, structured prize objects, and raw strings
  const parseTournamentPrize = (tourney: any) => {
    let amount = 0;
    let curr = 'USDC';
    let extra = '';

    if (tourney && typeof tourney.prizeAmount === 'number') {
      amount = tourney.prizeAmount;
      curr = tourney.prizeCurrency || tourney.prizeToken || 'USDC';
      extra = tourney.nftPrize || tourney.extraPrize || '';
    } else if (tourney && typeof tourney.prizePool === 'object' && tourney.prizePool !== null) {
      amount = parseFloat(tourney.prizePool.amount || tourney.prizePool.value || 0);
      curr = tourney.prizePool.currency || tourney.prizePool.symbol || 'USDC';
      extra = tourney.prizePool.extra || tourney.prizePool.nft || '';
    } else {
      const rawStr = String(tourney?.prizePool ?? '1.0').trim();
      const parts = rawStr.split(/\s*(?:\+|\band\b|&)\s*/i);
      const primaryPart = parts[0] || rawStr;
      if (parts.length > 1) {
        extra = parts.slice(1).join(' + ').trim();
      }

      const match = primaryPart.match(/([$€£¥]?)\s*([0-9]+(?:\.[0-9]+)?)\s*([A-Za-z$€£¥]*)/);
      if (match) {
        amount = parseFloat(match[2]);
        if (isNaN(amount) || amount <= 0) amount = 1.0;
        const curSymbol = match[1] || match[3] || 'USDC';
        curr = curSymbol === '$' ? 'USDC' : curSymbol.trim() || 'USDC';
      } else {
        amount = 1.0;
        curr = 'USDC';
      }
    }

    if (isNaN(amount) || amount <= 0) amount = 1.0;
    return { rawPrize: amount, currency: curr, extra };
  };

  const { rawPrize, currency, extra } = parseTournamentPrize(tournament);
  const fmtReward = (val: number) => {
    const formatted = val < 0.1 ? val.toFixed(4).replace(/\.?0+$/, '') : val.toFixed(2);
    return `${formatted} ${currency}`;
  };

  const maxPlayers = tournament?.maxPlayers || 16;
  const prizeDistribution = rawPrize < 50 || maxPlayers <= 4
    ? [
        { place: '1st Place (Champion)', reward: `${fmtReward(rawPrize * 0.70)}${extra ? ` + ${extra}` : ''}`, xp: '+1,500 XP', icon: '🥇' },
        { place: '2nd Place (Runner-up)', reward: fmtReward(rawPrize * 0.30), xp: '+800 XP', icon: '🥈' },
        ...(maxPlayers > 4 ? [
          { place: '3rd & 4th (Semifinalists)', reward: 'Honors & Rank XP', xp: '+400 XP', icon: '🥉' },
          ...(maxPlayers > 8 ? [{ place: '5th – 8th (Quarterfinalists)', reward: 'Honors & Rank XP', xp: '+200 XP', icon: '🎖️' }] : []),
        ] : []),
      ]
    : rawPrize < 200 || maxPlayers <= 8
    ? [
        { place: '1st Place (Champion)', reward: `${fmtReward(rawPrize * 0.50)}${extra ? ` + ${extra}` : ''}`, xp: '+1,500 XP', icon: '🥇' },
        { place: '2nd Place (Runner-up)', reward: fmtReward(rawPrize * 0.30), xp: '+800 XP', icon: '🥈' },
        { place: '3rd & 4th (Semifinalists)', reward: `${fmtReward(rawPrize * 0.10)} each`, xp: '+400 XP', icon: '🥉' },
        ...(maxPlayers > 8 ? [{ place: '5th – 8th (Quarterfinalists)', reward: 'Honors & Rank XP', xp: '+200 XP', icon: '🎖️' }] : []),
      ]
    : [
        { place: '1st Place (Champion)', reward: `${fmtReward(rawPrize * 0.50)}${extra ? ` + ${extra}` : ''}`, xp: '+1,500 XP', icon: '🥇' },
        { place: '2nd Place (Runner-up)', reward: fmtReward(rawPrize * 0.25), xp: '+800 XP', icon: '🥈' },
        { place: '3rd & 4th (Semifinalists)', reward: `${fmtReward(rawPrize * 0.075)} each`, xp: '+400 XP', icon: '🥉' },
        { place: '5th – 8th (Quarterfinalists)', reward: `${fmtReward(rawPrize * 0.025)} each`, xp: '+200 XP', icon: '🎖️' },
      ];
  const registeredCount = Array.isArray(tournament?.participants) ? tournament.participants.length : (tournament?.registeredCount || 0);
  const isUserRegistered = Boolean(
    effectiveAddress && (tournament?.participants || []).some(
      (p: any) => p.wallet?.toLowerCase() === effectiveAddress.toLowerCase() || p.userId?.toLowerCase() === effectiveAddress.toLowerCase()
    )
  );

  const participantsList = tournament?.participants || [];

  return (
    <div className={`min-h-screen pb-28 font-sans select-none relative overflow-x-hidden ${
      isLush ? 'bg-[#F0FDF4] text-[#0F172A]' : 'bg-[#070D1B] text-white'
    }`}>
      <Head>
        <title>{tournamentTitle} | Tournament Arena</title>
      </Head>

      {/* Top Ambient Glow */}
      {!isLush && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[550px] h-[280px] bg-gradient-to-b from-[#2563EB]/25 via-[#4F46E5]/15 to-transparent rounded-full blur-[100px] pointer-events-none" />
      )}

      <main className="relative max-w-md md:max-w-5xl mx-auto px-4 pt-3 md:pt-6 space-y-3.5 md:space-y-6 z-10 pb-8 md:pb-16">
        
        {/* Header Bar with 3D Back Sprite & Theme Toggle */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <GameBackButton onClick={() => router.push('/tournaments')} />
            <div>
              <h1 className={`text-base font-game uppercase truncate max-w-[180px] ${
                isLush ? 'text-[#0F172A]' : 'text-white'
              }`}>
                {tournamentTitle}
              </h1>
              <p className={`text-[10px] font-game ${isLush ? 'text-[#166534]' : 'text-[#38BDF8]'}`}>
                {tournament?.organizerName || 'Official Sponsored Cup'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div 
              className={`flex items-center gap-1 font-mono font-black text-xs px-2.5 py-1 rounded-2xl border shadow-md flex-shrink-0 whitespace-nowrap ${
                isLush ? 'bg-white border-[#BBF7D0] text-[#B45309]' : 'bg-[#0E1626] border-[#FACC15]/30 text-[#FACC15]'
              }`}
              title={typeof tournament?.prizePool === 'string' ? tournament.prizePool : undefined}
            >
              <img src="/assets/cartoon_ui/yellow/trophy.png" alt="Prize" className="w-4 h-4 object-contain flex-shrink-0" />
              <span>{formatPrizeBadge(tournament?.prizePool)}</span>
            </div>
            <ThemeToggle />
          </div>
        </div>

        {/* Full-Bleed Cinematic Hero Card Banner */}
        <div className={`relative rounded-3xl border-2 overflow-hidden shadow-2xl min-h-[220px] flex flex-col justify-between p-5 select-none ${
          isLush ? 'border-[#BBF7D0]' : 'border-[#1E293B]'
        }`}>
          {/* Background Full-Bleed Image & Dark Cinematic Gradients */}
          <div className="absolute inset-0 z-0">
            <img 
              src={tournamentImage} 
              alt={tournamentTitle} 
              className="w-full h-full object-cover filter brightness-[0.65] contrast-[1.1] scale-105" 
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080C14] via-[#080C14]/60 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#080C14]/90 via-transparent to-[#080C14]/40" />
          </div>

          {/* Top Status & Prize Chips */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className={`text-[10px] font-game px-3 py-1 rounded-xl uppercase tracking-wider inline-flex items-center gap-1.5 backdrop-blur-md shadow-md ${
              isLive 
                ? 'bg-[#22C55E]/30 text-[#4ADE80] border border-[#22C55E]/60' 
                : 'bg-[#38BDF8]/20 text-[#38BDF8] border border-[#38BDF8]/40'
            }`}>
              {isLive && <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />}
              {isLive ? 'LIVE ARENA' : tournament?.tournamentType === 'LEADERBOARD' ? 'OPEN LADDER' : 'UPCOMING CUP'}
            </span>

            <div 
              className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-gradient-to-r from-[#FACC15]/30 to-[#F59E0B]/20 border border-[#FACC15]/50 backdrop-blur-md text-[#FACC15] text-xs font-mono font-black shadow-md flex-shrink-0 whitespace-nowrap"
              title={typeof tournament?.prizePool === 'string' ? tournament.prizePool : undefined}
            >
              <Trophy className="w-3.5 h-3.5 text-[#FACC15] flex-shrink-0" />
              <span>{formatPrizeBadge(tournament?.prizePool || 'Prize Pool TBA')}</span>
            </div>
          </div>

          {/* Bottom Title & Info */}
          <div className="relative z-10 space-y-2 mt-auto pt-8">
            <div>
              <h2 className="text-xl sm:text-2xl font-game uppercase tracking-wide text-white drop-shadow-md">
                {tournamentTitle}
              </h2>
            </div>

            {/* OpenSea Collection Badge if NFT-gated */}
            {tournament?.openSeaUrl && (
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-1.5 text-xs text-[#38BDF8]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span className="text-[10px] font-mono">Holder Verified Collection</span>
                </div>
                <button
                  onClick={() => {
                    let raw = tournament.openSeaUrl || '';
                    raw = raw.replace(/contract\/base%20sepolia\//gi, 'assets/base/');
                    raw = raw.replace(/contract\/base\//gi, 'assets/base/');
                    raw = raw.replace(/base%20sepolia/gi, 'base');
                    if (raw.includes('0x9615b40941ebccd5d4f8f03941c85a2fb03e7160') || raw.toLowerCase().includes('0x9615b40941ebccd5d4f8f03941c85a2fb03e7160')) {
                      raw = 'https://opensea.io/collection/starlight-by-nygilia';
                    }
                    if (raw.includes('0x387c41b0b2f1128de44db1bcf8baad085f26392c') || raw.toLowerCase().includes('0x387c41b0b2f1128de44db1bcf8baad085f26392c')) {
                      raw = 'https://opensea.io/collection/argonauts';
                    }
                    if (raw.includes('0x86ffb7988913e85a5a07d459a5165ab1273cfe62') || raw.toLowerCase().includes('0x86ffb7988913e85a5a07d459a5165ab1273cfe62')) {
                      raw = 'https://opensea.io/collection/blokyz';
                    }
                    if (raw.includes('0x524cAB2ec69124574082676e6F654a18df49A048') || raw.toLowerCase().includes('0x524cab2ec69124574082676e6f654a18df49a048')) {
                      raw = 'https://opensea.io/collection/lilpudgys';
                    }
                    window.open(raw, '_blank');
                  }}
                  className="text-[10px] text-[#38BDF8] hover:underline flex items-center gap-1 font-bold"
                >
                  <span>OpenSea</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Tab Switcher */}
        <div className={`flex items-center gap-1 p-1.5 rounded-2xl border shadow-inner ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#090E1B] border-[#1E293B]'
        }`}>
          {[
            { id: 'about', label: 'About' },
            { id: 'prizes', label: 'Prizes' },
            { id: 'rules', label: 'Rules' },
            { id: 'participants', label: `Players (${registeredCount}/${maxPlayers})` },
          ].map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  playSound('button');
                  setActiveTab(tab.id as any);
                }}
                className={`flex-1 py-2 rounded-xl text-[10px] font-game tracking-wider uppercase transition-all touch-target ${
                  isSelected
                    ? isLush
                      ? 'bg-gradient-to-b from-[#4ADE80] to-[#15803D] text-white border-2 border-[#86EFAC] shadow-md'
                      : 'bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] text-white border-t border-t-[#93C5FD] border-b-2 border-b-[#1E3A8A] shadow-md'
                    : isLush
                    ? 'text-[#64748B] hover:text-[#0F172A]'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className={`p-4 rounded-3xl border shadow-lg min-h-[180px] ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626]/90 border-[#1E293B]'
        }`}>
          {activeTab === 'about' && (
            <div className={`space-y-2.5 text-xs leading-relaxed ${isLush ? 'text-[#334155]' : 'text-[#CBD5E1]'}`}>
              <p>{tournament?.description || tournament?.about || tournament?.details || `Join the ${tournamentTitle} championship arena on Nexplay. Compete in real-time matches for glory and rewards.`}</p>
              <div className={`p-3 rounded-2xl border space-y-1.5 ${
                isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
              }`}>
                <span className={`font-bold block ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`}>🏆 Championship Perks:</span>
                <ul className={`space-y-1 text-[11px] ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                  <li>• Automated server-authoritative move validation.</li>
                  <li>• Instant prize distribution to connected wallet upon finals victory.</li>
                  <li>• 1.5x XP multipliers for tournament standings.</li>
                </ul>
              </div>
            </div>
          )}

          {activeTab === 'prizes' && (
            <div className="space-y-2">
              {prizeDistribution.map((p, idx) => (
                <div key={idx} className={`p-2.5 rounded-2xl border flex items-center justify-between ${
                  isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                }`}>
                  <div className="flex items-center gap-2">
                    <span className="text-base">{p.icon}</span>
                    <div>
                      <h4 className={`text-xs font-bold ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{p.place}</h4>
                      <span className={`text-[10px] font-mono ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>{p.xp}</span>
                    </div>
                  </div>
                  <span className={`text-xs font-mono font-black ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`}>{p.reward}</span>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'rules' && (
            <div className={`space-y-2.5 text-xs ${isLush ? 'text-[#334155]' : 'text-[#CBD5E1]'}`}>
              {tournament?.tournamentType === 'LEADERBOARD' ? (
                <>
                  <div className={`p-3 rounded-2xl border space-y-1 ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                    <div className="font-bold flex items-center gap-1.5 text-[#16A34A]">
                      <span>🏆</span>
                      <span>1. Scoring & Standings System</span>
                    </div>
                    <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Victory = <b>+3 PTS</b> • Draw = <b>+1 PT</b> • Loss = <b>0 PTS</b>. Standings update live after every completed arena match.
                    </p>
                  </div>

                  <div className={`p-3 rounded-2xl border space-y-1 ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                    <div className="font-bold flex items-center gap-1.5 text-[#38BDF8]">
                      <span>⏱️</span>
                      <span>2. Tournament Window & Open Matches</span>
                    </div>
                    <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Arena is active for <b>{tournament?.durationHours || 72} hours</b>. Registered players can challenge any participant to climb the ladder during the competition period.
                    </p>
                  </div>

                  <div className={`p-3 rounded-2xl border space-y-1 ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                    <div className="font-bold flex items-center gap-1.5 text-[#F59E0B]">
                      <span>👥</span>
                      <span>3. Minimum Participants Cap ({tournament?.minPlayers || 8} Players)</span>
                    </div>
                    <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Requires at least <b>{tournament?.minPlayers || 8} registered players</b> by the deadline to settle and distribute prizes. If under threshold, the tournament is cancelled with a 100% creator refund.
                    </p>
                  </div>

                  <div className={`p-3 rounded-2xl border space-y-1 ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                    <div className="font-bold flex items-center gap-1.5 text-[#A855F7]">
                      <span>⚖️</span>
                      <span>4. Tie-Breakers & Prize Distribution</span>
                    </div>
                    <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Ties are broken by total win count, then lowest losses. Top ranking participants receive prizes distributed securely from escrow.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className={`p-3 rounded-2xl border space-y-1 ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                    <div className="font-bold flex items-center gap-1.5 text-[#16A34A]">
                      <span>⚡</span>
                      <span>1. 100% Fill-to-Start (Zero BYEs)</span>
                    </div>
                    <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Tournament starts immediately once all <b>{maxPlayers}/{maxPlayers} player slots</b> are filled. Every seed is a real player — zero synthetic BYEs.
                    </p>
                  </div>

                  <div className={`p-3 rounded-2xl border space-y-1 ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                    <div className="font-bold flex items-center gap-1.5 text-[#38BDF8]">
                      <span>🕒</span>
                      <span>2. 5-Minute Match Check-in & No-Show Forfeits</span>
                    </div>
                    <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Each round has a 15-minute scheduled window. Both players must check in within <b>5 minutes</b>. If an opponent fails to check in after 5 minutes, you can claim an instant forfeit win.
                    </p>
                  </div>

                  <div className={`p-3 rounded-2xl border space-y-1 ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                    <div className="font-bold flex items-center gap-1.5 text-[#F59E0B]">
                      <span>🥊</span>
                      <span>3. Single Elimination Knockout</span>
                    </div>
                    <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Winners advance directly to the next round in the bracket tree. A single loss eliminates a player from championship contention.
                    </p>
                  </div>

                  <div className={`p-3 rounded-2xl border space-y-1 ${isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'}`}>
                    <div className="font-bold flex items-center gap-1.5 text-[#A855F7]">
                      <span>⏳</span>
                      <span>4. Match Clock & Disconnection Grace</span>
                    </div>
                    <p className={`text-[11px] ${isLush ? 'text-[#475569]' : 'text-[#94A3B8]'}`}>
                      Clock speed: <b>{tournament?.matchDuration || '5m Rapid Blitz'}</b> per player. 30-second reconnection window for accidental drops. Running out of clock forfeits the match.
                    </p>
                  </div>
                </>
              )}

              {tournament?.isNftGated && (
                <div className={`p-3 rounded-2xl border space-y-1 ${isLush ? 'bg-[#FEF9C3] border-[#FDE047]' : 'bg-[#422006]/40 border-[#F59E0B]/40'}`}>
                  <div className="font-bold flex items-center gap-1.5 text-[#D97706]">
                    <span>🛡️</span>
                    <span>NFT Gating Rule</span>
                  </div>
                  <p className={`text-[11px] ${isLush ? 'text-[#78350F]' : 'text-[#FDE68A]'}`}>
                    Registration requires holding at least 1 verified NFT from collection: <code className="text-[10px] break-all">{tournament.contractAddress}</code>.
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'participants' && (
            <div className="space-y-2">
              {participantsList.length === 0 ? (
                <div className={`py-8 text-center text-xs ${isLush ? 'text-[#64748B]' : 'text-[#94A3B8]'}`}>
                  No players registered yet. Be the first to claim Seed #1!
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {participantsList.map((player: any, idx: number) => (
                    <div key={idx} className={`p-2 rounded-2xl border flex items-center gap-2 ${
                      isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070D1B] border-[#1E293B]'
                    }`}>
                      <div className="w-8 h-8 rounded-xl overflow-hidden bg-black/60 border border-white/20 flex-shrink-0">
                        <img
                          src={player.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${player.wallet || idx}`}
                          alt={player.username}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <h4 className={`text-xs font-bold truncate ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>{player.username}</h4>
                        <span className={`text-[9px] font-mono ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`}>Seed #{player.seed || idx + 1}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Action Buttons: View Bracket / Standings & Dynamic Live Action */}
        <div className="space-y-2 pt-1">
          <button
            onClick={() => {
              playSound('button');
              router.push(`/tournaments/${tournamentId}/bracket`);
            }}
            className={`w-full py-3 rounded-2xl font-game text-xs uppercase tracking-wider flex items-center justify-center gap-2 border shadow-md active:translate-y-0.5 transition-all ${
              isLush 
                ? 'bg-white hover:bg-[#F0FDF4] text-[#0F172A] border-[#BBF7D0]' 
                : 'bg-[#0E1626] hover:bg-[#131E33] text-white border-[#1E293B]'
            }`}
          >
            {tournament?.tournamentType === 'LEADERBOARD' ? (
              <>
                <Trophy className={`w-4 h-4 ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`} />
                <span>View Standings & Rankings</span>
              </>
            ) : (
              <>
                <GitBranch className={`w-4 h-4 ${isLush ? 'text-[#16A34A]' : 'text-[#38BDF8]'}`} />
                <span>View Interactive Bracket</span>
              </>
            )}
          </button>

          {/* Dynamic State-Driven Main CTA */}
          {String(tournament?.status).toUpperCase() === 'COMPLETED' ? (
            <button
              onClick={() => {
                playSound('button');
                router.push(`/tournaments/${tournamentId}/champion`);
              }}
              className="w-full py-3.5 game-pill-btn game-pill-yellow text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
            >
              <Trophy className="w-4 h-4 text-black" />
              <span className="text-black font-black">🏆 View Champion Podium & Prizes</span>
            </button>
          ) : String(tournament?.status).toUpperCase() === 'LIVE' || String(tournament?.status).toUpperCase() === 'IN_PROGRESS' ? (
            isUserRegistered ? (
              <button
                onClick={() => {
                  playSound('button');
                  router.push(`/tournaments/${tournamentId}/bracket`);
                }}
                className="w-full py-3.5 game-pill-btn game-pill-green text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
              >
                <Swords className="w-4 h-4" />
                <span>⚔️ Enter Live Match Arena</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  playSound('button');
                  router.push(`/tournaments/${tournamentId}/bracket`);
                }}
                className="w-full py-3.5 game-pill-btn game-pill-blue text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
              >
                <Flame className="w-4 h-4" />
                <span>🔴 Live Championship (Spectate Matches)</span>
              </button>
            )
          ) : isUserRegistered ? (
            registeredCount >= maxPlayers ? (
              <button
                onClick={() => {
                  playSound('button');
                  router.push(`/tournaments/${tournamentId}/bracket`);
                }}
                className="w-full py-3.5 game-pill-btn game-pill-green text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
              >
                <Clock className="w-4 h-4" />
                <span>⏳ Bracket Full — Waiting for Start</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  playSound('button');
                  router.push(`/tournaments/${tournamentId}/lobby`);
                }}
                className="w-full py-3.5 game-pill-btn game-pill-green text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
              >
                <Swords className="w-4 h-4" />
                <span>Enter Match Lobby ({registeredCount}/{maxPlayers} Registered)</span>
              </button>
            )
          ) : registeredCount >= maxPlayers ? (
            <button
              onClick={() => {
                playSound('button');
                router.push(`/tournaments/${tournamentId}/bracket`);
              }}
              className="w-full py-3.5 game-pill-btn game-pill-blue text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
            >
              <Users className="w-4 h-4" />
              <span>🔒 Bracket Full ({maxPlayers}/{maxPlayers}) — Spectate</span>
            </button>
          ) : (
            <button
              onClick={() => {
                playSound('button');
                router.push(`/tournaments/${tournamentId}/tasks`);
              }}
              className="w-full py-3.5 game-pill-btn game-pill-blue text-sm font-game uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-0.5 transition-all"
            >
              <Sparkles className="w-4 h-4" />
              <span>Register & Claim Seat ({registeredCount}/{maxPlayers})</span>
            </button>
          )}
        </div>

      </main>
    </div>
  );
}
