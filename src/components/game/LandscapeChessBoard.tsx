import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';
import { resolveBoardSkin } from '@/utils/user';

interface LandscapeChessBoardProps {
  onGameEnd?: (winner: 'w' | 'b' | 'draw') => void;
  onMoveMade?: (move: { from: string; to: string; piece: string; promotion?: string }) => void;
  onCapture?: (data: { capturedPiece: string; isPlayer: boolean }) => void;
  isBotMatch?: boolean;
  playerColor?: 'w' | 'b';
  isPlayerTurn?: boolean;
  onBotMoveFinished?: () => void;
  propFen?: string;
  boardBackgroundUrl?: string;
  boardSkinOpacity?: number;
  theme?: string;
}

// Piece Value Table for AI Evaluation
const PIECE_VALUES: Record<string, number> = {
  p: 10,
  n: 30,
  b: 30,
  r: 50,
  q: 90,
  k: 1000,
};

const PIECE_NAMES: Record<string, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

export default function LandscapeChessBoard({
  onGameEnd,
  onMoveMade,
  onCapture,
  isBotMatch = true,
  playerColor = 'w',
  isPlayerTurn = true,
  onBotMoveFinished,
  propFen,
  boardBackgroundUrl,
  boardSkinOpacity,
  theme = 'wood',
}: LandscapeChessBoardProps) {
  const [game, setGame] = useState<Chess>(new Chess(propFen || undefined));
  const [fen, setFen] = useState<string>(propFen || game.fen());
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [optionSquares, setOptionSquares] = useState<Record<string, React.CSSProperties>>({});
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const [boardPixelSize, setBoardPixelSize] = useState<number>(340);

  // ── Refs for stable callback access (avoids re-creating callbacks on every state change) ──
  const gameRef = useRef(game);
  gameRef.current = game;

  const isBotThinkingRef = useRef(isBotThinking);
  isBotThinkingRef.current = isBotThinking;

  const isPlayerTurnRef = useRef(isPlayerTurn);
  isPlayerTurnRef.current = isPlayerTurn;

  const selectedSquareRef = useRef(selectedSquare);
  selectedSquareRef.current = selectedSquare;

  // Store callback props in refs so they don't cause useCallback invalidation
  const onGameEndRef = useRef(onGameEnd);
  onGameEndRef.current = onGameEnd;

  const onMoveMadeRef = useRef(onMoveMade);
  onMoveMadeRef.current = onMoveMade;

  const onCaptureRef = useRef(onCapture);
  onCaptureRef.current = onCapture;

  const onBotMoveFinishedRef = useRef(onBotMoveFinished);
  onBotMoveFinishedRef.current = onBotMoveFinished;

  // Sync with incoming server FEN state during live multiplayer matches ONLY
  useEffect(() => {
    if (!isBotMatch && propFen && propFen !== game.fen()) {
      try {
        const synced = new Chess(propFen);
        setGame(synced);
        setFen(propFen);
        setSelectedSquare(null);
        setOptionSquares({});
      } catch (e) {
        console.warn('Could not sync FEN:', e);
      }
    }
  }, [isBotMatch, propFen]);

  // Dynamic ResizeObserver with debounce tolerance to prevent infinite render loops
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

  // Smart Heuristic AI Chess Bot — stable reference via useCallback + refs
  const makeBotMove = useCallback((currentGame: Chess) => {
    setIsBotThinking(true);

    setTimeout(() => {
      const possibleMoves = currentGame.moves({ verbose: true });
      if (possibleMoves.length === 0) {
        setIsBotThinking(false);
        if (currentGame.isCheckmate()) {
          toast.success("Checkmate! You won!", { icon: "👑", duration: 1000 });
          onGameEndRef.current?.(playerColor);
        } else {
          toast("Game drawn by stalemate!", { icon: "🤝", duration: 1000 });
          onGameEndRef.current?.("draw");
        }
        return;
      }

      // Evaluate moves: prioritize checkmate > high value captures > checks > center moves
      let bestMove = possibleMoves[0];
      let bestScore = -99999;

      for (const move of possibleMoves) {
        let score = Math.random() * 5;

        const testGame = new Chess(currentGame.fen());
        testGame.move(move);
        if (testGame.isCheckmate()) {
          score += 10000;
        }

        if (move.captured) {
          const victimVal = PIECE_VALUES[move.captured] || 10;
          const attackerVal = PIECE_VALUES[move.piece] || 10;
          score += victimVal * 10 - attackerVal;
        }

        if (testGame.inCheck()) {
          score += 15;
        }

        if (['d4', 'd5', 'e4', 'e5'].includes(move.to)) {
          score += 8;
        }

        if (score > bestScore) {
          bestScore = score;
          bestMove = move;
        }
      }

      const botGame = new Chess(currentGame.fen());
      const executed = botGame.move(bestMove);
      if (executed) {
        setGame(botGame);
        setFen(botGame.fen());
      }
      setIsBotThinking(false);
      onBotMoveFinishedRef.current?.();

      if (bestMove.captured) {
        playSound('capture');
        onCaptureRef.current?.({
          capturedPiece: PIECE_NAMES[bestMove.captured.toLowerCase()] || 'Piece',
          isPlayer: false,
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
        toast("Check!", { icon: '⚠️', duration: 800 });
      } else if (botGame.isDraw() || botGame.isStalemate()) {
        toast("Draw by stalemate/repetition.", { icon: "🤝", duration: 1000 });
        onGameEndRef.current?.('draw');
      }
    }, 500);
  }, [playerColor]);

  // ── Stable onDrop callback — uses refs for all mutable state ──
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
      const move = newGame.move({
        from: sourceSquare,
        to: targetSquare,
        promotion: 'q',
      });

      if (move === null) return false;

      setGame(newGame);
      setFen(newGame.fen());
      setSelectedSquare(null);
      setOptionSquares({});

      onMoveMadeRef.current?.({ from: sourceSquare, to: targetSquare, piece: move.piece, promotion: 'q' });

      if (move.captured) {
        playSound('capture');
        onCaptureRef.current?.({
          capturedPiece: PIECE_NAMES[move.captured.toLowerCase()] || 'Piece',
          isPlayer: true,
        });
      } else {
        playSound('move');
      }

      if (newGame.isCheckmate()) {
        playSound('checkmate');
        toast.success("Checkmate! You won!", { icon: "👑", duration: 1000 });
        onGameEndRef.current?.(playerColor);
        return true;
      }

      if (newGame.isDraw() || newGame.isStalemate()) {
        toast("Game drawn!", { icon: "🤝", duration: 1000 });
        onGameEndRef.current?.('draw');
        return true;
      }

      if (newGame.inCheck()) {
        playSound('check');
      }

      if (isBotMatch) {
        makeBotMove(newGame);
      }

      return true;
    } catch (e) {
      return false;
    }
  }, [isBotMatch, playerColor, makeBotMove]);

  // ── Stable getMoveOptions — reads game from ref ──
  const getMoveOptions = useCallback((square: string) => {
    const currentGame = gameRef.current;
    const piece = currentGame.get(square as any);
    if (!piece || piece.color !== playerColor) return false;

    const moves = currentGame.moves({
      square: square as any,
      verbose: true,
    });
    if (moves.length === 0) return false;

    const newSquares: Record<string, React.CSSProperties> = {};
    moves.forEach((move) => {
      newSquares[move.to] = {
        background:
          currentGame.get(move.to as any) && currentGame.get(move.to as any).color !== currentGame.get(square as any).color
            ? 'radial-gradient(circle, rgba(239, 68, 68, 0.75) 85%, transparent 85%)'
            : 'radial-gradient(circle, rgba(47, 105, 255, 0.75) 35%, transparent 35%)',
        borderRadius: '50%',
      };
    });

    newSquares[square] = {
      background: 'rgba(47, 105, 255, 0.4)',
    };

    setOptionSquares(newSquares);
    return true;
  }, [playerColor]);

  // ── Stable onSquareClick callback — uses refs for all mutable state ──
  const onSquareClick = useCallback((square: string) => {
    if (isBotThinkingRef.current) return;
    if (!isPlayerTurnRef.current) {
      toast.error("Wait for your turn!", { duration: 800 });
      return;
    }

    const currentSelected = selectedSquareRef.current;

    if (!currentSelected) {
      const hasMoves = getMoveOptions(square);
      if (hasMoves) setSelectedSquare(square);
      return;
    }

    const currentGame = gameRef.current;
    const newGame = new Chess(currentGame.fen());
    try {
      const move = newGame.move({
        from: currentSelected,
        to: square,
        promotion: 'q',
      });

      if (move === null) {
        const hasMoves = getMoveOptions(square);
        if (hasMoves) setSelectedSquare(square);
        else {
          setSelectedSquare(null);
          setOptionSquares({});
        }
        return;
      }

      setGame(newGame);
      setFen(newGame.fen());
      setSelectedSquare(null);
      setOptionSquares({});

      onMoveMadeRef.current?.({ from: currentSelected, to: square, piece: move.piece, promotion: 'q' });

      if (move.captured) {
        playSound('capture');
        onCaptureRef.current?.({
          capturedPiece: PIECE_NAMES[move.captured.toLowerCase()] || 'Piece',
          isPlayer: true,
        });
      } else {
        playSound('move');
      }

      if (newGame.isCheckmate()) {
        playSound('checkmate');
        toast.success("Checkmate! You won!", { icon: "👑", duration: 1000 });
        onGameEndRef.current?.(playerColor);
        return;
      }

      if (newGame.isDraw() || newGame.isStalemate()) {
        toast("Game drawn!", { icon: "🤝", duration: 1000 });
        onGameEndRef.current?.('draw');
        return;
      }

      if (isBotMatch) {
        makeBotMove(newGame);
      }
    } catch (e) {
      const hasMoves = getMoveOptions(square);
      if (hasMoves) setSelectedSquare(square);
      else {
        setSelectedSquare(null);
        setOptionSquares({});
      }
    }
  }, [isBotMatch, playerColor, makeBotMove, getMoveOptions]);

  const activeSkin = boardBackgroundUrl || resolveBoardSkin();
  const hasSkin = Boolean(activeSkin);

  const customDarkSquareStyle = React.useMemo(() => {
    if (hasSkin) {
      return {
        backgroundColor: theme === 'neon'
          ? 'rgba(15, 27, 56, 0.60)'
          : theme === 'marble'
          ? 'rgba(6, 95, 70, 0.60)'
          : theme === 'tournament'
          ? 'rgba(118, 150, 86, 0.60)'
          : theme === 'wood'
          ? 'rgba(70, 35, 12, 0.60)'
          : 'rgba(0, 0, 0, 0.58)',
        boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.45)',
      };
    }
    return {
      backgroundColor: theme === 'wood' 
        ? '#8B5A2B' 
        : theme === 'neon' 
        ? '#0F1B38' 
        : theme === 'marble' 
        ? '#065F46' 
        : theme === 'tournament' 
        ? '#769656' 
        : '#1E293B',
    };
  }, [theme, hasSkin]);

  const customLightSquareStyle = React.useMemo(() => {
    if (hasSkin) {
      return {
        backgroundColor: 'rgba(255, 255, 255, 0.24)',
        boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.35)',
      };
    }
    return {
      backgroundColor: theme === 'wood' 
        ? '#DEB887' 
        : theme === 'neon' 
        ? '#1E293B' 
        : theme === 'marble' 
        ? '#A7F3D0' 
        : theme === 'tournament' 
        ? '#EEEED2' 
        : '#0F172A',
    };
  }, [theme, hasSkin]);

  const customBoardStyle = React.useMemo(() => ({
    borderRadius: '16px',
    touchAction: 'none' as const,
    backgroundColor: 'transparent',
  }), []);

  const isDraggablePiece = useCallback(
    ({ piece }: { piece: string }) => isPlayerTurnRef.current && !isBotThinkingRef.current && piece.startsWith(playerColor),
    [playerColor]
  );

  // Memoize the boolean to avoid new prop reference on re-render
  const areDraggable = isPlayerTurn && !isBotThinking;

  // Memoize boardOrientation to avoid string recreation
  const boardOrientation = playerColor === 'w' ? 'white' : 'black';

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex flex-col items-center justify-center p-1 select-none"
    >
      {/* Bot Thinking Overlay */}
      {isBotThinking && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/85 backdrop-blur-md border border-white/20 text-[11px] font-game uppercase text-white shadow-lg pointer-events-none">
          CPU Bot is thinking...
        </div>
      )}

      {/* Main Board Container Chassis */}
      <div 
        className="relative rounded-2xl overflow-hidden border-4 border-[#1E293B] shadow-[0_0_40px_rgba(0,0,0,0.9)] bg-[#080C14] flex items-center justify-center"
        style={{ width: boardPixelSize, height: boardPixelSize }}
      >
        {/* Custom NFT Background Overlay - Crystal Clear and Vivid */}
        {activeSkin && (
          <div 
            className="absolute inset-0 bg-cover bg-center pointer-events-none scale-100 transition-opacity duration-300 z-0"
            style={{ 
              backgroundImage: `url(${activeSkin})`,
              opacity: (boardSkinOpacity ?? 80) / 100
            }}
          />
        )}

        <Chessboard
          position={fen}
          onPieceDrop={onDrop}
          onSquareClick={onSquareClick}
          boardOrientation={boardOrientation}
          arePiecesDraggable={areDraggable}
          isDraggablePiece={isDraggablePiece}
          boardWidth={boardPixelSize - 8}
          customSquareStyles={optionSquares}
          customDarkSquareStyle={customDarkSquareStyle}
          customLightSquareStyle={customLightSquareStyle}
          customBoardStyle={customBoardStyle}
          animationDuration={180}
        />
      </div>
    </div>
  );
}
