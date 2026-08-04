const express = require('express');
const cors = require('cors');
const { connectToDatabase } = require('./db/mongoConnection');
const { initDatabase } = require('./db/mongoInit');
const { logApiRequest } = require('./utils/monitoring');
const { initScheduler } = require('./cron/scheduler');
require('dotenv').config();

// Import API routes
const usersRouter = require('./api/mongo/users');
const leaderboardRouter = require('./api/mongo/leaderboard');
const pendingTxRouter = require('./api/mongo/pendingTx');
const gamesRouter = require('./api/mongo/games'); // Arcade games
const metadataRouter = require('./api/metadata');
const leagueRouter = require('./api/league'); // League features
const { initDatabase: initPgDatabase } = require('./db/init');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    const allowedOrigins = [
      'http://localhost:3000',
      'http://localhost:3002',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3002',
      'https://squadcraft.vercel.app'
    ];

    // Check if origin is allowed or is a Vercel deployment
    if (allowedOrigins.includes(origin) || origin.endsWith('.vercel.app')) {
      callback(null, true);
    } else {
      console.log('Blocked by CORS:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));
app.use(express.json());
app.use(logApiRequest); // Log API requests

// Routes
console.log('Registering root route');
app.get('/', (req, res) => {
  console.log('Root route accessed');
  res.json({ message: 'Base Miniapp Backend API' });
});

// Health check endpoint
console.log('Registering health route');
app.get('/health', (req, res) => {
  console.log('Health route accessed');
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// API routes
console.log('Registering API routes');
app.use('/api/users', usersRouter);
app.use('/api/pending-tx', pendingTxRouter);
app.use('/api/games', gamesRouter);
app.use('/api/metadata', metadataRouter);
app.use('/api/battles', require('./api/mongo/battles'));
app.use('/api/league', leagueRouter);
app.use('/api/leaderboard', leaderboardRouter);
console.log('All routes registered');

// Initialize database
console.log('Starting database initialization...');
// Initialize database
console.log('Starting database initialization...');
connectToDatabase().then(() => {
  return initDatabase();
  // }).then(() => {
  //   return initPgDatabase(); // Initialize Postgres (LEGACY - Disabled for v2)
}).then(() => {
  console.log('Database initialized successfully');

  // Initialize Cron Scheduler
  initScheduler();

  // Start server after database is initialized
  // Start server with Socket.io
  console.log(`Attempting to start server on port ${PORT}...`);
  const http = require('http');
  const server = http.createServer(app);
  const io = require('socket.io')(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  // Initialize Socket Handlers
  try {
    const battleHandler = require('./sockets/battleHandler');
    io.on('connection', (socket) => {
      battleHandler(io, socket);
    });
    console.log('Socket.io initialized');
  } catch (e) {
    console.error('Failed to init sockets:', e);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Backend server (with Socket.io) running on port ${PORT}`);
    console.log('Server is now accepting connections');
  });

  // Add error handler
  server.on('error', (err) => {
    console.error('Server error:', err);
  });

  // Add listening handler
  server.on('listening', () => {
    const addr = server.address();
    console.log('Server listening on address:', addr);
  });
}).catch((error) => {
  console.error('Failed to initialize database:', error);

  // Still start server even if database initialization fails
  console.log(`Attempting to start server on port ${PORT} despite database error...`);
  const http = require('http');
  const server = http.createServer(app);
  const io = require('socket.io')(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  // Initialize Socket Handlers
  try {
    const battleHandler = require('./sockets/battleHandler');
    io.on('connection', (socket) => {
      battleHandler(io, socket);
    });
    console.log('Socket.io initialized (limited mode)');
  } catch (e) {
    console.error('Failed to init sockets:', e);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Backend server (with Socket.io) running on port ${PORT} (database initialization failed)`);
    console.log('Server is now accepting connections');
  });

  // Add error handler
  server.on('error', (err) => {
    console.error('Server error:', err);
  });

  // Add listening handler
  server.on('listening', () => {
    const addr = server.address();
    console.log('Server listening on address:', addr);
  });
});

// Server start is handled after database initialization

module.exports = app;