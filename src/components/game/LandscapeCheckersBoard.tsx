import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Crown } from 'lucide-react';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { resolveBoardSkin, resolveSkinName } from '@/utils/user';
import PieceShatterFX, { ShatterEvent } from '@/components/game/PieceShatterFX';

type PieceColor = 'light' | 'dark' | null;

export interface CheckersPiece {
  color: PieceColor;
  isKing: boolean;
}

interface LandscapeCheckersBoardProps {
  onMoveMade?: (from: [number, number], to: [number, number], hasNextJump?: boolean) => void;
  onGameEnd?: (winner: 'light' | 'dark') => void;
  onCapture?: (data: { capturedPiece: string; isPlayer: boolean; xPercent?: number; yPercent?: number }) => void;
  isPlayerTurn?: boolean;
  isBotMatch?: boolean;
  playerColor?: 'light' | 'dark';
  onBotMoveFinished?: (move?: { from: [number, number]; to: [number, number]; isCapture?: boolean }) => void;
  theme?: string;
  boardBackgroundUrl?: string;
  boardSkinOpacity?: number;
  propServerMove?: { from: [number, number]; to: [number, number] } | null;
  propBoard?: (CheckersPiece | null)[][] | null;
  aiDifficulty?: 'easy' | 'medium' | 'hard';
}

function LandscapeCheckersBoard({
  onMoveMade,
  onGameEnd,
  onCapture,
  isPlayerTurn = true,
  isBotMatch = true,
  playerColor = 'light',
  onBotMoveFinished,
  theme = 'wood',
  boardBackgroundUrl,
  boardSkinOpacity,
  propServerMove,
  propBoard,
  aiDifficulty = 'hard',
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
  const [localShatterEvent, setLocalShatterEvent] = useState<ShatterEvent | null>(null);

  // Synchronize authoritative full-board state from Socket.IO server in live matches
  useEffect(() => {
    if (!isBotMatch && propBoard && Array.isArray(propBoard)) {
      setBoard(propBoard);
      // Preserve piece lock if currently executing a multi-jump sequence
      if (!lockedPiece) {
        setSelectedPos(null);
      }
    }
  }, [propBoard, isBotMatch, lockedPiece]);

  const lastProcessedMoveRef = useRef<string | null>(null);

  // Synchronize incoming real-time multiplayer moves & capture FX from Socket.IO server
  useEffect(() => {
    if (!propServerMove || isBotMatch) return;
    const { from, to } = propServerMove;
    if (!from || !to || !Array.isArray(from) || !Array.isArray(to)) return;
    const [fromR, fromC] = from;
    const [toR, toC] = to;
    const moveKey = `${fromR},${fromC}->${toR},${toC}`;
    if (lastProcessedMoveRef.current === moveKey) return;
    lastProcessedMoveRef.current = moveKey;

    const rowDiff = Math.abs(toR - fromR);
    if (rowDiff === 2) {
      const midR = (fromR + toR) / 2;
      const midC = (fromC + toC) / 2;
      playSound('capture');

      const midX = ((midC + 0.5) / 8) * 100;
      const midY = ((midR + 0.5) / 8) * 100;

      setLocalShatterEvent({
        id: `shatter-${Date.now()}`,
        pieceName: 'Checkers Piece',
        pieceColor: playerColor === 'light' ? 'dark' : 'light',
        xPercent: midX,
        yPercent: midY,
      });

      onCapture?.({
        capturedPiece: 'Checkers Piece',
        isPlayer: false,
        xPercent: midX,
        yPercent: midY,
      });
    } else {
      playSound('move');
    }

    // Only synthesize local board if authoritative propBoard is not already provided
    if (!propBoard) {
      setBoard((prevBoard) => {
        const movingPiece = prevBoard[fromR]?.[fromC];
        if (!movingPiece) return prevBoard;

        const newBoard = prevBoard.map((row) => row.map(cell => cell ? { ...cell } : null));
        if (rowDiff === 2) {
          const midR = (fromR + toR) / 2;
          const midC = (fromC + toC) / 2;
          newBoard[midR][midC] = null;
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
    }
  }, [propServerMove, isBotMatch, propBoard, playerColor, onCapture]);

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
        toast.success("Bot has no legal moves! You won!");
        setIsBotThinking(false);
        setIsGameOver(true);
        onGameEnd?.('light');
        return;
      }

      let nextBoard = currentBoard.map((row) => row.map(cell => cell ? { ...cell } : null));
      let botExecutedMove: { from: [number, number]; to: [number, number]; isCapture?: boolean } | null = null;

      if (allCaptures.length > 0) {
        // Evaluate best capture chain (pick path that yields maximum captures / kings)
        let bestCapture = allCaptures[0];
        let bestScore = -999;

        for (const cap of allCaptures) {
          let score = 10;
          if (cap.to[0] === 7) score += 50; // crowning jump
          if (cap.to[1] >= 2 && cap.to[1] <= 5) score += 10; // center
          if (score > bestScore) {
            bestScore = score;
            bestCapture = cap;
          }
        }

        let currentJump: { from: [number, number]; to: [number, number]; jumped: [number, number] } | null =
          aiDifficulty === 'easy' ? allCaptures[Math.floor(Math.random() * allCaptures.length)] : bestCapture;
        let jumpCount = 0;

        while (currentJump && jumpCount < 10) {
          const [fromR, fromC] = currentJump.from;
          const [toR, toC] = currentJump.to;
          const [midR, midC] = currentJump.jumped;

          if (!botExecutedMove) {
            botExecutedMove = { from: [fromR, fromC], to: [toR, toC], isCapture: true };
          }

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
          const midX = ((midC + 0.5) / 8) * 100;
          const midY = ((midR + 0.5) / 8) * 100;

          setLocalShatterEvent({
            id: `${Date.now()}-${Math.random()}`,
            pieceName: 'Checkers Piece',
            pieceColor: 'light',
            xPercent: midX,
            yPercent: midY,
          });

          onCapture?.({
            capturedPiece: 'Checkers Piece',
            isPlayer: false,
            xPercent: midX,
            yPercent: midY,
          });
          nextBoard[toR][toC] = movingPiece;
          jumpCount++;

          if (crowned) break;

          const followUps = getCapturesForPiece(nextBoard, toR, toC);
          if (followUps.length > 0) {
            currentJump = { from: [toR, toC], ...followUps[0] };
          } else {
            currentJump = null;
          }
        }

        toast.error("Bot captured your piece!", { icon: "⚔️" });
      } else {
        // Score regular moves
        let chosen = regularMoves[0];
        if (aiDifficulty === 'hard' || aiDifficulty === 'medium') {
          let bestScore = -9999;
          for (const move of regularMoves) {
            const piece = currentBoard[move.from[0]][move.from[1]];
            let score = 0;
            // Crowning progress
            if (move.to[0] === 7 && piece && !piece.isKing) score += 120;
            else if (piece && piece.isKing) score += 40; // King mobility
            else score += move.to[0] * 8; // advance down the board

            // Center dominance
            if (move.to[1] >= 2 && move.to[1] <= 5) score += 25;
            // Edge safety
            if (move.to[1] === 0 || move.to[1] === 7) score += 20;

            // Protect back row against opponent crowning if possible
            if (move.from[0] === 0 && !piece?.isKing) score -= 25;

            // Tactical simulation: penalize moves that walk into an immediate player capture
            const testBoard = currentBoard.map(r => r.map(c => c ? { ...c } : null));
            const testPiece = { ...testBoard[move.from[0]][move.from[1]]! };
            testBoard[move.from[0]][move.from[1]] = null;
            if (move.to[0] === 7 && !testPiece.isKing) testPiece.isKing = true;
            testBoard[move.to[0]][move.to[1]] = testPiece;

            // Check if player has captures on the new board that hit our piece
            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const opp = testBoard[r][c];
                if (opp && opp.color === playerColor) {
                  const oppCaps = getCapturesForPiece(testBoard, r, c);
                  if (oppCaps.some(cap => cap.jumped[0] === move.to[0] && cap.jumped[1] === move.to[1])) {
                    score -= 200; // Do not walk into capture!
                  }
                }
              }
            }

            if (score > bestScore) {
              bestScore = score;
              chosen = move;
            }
          }
        } else {
          chosen = regularMoves[Math.floor(Math.random() * regularMoves.length)];
        }

        const movingPiece = { ...nextBoard[chosen.from[0]][chosen.from[1]]! };
        nextBoard[chosen.from[0]][chosen.from[1]] = null;

        if (chosen.to[0] === 7 && !movingPiece.isKing) {
          movingPiece.isKing = true;
          playSound('crowning');
          toast("Bot piece crowned as King!");
        } else {
          playSound('move');
        }
        nextBoard[chosen.to[0]][chosen.to[1]] = movingPiece;
        botExecutedMove = { from: chosen.from, to: chosen.to, isCapture: false };
      }

      setBoard(nextBoard);
      setIsBotThinking(false);
      onBotMoveFinished?.(botExecutedMove || undefined);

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
      toast.success("Captured opponent piece!");
      const jumpedX = ((jumpedPos[1] + 0.5) / 8) * 100;
      const jumpedY = ((jumpedPos[0] + 0.5) / 8) * 100;

      setLocalShatterEvent({
        id: `${Date.now()}-${Math.random()}`,
        pieceName: 'Checkers Piece',
        pieceColor: playerColor === 'light' ? 'dark' : 'light',
        xPercent: jumpedX,
        yPercent: jumpedY,
      });

      onCapture?.({
        capturedPiece: 'Checkers Piece',
        isPlayer: true,
        xPercent: jumpedX,
        yPercent: jumpedY,
      });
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
      toast.success("Your piece was crowned King!");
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
        toast("Multi-jump available! Click the next piece/tile to jump.");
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
      toast.success("Checkers Victory! All enemy pieces captured!");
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
    if (!isPlayerTurn && !lockedPiece) {
      toast.error("Wait for your turn!", { id: 'turn-toast', duration: 800 });
      return;
    }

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

  const validDestinations = useMemo(() => {
    return selectedPos ? getValidMovesForPos(selectedPos[0], selectedPos[1]) : [];
  }, [selectedPos, getValidMovesForPos]);

  const validDestinationsSet = useMemo(() => {
    return new Set(validDestinations.map(([r, c]) => `${r},${c}`));
  }, [validDestinations]);

  const activeSkin = boardBackgroundUrl || resolveBoardSkin();
  const hasSkin = Boolean(activeSkin);

  return (
    <div className={`w-[min(92vw,58vh,500px)] md:w-[min(85vw,82vh,500px)] landscape:w-[min(85vw,82vh,500px)] aspect-square mx-auto rounded-2xl overflow-hidden p-2.5 sm:p-3 shadow-2xl flex flex-col justify-between border-4 select-none relative ${
      hasSkin ? 'bg-[#0B101D] border-[#1E293B]' : 'bg-[#C59B27] border-[#9A7316]'
    }`}>
      
      {/* Bot Thinking Overlay */}
      {isBotThinking && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-white/20 text-[11px] font-game uppercase text-white shadow-lg">
          CPU Bot is thinking...
        </div>
      )}

      {/* Top Coordinate Header (A - H) */}
      <div className={`flex items-center justify-between px-3 text-[10px] sm:text-xs font-black tracking-wider ${
        hasSkin ? 'text-[#94A3B8]' : 'text-[#5C3E00]'
      }`}>
        {columns.map((col) => (
          <span key={col} className="w-full text-center">{col}</span>
        ))}
      </div>

      {/* Center 8x8 Board with Side Coordinates (1 - 8) */}
      <div className="flex-1 flex items-center justify-between my-0.5">
        
        {/* Left Coordinates (8 - 1) */}
        <div className={`flex flex-col justify-between h-full py-2 text-[10px] sm:text-xs font-black pr-1 ${
          hasSkin ? 'text-[#94A3B8]' : 'text-[#5C3E00]'
        }`}>
          {rows.map((row) => (
            <span key={row} className="h-full flex items-center justify-center">{row}</span>
          ))}
        </div>

        {/* 8x8 Tile Matrix */}
        <div className="w-full h-full grid grid-cols-8 grid-rows-8 border-2 border-[#1E293B] rounded-xl overflow-hidden shadow-2xl bg-[#080C14] relative">
          {/* Custom NFT Board Skin Watermark - Full Clarity */}
          {activeSkin && (
            <div 
              className="absolute inset-0 bg-cover bg-center pointer-events-none scale-100 transition-opacity duration-300 z-0"
              style={{ 
                backgroundImage: `url(${activeSkin})`,
                opacity: (boardSkinOpacity ?? 80) / 100
              }}
            />
          )}
          {board.map((row, r) =>
            row.map((piece, c) => {
              const isDarkTile = (r + c) % 2 === 1;
              const isSelected = selectedPos?.[0] === r && selectedPos?.[1] === c;
              const isDestination = validDestinationsSet.has(`${r},${c}`);
              const isLocked = lockedPiece?.[0] === r && lockedPiece?.[1] === c;
              const isLastMoveFrom = propServerMove?.from && propServerMove.from[0] === r && propServerMove.from[1] === c;
              const isLastMoveTo = propServerMove?.to && propServerMove.to[0] === r && propServerMove.to[1] === c;

              return (
                <div
                  key={`${r}-${c}`}
                  onClick={() => handleTileClick(r, c)}
                  className={`relative flex items-center justify-center transition-colors duration-150 cursor-pointer ${
                    hasSkin
                      ? (isDarkTile 
                          ? 'bg-black/60 border border-black/40 shadow-inner' 
                          : 'bg-white/20 border border-white/20')
                      : (isDarkTile ? 'bg-[#5C3E00]' : 'bg-[#EED7A1]')
                  } ${isSelected ? 'ring-2 ring-[#00E5FF] ring-inset z-10' : ''} ${
                    isLocked ? 'ring-2 ring-[#FACC15] ring-inset z-10 animate-pulse' : ''
                  } ${
                    isLastMoveFrom ? 'ring-2 ring-[#FACC15] ring-inset bg-[#FACC15]/25 shadow-[inset_0_0_12px_rgba(250,204,21,0.8)] z-10' : ''
                  } ${
                    isLastMoveTo ? 'ring-2 ring-[#00E5FF] ring-inset bg-[#00E5FF]/25 shadow-[inset_0_0_12px_rgba(0,229,255,0.8)] z-10' : ''
                  }`}
                >
                  {/* Valid Move Destination Dot */}
                  {isDestination && (
                    <div className="absolute w-4 h-4 rounded-full bg-[#00E5FF] border-2 border-white shadow-[0_0_8px_#00E5FF] z-20 animate-pulse flex items-center justify-center">
                      <div className="w-1.5 h-1.5 rounded-full bg-white" />
                    </div>
                  )}

                  {/* Checkers Piece Rendering with Optimized GPU Shaders */}
                  {piece && (
                    <div
                      className={`w-[90%] h-[90%] rounded-full flex items-center justify-center transition-transform duration-150 relative transform-gpu ${
                        isSelected || isLocked 
                          ? 'scale-110 shadow-[0_0_14px_rgba(0,229,255,0.9)] ring-2 ring-[#00E5FF]' 
                          : piece.color === 'light'
                          ? 'shadow-[0_4px_8px_rgba(0,0,0,0.65)]'
                          : 'shadow-[0_4px_8px_rgba(0,0,0,0.85)]'
                      }`}
                    >
                      <img
                        src={
                          piece.color === 'light'
                            ? (piece.isKing ? '/assets/pieces/checkers/light_king.png' : '/assets/pieces/checkers/light.png')
                            : (piece.isKing ? '/assets/pieces/checkers/dark_king.png' : '/assets/pieces/checkers/dark.png')
                        }
                        alt={piece.isKing ? `${piece.color} king` : `${piece.color} checker`}
                        className="w-full h-full object-contain pointer-events-none select-none"
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
          {/* In-Board Piece Shatter FX */}
          <PieceShatterFX event={localShatterEvent} onComplete={() => setLocalShatterEvent(null)} />
        </div>

        {/* Right Coordinates (8 - 1) */}
        <div className={`flex flex-col justify-between h-full py-2 text-[10px] sm:text-xs font-black pl-1 ${
          hasSkin ? 'text-[#94A3B8]' : 'text-[#5C3E00]'
        }`}>
          {rows.map((row) => (
            <span key={row} className="h-full flex items-center justify-center">{row}</span>
          ))}
        </div>
      </div>

      {/* Bottom Coordinate Footer (A - H) */}
      <div className={`flex items-center justify-between px-3 text-[10px] sm:text-xs font-black tracking-wider ${
        hasSkin ? 'text-[#94A3B8]' : 'text-[#5C3E00]'
      }`}>
        {columns.map((col) => (
          <span key={col} className="w-full text-center">{col}</span>
        ))}
      </div>
    </div>
  );
}

export default React.memo(LandscapeCheckersBoard, (prevProps, nextProps) => {
  return (
    prevProps.isPlayerTurn === nextProps.isPlayerTurn &&
    prevProps.propBoard === nextProps.propBoard &&
    prevProps.propServerMove === nextProps.propServerMove &&
    prevProps.isBotMatch === nextProps.isBotMatch &&
    prevProps.playerColor === nextProps.playerColor &&
    prevProps.theme === nextProps.theme &&
    prevProps.boardBackgroundUrl === nextProps.boardBackgroundUrl &&
    prevProps.boardSkinOpacity === nextProps.boardSkinOpacity &&
    prevProps.aiDifficulty === nextProps.aiDifficulty
  );
});
