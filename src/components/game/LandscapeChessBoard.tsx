import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { resolveBoardSkin, resolveSkinName } from '@/utils/user';
import PieceShatterFX, { ShatterEvent } from '@/components/game/PieceShatterFX';

interface LandscapeChessBoardProps {
  onGameEnd?: (winner: 'w' | 'b' | 'draw') => void;
  onMoveMade?: (move: { from: string; to: string; piece: string; promotion?: string }) => void;
  onCapture?: (data: { capturedPiece: string; isPlayer: boolean; xPercent?: number; yPercent?: number }) => void;
  isBotMatch?: boolean;
  playerColor?: 'w' | 'b';
  isPlayerTurn?: boolean;
  onBotMoveFinished?: (move?: { from: string; to: string; piece?: string; isCapture?: boolean }) => void;
  propFen?: string;
  lastMove?: { from?: string; to?: string } | null;
  boardBackgroundUrl?: string;
  boardSkinOpacity?: number;
  theme?: string;
  aiDifficulty?: 'easy' | 'medium' | 'hard';
}

// Base Piece Values (Standard Chess Centipawns)
const PIECE_VALUES: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PIECE_NAMES: Record<string, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

// Positional Piece-Square Tables (White perspective; flipped for Black)
const PST_PAWN = [
  [0,  0,  0,  0,  0,  0,  0,  0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5,  5, 10, 25, 25, 10,  5,  5],
  [0,  0,  0, 20, 20,  0,  0,  0],
  [5, -5,-10,  0,  0,-10, -5,  5],
  [5, 10, 10,-20,-20, 10, 10,  5],
  [0,  0,  0,  0,  0,  0,  0,  0]
];

const PST_KNIGHT = [
  [-50,-40,-30,-30,-30,-30,-40,-50],
  [-40,-20,  0,  0,  0,  0,-20,-40],
  [-30,  0, 10, 15, 15, 10,  0,-30],
  [-30,  5, 15, 20, 20, 15,  5,-30],
  [-30,  0, 15, 20, 20, 15,  0,-30],
  [-30,  5, 10, 15, 15, 10,  5,-30],
  [-40,-20,  0,  5,  5,  0,-20,-40],
  [-50,-40,-30,-30,-30,-30,-40,-50]
];

const PST_BISHOP = [
  [-20,-10,-10,-10,-10,-10,-10,-20],
  [-10,  0,  0,  0,  0,  0,  0,-10],
  [-10,  0,  5, 10, 10,  5,  0,-10],
  [-10,  5,  5, 10, 10,  5,  5,-10],
  [-10,  0, 10, 10, 10, 10,  0,-10],
  [-10, 10, 10, 10, 10, 10, 10,-10],
  [-10,  5,  0,  0,  0,  0,  5,-10],
  [-20,-10,-10,-10,-10,-10,-10,-20]
];

const PST_ROOK = [
  [0,  0,  0,  0,  0,  0,  0,  0],
  [5, 10, 10, 10, 10, 10, 10,  5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [-5,  0,  0,  0,  0,  0,  0, -5],
  [0,  0,  0,  5,  5,  0,  0,  0]
];

const PST_QUEEN = [
  [-20,-10,-10, -5, -5,-10,-10,-20],
  [-10,  0,  0,  0,  0,  0,  0,-10],
  [-10,  0,  5,  5,  5,  5,  0,-10],
  [-5,  0,  5,  5,  5,  5,  0, -5],
  [0,  0,  5,  5,  5,  5,  0, -5],
  [-10,  5,  5,  5,  5,  5,  0,-10],
  [-10,  0,  5,  0,  0,  0,  0,-10],
  [-20,-10,-10, -5, -5,-10,-10,-20]
];

const PST_KING = [
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-30,-40,-40,-50,-50,-40,-40,-30],
  [-20,-30,-30,-40,-40,-30,-30,-20],
  [-10,-20,-20,-20,-20,-20,-20,-10],
  [20, 20,  0,  0,  0,  0, 20, 20],
  [20, 30, 10,  0,  0, 10, 30, 20]
];

function evaluateStaticBoard(chess: Chess, botColor: 'w' | 'b'): number {
  if (chess.isCheckmate()) {
    return chess.turn() === botColor ? -99999 : 99999;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
    return 0;
  }

  let evaluation = 0;
  const board = chess.board();

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;

      const pieceType = piece.type;
      const isWhite = piece.color === 'w';
      const baseValue = PIECE_VALUES[pieceType] || 0;

      // Position score
      const pRow = isWhite ? r : 7 - r;
      const pCol = c;
      let posValue = 0;
      if (pieceType === 'p') posValue = PST_PAWN[pRow][pCol];
      else if (pieceType === 'n') posValue = PST_KNIGHT[pRow][pCol];
      else if (pieceType === 'b') posValue = PST_BISHOP[pRow][pCol];
      else if (pieceType === 'r') posValue = PST_ROOK[pRow][pCol];
      else if (pieceType === 'q') posValue = PST_QUEEN[pRow][pCol];
      else if (pieceType === 'k') posValue = PST_KING[pRow][pCol];

      const pieceTotal = baseValue + posValue;
      if (piece.color === botColor) {
        evaluation += pieceTotal;
      } else {
        evaluation -= pieceTotal;
      }
    }
  }

  // Mobility bonus
  const movesCount = chess.moves().length;
  evaluation += (chess.turn() === botColor ? 1 : -1) * movesCount * 4;

  return evaluation;
}

// Quiescence search to eliminate horizon effect on tactical captures without thread blocking
function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  botColor: 'w' | 'b',
  maxQDepth: number = 2
): number {
  const standPat = evaluateStaticBoard(chess, botColor);
  if (maxQDepth === 0 || chess.isGameOver()) return standPat;

  if (standPat >= beta) return beta;
  if (alpha < standPat) alpha = standPat;

  // Only examine top tactical captures in quiescence
  const captureMoves = chess.moves({ verbose: true })
    .filter((m) => !!m.captured)
    .sort((a, b) => {
      const scoreA = (a.captured ? (PIECE_VALUES[a.captured] || 100) : 0) + (a.promotion ? 800 : 0);
      const scoreB = (b.captured ? (PIECE_VALUES[b.captured] || 100) : 0) + (b.promotion ? 800 : 0);
      return scoreB - scoreA;
    })
    .slice(0, 4);

  for (const move of captureMoves) {
    chess.move(move);
    const score = -quiescence(chess, -beta, -alpha, botColor === 'w' ? 'b' : 'w', maxQDepth - 1);
    chess.undo();

    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function alphaBeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  botColor: 'w' | 'b'
): number {
  if (chess.isGameOver()) {
    return evaluateStaticBoard(chess, botColor);
  }
  if (depth <= 0) {
    return quiescence(chess, alpha, beta, botColor, 2);
  }

  const moves = chess.moves({ verbose: true });
  // Move ordering: sort captures, checks, and promotions first
  moves.sort((a, b) => {
    const scoreA = (a.captured ? (PIECE_VALUES[a.captured] || 100) * 10 : 0) + (a.promotion ? 900 : 0);
    const scoreB = (b.captured ? (PIECE_VALUES[b.captured] || 100) * 10 : 0) + (b.promotion ? 900 : 0);
    return scoreB - scoreA;
  });

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const evalVal = alphaBeta(chess, depth - 1, alpha, beta, false, botColor);
      chess.undo();
      maxEval = Math.max(maxEval, evalVal);
      alpha = Math.max(alpha, evalVal);
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of moves) {
      chess.move(move);
      const evalVal = alphaBeta(chess, depth - 1, alpha, beta, true, botColor);
      chess.undo();
      minEval = Math.min(minEval, evalVal);
      beta = Math.min(beta, evalVal);
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

function LandscapeChessBoard({
  onGameEnd,
  onMoveMade,
  onCapture,
  isBotMatch = true,
  playerColor = 'w',
  isPlayerTurn = true,
  onBotMoveFinished,
  propFen,
  lastMove,
  boardBackgroundUrl,
  boardSkinOpacity,
  theme = 'wood',
  aiDifficulty = 'hard',
}: LandscapeChessBoardProps) {
  const [game, setGame] = useState<Chess>(new Chess(propFen || undefined));
  const [fen, setFen] = useState<string>(propFen || game.fen());
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [optionSquares, setOptionSquares] = useState<Record<string, React.CSSProperties>>({});
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);
  const [localShatterEvent, setLocalShatterEvent] = useState<ShatterEvent | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const [boardPixelSize, setBoardPixelSize] = useState<number>(340);

  const gameRef = useRef(game);
  gameRef.current = game;

  const isBotThinkingRef = useRef(isBotThinking);
  isBotThinkingRef.current = isBotThinking;

  const isPlayerTurnRef = useRef(isPlayerTurn);
  isPlayerTurnRef.current = isPlayerTurn;

  const selectedSquareRef = useRef(selectedSquare);
  selectedSquareRef.current = selectedSquare;

  const onGameEndRef = useRef(onGameEnd);
  onGameEndRef.current = onGameEnd;

  const onMoveMadeRef = useRef(onMoveMade);
  onMoveMadeRef.current = onMoveMade;

  const onCaptureRef = useRef(onCapture);
  onCaptureRef.current = onCapture;

  const onBotMoveFinishedRef = useRef(onBotMoveFinished);
  onBotMoveFinishedRef.current = onBotMoveFinished;

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const botColor: 'w' | 'b' = playerColor === 'w' ? 'b' : 'w';

  // Sync with incoming server FEN state during live multiplayer matches ONLY
  useEffect(() => {
    if (!isBotMatch && propFen && propFen !== game.fen()) {
      try {
        const prevGame = gameRef.current;
        const synced = new Chess(propFen);

        // Check if an opponent capture occurred at lastMove.to
        if (lastMove?.to) {
          const targetSq = lastMove.to;
          const capturedPiece = prevGame.get(targetSq as any);
          if (capturedPiece && capturedPiece.color === playerColor) {
            const fileChar = targetSq[0].toLowerCase();
            const rankNum = parseInt(targetSq[1], 10);
            const col = playerColor === 'w' ? fileChar.charCodeAt(0) - 97 : 7 - (fileChar.charCodeAt(0) - 97);
            const row = playerColor === 'w' ? 8 - rankNum : rankNum - 1;
            const xPercent = ((col + 0.5) / 8) * 100;
            const yPercent = ((row + 0.5) / 8) * 100;

            setLocalShatterEvent({
              id: `${Date.now()}-${Math.random()}`,
              pieceName: PIECE_NAMES[capturedPiece.type.toLowerCase()] || 'Piece',
              pieceColor: playerColor === 'w' ? 'light' : 'dark',
              xPercent,
              yPercent,
            });

            onCaptureRef.current?.({
              capturedPiece: PIECE_NAMES[capturedPiece.type.toLowerCase()] || 'Piece',
              isPlayer: false,
              xPercent,
              yPercent,
            });
          }
        }

        setGame(synced);
        setFen(propFen);
        setSelectedSquare(null);
        setOptionSquares({});
      } catch (e) {
        console.warn('Could not sync FEN:', e);
      }
    }
  }, [isBotMatch, propFen, lastMove, playerColor]);

  // Dynamic ResizeObserver
  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        const size = Math.floor(Math.min(width, height));
        if (size > 50) {
          setBoardPixelSize((prev) => (Math.abs(prev - size) > 2 ? size : prev));
        }
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // Grandmaster Minimax AI Engine with Cooperative Async Chunking
  const makeBotMove = useCallback((currentGame: Chess) => {
    setIsBotThinking(true);

    setTimeout(async () => {
      if (!isMountedRef.current) return;
      const possibleMoves = currentGame.moves({ verbose: true });
      if (possibleMoves.length === 0) {
        if (!isMountedRef.current) return;
        setIsBotThinking(false);
        if (currentGame.isCheckmate()) {
          toast.success("Checkmate! You won!", { duration: 1000 });
          onGameEndRef.current?.(playerColor);
        } else {
          toast("Game drawn by stalemate!", { duration: 1000 });
          onGameEndRef.current?.("draw");
        }
        return;
      }

      // Search Depth based on user difficulty choice (Grandmaster uses 3-ply + Tactical Quiescence)
      const searchDepth = aiDifficulty === 'hard' ? 3 : aiDifficulty === 'medium' ? 2 : 1;
      let bestMove = possibleMoves[0];
      let bestScore = -Infinity;

      // Sort moves by captures/checks for fast alpha-beta cutoffs
      const sortedMoves = [...possibleMoves].sort((a, b) => {
        const valA = (a.captured ? (PIECE_VALUES[a.captured] || 100) : 0) + (a.promotion ? 800 : 0);
        const valB = (b.captured ? (PIECE_VALUES[b.captured] || 100) : 0) + (b.promotion ? 800 : 0);
        return valB - valA;
      });

      for (const move of sortedMoves) {
        if (!isMountedRef.current) return;
        // Cooperative yield: Allows 60fps UI frame rendering and unblocks the main thread
        await new Promise((resolve) => setTimeout(resolve, 0));

        const testGame = new Chess(currentGame.fen());
        testGame.move(move);

        let score = 0;
        if (searchDepth > 1) {
          score = alphaBeta(testGame, searchDepth - 1, -Infinity, Infinity, false, botColor);
        } else {
          score = evaluateStaticBoard(testGame, botColor);
        }

        // Add subtle positional noise for Easy difficulty
        if (aiDifficulty === 'easy') {
          score += (Math.random() - 0.5) * 150;
        }

        if (score > bestScore) {
          bestScore = score;
          bestMove = move;
        }
      }

      if (!isMountedRef.current) return;
      const botGame = new Chess(currentGame.fen());
      const executed = botGame.move(bestMove);
      if (executed) {
        setGame(botGame);
        setFen(botGame.fen());
      }
      setIsBotThinking(false);
      onBotMoveFinishedRef.current?.({
        from: bestMove.from,
        to: bestMove.to,
        piece: bestMove.piece,
        isCapture: Boolean(bestMove.captured),
      });

      if (bestMove.captured) {
        playSound('capture');
        const toSq = bestMove.to;
        const fileChar = toSq[0].toLowerCase();
        const rankNum = parseInt(toSq[1], 10);
        const col = playerColor === 'w' ? fileChar.charCodeAt(0) - 97 : 7 - (fileChar.charCodeAt(0) - 97);
        const row = playerColor === 'w' ? 8 - rankNum : rankNum - 1;
        const xPercent = ((col + 0.5) / 8) * 100;
        const yPercent = ((row + 0.5) / 8) * 100;

        setLocalShatterEvent({
          id: `${Date.now()}-${Math.random()}`,
          pieceName: PIECE_NAMES[bestMove.captured.toLowerCase()] || 'Piece',
          pieceColor: playerColor === 'w' ? 'light' : 'dark',
          xPercent,
          yPercent,
        });

        onCaptureRef.current?.({
          capturedPiece: PIECE_NAMES[bestMove.captured.toLowerCase()] || 'Piece',
          isPlayer: false,
          xPercent,
          yPercent,
        });
      } else {
        playSound('move');
      }

      if (botGame.isCheckmate()) {
        playSound('defeat');
        toast.error("Checkmate! Opponent won.", { duration: 1000 });
        onGameEndRef.current?.(playerColor === 'w' ? 'b' : 'w');
      } else if (botGame.inCheck()) {
        playSound('check');
        toast("Check!", { duration: 800 });
      } else if (botGame.isDraw() || botGame.isStalemate()) {
        toast("Draw by stalemate/repetition.", { duration: 1000 });
        onGameEndRef.current?.('draw');
      }
    }, aiDifficulty === 'hard' ? 400 : 300);
  }, [playerColor, botColor, aiDifficulty]);

  // Stable onDrop callback
  const onDrop = useCallback((sourceSquare: string, targetSquare: string, piece: string): boolean => {
    if (isBotThinkingRef.current) return false;
    if (!isPlayerTurnRef.current) {
      toast.error("Wait for your turn!", { duration: 800 });
      return false;
    }

    const currentGame = gameRef.current;
    const currentPiece = currentGame.get(sourceSquare as any);
    if (!currentPiece || currentPiece.color !== playerColor) {
      return false;
    }

    const newGame = new Chess(currentGame.fen());
    try {
      const isPawnPromotion =
        currentPiece.type === 'p' &&
        ((currentPiece.color === 'w' && targetSquare[1] === '8') ||
         (currentPiece.color === 'b' && targetSquare[1] === '1'));

      const move = newGame.move({
        from: sourceSquare as any,
        to: targetSquare as any,
        promotion: isPawnPromotion ? 'q' : undefined,
      });

      if (!move) return false;

      setGame(newGame);
      setFen(newGame.fen());
      setSelectedSquare(null);
      setOptionSquares({});

      if (move.captured) {
        playSound('capture');
        const toSq = targetSquare;
        const fileChar = toSq[0].toLowerCase();
        const rankNum = parseInt(toSq[1], 10);
        const col = playerColor === 'w' ? fileChar.charCodeAt(0) - 97 : 7 - (fileChar.charCodeAt(0) - 97);
        const row = playerColor === 'w' ? 8 - rankNum : rankNum - 1;
        const xPercent = ((col + 0.5) / 8) * 100;
        const yPercent = ((row + 0.5) / 8) * 100;

        setLocalShatterEvent({
          id: `${Date.now()}-${Math.random()}`,
          pieceName: PIECE_NAMES[move.captured.toLowerCase()] || 'Piece',
          pieceColor: playerColor === 'w' ? 'dark' : 'light',
          xPercent,
          yPercent,
        });

        onCaptureRef.current?.({
          capturedPiece: PIECE_NAMES[move.captured.toLowerCase()] || 'Piece',
          isPlayer: true,
          xPercent,
          yPercent,
        });
      } else {
        playSound('move');
      }

      onMoveMadeRef.current?.({
        from: sourceSquare,
        to: targetSquare,
        piece: move.piece,
        promotion: move.promotion,
      });

      if (newGame.isCheckmate()) {
        playSound('win');
        toast.success("Checkmate! You won!", { duration: 1200 });
        onGameEndRef.current?.(playerColor);
        return true;
      } else if (newGame.inCheck()) {
        playSound('check');
        toast("Check!", { duration: 800 });
      } else if (newGame.isDraw() || newGame.isStalemate()) {
        toast("Draw by stalemate/repetition.", { duration: 1000 });
        onGameEndRef.current?.('draw');
        return true;
      }

      if (isBotMatch) {
        makeBotMove(newGame);
      }

      return true;
    } catch (e) {
      return false;
    }
  }, [playerColor, isBotMatch, makeBotMove]);

  // Click-to-move handler
  const onSquareClick = useCallback((square: string) => {
    if (isBotThinkingRef.current || !isPlayerTurnRef.current) return;

    const currentGame = gameRef.current;
    const piece = currentGame.get(square as any);

    if (selectedSquareRef.current) {
      if (selectedSquareRef.current === square) {
        setSelectedSquare(null);
        setOptionSquares({});
        return;
      }

      const moved = onDrop(selectedSquareRef.current, square, '');
      if (moved) return;

      if (piece && piece.color === playerColor) {
        setSelectedSquare(square);
        showPossibleMoves(square, currentGame);
        return;
      }

      setSelectedSquare(null);
      setOptionSquares({});
    } else {
      if (piece && piece.color === playerColor) {
        setSelectedSquare(square);
        showPossibleMoves(square, currentGame);
      }
    }
  }, [playerColor, onDrop]);

  const showPossibleMoves = (square: string, currentGame: Chess) => {
    const moves = currentGame.moves({ square: square as any, verbose: true });
    const highlights: Record<string, React.CSSProperties> = {
      [square]: { backgroundColor: 'rgba(250, 204, 21, 0.4)' },
    };

    moves.forEach((m) => {
      highlights[m.to] = {
        background: m.captured
          ? 'radial-gradient(circle, rgba(239, 68, 68, 0.7) 40%, transparent 45%)'
          : 'radial-gradient(circle, rgba(34, 197, 94, 0.6) 25%, transparent 30%)',
        borderRadius: '50%',
      };
    });

    setOptionSquares(highlights);
  };

  const getCustomSquareStyles = (): Record<string, React.CSSProperties> => {
    const styles: Record<string, React.CSSProperties> = { ...optionSquares };
    if (lastMove?.from && lastMove?.to) {
      styles[lastMove.from] = {
        backgroundColor: 'rgba(250, 204, 21, 0.4)',
        boxShadow: 'inset 0 0 16px rgba(250, 204, 21, 0.9), 0 0 10px rgba(250, 204, 21, 0.8)',
        border: '2px solid #FACC15',
        borderRadius: '6px',
        ...styles[lastMove.from],
      };
      styles[lastMove.to] = {
        backgroundColor: 'rgba(56, 189, 248, 0.45)',
        boxShadow: 'inset 0 0 16px rgba(56, 189, 248, 0.9), 0 0 12px rgba(56, 189, 248, 0.8)',
        border: '2px solid #38BDF8',
        borderRadius: '6px',
        ...styles[lastMove.to],
      };
    }
    return styles;
  };

  const activeSkin = boardBackgroundUrl || resolveBoardSkin();
  const columns = playerColor === 'w' ? ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] : ['H', 'G', 'F', 'E', 'D', 'C', 'B', 'A'];
  const rows = playerColor === 'w' ? ['8', '7', '6', '5', '4', '3', '2', '1'] : ['1', '2', '3', '4', '5', '6', '7', '8'];

  const innerBoardSize = Math.max(240, boardPixelSize - 40);

  return (
    <div 
      ref={containerRef} 
      className="w-full h-full flex items-center justify-center select-none p-1 sm:p-2"
    >
      {/* Framed Board Container matching Checkers frame */}
      <div 
        className="w-[min(92vw,58vh,500px)] md:w-[min(85vw,82vh,500px)] landscape:w-[min(85vw,82vh,500px)] aspect-square mx-auto rounded-2xl overflow-hidden p-2 sm:p-2.5 shadow-2xl flex flex-col justify-between border-4 select-none relative bg-[#0B101D] border-[#1E293B]"
      >
        {/* Bot Thinking Overlay */}
        {isBotThinking && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-white/20 text-[11px] font-game uppercase text-white shadow-lg">
            CPU Bot is thinking...
          </div>
        )}

        {/* Top Coordinate Header (A - H) */}
        <div className="flex items-center justify-between px-3 text-[10px] sm:text-xs font-black tracking-wider text-[#94A3B8]">
          {columns.map((col) => (
            <span key={col} className="w-full text-center">{col}</span>
          ))}
        </div>

        {/* Center Chessboard Area with Side Coordinates */}
        <div className="flex-1 flex items-center justify-between my-0.5 min-h-0">
          {/* Left Coordinates (8 - 1) */}
          <div className="flex flex-col justify-between h-full py-1 text-[10px] sm:text-xs font-black pr-1 text-[#94A3B8]">
            {rows.map((row) => (
              <span key={row} className="h-full flex items-center justify-center">{row}</span>
            ))}
          </div>

          {/* 8x8 Board Container with Skin locked INSIDE the frame */}
          <div 
            style={{ 
              width: innerBoardSize, 
              height: innerBoardSize,
              backgroundImage: activeSkin ? `url(${activeSkin})` : undefined,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
            className="relative z-10 rounded-xl overflow-hidden shadow-2xl border-2 border-[#1E293B] aspect-square flex items-center justify-center"
          >
            <Chessboard
              position={fen}
              onPieceDrop={onDrop}
              onSquareClick={onSquareClick}
              boardOrientation={playerColor === 'w' ? 'white' : 'black'}
              arePiecesDraggable={isPlayerTurn && !isBotThinking}
              animationDuration={200}
              boardWidth={innerBoardSize}
              showBoardNotation={false}
              customSquareStyles={getCustomSquareStyles()}
              customDarkSquareStyle={{
                backgroundColor: activeSkin 
                  ? 'rgba(8, 12, 22, 0.75)' 
                  : theme === 'wood' ? '#8B5A2B' : theme === 'cyber' ? '#0F172A' : '#1E293B',
              }}
              customLightSquareStyle={{
                backgroundColor: activeSkin 
                  ? 'rgba(255, 255, 255, 0.28)' 
                  : theme === 'wood' ? '#DEB887' : theme === 'cyber' ? '#1E293B' : '#334155',
              }}
            />
            {/* Direct In-Board Piece Shatter FX */}
            <PieceShatterFX event={localShatterEvent} onComplete={() => setLocalShatterEvent(null)} />
          </div>

          {/* Right Coordinates (8 - 1) */}
          <div className="flex flex-col justify-between h-full py-1 text-[10px] sm:text-xs font-black pl-1 text-[#94A3B8]">
            {rows.map((row) => (
              <span key={row} className="h-full flex items-center justify-center">{row}</span>
            ))}
          </div>
        </div>

        {/* Bottom Coordinate Footer (A - H) */}
        <div className="flex items-center justify-between px-3 text-[10px] sm:text-xs font-black tracking-wider text-[#94A3B8]">
          {columns.map((col) => (
            <span key={col} className="w-full text-center">{col}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default React.memo(LandscapeChessBoard, (prev, next) => {
  return (
    prev.propFen === next.propFen &&
    prev.isPlayerTurn === next.isPlayerTurn &&
    prev.playerColor === next.playerColor &&
    prev.isBotMatch === next.isBotMatch &&
    prev.aiDifficulty === next.aiDifficulty &&
    prev.theme === next.theme &&
    prev.boardBackgroundUrl === next.boardBackgroundUrl &&
    prev.boardSkinOpacity === next.boardSkinOpacity &&
    prev.lastMove?.from === next.lastMove?.from &&
    prev.lastMove?.to === next.lastMove?.to
  );
});
