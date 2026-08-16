import React, { useState, useEffect, useMemo } from 'react';
import { Crown } from 'lucide-react';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';

type PieceColor = 'light' | 'dark' | null;

export interface CheckersPiece {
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
  const [lockedPiece, setLockedPiece] = useState<[number, number] | null>(null); // For multi-jump chain
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);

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

  // Helper: Get captures for a single piece
  const getCapturesForPiece = (b: (CheckersPiece | null)[][], r: number, c: number) => {
    const piece = b[r]?.[c];
    if (!piece) return [];

    const captures: { to: [number, number]; jumped: [number, number] }[] = [];
    const directions = piece.isKing
      ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
      : piece.color === 'light'
      ? [[-1, -1], [-1, 1]]
      : [[1, -1], [1, 1]];

    for (const [dr, dc] of directions) {
      const midR = r + dr;
      const midC = c + dc;
      const destR = r + dr * 2;
      const destC = c + dc * 2;

      if (destR >= 0 && destR < 8 && destC >= 0 && destC < 8) {
        const jumped = b[midR]?.[midC];
        const dest = b[destR]?.[destC];
        if (jumped && jumped.color !== piece.color && dest === null) {
          captures.push({ to: [destR, destC], jumped: [midR, midC] });
        }
      }
    }
    return captures;
  };

  // Helper: Get all captures for a given color
  const getAllCaptures = (b: (CheckersPiece | null)[][], color: 'light' | 'dark') => {
    const allCaptures: { from: [number, number]; to: [number, number]; jumped: [number, number] }[] = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (b[r][c]?.color === color) {
          const pieceCaptures = getCapturesForPiece(b, r, c);
          pieceCaptures.forEach((cap) => {
            allCaptures.push({ from: [r, c], ...cap });
          });
        }
      }
    }
    return allCaptures;
  };

  // AI Bot Move Generator
  const executeBotMove = (currentBoard: (CheckersPiece | null)[][]) => {
    setIsBotThinking(true);

    setTimeout(() => {
      const allDarkCaptures = getAllCaptures(currentBoard, 'dark');
      const regularMoves: { from: [number, number]; to: [number, number] }[] = [];

      if (allDarkCaptures.length === 0) {
        // Collect simple steps
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const piece = currentBoard[r][c];
            if (piece && piece.color === 'dark') {
              const directions = piece.isKing
                ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
                : [[1, -1], [1, 1]];

              for (const [dr, dc] of directions) {
                const stepR = r + dr;
                const stepC = c + dc;
                if (stepR >= 0 && stepR < 8 && stepC >= 0 && stepC < 8 && currentBoard[stepR][stepC] === null) {
                  regularMoves.push({ from: [r, c], to: [stepR, stepC] });
                }
              }
            }
          }
        }
      }

      if (allDarkCaptures.length === 0 && regularMoves.length === 0) {
        // No moves left for bot -> Player wins by blocking
        toast.success("Bot has no legal moves! You won!", { icon: "👑" });
        setIsBotThinking(false);
        setIsGameOver(true);
        onGameEnd?.('light');
        return;
      }

      const nextBoard = currentBoard.map((row) => [...row]);

      if (allDarkCaptures.length > 0) {
        // Pick best capture
        const chosen = allDarkCaptures[Math.floor(Math.random() * allDarkCaptures.length)];
        const movingPiece = { ...nextBoard[chosen.from[0]][chosen.from[1]]! };
        nextBoard[chosen.from[0]][chosen.from[1]] = null;
        nextBoard[chosen.jumped[0]][chosen.jumped[1]] = null; // Remove captured light piece

        let crowned = false;
        // Check crowning
        if (chosen.to[0] === 7 && !movingPiece.isKing) {
          movingPiece.isKing = true;
          crowned = true;
          playSound('crowning');
        } else {
          playSound('capture');
        }
        nextBoard[chosen.to[0]][chosen.to[1]] = movingPiece;

        // Bot multi-jump check
        if (!crowned) {
          const subsequent = getCapturesForPiece(nextBoard, chosen.to[0], chosen.to[1]);
          if (subsequent.length > 0) {
            // Apply second jump
            const secondJump = subsequent[0];
            nextBoard[chosen.to[0]][chosen.to[1]] = null;
            nextBoard[secondJump.jumped[0]][secondJump.jumped[1]] = null;
            if (secondJump.to[0] === 7) movingPiece.isKing = true;
            nextBoard[secondJump.to[0]][secondJump.to[1]] = movingPiece;
            playSound('capture');
          }
        }

        toast.error("Bot captured your piece!", { icon: "⚔️" });
      } else {
        // Pick regular move
        const chosen = regularMoves[Math.floor(Math.random() * regularMoves.length)];
        const movingPiece = { ...nextBoard[chosen.from[0]][chosen.from[1]]! };
        nextBoard[chosen.from[0]][chosen.from[1]] = null;

        // Check crowning
        if (chosen.to[0] === 7 && !movingPiece.isKing) {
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
        setIsGameOver(true);
        onGameEnd?.('dark');
      }
    }, 700);
  };

  // Mandatory capture calculations for player
  const availableLightCaptures = useMemo(() => {
    return getAllCaptures(board, 'light');
  }, [board]);

  const handleTileClick = (r: number, c: number) => {
    if (isGameOver || isBotThinking) return;
    if (!isPlayerTurn && isBotMatch) return;

    const piece = board[r][c];

    // If locked in multi-jump, only the locked piece can be selected
    if (lockedPiece) {
      if (r !== lockedPiece[0] || c !== lockedPiece[1]) {
        // Must click the valid jump target for the locked piece
        const followUps = getCapturesForPiece(board, lockedPiece[0], lockedPiece[1]);
        const targetJump = followUps.find((j) => j.to[0] === r && j.to[1] === c);
        if (targetJump) {
          executePlayerMove(lockedPiece, [r, c], true, targetJump.jumped);
        } else {
          toast.error("Must continue the multi-jump with the active piece!", { icon: "⚠️" });
        }
        return;
      }
    }

    // Select own piece (light)
    if (piece && piece.color === 'light') {
      // Mandatory capture rule check
      if (availableLightCaptures.length > 0) {
        const pieceHasCapture = availableLightCaptures.some((cap) => cap.from[0] === r && cap.from[1] === c);
        if (!pieceHasCapture) {
          toast.error("Mandatory capture! You must make a jump.", { icon: "⚔️" });
          return;
        }
      }

      playSound('button');
      setSelectedPos([r, c]);
      return;
    }

    // Move to dark square
    if (selectedPos && (r + c) % 2 === 1 && !piece) {
      const [fromR, fromC] = selectedPos;
      const movingPiece = board[fromR][fromC];
      if (!movingPiece || movingPiece.color !== 'light') return;

      const rowDiff = r - fromR;
      const colDiff = Math.abs(c - fromC);

      const isJump = (movingPiece.isKing ? Math.abs(rowDiff) === 2 : rowDiff === -2) && colDiff === 2;
      const isStep = (movingPiece.isKing ? Math.abs(rowDiff) === 1 : rowDiff === -1) && colDiff === 1;

      // Mandatory capture check
      if (availableLightCaptures.length > 0 && !isJump) {
        toast.error("Mandatory capture! You must capture an opponent piece.", { icon: "⚔️" });
        return;
      }

      if (isJump) {
        const midR = (fromR + r) / 2;
        const midC = (fromC + c) / 2;
        if (board[midR][midC]?.color !== 'dark') {
          toast.error("Can only jump over dark opponent pieces!");
          return;
        }
        executePlayerMove([fromR, fromC], [r, c], true, [midR, midC]);
      } else if (isStep) {
        executePlayerMove([fromR, fromC], [r, c], false);
      }
    }
  };

  const executePlayerMove = (
    from: [number, number],
    to: [number, number],
    isJump: boolean,
    jumpedPos?: [number, number]
  ) => {
    const [fromR, fromC] = from;
    const [toR, toC] = to;
    const nextBoard = board.map((row) => [...row]);
    const movingPiece = { ...nextBoard[fromR][fromC]! };

    nextBoard[fromR][fromC] = null;

    if (isJump && jumpedPos) {
      nextBoard[jumpedPos[0]][jumpedPos[1]] = null;
      playSound('capture');
      toast.success("Captured opponent piece!", { icon: "🎯" });
    } else {
      playSound('move');
    }

    let crowned = false;
    // King Crowning
    if (toR === 0 && !movingPiece.isKing) {
      movingPiece.isKing = true;
      crowned = true;
      playSound('crowning');
      toast.success("Your piece was crowned King!", { icon: "👑" });
    }

    nextBoard[toR][toC] = movingPiece;
    setBoard(nextBoard);
    onMoveMade?.(from, to);

    // Multi-jump verification (Crowning immediately ends the turn)
    let hasNextJump = false;
    if (isJump && !crowned) {
      const followUpCaptures = getCapturesForPiece(nextBoard, toR, toC);
      if (followUpCaptures.length > 0) {
        hasNextJump = true;
        setLockedPiece([toR, toC]);
        setSelectedPos([toR, toC]);
        toast("Multi-jump available! Make your next capture.", { icon: "⚡" });
        return;
      }
    }

    setLockedPiece(null);
    setSelectedPos(null);

    // Check if player won by elimination
    let remainingDark = 0;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        if (nextBoard[row][col]?.color === 'dark') remainingDark++;
      }
    }

    if (remainingDark === 0) {
      playSound('win');
      toast.success("Checkers Victory! All enemy pieces captured!", { icon: "🏆" });
      setIsGameOver(true);
      onGameEnd?.('light');
      return;
    }

    // Trigger Bot Move
    if (isBotMatch && !hasNextJump) {
      executeBotMove(nextBoard);
    }
  };

  // Calculate valid moves for selected position
  const getValidMovesForPos = (fromR: number, fromC: number) => {
    const piece = board[fromR][fromC];
    if (!piece || piece.color !== 'light') return [];

    // If locked in multi-jump
    if (lockedPiece && (fromR !== lockedPiece[0] || fromC !== lockedPiece[1])) {
      return [];
    }

    const captures = getCapturesForPiece(board, fromR, fromC);
    if (availableLightCaptures.length > 0) {
      // Mandatory capture: only return jumps
      return captures.map((c) => c.to);
    }

    // Otherwise return regular steps
    const moves: [number, number][] = [];
    const directions = piece.isKing
      ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
      : [[-1, -1], [-1, 1]];

    for (const [dr, dc] of directions) {
      const stepR = fromR + dr;
      const stepC = fromC + dc;
      if (stepR >= 0 && stepR < 8 && stepC >= 0 && stepC < 8 && board[stepR][stepC] === null) {
        moves.push([stepR, stepC]);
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
            <span key={row} className="h-full flex items-center justify-center">{row}</span>
          ))}
        </div>

        {/* 8x8 Tile Matrix */}
        <div className="w-full h-full grid grid-cols-8 grid-rows-8 border-2 border-[#5C3E00] rounded-lg overflow-hidden shadow-inner bg-[#EED7A1]">
          {board.map((row, r) =>
            row.map((piece, c) => {
              const isDarkTile = (r + c) % 2 === 1;
              const isSelected = selectedPos?.[0] === r && selectedPos?.[1] === c;
              const isDestination = validDestinations.some(([destR, destC]) => destR === r && destC === c);
              const isLocked = lockedPiece?.[0] === r && lockedPiece?.[1] === c;
              const hasMandatoryCapture = !lockedPiece && availableLightCaptures.some((cap) => cap.from[0] === r && cap.from[1] === c);

              return (
                <div
                  key={`${r}-${c}`}
                  onClick={() => handleTileClick(r, c)}
                  className={`relative flex items-center justify-center transition-all cursor-pointer ${
                    isDarkTile ? 'bg-[#5C3E00]' : 'bg-[#EED7A1]'
                  } ${isSelected ? 'ring-2 ring-[#00E5FF] ring-inset z-10' : ''} ${
                    isLocked ? 'ring-2 ring-[#FACC15] ring-inset z-10 animate-pulse' : ''
                  }`}
                >
                  {/* Valid Move Destination Dot */}
                  {isDestination && (
                    <div className="absolute w-3.5 h-3.5 rounded-full bg-[#00E5FF] shadow-[0_0_8px_#00E5FF] z-20 animate-pulse" />
                  )}

                  {/* Mandatory Capture Indicator on Piece */}
                  {hasMandatoryCapture && !isSelected && (
                    <div className="absolute inset-1 rounded-full ring-2 ring-[#FACC15] animate-ping pointer-events-none z-10" />
                  )}

                  {/* Checkers Piece Rendering */}
                  {piece && (
                    <div
                      className={`w-[84%] h-[84%] rounded-full flex items-center justify-center transition-transform ${
                        isSelected || isLocked ? 'scale-110 shadow-2xl' : 'shadow-md'
                      } ${
                        piece.color === 'light'
                          ? 'bg-gradient-to-b from-[#FFFDF5] to-[#E4D5B7] border-2 border-[#FFFDF5] shadow-[0_4px_8px_rgba(0,0,0,0.5)]'
                          : 'bg-gradient-to-b from-[#2B1B17] to-[#120A07] border-2 border-[#3D2620] shadow-[0_4px_8px_rgba(0,0,0,0.8)]'
                      }`}
                    >
                      {/* Inner concentric ring */}
                      <div
                        className={`w-[70%] h-[70%] rounded-full border flex items-center justify-center ${
                          piece.color === 'light'
                            ? 'border-[#C8B896] bg-[#F7EED9]'
                            : 'border-[#4A3027] bg-[#1E110C]'
                        }`}
                      >
                        {/* King Crown Icon */}
                        {piece.isKing && (
                          <Crown
                            className={`w-4 h-4 sm:w-5 sm:h-5 ${
                              piece.color === 'light' ? 'text-[#C59B27]' : 'text-[#FACC15]'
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
            <span key={row} className="h-full flex items-center justify-center">{row}</span>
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
