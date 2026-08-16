const fs = require('fs');
const path = require('path');
const { connectToDatabase } = require('../config/database.config');

async function backupDatabase() {
  console.log(`📦 Connecting to MongoDB for Snapshot Backup...`);

  const db = await connectToDatabase();
  console.log(`📦 Exporting collections from [${db.databaseName}]...`);

  const collections = await db.listCollections().toArray();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.resolve(__dirname, `../../data/backups/snapshot-${timestamp}`);
  fs.mkdirSync(backupDir, { recursive: true });

  const summary = {
    database: db.databaseName,
    createdAt: new Date().toISOString(),
    collections: {},
  };

  for (const colInfo of collections) {
    const colName = colInfo.name;
    const documents = await db.collection(colName).find({}).toArray();
    const filePath = path.join(backupDir, `${colName}.json`);
    fs.writeFileSync(filePath, JSON.stringify(documents, null, 2));
    summary.collections[colName] = documents.length;
    console.log(`  ✓ Exported ${documents.length} docs from [${colName}]`);
  }

  const summaryPath = path.join(backupDir, 'manifest.json');
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2));

  console.log(`\n🎉 Backup completed successfully! Saved to: ${path.relative(process.cwd(), backupDir)}`);
  process.exit(0);
}

backupDatabase().catch((err) => {
  console.error('❌ Database backup failed:', err.message);
  process.exit(1);
});
