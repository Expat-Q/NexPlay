require('dotenv').config();

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 3000,
  apiVersion: 'v1',
  jwtSecret: process.env.JWT_SECRET || 'base_sport_fantasy_super_secret_jwt_key_2026',
  jwtExpiresIn: '7d',
  cors: {
    origin: [
      'http://localhost:3000',
      'http://localhost:3002',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3002',
      'https://www.nexplaygame.xyz',
      'https://nexplaygame.xyz',
      'https://nexplay.gg',
      'https://squadcraft.vercel.app',
      'https://base-sport-fantasy.vercel.app'
    ],
    credentials: true,
  },
  rateLimits: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 1000, // General requests
    authMax: 50, // Auth endpoints
  },
  timeouts: {
    moveTimeoutSecs: 60,
    disconnectGracePeriodSecs: 45,
    matchmakingTimeoutSecs: 60,
  }
};
