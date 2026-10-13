import React, { useState, useMemo } from 'react';
import { 
  Trophy, 
  Sparkles, 
  Play, 
  CheckCircle2, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw,
  Crown,
  X,
  Swords,
  Clock
} from 'lucide-react';
import { playSound } from '@/utils/sound';
import { useTheme } from '@/providers/ThemeProvider';

export interface BracketNodePlayer {
  username: string;
  avatar?: string;
  score: number;
  isWinner?: boolean;
  isYou?: boolean;
  wallet?: string;
}

export interface TreeMatch {
  id: string;
  round: number;
  matchNumber: number;
  scheduledTime?: string;
  player1CheckedIn?: boolean;
  player2CheckedIn?: boolean;
  forfeited?: boolean;
  forfeitedPlayer?: string;
  p1: BracketNodePlayer;
  p2: BracketNodePlayer;
  status: 'live' | 'upcoming' | 'finished' | 'COMPLETED' | string;
}

interface TournamentBracketTreeProps {
  tournament: any;
  effectiveAddress?: string;
  onCheckIn?: (matchId: string) => void;
  checkingInMatchId?: string | null;
  onEnterArena?: (matchId: string) => void;
  isLush?: boolean;
}

export default function TournamentBracketTree({
  tournament,
  effectiveAddress,
  onCheckIn,
  checkingInMatchId,
  onEnterArena,
  isLush: propIsLush,
}: TournamentBracketTreeProps) {
  const { isLush: themeIsLush } = useTheme();
  const isLush = propIsLush !== undefined ? propIsLush : themeIsLush;
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [selectedMatch, setSelectedMatch] = useState<TreeMatch | null>(null);

  const maxPlayers = Number(tournament?.maxPlayers) || 4;
  const totalRounds = Math.max(1, Math.ceil(Math.log2(maxPlayers)));
  const participants = tournament?.participants || [];
  const matchesData = tournament?.matches || [];

  const tournamentAvatar = 
    tournament?.image || 
    tournament?.bannerImage || 
    tournament?.banner || 
    tournament?.avatar || 
    '/images/nfts/lil_pudgy.png';

  const tournamentTitle = tournament?.name || tournament?.title || 'Championship';
  const gameKey = (tournament?.gameKey || 'chess').toLowerCase();
  const gameLabel = gameKey === 'chess' ? 'CHESS' : gameKey === 'checkers' ? 'CHECKERS' : gameKey === 'ludo' ? 'LUDO' : 'GAME';

  // Build match data for all rounds (called unconditionally on every render)
  const roundsData = useMemo(() => {
    if (!tournament) return [];
    const rounds: TreeMatch[][] = [];
    const tourneyStart = tournament?.startTime ? new Date(tournament.startTime).getTime() : Date.now();

    for (let r = 1; r <= totalRounds; r++) {
      const matchesInThisRound = Math.max(1, Math.floor(maxPlayers / Math.pow(2, r)));
      const roundMatches: TreeMatch[] = [];

      const roundStartMs = tourneyStart + (r - 1) * 15 * 60 * 1000;
      const roundEndMs = roundStartMs + 15 * 60 * 1000;
      const formatTime = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const scheduledWindowStr = `${formatTime(roundStartMs)} – ${formatTime(roundEndMs)}`;

      for (let m = 0; m < matchesInThisRound; m++) {
        const matchKey = `R${r}-M${m + 1}`;
        const existingMatch = matchesData.find(
          (match: any) => match.id === matchKey || (match.round === r && match.matchNumber === m + 1)
        );

        if (existingMatch) {
          const p1Id = (existingMatch.player1?.wallet || existingMatch.player1?.userId || '').toLowerCase();
          const p2Id = (existingMatch.player2?.wallet || existingMatch.player2?.userId || '').toLowerCase();
          const winnerWallet = (existingMatch.winner_wallet || '').toLowerCase();
          const effAddr = (effectiveAddress || '').toLowerCase();

          roundMatches.push({
            id: existingMatch.id || matchKey,
            round: r,
            matchNumber: m + 1,
            scheduledTime: scheduledWindowStr,
            player1CheckedIn: Boolean(existingMatch.player1CheckedIn),
            player2CheckedIn: Boolean(existingMatch.player2CheckedIn),
            forfeited: Boolean(existingMatch.forfeited),
            forfeitedPlayer: existingMatch.forfeitedPlayer,
            p1: {
              username: existingMatch.player1?.username || (r === 1 ? `Seed #${m * 2 + 1}` : 'TBD'),
              avatar: existingMatch.player1?.avatar,
              score: existingMatch.player1?.score || 0,
              isWinner: Boolean(
                (existingMatch.winner && existingMatch.winner === existingMatch.player1?.username) ||
                (winnerWallet && p1Id && winnerWallet === p1Id)
              ),
              isYou: Boolean(effAddr && p1Id && p1Id === effAddr),
              wallet: existingMatch.player1?.wallet || existingMatch.player1?.userId,
            },
            p2: {
              username: existingMatch.player2?.username || (r === 1 ? `Seed #${m * 2 + 2}` : 'TBD'),
              avatar: existingMatch.player2?.avatar,
              score: existingMatch.player2?.score || 0,
              isWinner: Boolean(
                (existingMatch.winner && existingMatch.winner === existingMatch.player2?.username) ||
                (winnerWallet && p2Id && winnerWallet === p2Id)
              ),
              isYou: Boolean(effAddr && p2Id && p2Id === effAddr),
              wallet: existingMatch.player2?.wallet || existingMatch.player2?.userId,
            },
            status: existingMatch.status || 'upcoming',
          });
        } else {
          const p1Index = m * 2;
          const p2Index = m * 2 + 1;
          const player1 = r === 1 ? participants[p1Index] : null;
          const player2 = r === 1 ? participants[p2Index] : null;
          const p1Addr = (player1?.wallet || player1?.userId || '').toLowerCase();
          const p2Addr = (player2?.wallet || player2?.userId || '').toLowerCase();
          const effAddr = (effectiveAddress || '').toLowerCase();

          roundMatches.push({
            id: matchKey,
            round: r,
            matchNumber: m + 1,
            scheduledTime: scheduledWindowStr,
            p1: {
              username: player1?.username || (r === 1 ? `Seed #${p1Index + 1}` : 'TBD'),
              avatar: player1?.avatar,
              score: 0,
              isYou: Boolean(effAddr && p1Addr && p1Addr === effAddr),
              wallet: player1?.wallet || player1?.userId,
            },
            p2: {
              username: player2?.username || (r === 1 ? `Seed #${p2Index + 1}` : 'TBD'),
              avatar: player2?.avatar,
              score: 0,
              isYou: Boolean(effAddr && p2Addr && p2Addr === effAddr),
              wallet: player2?.wallet || player2?.userId,
            },
            status: r === 1 && player1 && player2 ? 'live' : 'upcoming',
          });
        }
      }
      rounds.push(roundMatches);
    }
    return rounds;
  }, [maxPlayers, totalRounds, tournament, matchesData, participants, effectiveAddress]);

  // Loading skeleton state rendered AFTER all hooks have executed
  if (!tournament) {
    return (
      <div className={`relative w-full min-h-[380px] rounded-3xl p-8 flex flex-col items-center justify-center border shadow-xl ${
        isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070B14] border-white/10'
      }`}>
        <div className="flex flex-col items-center gap-3">
          <div className={`w-8 h-8 rounded-full border-2 border-t-transparent animate-spin ${
            isLush ? 'border-[#16A34A]' : 'border-[#FACC15]'
          }`} />
          <p className={`text-xs font-game tracking-wider uppercase ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
            Loading Bracket Tree...
          </p>
        </div>
      </div>
    );
  }

  // Dimensions for pixel-perfect mathematical alignment
  const MATCH_HEIGHT = 68;
  const BASE_SLOT_HEIGHT = 92; // Height allocated per Round 1 match (including vertical margins)
  const COLUMN_WIDTH = 150;
  const CONNECTOR_WIDTH = 40;

  // Round 1 total height
  const round1MatchCount = roundsData[0]?.length || 1;
  const totalTreeHeight = Math.max(620, round1MatchCount * BASE_SLOT_HEIGHT);

  const handleZoom = (delta: number) => {
    playSound('button');
    setZoomLevel((prev) => Math.min(1.4, Math.max(0.65, +(prev + delta).toFixed(2))));
  };

  const handleResetZoom = () => {
    playSound('button');
    setZoomLevel(1);
  };

  return (
    <div className={`relative w-full rounded-3xl overflow-hidden border shadow-2xl select-none ${
      isLush ? 'bg-[#F0FDF4] border-[#BBF7D0]' : 'bg-[#070B14] border-white/10'
    }`}>
      {/* Background Avatar Artwork (Full-Bleed Cover across whole Bracket) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden select-none">
        <div 
          className={`w-full h-full bg-cover bg-center filter transition-all duration-700 ${
            isLush ? 'opacity-35' : 'opacity-20'
          }`}
          style={{ backgroundImage: `url(${tournamentAvatar})` }}
        />
      </div>
      {/* Translucent ambient radial & gradient overlay */}
      {!isLush ? (
        <>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_25%,#070B14_85%)] pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#060A14]/70 via-transparent to-[#04070F]/80 pointer-events-none" />
          <div className="absolute inset-0 bg-[radial-gradient(#ffffff12_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />
        </>
      ) : (
        <>
          <div className="absolute inset-0 bg-gradient-to-b from-[#F0FDF4]/50 via-[#ECFDF5]/30 to-[#DCFCE7]/40 pointer-events-none" />
          <div className="absolute inset-0 bg-[radial-gradient(#16a34a12_1px,transparent_1px)] [background-size:20px_20px] pointer-events-none" />
        </>
      )}

      {/* Diagram Top Bar: Title & Trophy Badge (matches user reference image) */}
      <div className={`relative z-10 px-4 pt-4 pb-2 flex items-center justify-between border-b backdrop-blur-sm ${
        isLush ? 'border-[#BBF7D0] bg-white/70' : 'border-white/10'
      }`}>
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center border shadow-sm ${
            isLush ? 'bg-[#FEF08A] border-[#FACC15]' : 'bg-[#FACC15]/20 border-[#FACC15]/50 shadow-[0_0_12px_rgba(250,204,21,0.3)]'
          }`}>
            <Trophy className={`w-4 h-4 ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`} />
          </div>
          <div>
            <h2 className={`text-xs md:text-sm font-game uppercase tracking-widest font-black drop-shadow-sm flex items-center gap-1.5 ${
              isLush ? 'text-[#0F172A]' : 'text-[#FACC15]'
            }`}>
              <span>{gameLabel} CHAMPIONSHIP</span>
            </h2>
            <p className={`text-[9px] font-mono truncate max-w-[180px] md:max-w-xs ${
              isLush ? 'text-[#166534]' : 'text-[#94A3B8]'
            }`}>
              {tournamentTitle} • {maxPlayers} Players
            </p>
          </div>
        </div>

        {/* Zoom & View Controls */}
        <div className={`flex items-center gap-1 p-1 rounded-xl border shadow-inner ${
          isLush ? 'bg-white border-[#BBF7D0]' : 'bg-[#0E1626]/80 border-white/10'
        }`}>
          <button
            onClick={() => handleZoom(-0.15)}
            title="Zoom Out"
            className={`w-7 h-7 flex items-center justify-center rounded-lg active:scale-95 transition-all text-xs font-bold ${
              isLush ? 'text-[#166534] hover:bg-[#F0FDF4] hover:text-[#0F172A]' : 'text-[#94A3B8] hover:text-white hover:bg-white/10'
            }`}
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className={`text-[10px] font-mono font-bold px-1 min-w-[34px] text-center ${
            isLush ? 'text-[#B45309]' : 'text-[#FACC15]'
          }`}>
            {Math.round(zoomLevel * 100)}%
          </span>
          <button
            onClick={() => handleZoom(0.15)}
            title="Zoom In"
            className={`w-7 h-7 flex items-center justify-center rounded-lg active:scale-95 transition-all text-xs font-bold ${
              isLush ? 'text-[#166534] hover:bg-[#F0FDF4] hover:text-[#0F172A]' : 'text-[#94A3B8] hover:text-white hover:bg-white/10'
            }`}
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleResetZoom}
            title="Reset Zoom"
            className={`w-7 h-7 flex items-center justify-center rounded-lg active:scale-95 transition-all text-xs ${
              isLush ? 'text-[#166534] hover:bg-[#F0FDF4] hover:text-[#0F172A]' : 'text-[#94A3B8] hover:text-white hover:bg-white/10'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Main Horizontally Scrollable Bracket Canvas */}
      <div className="relative z-10 overflow-x-auto overflow-y-auto p-4 md:p-6 custom-scrollbar touch-pan-x touch-pan-y" style={{ minHeight: '480px' }}>
        <div 
          className="flex items-center transition-transform duration-200 origin-top-left"
          style={{ 
            transform: `scale(${zoomLevel})`,
            minWidth: `${(totalRounds + 1) * (COLUMN_WIDTH + CONNECTOR_WIDTH)}px`,
            height: `${totalTreeHeight}px`,
          }}
        >
          {/* Loop each Round Column */}
          {roundsData.map((roundMatches, roundIndex) => {
            const roundNum = roundIndex + 1;
            const isFinalRound = roundNum === totalRounds;
            const slotHeight = totalTreeHeight / roundMatches.length;

            const roundHeading = 
              roundNum === totalRounds 
                ? 'FINALS' 
                : roundNum === totalRounds - 1 
                ? 'SEMIFINALS' 
                : roundNum === totalRounds - 2 
                ? 'QUARTERFINALS' 
                : roundNum === 1 && maxPlayers >= 16 
                ? 'ROUND OF 16' 
                : `ROUND ${roundNum}`;

            return (
              <React.Fragment key={`round-col-${roundNum}`}>
                {/* Round Matches Column */}
                <div 
                  className="flex flex-col justify-around flex-shrink-0"
                  style={{ width: `${COLUMN_WIDTH}px`, height: `${totalTreeHeight}px` }}
                >
                  {/* Round Header Label */}
                  <div className="text-center pb-2">
                    <span className={`text-[9px] font-game uppercase tracking-widest px-2 py-0.5 rounded-full border font-bold ${
                      isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' : 'bg-white/5 border-white/10 text-[#38BDF8]'
                    }`}>
                      {roundHeading}
                    </span>
                  </div>

                  {/* Matches within this column */}
                  <div className="flex-1 flex flex-col justify-around">
                    {roundMatches.map((match, matchIndex) => {
                      const isLive = match.status === 'live';
                      const isFinished = match.status === 'COMPLETED' || match.status === 'finished';
                      const hasUser = match.p1.isYou || match.p2.isYou;

                      return (
                        <div
                          key={match.id}
                          onClick={() => {
                            playSound('button');
                            setSelectedMatch(match);
                          }}
                          className={`relative w-full rounded-xl border-2 cursor-pointer transition-all duration-200 group shadow-lg ${
                            hasUser
                              ? isLush
                                ? 'bg-[#E0F2FE] border-[#0284C7] shadow-[0_0_12px_rgba(2,132,199,0.25)]'
                                : 'bg-[#0E1C38] border-[#38BDF8] shadow-[0_0_12px_rgba(56,189,248,0.35)]'
                              : isLive
                              ? isLush
                                ? 'bg-[#DCFCE7] border-[#22C55E] shadow-[0_0_12px_rgba(34,197,94,0.25)]'
                                : 'bg-[#0A2218] border-[#22C55E] shadow-[0_0_12px_rgba(34,197,94,0.3)]'
                              : isFinished
                              ? isLush
                                ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E]'
                                : 'bg-[#0D1527]/95 border-white/70 hover:border-[#FACC15]'
                              : isLush
                              ? 'bg-white border-[#BBF7D0] hover:border-[#16A34A]'
                              : 'bg-[#0D1527]/90 border-white/80 hover:border-[#38BDF8]'
                          }`}
                          style={{ height: `${MATCH_HEIGHT}px` }}
                        >
                          {/* Live pulse dot indicator */}
                          {isLive && (
                            <span className="absolute -top-1.5 -right-1.5 flex h-3 w-3">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#22C55E] opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-3 w-3 bg-[#22C55E]"></span>
                            </span>
                          )}

                          {/* Check-In Grace Window Indicator */}
                          {isLive && (!match.player1CheckedIn || !match.player2CheckedIn) && (
                            <div className="absolute -top-2 left-2 z-10 px-1.5 py-0.5 rounded-full bg-[#F59E0B] text-black font-mono font-black text-[7px] uppercase tracking-wider shadow-sm flex items-center gap-1">
                              <Clock className="w-2.5 h-2.5" />
                              <span>Check-In Window</span>
                            </div>
                          )}

                          {/* Player 1 Row */}
                          <div className={`h-[32px] px-2 flex items-center justify-between text-[11px] font-medium ${
                            match.p1.isWinner 
                              ? isLush ? 'text-[#B45309] font-bold bg-[#FEF9C3] rounded-t-lg' : 'text-[#FACC15] font-bold bg-[#FACC15]/10 rounded-t-lg' 
                              : isLush ? 'text-[#0F172A]' : 'text-white'
                          }`}>
                            <div className="flex items-center gap-1.5 min-w-0 max-w-[105px]">
                              {match.p1.isWinner ? (
                                <Crown className="w-3 h-3 text-[#FACC15] flex-shrink-0" />
                              ) : (
                                <div className="w-4 h-4 rounded-md overflow-hidden bg-black/60 border border-white/20 flex-shrink-0">
                                  <img 
                                    src={match.p1.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${match.p1.username}`} 
                                    alt={match.p1.username} 
                                    className="w-full h-full object-cover" 
                                  />
                                </div>
                              )}
                              <span className="truncate font-sans font-bold">
                                {match.p1.username}
                              </span>
                              {match.p1.isYou && (
                                <span className="text-[7px] px-1 py-0.2 bg-[#2563EB] text-white rounded font-mono font-black">
                                  YOU
                                </span>
                              )}
                            </div>
                            <span className={`font-mono font-black text-xs ${isLush ? 'text-[#0F172A]' : 'text-white/90'}`}>
                              {match.p1.score}
                            </span>
                          </div>

                          {/* Divider */}
                          <div className={`w-full border-t ${isLush ? 'border-[#BBF7D0]' : 'border-white/20'}`} />

                          {/* Player 2 Row */}
                          <div className={`h-[32px] px-2 flex items-center justify-between text-[11px] font-medium ${
                            match.p2.isWinner 
                              ? isLush ? 'text-[#B45309] font-bold bg-[#FEF9C3] rounded-b-lg' : 'text-[#FACC15] font-bold bg-[#FACC15]/10 rounded-b-lg' 
                              : isLush ? 'text-[#0F172A]' : 'text-white'
                          }`}>
                            <div className="flex items-center gap-1.5 min-w-0 max-w-[105px]">
                              {match.p2.isWinner ? (
                                <Crown className="w-3 h-3 text-[#FACC15] flex-shrink-0" />
                              ) : (
                                <div className="w-4 h-4 rounded-md overflow-hidden bg-black/60 border border-white/20 flex-shrink-0">
                                  <img 
                                    src={match.p2.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${match.p2.username}`} 
                                    alt={match.p2.username} 
                                    className="w-full h-full object-cover" 
                                  />
                                </div>
                              )}
                              <span className="truncate font-sans font-bold">
                                {match.p2.username}
                              </span>
                              {match.p2.isYou && (
                                <span className="text-[7px] px-1 py-0.2 bg-[#2563EB] text-white rounded font-mono font-black">
                                  YOU
                                </span>
                              )}
                            </div>
                            <span className={`font-mono font-black text-xs ${isLush ? 'text-[#0F172A]' : 'text-white/90'}`}>
                              {match.p2.score}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Tree Connector Lines between columns */}
                {!isFinalRound && (
                  <div 
                    className="flex flex-col justify-around flex-shrink-0"
                    style={{ width: `${CONNECTOR_WIDTH}px`, height: `${totalTreeHeight}px` }}
                  >
                    <div className="h-6" /> {/* Header spacer */}
                    <div className="flex-1 flex flex-col justify-around">
                      {Array.from({ length: roundMatches.length / 2 }).map((_, pairIdx) => {
                        const pairHeight = slotHeight * 2;
                        return (
                          <div 
                            key={`connector-pair-${pairIdx}`}
                            className="relative"
                            style={{ height: `${pairHeight}px` }}
                          >
                            <svg 
                              className="absolute inset-0 w-full h-full pointer-events-none"
                              preserveAspectRatio="none"
                              viewBox={`0 0 ${CONNECTOR_WIDTH} ${pairHeight}`}
                            >
                              {/* Top Box horizontal exit and vertical merge */}
                              <path
                                d={`
                                  M 0,${pairHeight * 0.25} 
                                  H ${CONNECTOR_WIDTH * 0.5} 
                                  V ${pairHeight * 0.75} 
                                  M 0,${pairHeight * 0.75} 
                                  H ${CONNECTOR_WIDTH * 0.5} 
                                  M ${CONNECTOR_WIDTH * 0.5},${pairHeight * 0.5} 
                                  H ${CONNECTOR_WIDTH}
                                `}
                                fill="none"
                                stroke={isLush ? 'rgba(34, 197, 94, 0.7)' : 'rgba(255, 255, 255, 0.75)'}
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Final Connector leading into Championship Box */}
                {isFinalRound && (
                  <div 
                    className="flex flex-col justify-around flex-shrink-0"
                    style={{ width: `${CONNECTOR_WIDTH}px`, height: `${totalTreeHeight}px` }}
                  >
                    <div className="h-6" />
                    <div className="flex-1 flex items-center justify-center">
                      <svg 
                        className="w-full h-8 pointer-events-none"
                        viewBox={`0 0 ${CONNECTOR_WIDTH} 32`}
                      >
                        <path
                          d={`M 0,16 H ${CONNECTOR_WIDTH}`}
                          fill="none"
                          stroke={isLush ? '#16A34A' : '#FACC15'}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  </div>
                )}
              </React.Fragment>
            );
          })}

          {/* Championship Box on the Right (matches user reference image!) */}
          <div 
            className="flex flex-col justify-center flex-shrink-0"
            style={{ width: '170px', height: `${totalTreeHeight}px` }}
          >
            <div className="text-center pb-2">
              <span className={`text-[9px] font-game uppercase tracking-widest px-2 py-0.5 rounded-full border font-black ${
                isLush ? 'bg-[#FEF08A] border-[#FACC15] text-[#B45309]' : 'bg-[#FACC15]/20 border-[#FACC15]/40 text-[#FACC15]'
              }`}>
                CHAMPION
              </span>
            </div>

            <div className={`relative rounded-2xl border-2 p-4 text-center space-y-2 group transition-all ${
              isLush 
                ? 'bg-white border-[#BBF7D0] hover:border-[#22C55E] shadow-[0_0_25px_rgba(34,197,94,0.15)]' 
                : 'bg-[#0E1626]/95 border-white/90 hover:border-[#FACC15] shadow-[0_0_25px_rgba(250,204,21,0.25)]'
            }`}>
              {/* Tournament Art or Champion Avatar Pedestal */}
              <div className="relative w-16 h-16 mx-auto rounded-2xl overflow-hidden bg-gradient-to-b from-[#FACC15] to-[#CA8A04] shadow-[0_0_20px_rgba(250,204,21,0.4)] border-2 border-[#FACC15] flex items-center justify-center p-0.5 group-hover:scale-105 transition-transform">
                {tournament?.winner_avatar ? (
                  <img
                    src={tournament.winner_avatar}
                    alt={tournament?.winner_username || 'Champion'}
                    className="w-full h-full object-cover rounded-[14px]"
                  />
                ) : tournament?.image || tournament?.bannerImage || tournament?.avatar ? (
                  <img
                    src={tournament.image || tournament.bannerImage || tournament.avatar}
                    alt={tournament?.name || 'Tournament Trophy Art'}
                    className="w-full h-full object-cover rounded-[14px]"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-black/40 rounded-[14px]">
                    <Trophy className="w-8 h-8 text-[#FACC15] fill-[#FACC15]/20 stroke-[2.5]" />
                  </div>
                )}
                {/* Floating mini gold badge */}
                <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#FACC15] border border-black flex items-center justify-center shadow-md">
                  <Trophy className="w-3 h-3 text-black fill-black" />
                </div>
              </div>

              <div>
                <h3 className={`text-xs font-game uppercase font-black tracking-wider truncate ${
                  isLush ? 'text-[#0F172A]' : 'text-[#FACC15]'
                }`}>
                  {tournament?.winner_username || (tournament?.status === 'COMPLETED' ? 'Champion' : (tournament?.name || 'Cup Champion'))}
                </h3>
                <p className={`text-[9px] font-mono ${isLush ? 'text-[#166534]' : 'text-[#94A3B8]'}`}>
                  Prize: {tournament?.prizePool || '500 USDC'}
                </p>
              </div>

              {tournament?.status === 'COMPLETED' ? (
                <div className="inline-block px-2 py-0.5 rounded-full bg-[#22C55E]/20 text-[#22C55E] text-[8px] font-bold uppercase border border-[#22C55E]/40 font-mono">
                  Crown Awarded
                </div>
              ) : (
                <div className={`inline-block px-2 py-0.5 rounded-full text-[8px] font-bold uppercase font-mono border ${
                  isLush ? 'bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]' : 'bg-white/10 text-white/70 border-transparent'
                }`}>
                  Awaiting Finals
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Match Details Modal Popup on Tap */}
      {selectedMatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className={`relative w-full max-w-sm rounded-3xl border p-5 shadow-2xl space-y-4 ${
            isLush ? 'bg-white border-[#BBF7D0] text-[#0F172A]' : 'bg-[#0E1626] border-white/20 text-white'
          }`}>
            <button
              onClick={() => setSelectedMatch(null)}
              className={`absolute top-4 right-4 w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                isLush ? 'bg-[#F0FDF4] text-[#166534] hover:bg-[#DCFCE7]' : 'bg-white/10 text-white/70 hover:text-white'
              }`}
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2">
              <Swords className={`w-4 h-4 ${isLush ? 'text-[#B45309]' : 'text-[#FACC15]'}`} />
              <h3 className={`text-xs font-game uppercase tracking-wider ${isLush ? 'text-[#0F172A]' : 'text-white'}`}>
                Match Details • {selectedMatch.id}
              </h3>
            </div>

            {selectedMatch.scheduledTime && (
              <p className={`text-[10px] font-mono p-2 rounded-xl border ${
                isLush ? 'text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]' : 'text-[#38BDF8] bg-[#070D1B] border-white/10'
              }`}>
                🕒 Scheduled: {selectedMatch.scheduledTime}
              </p>
            )}

            {/* Competitors */}
            <div className="space-y-2">
              <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                selectedMatch.p1.isWinner 
                  ? isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' : 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#86EFAC]' 
                  : selectedMatch.p1.isYou 
                  ? isLush ? 'bg-[#E0F2FE] border-[#7DD3FC] text-[#0369A1]' : 'bg-[#2563EB]/20 border-[#38BDF8]/40 text-white' 
                  : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A]' : 'bg-[#070D1B] border-white/10 text-white'
              }`}>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">{selectedMatch.p1.username}</span>
                  {selectedMatch.p1.isYou && <span className="text-[8px] px-1.5 py-0.5 bg-[#2563EB] text-white rounded font-bold">YOU</span>}
                  {selectedMatch.p1.isWinner && <Crown className="w-3.5 h-3.5 text-[#FACC15]" />}
                </div>
                <span className="font-mono font-black text-sm">{selectedMatch.p1.score}</span>
              </div>

              <div className="text-center text-[9px] font-black text-[#64748B] uppercase tracking-widest">VS</div>

              <div className={`p-2.5 rounded-xl border flex items-center justify-between ${
                selectedMatch.p2.isWinner 
                  ? isLush ? 'bg-[#DCFCE7] border-[#86EFAC] text-[#15803D]' : 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#86EFAC]' 
                  : selectedMatch.p2.isYou 
                  ? isLush ? 'bg-[#E0F2FE] border-[#7DD3FC] text-[#0369A1]' : 'bg-[#2563EB]/20 border-[#38BDF8]/40 text-white' 
                  : isLush ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#0F172A]' : 'bg-[#070D1B] border-white/10 text-white'
              }`}>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold">{selectedMatch.p2.username}</span>
                  {selectedMatch.p2.isYou && <span className="text-[8px] px-1.5 py-0.5 bg-[#2563EB] text-white rounded font-bold">YOU</span>}
                  {selectedMatch.p2.isWinner && <Crown className="w-3.5 h-3.5 text-[#FACC15]" />}
                </div>
                <span className="font-mono font-black text-sm">{selectedMatch.p2.score}</span>
              </div>
            </div>

            {/* Action buttons if user is in this match */}
            {(() => {
              if (!(selectedMatch.p1.isYou || selectedMatch.p2.isYou) || selectedMatch.status === 'COMPLETED') return null;

              const isTourneyLive = (tournament?.status === 'LIVE' || tournament?.status === 'IN_PROGRESS') && (tournament?.matches?.length > 0);
              if (!isTourneyLive) {
                return (
                  <div className={`p-2.5 rounded-xl text-center text-[11px] font-mono leading-relaxed border ${
                    isLush
                      ? 'bg-[#FEF9C3] border-[#FDE047] text-[#854D0E]'
                      : 'bg-[#1E293B]/80 border-[#FACC15]/30 text-[#FACC15]'
                  }`}>
                    ⏳ Waiting for tournament to start ({participants.length}/{maxPlayers} players registered)
                  </div>
                );
              }

              const tourneyStartStr = tournament?.startedAt || tournament?.startTime || tournament?.tournamentStartAt || tournament?.startDate;
              const tourneyStartMs = tourneyStartStr ? new Date(tourneyStartStr).getTime() : 0;
              const isStarted = tourneyStartMs > 0 ? (Date.now() >= tourneyStartMs) : true;

              if (!isStarted) {
                return (
                  <div className={`p-2.5 rounded-xl text-center text-[11px] font-mono leading-relaxed border ${
                    isLush
                      ? 'bg-[#FEF9C3] border-[#FDE047] text-[#854D0E]'
                      : 'bg-[#1E293B]/80 border-[#FACC15]/30 text-[#FACC15]'
                  }`}>
                    🕒 Check-in opens when the tournament starts ({new Date(tourneyStartMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                  </div>
                );
              }

              const isNotCheckedIn = (selectedMatch.p1.isYou && !selectedMatch.player1CheckedIn) || 
                                     (selectedMatch.p2.isYou && !selectedMatch.player2CheckedIn);

              if (isNotCheckedIn) {
                return (
                  <div className="pt-2 space-y-2">
                    <button
                      disabled={checkingInMatchId === selectedMatch.id}
                      onClick={() => {
                        if (onCheckIn) onCheckIn(selectedMatch.id);
                      }}
                      className="w-full py-3 game-pill-btn game-pill-blue text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{checkingInMatchId === selectedMatch.id ? 'Checking In...' : 'Check In (Ready to Play)'}</span>
                    </button>
                  </div>
                );
              }

              return (
                <div className="pt-2 space-y-2">
                  <button
                    onClick={() => {
                      if (onEnterArena) onEnterArena(selectedMatch.id);
                    }}
                    className="w-full py-3 game-pill-btn game-pill-green text-xs font-game uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md"
                  >
                    <Play className="w-3.5 h-3.5 fill-white" />
                    <span>Enter Live Arena</span>
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
