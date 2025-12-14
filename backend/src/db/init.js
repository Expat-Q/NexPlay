const fs = require('fs');
const path = require('path');
const { query } = require('./connection');

// Read the schema file
const schemaPath = path.join(__dirname, 'schema.sql');
const schemaSQL = fs.readFileSync(schemaPath, 'utf8');

// Initialize the database
async function initDatabase() {
  try {
    console.log('Initializing database...');
    
    // Execute the schema SQL
    console.log('Executing schema SQL...');
    await query(schemaSQL);
    console.log('Schema SQL executed successfully');
    
    console.log('Database initialized successfully!');
  } catch (error) {
    console.error('Error initializing database:', error);
    throw error; // Re-throw the error so it can be caught upstream
  }
}

// Run the initialization
if (require.main === module) {
  initDatabase();
}

module.exports = { initDatabase };