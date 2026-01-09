const { MongoClient } = require('mongodb');
require('dotenv').config();

// MongoDB connection URI
const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/base_miniapp';
console.log('MongoDB URI:', uri.replace(/\/[^@]+@/, '/****:****@')); // Hide credentials in logs
const client = new MongoClient(uri);

let db;

// Connect to MongoDB
async function connectToDatabase() {
  try {
    console.log('Connecting to MongoDB...');
    const dbName = process.env.MONGODB_DB_NAME || 'baseminiappv2';
    console.log(`Using database name: ${dbName}`);
    await client.connect();
    db = client.db(dbName); // Explicitly specify database name
    console.log('Connected to MongoDB successfully!');
    return db;
  } catch (error) {
    console.error('Error connecting to MongoDB:');
    console.error('Error name:', error.name);
    console.error('Error message:', error.message);
    if (error.code) console.error('Error code:', error.code);
    if (error.codeName) console.error('Error code name:', error.codeName);
    throw error;
  }
}

// Get database instance
function getDatabase() {
  if (!db) {
    throw new Error('Database not initialized. Call connectToDatabase() first.');
  }
  return db;
}

// Close connection
async function closeConnection() {
  try {
    await client.close();
    console.log('MongoDB connection closed');
  } catch (error) {
    console.error('Error closing MongoDB connection:', error);
  }
}

module.exports = {
  connectToDatabase,
  getDatabase,
  closeConnection
};