// Initialize the database
async function initDatabase() {
  console.log('Database initialization (Mongo) handled in mongoInit.js');
}

if (require.main === module) {
  initDatabase();
}

module.exports = { initDatabase };