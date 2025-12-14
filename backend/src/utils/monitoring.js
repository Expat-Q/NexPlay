const winston = require('winston');
require('dotenv').config();

// Create logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'base-miniapp-backend' },
  transports: [
    // Write all logs to console
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

// Log database metrics
async function logDatabaseMetrics(db) {
  try {
    // Get counts for various tables
    const squadsResult = await db.query('SELECT COUNT(*) as count FROM squads');
    const votesResult = await db.query('SELECT COUNT(*) as count FROM votes');
    const usersResult = await db.query('SELECT COUNT(*) as count FROM users');
    const pendingTxResult = await db.query('SELECT COUNT(*) as count FROM pending_tx WHERE resolved = false');
    
    logger.info('Database metrics', {
      squads: parseInt(squadsResult.rows[0].count),
      votes: parseInt(votesResult.rows[0].count),
      users: parseInt(usersResult.rows[0].count),
      pendingTransactions: parseInt(pendingTxResult.rows[0].count)
    });
  } catch (error) {
    logger.error('Error logging database metrics', { error: error.message });
  }
}

// Log blockchain indexer status
function logIndexerStatus(provider, contractAddress) {
  provider.getBlockNumber().then(blockNumber => {
    logger.info('Indexer status', {
      contractAddress,
      currentBlock: blockNumber
    });
  }).catch(error => {
    logger.error('Error getting block number', { error: error.message });
  });
}

// Log API request metrics
function logApiRequest(req, res, next) {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    logger.info('API request', {
      method: req.method,
      url: req.url,
      statusCode: res.statusCode,
      duration: `${duration}ms`
    });
  });
  
  next();
}

module.exports = {
  logger,
  logDatabaseMetrics,
  logIndexerStatus,
  logApiRequest
};