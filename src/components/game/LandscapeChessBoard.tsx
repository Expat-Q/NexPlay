import React, { useState, useEffect, useRef } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import toast from 'react-hot-toast';
import { playSound } from '@/utils/sound';

interface LandscapeChessBoardProps {
  onGameEnd?: (winner: 'w' | 'b' | 'draw') => void;
  onMoveMade?: (move: { from: string; to: string; piece: string }) => void;
  onCapture?: (data: { capturedPiece: string; isPlayer: boolean }) => void;
  isBotMatch?: boolean;
  playerColor?: 'w' | 'b';
  isPlayerTurn?: boolean;
  onBotMoveFinished?: () => void;
  propFen?: string;
  boardBackgroundUrl?: string;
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
  theme = 'default',
}: LandscapeChessBoardProps) {
  const [game, setGame] = useState<Chess>(new Chess(propFen || undefined));
  const [fen, setFen] = useState<string>(propFen || game.fen());
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [optionSquares, setOptionSquares] = useState<Record<string, React.CSSProperties>>({});
  const [isBotThinking, setIsBotThinking] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const [boardPixelSize, setBoardPixelSize] = useState<number>(340);

  // Sync with incoming server FEN state during live matches
  useEffect(() => {
    if (propFen && propFen !== fen) {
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
  }, [propFen, fen]);

  // Dynamic ResizeObserver
  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        const size = Math.floor(Math.min(width, height));
        if (size > 50) {
          setBoardPixelSize(size);
        }
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const getPieceName = (code: string) => {
    const map: Record<string, string> = {
      p: 'Pawn',
      n: 'Knight',
      b: 'Bishop',
      r: 'Rook',
      q: 'Queen',
      k: 'King',
    };
    return map[code.toLowerCase()] || 'Piece';
  };

  // Smart Heuristic AI Chess Bot
  const makeBotMove = (currentGame: Chess) => {
    setIsBotThinking(true);

    setTimeout(() => {
      const possibleMoves = currentGame.moves({ verbose: true });
      if (possibleMoves.length === 0) {
        setIsBotThinking(false);
        if (currentGame.isCheckmate()) {
          toast.success("Checkmate! You won!", { icon: "👑" });
          onGameEnd?.(playerColor);
        } else {
          toast("Game drawn by stalemate!", { icon: "🤝" });
          onGameEnd?.("draw");
        }
        return;
      }

      // Evaluate moves: prioritize checkmate > high value captures > checks > center moves
      let bestMove = possibleMoves[0];
      let bestScore = -99999;

      for (const move of possibleMoves) {
        let score = Math.random() * 5; // Slight randomness for variety

        // 1. Checkmate move
        const testGame = new Chess(currentGame.fen());
        testGame.move(move);
        if (testGame.isCheckmate()) {
          score += 10000;
        }

        // 2. Capture evaluation
        if (move.captured) {
          const victimVal = PIECE_VALUES[move.captured] || 10;
          const attackerVal = PIECE_VALUES[move.piece] || 10;
          score += victimVal * 10 - attackerVal;
        }

        // 3. Check delivery
        if (testGame.inCheck()) {
          score += 15;
        }

        // 4. Center control bonus (d4, d5, e4, e5)
        if (['d4', 'd5', 'e4', 'e5', 'c4', 'c5', 'f4', 'f5'].includes(move.to)) {
          score += 5;
        }

        // 5. Queen promotion
        if (move.promotion) {
          score += 80;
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
      onBotMoveFinished?.();

      if (bestMove.captured) {
        playSound('capture');
        onCapture?.({
          capturedPiece: getPieceName(bestMove.captured),
          isPlayer: false,
        });
        toast.error(`Bot captured your ${getPieceName(bestMove.captured)}!`, { icon: '⚔️' });
      } else {
        playSound('move');
      }

      if (botGame.isCheckmate()) {
        playSound('defeat');
        toast.error("Checkmate! Opponent won.");
        onGameEnd?.(playerColor === 'w' ? 'b' : 'w');
      } else if (botGame.inCheck()) {
        playSound('check');
        toast("Check!", { icon: '⚠️' });
      } else if (botGame.isDraw() || botGame.isStalemate()) {
        toast("Draw by stalemate/repetition.", { icon: "🤝" });
        onGameEnd?.('draw');
      }
    }, 600);
  };

  const onDrop = (sourceSquare: string, targetSquare: string, piece: string): boolean => {
    if (isBotThinking) return false;
    if (!isPlayerTurn && isBotMatch) {
      toast.error("Wait for your turn!");
      return false;
    }

    // Only allow moving player's own pieces
    const currentPiece = game.get(sourceSquare as any);
    if (!currentPiece || currentPiece.color !== playerColor) {
      return false;
    }

    const newGame = new Chess(game.fen());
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

      onMoveMade?.({ from: sourceSquare, to: targetSquare, piece: move.piece });

      if (move.captured) {
        playSound('capture');
        onCapture?.({
          capturedPiece: getPieceName(move.captured),
          isPlayer: true,
        });
      } else {
        playSound('move');
      }

      if (newGame.isCheckmate()) {
        playSound('checkmate');
        toast.success("Checkmate! You won!", { icon: "👑" });
        onGameEnd?.(playerColor);
        return true;
      }

      if (newGame.isDraw() || newGame.isStalemate()) {
        toast("Game drawn!", { icon: "🤝" });
        onGameEnd?.('draw');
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
  };

  const getMoveOptions = (square: string) => {
    const piece = game.get(square as any);
    if (!piece || piece.color !== playerColor) return false;

    const moves = game.moves({
      square: square as any,
      verbose: true,
    });
    if (moves.length === 0) return false;

    const newSquares: Record<string, React.CSSProperties> = {};
    moves.forEach((move) => {
      newSquares[move.to] = {
        background:
          game.get(move.to as any) && game.get(move.to as any).color !== game.get(square as any).color
            ? 'radial-gradient(circle, rgba(239, 68, 68, 0.7) 85%, transparent 85%)'
            : 'radial-gradient(circle, rgba(47, 105, 255, 0.7) 35%, transparent 35%)',
        borderRadius: '50%',
      };
    });

    newSquares[square] = {
      background: 'rgba(47, 105, 255, 0.4)',
    };

    setOptionSquares(newSquares);
    return true;
  };

  const onSquareClick = (square: string) => {
    if (isBotThinking) return;
    if (!isPlayerTurn && isBotMatch) return;

    if (!selectedSquare) {
      const hasMoves = getMoveOptions(square);
      if (hasMoves) setSelectedSquare(square);
      return;
    }

    const newGame = new Chess(game.fen());
    try {
      const move = newGame.move({
        from: selectedSquare,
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

      onMoveMade?.({ from: selectedSquare, to: square, piece: move.piece });

      if (move.captured) {
        onCapture?.({
          capturedPiece: getPieceName(move.captured),
          isPlayer: true,
        });
      }

      if (newGame.isCheckmate()) {
        toast.success("Checkmate! You won!", { icon: "👑" });
        onGameEnd?.(playerColor);
        return;
      }

      if (newGame.isDraw() || newGame.isStalemate()) {
        toast("Game drawn!", { icon: "🤝" });
        onGameEnd?.('draw');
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
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full flex items-center justify-center p-1 sm:p-2 select-none"
    >
      {/* Bot Thinking Overlay */}
      {isBotThinking && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-[#2F69FF] text-[11px] font-bold text-[#60A5FA] flex items-center gap-1.5 shadow-lg animate-pulse">
          <span className="w-2 h-2 rounded-full bg-[#2F69FF] animate-ping" />
          CPU Bot is thinking...
        </div>
      )}

      <div 
        className="relative rounded-2xl overflow-hidden border-2 border-[#1E293B] shadow-[0_0_40px_rgba(0,0,0,0.8)] bg-[#080C14]"
        style={{ width: boardPixelSize, height: boardPixelSize }}
      >
        {/* Custom NFT Background Overlay Watermark */}
        {boardBackgroundUrl && (
          <div 
            className="absolute inset-0 bg-cover bg-center opacity-25 pointer-events-none scale-105 transition-opacity duration-300"
            style={{ backgroundImage: `url(${boardBackgroundUrl})` }}
          />
        )}

        <Chessboard
          position={fen}
          onPieceDrop={onDrop}
          onSquareClick={onSquareClick}
          boardOrientation={playerColor === 'w' ? 'white' : 'black'}
          arePiecesDraggable={isPlayerTurn && !isBotThinking}
          isDraggablePiece={({ piece }) => isPlayerTurn && !isBotThinking && piece.startsWith(playerColor)}
          boardWidth={boardPixelSize}
          customSquareStyles={{
            ...optionSquares,
          }}
          customDarkSquareStyle={{
            backgroundColor: theme === 'wood' 
              ? '#B58863' 
              : theme === 'neon' 
              ? '#0F1B38' 
              : theme === 'marble' 
              ? '#065F46' 
              : theme === 'nft-cyber' 
              ? '#78350F' 
              : (boardBackgroundUrl ? 'rgba(19, 28, 49, 0.75)' : '#131C31'),
          }}
          customLightSquareStyle={{
            backgroundColor: theme === 'wood' 
              ? '#F0D9B5' 
              : theme === 'neon' 
              ? '#1E293B' 
              : theme === 'marble' 
              ? '#A7F3D0' 
              : theme === 'nft-cyber' 
              ? '#FEF3C7' 
              : (boardBackgroundUrl ? 'rgba(30, 41, 59, 0.45)' : '#1E293B'),
          }}
          animationDuration={200}
        />
      </div>
    </div>
  );
}
