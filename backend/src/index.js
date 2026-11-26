const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { connectToDatabase, getDatabase } = require('./config/database.config');
const blockchainConfig = require('./config/blockchain.config');
const { initDatabase } = require('./db/mongoInit');
const { logApiRequest } = require('./utils/monitoring');
const { initScheduler } = require('./cron/scheduler');
const { globalLimiter, authLimiter, nftProxyLimiter } = require('./middleware/rateLimiter');
const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
require('dotenv').config({ path: path.resolve(__dirname, '../../.env.local') });

// Import API routes
const usersRouter = require('./api/mongo/users');
const leaderboardRouter = require('./api/mongo/leaderboard');
const pendingTxRouter = require('./api/mongo/pendingTx');
const gamesRouter = require('./api/mongo/games');
const metadataRouter = require('./api/metadata');

const app = express();
const PORT = process.env.PORT || 8080;

// Enable reverse proxy trust for correct rate limiting behind Vercel / Render
app.set('trust proxy', 1);

// 1. Security & Header Protection
app.use(helmet({
  crossOriginEmbedderPolicy: false,
}));

// 2. Comprehensive CORS Configuration for NexPlay Domains & MiniApps
const isOriginAllowed = (origin) => {
  if (!origin) return true; // Allow mobile apps, curl, server-to-server
  const lower = origin.toLowerCase();
  if (
    lower.includes('localhost') ||
    lower.includes('127.0.0.1') ||
    lower.includes('192.168.') ||
    lower.includes('10.') ||
    lower.endsWith('.local')
  ) {
    return true;
  }
  if (
    lower.includes('nexplay') ||
    lower.endsWith('.nexplaygame.xyz') ||
    lower === 'https://nexplaygame.xyz' ||
    lower === 'https://www.nexplaygame.xyz' ||
    lower.endsWith('.nexplay.gg') ||
    lower === 'https://nexplay.gg' ||
    lower.endsWith('.vercel.app') ||
    lower.endsWith('.base.org') ||
    lower.endsWith('.farcaster.xyz') ||
    lower.includes('squadcraft') ||
    (process.env.FRONTEND_URL && lower === process.env.FRONTEND_URL.toLowerCase())
  ) {
    return true;
  }
  return false;
};

app.use(cors({
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      callback(null, true);
    } else {
      console.warn('[CORS Blocked Origin]:', origin);
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
  credentials: true
}));

app.options('*', cors());

app.use(express.json({
  limit: '15mb',
  verify: (req, _res, buf) => {
    // Preserve raw body bytes for Discord Ed25519 signature verification
    req.rawBody = buf.toString('utf-8');
  },
}));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));
app.use(logApiRequest);

// 3. API Rate Limiting Middleware
app.use('/api/', globalLimiter);
app.use('/api/v1/auth/', authLimiter);
app.use('/api/v1/nft/', nftProxyLimiter);

// 4. Root Route
app.get('/', (req, res) => {
  res.json({ 
    message: 'NexPlay GaaS Backend API', 
    version: '2.4.0', 
    network: `Base (${blockchainConfig.defaultChainId})` 
  });
});

// 5. Deep Health Check & Infrastructure Diagnostics
app.get('/health', async (req, res) => {
  const startTime = Date.now();
  let dbStatus = 'DISCONNECTED';
  let dbLatency = null;

  try {
    const db = await connectToDatabase();
    const pingStart = Date.now();
    await db.command({ ping: 1 });
    dbStatus = 'CONNECTED';
    dbLatency = `${Date.now() - pingStart}ms`;
  } catch (e) {
    dbStatus = 'UNREACHABLE';
  }

  const isHealthy = dbStatus === 'CONNECTED';
  const statusCode = isHealthy ? 200 : 503;

  return res.status(statusCode).json({
    status: isHealthy ? 'HEALTHY' : 'DEGRADED',
    timestamp: new Date().toISOString(),
    uptime: `${Math.floor(process.uptime())}s`,
    services: {
      database: {
        status: dbStatus,
        latency: dbLatency,
        engine: 'MongoDB',
      },
      blockchain: {
        status: 'ONLINE',
        defaultChainId: blockchainConfig.defaultChainId,
        network: blockchainConfig.chains[blockchainConfig.defaultChainId]?.name || 'Base Mainnet',
      },
      websocket: {
        status: 'ONLINE',
        adapter: process.env.REDIS_URL ? 'Redis' : 'In-Memory (Single-Node)',
      },
    },
    system: {
      memoryUsage: `${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`,
      nodeVersion: process.version,
    },
    responseTime: `${Date.now() - startTime}ms`,
  });
});

// 6. API v1 Routes
console.log('Registering API v1 routes...');
app.use('/api/v1/auth', require('./api/v1/authRoutes'));
app.use('/api/v1/users', require('./api/v1/userRoutes'));
app.use('/api/v1/games', require('./api/v1/gameRoutes'));
app.use('/api/v1/battles', require('./api/v1/battleRoutes'));
app.use('/api/v1/tournaments', require('./api/v1/tournamentRoutes'));
app.use('/api/v1/leaderboards', require('./api/v1/leaderboardRoutes'));
app.use('/api/v1/nft', require('./api/v1/nftRoutes'));
app.use('/api/v1/discord', require('./api/v1/discordRoutes'));
app.use('/api/v1/telegram', require('./api/v1/telegramRoutes'));
app.use('/api/v1/admin', require('./api/v1/adminRoutes'));

// OKX X Layer Circuit Referee & Escrow Routes (NEXPLAY_VERIFIED_ARENA)
app.use('/api/xlayer', require('./routes/xlayerRoutes'));
app.use('/api/v1/xlayer', require('./routes/xlayerRoutes'));

// Legacy API routes for backward compatibility
app.use('/api/users', usersRouter);
app.use('/api/pending-tx', pendingTxRouter);
app.use('/api/games', gamesRouter);
app.use('/api/metadata', metadataRouter);
app.use('/api/battles', require('./api/mongo/battles'));
app.use('/api/leaderboard', leaderboardRouter);

// Centralized error handler
const { errorHandler } = require('./common/errorHandler');
app.use(errorHandler);

// -----------------------------------------------------------------
// 🚀 SERVER & SOCKET.IO INITIALIZATION (IMMEDIATE PORT BINDING)
// -----------------------------------------------------------------
const http = require('http');
const server = http.createServer(app);

const io = require('socket.io')(server, {
  cors: {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        callback(null, true);
      } else {
        console.warn('[Socket.IO CORS Blocked Origin]:', origin);
        callback(new Error('Socket.IO origin not allowed by CORS'));
      }
    },
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept"],
    credentials: true,
  },
  pingInterval: 10000,
  pingTimeout: 20000,
});

// Configure Redis Adapter if REDIS_URL exists
if (process.env.REDIS_URL || process.env.REDIS_HOST) {
  try {
    const { createAdapter } = require('@socket.io/redis-adapter');
    const Redis = require('ioredis');
    const redisOptions = {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      lazyConnect: true,
    };
    const pubClient = new Redis(process.env.REDIS_URL || {
      host: process.env.REDIS_HOST,
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
    }, redisOptions);
    const subClient = pubClient.duplicate();

    pubClient.on('error', (err) => {
      console.warn('⚠️ Redis pubClient error:', err.message);
    });
    subClient.on('error', (err) => {
      console.warn('⚠️ Redis subClient error:', err.message);
    });

    Promise.all([pubClient.connect(), subClient.connect()]).then(() => {
      io.adapter(createAdapter(pubClient, subClient));
      console.log('⚡ Socket.IO Redis Cluster Adapter connected successfully');
    }).catch((connectErr) => {
      console.warn('⚠️ Redis connect failed, running in memory mode:', connectErr.message);
    });
  } catch (redisErr) {
    console.warn('⚠️ Redis adapter initialization failed, falling back to in-memory adapter:', redisErr.message);
  }
} else {
  console.log('ℹ️ Socket.IO running in High-Performance In-Memory mode');
}

// Initialize Real-Time Game Sockets
try {
  const setupGameGateway = require('./sockets/gameGateway');
  const { setupMatchmaking } = require('./sockets/matchmakingQueue');

  io.on('connection', (socket) => {
    setupGameGateway(io, socket);
    setupMatchmaking(io, socket);
  });
  console.log('Socket.io Real-Time Game Gateway initialized');
} catch (e) {
  console.error('Failed to init sockets:', e);
}

// Bind to port immediately so Render/Cloud port scan passes instantly
server.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Backend server (with Socket.io) running on port ${PORT}`);
  console.log('Ready for live multiplayer traffic');
});

server.on('error', (err) => {
  console.error('Server error:', err);
});

// Asynchronously initialize database and scheduler in parallel
console.log('Starting background database initialization...');
const { initDiscordBot } = require('./discord/bot');
connectToDatabase()
  .then(() => initDatabase())
  .then(() => {
    console.log('Database and background services initialized successfully');
    initScheduler();
    initDiscordBot();
  })
  .catch((error) => {
    console.error('Background database initialization warning:', error.message);
    initDiscordBot();
  });

module.exports = app;