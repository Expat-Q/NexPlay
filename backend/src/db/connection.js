const { Pool } = require('pg');
require('dotenv').config();

// Create a new pool instance
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

// Test the connection
console.log('Testing database connection...');
pool.query('SELECT NOW()', (err, res) => {
  if (err) {
    console.error('Database connection error:', err.stack);
  } else {
    console.log('Database connected successfully');
    console.log('Database test result:', res.rows[0]);
  }
});

module.exports = {
  query: (text, params) => pool.query(text, params),
};