const express = require('express');
const { connectToDatabase } = require('./db/mongoConnection');
const { initDatabase } = require('./db/mongoInit');

// Import the main app
const app = require('./index');

// Track database initialization status
let dbInitialized = false;
let dbInitPromise = null;

// Function to initialize database
async function initializeDatabase() {
  if (dbInitialized) {
    return;
  }
  
  if (dbInitPromise) {
    // If initialization is already in progress, wait for it
    return dbInitPromise;
  }
  
  // Start initialization
  dbInitPromise = (async () => {
    try {
      console.log('Initializing database for Vercel deployment...');
      await connectToDatabase();
      await initDatabase();
      dbInitialized = true;
      console.log('Database initialized successfully for Vercel deployment');
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  })();
  
  return dbInitPromise;
}

// Add middleware to initialize database on first request
app.use(async (req, res, next) => {
  try {
    await initializeDatabase();
    next();
  } catch (error) {
    console.error('Database initialization error:', error);
    res.status(500).json({ error: 'Database initialization failed' });
  }
});

module.exports = app;