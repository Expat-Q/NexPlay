
const { v4: uuidv4 } = require('uuid');
const { getDatabase } = require('../db/mongoConnection');

// In-memory state (Note: In production with multiple instances, use Redis)
let lobbyQueue = []; // Array of { socketId, wallet, ... }
const activeBattles = new Map(); // roomId -> { id, p1, p2, gameState, turn, lastMoveTime }

// Constants
const SEARCH_TIMEOUT_MS = 60000; // 60s
const MOVE_TIMEOUT_MS = 60000; // 60s to move or forfeit
const INITIAL_TIME_S = 300; // 5 minutes

// Timer Ticker
let tickerStarted = false;
function startBattleTicker(io) {
    if (tickerStarted) return;
    tickerStarted = true;

    setInterval(() => {
        for (const [roomId, battle] of activeBattles.entries()) {
            if (!battle.p1 || !battle.p2) continue;

            const activeSocketId = battle.turn;
            if (battle.timers[activeSocketId] !== undefined) {
                battle.timers[activeSocketId] -= 1;
            }

            // Broadcast every second
            io.to(roomId).emit('timer_update', {
                timers: battle.timers,
                turn: battle.turn
            });

            if (battle.timers[activeSocketId] <= 0) {
                const winner = (battle.turn === battle.p1.socketId) ? battle.p2 : battle.p1;
                io.to(roomId).emit('game_end', {
                    winner: winner.wallet,
                    reason: 'timeout'
                });
                console.log(`[Battle] Timeout in ${roomId}. Winner: ${winner.username}`);
                activeBattles.delete(roomId);
            }

            // Check for Reconnection Timeout
            if (battle.p1.disconnected) {
                battle.p1.reconnectTime -= 1;
                if (battle.p1.reconnectTime <= 0) {
                    io.to(roomId).emit('game_end', { winner: battle.p2.wallet, reason: 'forfeit' });
                    activeBattles.delete(roomId);
                    continue;
                }
            }
            if (battle.p2.disconnected) {
                battle.p2.reconnectTime -= 1;
                if (battle.p2.reconnectTime <= 0) {
                    io.to(roomId).emit('game_end', { winner: battle.p1.wallet, reason: 'forfeit' });
                    activeBattles.delete(roomId);
                    continue;
                }
            }
        }
    }, 1000);
}

module.exports = function (io, socket) {
    console.log(`[Socket] Connected: ${socket.id}`);
    startBattleTicker(io);

    // --- LOBBY LOGIC ---

    socket.on('join_lobby', (data) => {
        const { wallet, avatar, username, gameId } = data;

        // Remove existing if any (prevent double queue)
        lobbyQueue = lobbyQueue.filter(u => u.wallet !== wallet);

        const user = {
            socketId: socket.id,
            wallet,
            avatar,
            username,
            gameId: gameId || 'chess', // Fallback
            joinedAt: Date.now()
        };

        lobbyQueue.push(user);
        console.log(`[Lobby] User joined: ${username} (${wallet}) for ${gameId}. Queue size: ${lobbyQueue.length}`);

        socket.emit('lobby_status', { status: 'searching' });

        // Try to Match
        attemptMatchmaking(io);
    });

    socket.on('leave_lobby', () => {
        lobbyQueue = lobbyQueue.filter(u => u.socketId !== socket.id);
        console.log(`[Lobby] User left: ${socket.id}`);
    });

    // --- GAME LOGIC ---

    socket.on('join_battle_room', async (data) => {
        const { roomId, wallet } = typeof data === 'string' ? { roomId: data, wallet: null } : data;
        socket.join(roomId);
        console.log(`[Socket] ${socket.id} joining room ${roomId} (Wallet: ${wallet})`);

        let battle = activeBattles.get(roomId);

        // Lazy load from DB if not in memory
        if (!battle) {
            try {
                const db = getDatabase();
                const dbBattle = await db.collection('battles').findOne({ battle_id: roomId });
                if (dbBattle) {
                    console.log(`[Battle] Lazy loading battle ${roomId} from DB`);

                    // Initialize state
                    let initialState = dbBattle.gameState || {};
                    if (!dbBattle.gameState) {
                        if (dbBattle.game_type === 'chess') {
                            initialState = { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' };
                        } else if (dbBattle.game_type === 'checkers') {
                            const board = Array(8).fill(null).map(() => Array(8).fill(null));
                            for (let r = 0; r < 8; r++) {
                                for (let c = 0; c < 8; c++) {
                                    if ((r + c) % 2 === 1) {
                                        if (r < 3) board[r][c] = { color: 'black', isKing: false };
                                        if (r > 4) board[r][c] = { color: 'red', isKing: false };
                                    }
                                }
                            }
                            initialState = { board, turn: 'red' };
                        } else if (dbBattle.game_type === 'connect4') {
                            initialState = { board: Array(6).fill(null).map(() => Array(7).fill(0)), turn: 1 };
                        }
                    }

                    battle = {
                        id: roomId,
                        gameId: dbBattle.game_type || 'chess',
                        p1: { wallet: dbBattle.creator_wallet, username: dbBattle.creator_username || 'Player 1', socketId: null, disconnected: true },
                        p2: { wallet: dbBattle.opponent_wallet, username: dbBattle.opponent_username || 'Player 2', socketId: null, disconnected: true },
                        turn: null, // Will be set when first player joins
                        gameState: initialState,
                        timers: {},
                        startTime: dbBattle.created_at
                    };
                    activeBattles.set(roomId, battle);
                }
            } catch (e) {
                console.error("[Battle] Lazy load failed", e);
            }
        }

        if (battle) {
            // Identify player and update socket
            let reconnected = false;
            // Case-insensitive wallet check
            if (wallet && battle.p1.wallet && wallet.toLowerCase() === battle.p1.wallet.toLowerCase()) {
                battle.p1.socketId = socket.id;
                battle.p1.disconnected = false;

                // Set turn if not yet set
                if (!battle.turn) {
                    // Default logic: P1 starts if gameState says so
                    const gsTurn = battle.gameState.turn;
                    if (gsTurn === 'red' || gsTurn === 'w' || gsTurn === 1) {
                        battle.turn = socket.id;
                    }
                }

                if (battle.timers[socket.id] === undefined) battle.timers[socket.id] = INITIAL_TIME_S;
                reconnected = true;
            } else if (wallet && battle.p2.wallet && wallet.toLowerCase() === battle.p2.wallet.toLowerCase()) {
                battle.p2.socketId = socket.id;
                battle.p2.disconnected = false;

                if (!battle.turn) {
                    const gsTurn = battle.gameState.turn;
                    if (gsTurn === 'black' || gsTurn === 'b' || gsTurn === 2) {
                        battle.turn = socket.id;
                    }
                } else if (!battle.turn && battle.p1.socketId) {
                    // Backup: if P2 joins and turn is still null but P1 exists
                    const gsTurn = battle.gameState.turn;
                    if (gsTurn === 'red' || gsTurn === 'w' || gsTurn === 1) {
                        battle.turn = battle.p1.socketId;
                    }
                }

                if (battle.timers[socket.id] === undefined) battle.timers[socket.id] = INITIAL_TIME_S;
                reconnected = true;
            } else {
                // Not one of the players? Spectator?
                console.log(`[Battle] ${socket.id} is a spectator in ${roomId}`);
            }

            if (reconnected) {
                io.to(roomId).emit('opponent_reconnected', { socketId: socket.id, wallet });
                console.log(`[Battle] Player ${wallet} joined/reconnected to ${roomId}`);
            }

            socket.emit('game_state', battle);
        } else {
            socket.emit('error', { message: 'Battle not found' });
        }
    });

    socket.on('make_move', (data) => {
        const { roomId, move } = data; // move: { col: 3 } for Connect4
        const battle = activeBattles.get(roomId);

        if (!battle) return;

        // Validation
        if (battle.turn !== socket.id) {
            socket.emit('error', { message: "Not your turn!" });
            return;
        }

        // Apply Move (Simplified - Client does heavy validation too, Server trusts but verifies basic turn)
        // ideally we implement game logic here too to prevent cheating.
        // For Proof of Concept, we relay move and switch turn.

        // Apply Move to Authoritative State
        if (battle.gameId === 'connect4') {
            const { col } = move;
            const board = battle.gameState.board;
            let row = -1;
            for (let r = 5; r >= 0; r--) {
                if (board[r][col] === 0) {
                    row = r;
                    break;
                }
            }
            if (row !== -1) {
                board[row][col] = battle.gameState.turn;
                battle.gameState.turn = battle.gameState.turn === 1 ? 2 : 1;
            }
        } else if (battle.gameId === 'checkers') {
            const { from, to, jump } = move;
            const board = battle.gameState.board;
            const piece = board[from.r][from.c];
            board[to.r][to.c] = piece;
            board[from.r][from.c] = null;
            if (jump) board[jump.r][jump.c] = null;

            // King promotion check
            if (piece.color === 'red' && to.r === 0) piece.isKing = true;
            if (piece.color === 'black' && to.r === 7) piece.isKing = true;

            battle.gameState.turn = battle.gameState.turn === 'red' ? 'black' : 'red';
        } else if (battle.gameId === 'chess') {
            // For Chess, we trust the move but we should ideally update FEN.
            // Since we don't have chess.js here, we can ask the client to send the new FEN or just store move history.
            // For now, let's keep it simple: store last move and client will re-play if needed, or we add FEN to move data.
            // Let's assume the move contains 'fen' for simplicity in this Phase A.
            if (move.fen) {
                battle.gameState.fen = move.fen;
            }
        }

        const nextTurn = battle.turn === battle.p1.socketId ? battle.p2.socketId : battle.p1.socketId;
        battle.turn = nextTurn;
        battle.lastMoveTime = Date.now();

        // Broadcast State
        io.to(roomId).emit('game_update', {
            type: 'move',
            move,
            nextTurn,
            gameState: battle.gameState
        });

        io.to(roomId).emit('turn_change', { turn: nextTurn });

        // PERSISTENCE
        try {
            const db = getDatabase();
            db.collection('battles').updateOne(
                { battle_id: roomId },
                { $set: { gameState: battle.gameState, last_activity: new Date() } }
            ).catch(err => console.error("Persistence background fail", err));
        } catch (e) { console.error("Persistence failed", e); }
    });

    socket.on('game_over', (data) => {
        const { roomId, winner, method } = data; // winner: wallet
        const battle = activeBattles.get(roomId);
        if (!battle) return;

        // Verify sender is a participant?

        io.to(roomId).emit('game_end', { winner, method });
        activeBattles.delete(roomId);

        // PERSIST RESULT TO DB
        try {
            const db = getDatabase();
            const updateData = {
                status: 'completed',
                winner_wallet: winner?.toLowerCase(),
                completed_at: new Date()
            };

            // Also set scores if provided/available
            if (battle.p1.wallet.toLowerCase() === winner?.toLowerCase()) {
                updateData.player1_score = 1000;
                updateData.player2_score = 100;
            } else {
                updateData.player1_score = 100;
                updateData.player2_score = 1000;
            }

            db.collection('battles').updateOne(
                { battle_id: roomId },
                { $set: updateData }
            ).catch(err => console.error("Game over result fail", err));

            console.log(`[Battle] Game over in ${roomId}. Winner: ${winner}`);
        } catch (e) {
            console.error("[Battle] Result persistence failed", e);
        }
    });

    // --- DISCONNECT ---

    socket.on('disconnect', () => {
        console.log(`[Socket] Disconnected: ${socket.id}`);

        // Remove from Lobby
        lobbyQueue = lobbyQueue.filter(u => u.socketId !== socket.id);

        // Handle Active Battles (Grace Period)
        for (const [roomId, battle] of activeBattles.entries()) {
            if (battle.p1.socketId === socket.id || battle.p2.socketId === socket.id) {
                const player = battle.p1.socketId === socket.id ? battle.p1 : battle.p2;
                player.disconnected = true;
                player.reconnectTime = 30; // 30 seconds
                player.lastSocketId = socket.id;

                io.to(roomId).emit('opponent_awaiting_reconnect', {
                    wallet: player.wallet,
                    reconnectTime: 30
                });
                console.log(`[Battle] Player ${player.username} disconnected from ${roomId}. Waiting 30s...`);
            }
        }
    });
};

function attemptMatchmaking(io) {
    if (lobbyQueue.length < 2) return;

    // Group by gameId
    const games = [...new Set(lobbyQueue.map(u => u.gameId))];

    for (const gameId of games) {
        const waiting = lobbyQueue.filter(u => u.gameId === gameId);

        while (waiting.length >= 2) {
            const p1 = waiting.shift();
            const p2 = waiting.shift();

            // Remove from main queue
            lobbyQueue = lobbyQueue.filter(u => u.socketId !== p1.socketId && u.socketId !== p2.socketId);

            const roomId = `battle-${uuidv4()}`;

            const p1Side = gameId === 'checkers' ? 'LIGHT' : gameId === 'ludo' ? 'BLUE' : 'WHITE';
            const p2Side = gameId === 'checkers' ? 'DARK' : gameId === 'ludo' ? 'RED' : 'BLACK';

            // Notify P1
            io.to(p1.socketId).emit('match_found', {
                roomId,
                gameId,
                side: p1Side,
                opponent: { wallet: p2.wallet, username: p2.username, avatar: p2.avatar },
                startingTurn: p1.socketId // P1 starts
            });

            // Notify P2
            io.to(p2.socketId).emit('match_found', {
                roomId,
                gameId,
                side: p2Side,
                opponent: { wallet: p1.wallet, username: p1.username, avatar: p1.avatar },
                startingTurn: p1.socketId // P1 starts
            });

            // Initialize Authoritative Game State
            let initialState = {};
            if (gameId === 'chess') {
                initialState = { fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' };
            } else if (gameId === 'checkers') {
                const board = Array(8).fill(null).map(() => Array(8).fill(null));
                for (let r = 0; r < 8; r++) {
                    for (let c = 0; c < 8; c++) {
                        if ((r + c) % 2 === 1) {
                            if (r < 3) board[r][c] = { color: 'black', isKing: false };
                            if (r > 4) board[r][c] = { color: 'red', isKing: false };
                        }
                    }
                }
                initialState = { board, turn: 'red' };
            } else if (gameId === 'connect4') {
                initialState = { board: Array(6).fill(null).map(() => Array(7).fill(0)), turn: 1 };
            }

            activeBattles.set(roomId, {
                id: roomId,
                gameId,
                p1,
                p2,
                turn: p1.socketId,
                gameState: initialState,
                timers: { [p1.socketId]: INITIAL_TIME_S, [p2.socketId]: INITIAL_TIME_S },
                startTime: Date.now()
            });

            console.log(`[Matchmaking] Match found: ${p1.username} vs ${p2.username} (Room: ${roomId}, Game: ${gameId})`);
        }
    }
}
