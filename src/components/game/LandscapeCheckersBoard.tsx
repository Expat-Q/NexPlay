import React, { useState, useEffect } from 'react';
import { Crown } from 'lucide-react';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';

type PieceColor = 'light' | 'dark' | null;

interface CheckersPiece {
  color: PieceColor;
  isKing: boolean;
}

interface LandscapeCheckersBoardProps {
  onMoveMade?: (from: [number, number], to: [number, number]) => void;
  onGameEnd?: (winner: 'light' | 'dark') => void;
  isPlayerTurn?: boolean;
  isBotMatch?: boolean;
  onBotMoveFinished?: () => void;
  theme?: string;
  propServerMove?: { from: [number, number]; to: [number, number] } | null;
}

export default function LandscapeCheckersBoard({
  onMoveMade,
  onGameEnd,
  isPlayerTurn = true,
  isBotMatch = true,
  onBotMoveFinished,
  theme = 'default',
  propServerMove,
}: LandscapeCheckersBoardProps) {
  
  // Standard 8x8 Checkers setup (12 dark pieces on rows 0-2, 12 light pieces on rows 5-7 on dark squares)
  const createInitialBoard = (): (CheckersPiece | null)[][] => {
    const b: (CheckersPiece | null)[][] = Array(8).fill(null).map(() => Array(8).fill(null));
    
    // Rows 0, 1, 2: Dark pieces (Bot / Opponent at top)
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) {
          b[r][c] = { color: 'dark', isKing: false };
        }
      }
    }

    // Rows 5, 6, 7: Light pieces (Player at bottom)
    for (let r = 5; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) {
          b[r][c] = { color: 'light', isKing: false };
        }
      }
    }

    return b;
  };

  const [board, setBoard] = useState<(CheckersPiece | null)[][]>(createInitialBoard());
  const [selectedPos, setSelectedPos] = useState<[number, number] | null>(null);
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);

  // Synchronize incoming real-time multiplayer moves from Socket.IO server
  useEffect(() => {
    if (!propServerMove || isBotMatch) return;
    const { from, to } = propServerMove;
    if (!from || !to || !Array.isArray(from) || !Array.isArray(to)) return;
    const [fromR, fromC] = from;
    const [toR, toC] = to;

    setBoard((prevBoard) => {
      const movingPiece = prevBoard[fromR]?.[fromC];
      if (!movingPiece) return prevBoard;

      const newBoard = prevBoard.map((row) => [...row]);
      const rowDiff = Math.abs(toR - fromR);
      if (rowDiff === 2) {
        const midR = (fromR + toR) / 2;
        const midC = (fromC + toC) / 2;
        newBoard[midR][midC] = null;
        playSound('capture');
      } else {
        playSound('move');
      }

      if (toR === 7 && movingPiece.color === 'dark' && !movingPiece.isKing) {
        movingPiece.isKing = true;
        playSound('crowning');
      } else if (toR === 0 && movingPiece.color === 'light' && !movingPiece.isKing) {
        movingPiece.isKing = true;
        playSound('crowning');
      }

      newBoard[toR][toC] = movingPiece;
      newBoard[fromR][fromC] = null;
      return newBoard;
    });
  }, [propServerMove, isBotMatch]);

  const columns = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const rows = ['8', '7', '6', '5', '4', '3', '2', '1'];

  // AI Bot Move Generator
  const executeBotMove = (currentBoard: (CheckersPiece | null)[][]) => {
    setIsBotThinking(true);

    setTimeout(() => {
      const captureMoves: { from: [number, number]; to: [number, number]; jumpOver: [number, number] }[] = [];
      const regularMoves: { from: [number, number]; to: [number, number] }[] = [];

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const piece = currentBoard[r][c];
          if (piece && piece.color === 'dark') {
            const directions = piece.isKing ? [-1, 1] : [1]; // Dark moves downwards (positive r)

            for (const dr of directions) {
              for (const dc of [-1, 1]) {
                const stepR = r + dr;
                const stepC = c + dc;
                const jumpR = r + dr * 2;
                const jumpC = c + dc * 2;

                // Check Jump / Capture
                if (
                  jumpR >= 0 && jumpR < 8 && jumpC >= 0 && jumpC < 8 &&
                  currentBoard[stepR][stepC]?.color === 'light' &&
                  currentBoard[jumpR][jumpC] === null
                ) {
                  captureMoves.push({ from: [r, c], to: [jumpR, jumpC], jumpOver: [stepR, stepC] });
                }

                // Check Regular Step
                if (
                  stepR >= 0 && stepR < 8 && stepC >= 0 && stepC < 8 &&
                  currentBoard[stepR][stepC] === null
                ) {
                  regularMoves.push({ from: [r, c], to: [stepR, stepC] });
                }
              }
            }
          }
        }
      }

      if (captureMoves.length === 0 && regularMoves.length === 0) {
        // No moves left for bot -> Player wins
        toast.success("Bot has no legal moves! You won!", { icon: "👑" });
        setIsBotThinking(false);
        onGameEnd?.('light');
        return;
      }

      const nextBoard = currentBoard.map((row) => [...row]);

      if (captureMoves.length > 0) {
        // Pick best capture
        const chosen = captureMoves[Math.floor(Math.random() * captureMoves.length)];
        const movingPiece = nextBoard[chosen.from[0]][chosen.from[1]];
        nextBoard[chosen.from[0]][chosen.from[1]] = null;
        nextBoard[chosen.jumpOver[0]][chosen.jumpOver[1]] = null; // Remove captured light piece

        // Check crowning
        if (chosen.to[0] === 7 && movingPiece) {
          movingPiece.isKing = true;
          playSound('crowning');
        } else {
          playSound('capture');
        }
        nextBoard[chosen.to[0]][chosen.to[1]] = movingPiece;

        toast.error("Bot captured your piece!", { icon: "⚔️" });
      } else {
        // Pick regular move
        const chosen = regularMoves[Math.floor(Math.random() * regularMoves.length)];
        const movingPiece = nextBoard[chosen.from[0]][chosen.from[1]];
        nextBoard[chosen.from[0]][chosen.from[1]] = null;

        // Check crowning
        if (chosen.to[0] === 7 && movingPiece) {
          movingPiece.isKing = true;
          playSound('crowning');
          toast("Bot piece crowned as King!", { icon: "👑" });
        } else {
          playSound('move');
        }
        nextBoard[chosen.to[0]][chosen.to[1]] = movingPiece;
      }

      setBoard(nextBoard);
      setIsBotThinking(false);
      onBotMoveFinished?.();

      // Check if all player pieces are captured
      let remainingLight = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (nextBoard[r][c]?.color === 'light') remainingLight++;
        }
      }

      if (remainingLight === 0) {
        playSound('defeat');
        toast.error("All pieces captured! Opponent won.");
        onGameEnd?.('dark');
      }
    }, 700);
  };

  const handleTileClick = (r: number, c: number) => {
    if (isBotThinking) return;
    if (!isPlayerTurn && isBotMatch) return;

    const piece = board[r][c];

    // Select own piece (light)
    if (piece && piece.color === 'light') {
      playSound('button');
      setSelectedPos([r, c]);
      return;
    }

    // Move to dark square
    if (selectedPos && (r + c) % 2 === 1 && !piece) {
      const [fromR, fromC] = selectedPos;
      const movingPiece = board[fromR][fromC];

      if (movingPiece && movingPiece.color === 'light') {
        const rowDiff = r - fromR;
        const colDiff = Math.abs(c - fromC);

        // Light moves upward (negative rowDiff: -1 for step, -2 for jump), or kings both ways
        const isValidStep = (movingPiece.isKing ? Math.abs(rowDiff) === 1 : rowDiff === -1) && colDiff === 1;
        const isValidJump = (movingPiece.isKing ? Math.abs(rowDiff) === 2 : rowDiff === -2) && colDiff === 2;

        if (isValidStep || isValidJump) {
          const newBoard = board.map((row) => [...row]);

          if (isValidJump) {
            const midR = (fromR + r) / 2;
            const midC = (fromC + c) / 2;
            if (newBoard[midR][midC]?.color !== 'dark') {
              toast.error("Can only jump over dark opponent pieces!");
              return;
            }
            newBoard[midR][midC] = null; // Capture dark piece
            playSound('capture');
            toast.success("Captured opponent piece!", { icon: "🎯" });
          } else {
            playSound('move');
          }

          // Crown if reached row 0
          if (r === 0 && !movingPiece.isKing) {
            movingPiece.isKing = true;
            playSound('crowning');
            toast.success("Your piece was crowned King!", { icon: "👑" });
          }

          newBoard[r][c] = movingPiece;
          newBoard[fromR][fromC] = null;

          setBoard(newBoard);
          setSelectedPos(null);
          onMoveMade?.([fromR, fromC], [r, c]);

          // Check if player won
          let remainingDark = 0;
          for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
              if (newBoard[row][col]?.color === 'dark') remainingDark++;
            }
          }

          if (remainingDark === 0) {
            playSound('win');
            toast.success("Checkers Victory! All enemy pieces captured!", { icon: "🏆" });
            onGameEnd?.('light');
            return;
          }

          // Trigger Bot Move
          if (isBotMatch) {
            executeBotMove(newBoard);
          }
        }
      }
    }
  };

  // Calculate valid moves for selected position
  const getValidMovesForPos = (fromR: number, fromC: number) => {
    const piece = board[fromR][fromC];
    if (!piece || piece.color !== 'light') return [];

    const moves: [number, number][] = [];
    const directions = piece.isKing ? [-1, 1] : [-1]; // Light moves upwards (-1)

    for (const dr of directions) {
      for (const dc of [-1, 1]) {
        const stepR = fromR + dr;
        const stepC = fromC + dc;
        const jumpR = fromR + dr * 2;
        const jumpC = fromC + dc * 2;

        // Jump over dark opponent piece
        if (
          jumpR >= 0 && jumpR < 8 && jumpC >= 0 && jumpC < 8 &&
          board[stepR][stepC]?.color === 'dark' &&
          board[jumpR][jumpC] === null
        ) {
          moves.push([jumpR, jumpC]);
        }

        // Regular diagonal step
        if (
          stepR >= 0 && stepR < 8 && stepC >= 0 && stepC < 8 &&
          board[stepR][stepC] === null
        ) {
          moves.push([stepR, stepC]);
        }
      }
    }
    return moves;
  };

  const validDestinations = selectedPos ? getValidMovesForPos(selectedPos[0], selectedPos[1]) : [];

  return (
    <div className="w-[min(92vw,58vh,500px)] md:w-[min(85vw,82vh,500px)] landscape:w-[min(85vw,82vh,500px)] aspect-square mx-auto rounded-2xl overflow-hidden bg-[#C59B27] p-2.5 sm:p-3 shadow-2xl flex flex-col justify-between border-4 border-[#9A7316] select-none relative">
      
      {/* Bot Thinking Overlay */}
      {isBotThinking && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-[#FACC15] text-[11px] font-bold text-[#FACC15] flex items-center gap-1.5 shadow-lg animate-pulse">
          <span className="w-2 h-2 rounded-full bg-[#FACC15] animate-ping" />
          CPU Bot is thinking...
        </div>
      )}

      {/* Top Coordinate Header (A - H) */}
      <div className="flex items-center justify-between px-3 text-[10px] sm:text-xs font-black text-[#5C3E00] tracking-wider">
        {columns.map((col) => (
          <span key={col} className="w-full text-center">{col}</span>
        ))}
      </div>

      {/* Center 8x8 Board with Side Coordinates (1 - 8) */}
      <div className="flex-1 flex items-center justify-between my-0.5">
        
        {/* Left Coordinates (8 - 1) */}
        <div className="flex flex-col justify-between h-full py-2 text-[10px] sm:text-xs font-black text-[#5C3E00] pr-1">
          {rows.map((row) => (
            <span key={row} className="h-full flex items-center">{row}</span>
          ))}
        </div>

        {/* 8x8 Game Grid */}
        <div className="grid grid-cols-8 grid-rows-8 flex-1 aspect-square rounded-sm overflow-hidden border-2 border-[#785210] shadow-inner">
          {board.map((row, r) =>
            row.map((piece, c) => {
              const isDarkSquare = (r + c) % 2 === 1;
              const isSelected = selectedPos && selectedPos[0] === r && selectedPos[1] === c;
              const isValidTarget = validDestinations.some(([vr, vc]) => vr === r && vc === c);
              const isNeon = theme === 'neon';
              const isEmerald = theme === 'marble';
              const isGold = theme === 'nft-cyber';

              const darkBg = isNeon 
                ? (isSelected ? '#2F69FF' : '#0F1B38')
                : isEmerald 
                ? (isSelected ? '#10B981' : '#065F46')
                : isGold 
                ? (isSelected ? '#F59E0B' : '#78350F')
                : (isSelected ? '#B06E35' : '#7C4A21');

              const lightBg = isNeon 
                ? '#1E293B' 
                : isEmerald 
                ? '#A7F3D0' 
                : isGold 
                ? '#FEF3C7' 
                : '#E3C377';

              return (
                <div
                  key={`${r}-${c}`}
                  onClick={() => handleTileClick(r, c)}
                  className={`relative flex items-center justify-center cursor-pointer transition-all ${
                    isSelected ? 'ring-2 ring-[#FACC15] z-10' : ''
                  }`}
                  style={{
                    backgroundColor: isDarkSquare ? darkBg : lightBg,
                    backgroundImage: isDarkSquare
                      ? 'linear-gradient(135deg, rgba(255,255,255,0.05) 0%, rgba(0,0,0,0.15) 100%)'
                      : 'linear-gradient(135deg, rgba(255,255,255,0.1) 0%, rgba(0,0,0,0.05) 100%)',
                  }}
                >
                  {/* Valid Move Destination Dot */}
                  {isValidTarget && !piece && (
                    <div className="w-3.5 h-3.5 rounded-full bg-[#FACC15]/80 shadow-[0_0_8px_rgba(250,204,21,0.9)] animate-pulse z-10" />
                  )}
                  {/* Checkers 3D Grooved Disc */}
                  {piece && (
                    <div
                      className={`w-[82%] h-[82%] rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 border-2 ${
                        piece.color === 'dark'
                          ? 'bg-[#18181B] border-[#3F3F46] shadow-[0_4px_8px_rgba(0,0,0,0.8)]'
                          : 'bg-[#FDF8E2] border-[#D4C38E] shadow-[0_4px_8px_rgba(0,0,0,0.4)]'
                      }`}
                    >
                      {/* Inner Ring Details */}
                      <div
                        className={`w-[68%] h-[68%] rounded-full border flex items-center justify-center ${
                          piece.color === 'dark'
                            ? 'border-[#52525B] bg-[#27272A]'
                            : 'border-[#E5D7A7] bg-[#F5EED2]'
                        }`}
                      >
                        {piece.isKing && (
                          <Crown
                            className={`w-4 h-4 sm:w-5 sm:h-5 ${
                              piece.color === 'dark' ? 'text-[#FACC15]' : 'text-[#CA8A04]'
                            }`}
                          />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Right Coordinates (8 - 1) */}
        <div className="flex flex-col justify-between h-full py-2 text-[10px] sm:text-xs font-black text-[#5C3E00] pl-1">
          {rows.map((row) => (
            <span key={row} className="h-full flex items-center">{row}</span>
          ))}
        </div>
      </div>

      {/* Bottom Coordinate Footer (A - H) */}
      <div className="flex items-center justify-between px-3 text-[10px] sm:text-xs font-black text-[#5C3E00] tracking-wider">
        {columns.map((col) => (
          <span key={col} className="w-full text-center">{col}</span>
        ))}
      </div>
    </div>
  );
}
