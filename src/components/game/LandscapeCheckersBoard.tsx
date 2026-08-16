import React, { useState, useEffect, useCallback } from 'react';
import { Crown } from 'lucide-react';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';

type PieceColor = 'light' | 'dark' | null;

export interface CheckersPiece {
  color: PieceColor;
  isKing: boolean;
}

interface LandscapeCheckersBoardProps {
  onMoveMade?: (from: [number, number], to: [number, number], hasNextJump?: boolean) => void;
  onGameEnd?: (winner: 'light' | 'dark') => void;
  isPlayerTurn?: boolean;
  isBotMatch?: boolean;
  playerColor?: 'light' | 'dark';
  onBotMoveFinished?: () => void;
  theme?: string;
  propServerMove?: { from: [number, number]; to: [number, number] } | null;
}

export default function LandscapeCheckersBoard({
  onMoveMade,
  onGameEnd,
  isPlayerTurn = true,
  isBotMatch = true,
  playerColor = 'light',
  onBotMoveFinished,
  theme = 'default',
  propServerMove,
}: LandscapeCheckersBoardProps) {
  
  // Standard 8x8 Checkers setup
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
  const [lockedPiece, setLockedPiece] = useState<[number, number] | null>(null); // Active piece in multi-jump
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

      const newBoard = prevBoard.map((row) => row.map(cell => cell ? { ...cell } : null));
      const rowDiff = Math.abs(toR - fromR);
      if (rowDiff === 2) {
        const midR = (fromR + toR) / 2;
        const midC = (fromC + toC) / 2;
        newBoard[midR][midC] = null;
        playSound('capture');
      } else {
        playSound('move');
      }

      const pieceCopy = { ...movingPiece };
      if (toR === 7 && pieceCopy.color === 'dark' && !pieceCopy.isKing) {
        pieceCopy.isKing = true;
        playSound('crowning');
      } else if (toR === 0 && pieceCopy.color === 'light' && !pieceCopy.isKing) {
        pieceCopy.isKing = true;
        playSound('crowning');
      }

      newBoard[toR][toC] = pieceCopy;
      newBoard[fromR][fromC] = null;
      return newBoard;
    });
  }, [propServerMove, isBotMatch]);

  const columns = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const rows = ['8', '7', '6', '5', '4', '3', '2', '1'];

  // Helper: Get captures for a single piece
  const getCapturesForPiece = useCallback((b: (CheckersPiece | null)[][], r: number, c: number) => {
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
  }, []);

  // AI Bot Move Generator
  const executeBotMove = useCallback((currentBoard: (CheckersPiece | null)[][]) => {
    setIsBotThinking(true);

    setTimeout(() => {
      // Find bot captures or steps
      const allCaptures: { from: [number, number]; to: [number, number]; jumped: [number, number] }[] = [];
      const regularMoves: { from: [number, number]; to: [number, number] }[] = [];

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const piece = currentBoard[r][c];
          if (piece && piece.color === 'dark') {
            const pieceCaps = getCapturesForPiece(currentBoard, r, c);
            pieceCaps.forEach((cap) => allCaptures.push({ from: [r, c], ...cap }));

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

      if (allCaptures.length === 0 && regularMoves.length === 0) {
        toast.success("Bot has no legal moves! You won!", { icon: "👑" });
        setIsBotThinking(false);
        setIsGameOver(true);
        onGameEnd?.('light');
        return;
      }

      let nextBoard = currentBoard.map((row) => row.map(cell => cell ? { ...cell } : null));

      if (allCaptures.length > 0) {
        let currentJump: { from: [number, number]; to: [number, number]; jumped: [number, number] } | null =
          allCaptures[Math.floor(Math.random() * allCaptures.length)];
        let jumpCount = 0;

        while (currentJump && jumpCount < 10) {
          const [fromR, fromC] = currentJump.from;
          const [toR, toC] = currentJump.to;
          const [midR, midC] = currentJump.jumped;

          const movingPiece = { ...nextBoard[fromR][fromC]! };
          nextBoard[fromR][fromC] = null;
          nextBoard[midR][midC] = null;

          let crowned = false;
          if (toR === 7 && !movingPiece.isKing) {
            movingPiece.isKing = true;
            crowned = true;
            playSound('crowning');
          } else {
            playSound('capture');
          }
          nextBoard[toR][toC] = movingPiece;
          jumpCount++;

          if (crowned) break;

          const followUps = getCapturesForPiece(nextBoard, toR, toC);
          if (followUps.length > 0) {
            const nextFollowUp = followUps[Math.floor(Math.random() * followUps.length)];
            currentJump = { from: [toR, toC], ...nextFollowUp };
          } else {
            currentJump = null;
          }
        }

        toast.error("Bot captured your piece!", { icon: "⚔️" });
      } else {
        const chosen = regularMoves[Math.floor(Math.random() * regularMoves.length)];
        const movingPiece = { ...nextBoard[chosen.from[0]][chosen.from[1]]! };
        nextBoard[chosen.from[0]][chosen.from[1]] = null;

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

      let remainingLight = 0;
      let lightHasMoves = false;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = nextBoard[r][c];
          if (p?.color === 'light') {
            remainingLight++;
            const caps = getCapturesForPiece(nextBoard, r, c);
            if (caps.length > 0) lightHasMoves = true;
            const dirs = p.isKing ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : [[-1, -1], [-1, 1]];
            for (const [dr, dc] of dirs) {
              const sr = r + dr;
              const sc = c + dc;
              if (sr >= 0 && sr < 8 && sc >= 0 && sc < 8 && nextBoard[sr][sc] === null) {
                lightHasMoves = true;
              }
            }
          }
        }
      }

      if (remainingLight === 0 || !lightHasMoves) {
        playSound('defeat');
        toast.error(remainingLight === 0 ? "All pieces captured! Opponent won." : "No legal moves left! Opponent won.");
        setIsGameOver(true);
        onGameEnd?.('dark');
      }
    }, 700);
  }, [getCapturesForPiece, onBotMoveFinished, onGameEnd]);

  // Calculate valid moves for selected position
  const getValidMovesForPos = useCallback((fromR: number, fromC: number) => {
    const piece = board[fromR][fromC];
    if (!piece || piece.color !== playerColor) return [];

    const moves: [number, number][] = [];
    const captures = getCapturesForPiece(board, fromR, fromC);
    captures.forEach((c) => moves.push(c.to));

    // If not locked in a multi-jump sequence, also add regular steps
    if (!lockedPiece) {
      const directions = piece.isKing
        ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
        : piece.color === 'light'
        ? [[-1, -1], [-1, 1]]
        : [[1, -1], [1, 1]];

      for (const [dr, dc] of directions) {
        const stepR = fromR + dr;
        const stepC = fromC + dc;
        if (stepR >= 0 && stepR < 8 && stepC >= 0 && stepC < 8 && board[stepR][stepC] === null) {
          moves.push([stepR, stepC]);
        }
      }
    }

    return moves;
  }, [board, getCapturesForPiece, lockedPiece, playerColor]);

  const executePlayerMove = (
    from: [number, number],
    to: [number, number],
    isJump: boolean,
    jumpedPos?: [number, number]
  ) => {
    const [fromR, fromC] = from;
    const [toR, toC] = to;
    const nextBoard = board.map((row) => row.map(cell => cell ? { ...cell } : null));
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
    const crownRow = playerColor === 'light' ? 0 : 7;
    if (toR === crownRow && !movingPiece.isKing) {
      movingPiece.isKing = true;
      crowned = true;
      playSound('crowning');
      toast.success("Your piece was crowned King!", { icon: "👑" });
    }

    nextBoard[toR][toC] = movingPiece;
    setBoard(nextBoard);

    // Multi-jump check
    let hasNextJump = false;
    if (isJump && !crowned) {
      const followUpCaptures = getCapturesForPiece(nextBoard, toR, toC);
      if (followUpCaptures.length > 0) {
        hasNextJump = true;
        setLockedPiece([toR, toC]);
        setSelectedPos([toR, toC]);
        onMoveMade?.(from, to, true);
        toast("Multi-jump available! Click the next piece/tile to jump.", { icon: "⚡" });
        return;
      }
    }

    setLockedPiece(null);
    setSelectedPos(null);
    onMoveMade?.(from, to, false);

    // Check if player won by elimination
    const opponentColor = playerColor === 'light' ? 'dark' : 'light';
    let remainingOpponent = 0;
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        if (nextBoard[row][col]?.color === opponentColor) remainingOpponent++;
      }
    }

    if (remainingOpponent === 0) {
      playSound('win');
      toast.success("Checkers Victory! All enemy pieces captured!", { icon: "🏆" });
      setIsGameOver(true);
      onGameEnd?.(playerColor);
      return;
    }

    // Trigger Bot Move
    if (isBotMatch && !hasNextJump) {
      executeBotMove(nextBoard);
    }
  };

  const handleTileClick = (r: number, c: number) => {
    if (isGameOver || isBotThinking) return;
    if (!isPlayerTurn && isBotMatch && !lockedPiece) return;

    const piece = board[r][c];

    // If locked in multi-jump
    if (lockedPiece) {
      const followUps = getCapturesForPiece(board, lockedPiece[0], lockedPiece[1]);
      // Accept click either on the landing destination OR the jumped opponent piece
      const targetJump = followUps.find(
        (j) => (j.to[0] === r && j.to[1] === c) || (j.jumped[0] === r && j.jumped[1] === c)
      );
      if (targetJump) {
        executePlayerMove(lockedPiece, targetJump.to, true, targetJump.jumped);
      } else if (r === lockedPiece[0] && c === lockedPiece[1]) {
        setSelectedPos(lockedPiece);
      } else {
        toast("Please make the next jump with your active piece", { icon: "⚡" });
      }
      return;
    }

    // Select own piece - freely selectable
    if (piece && piece.color === playerColor) {
      playSound('button');
      setSelectedPos([r, c]);
      return;
    }

    // Move to dark square
    if (selectedPos && (r + c) % 2 === 1 && !piece) {
      const [fromR, fromC] = selectedPos;
      const movingPiece = board[fromR][fromC];
      if (!movingPiece || movingPiece.color !== playerColor) return;

      const rowDiff = r - fromR;
      const colDiff = Math.abs(c - fromC);
      const forwardStep = playerColor === 'light' ? -1 : 1;
      const forwardJump = playerColor === 'light' ? -2 : 2;

      const isJump = (movingPiece.isKing ? Math.abs(rowDiff) === 2 : rowDiff === forwardJump) && colDiff === 2;
      const isStep = (movingPiece.isKing ? Math.abs(rowDiff) === 1 : rowDiff === forwardStep) && colDiff === 1;

      if (isJump) {
        const midR = (fromR + r) / 2;
        const midC = (fromC + c) / 2;
        const opponentColor = playerColor === 'light' ? 'dark' : 'light';
        if (board[midR][midC]?.color !== opponentColor) {
          toast.error(`Can only jump over ${opponentColor} opponent pieces!`);
          return;
        }
        executePlayerMove([fromR, fromC], [r, c], true, [midR, midC]);
      } else if (isStep) {
        executePlayerMove([fromR, fromC], [r, c], false);
      }
    }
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
