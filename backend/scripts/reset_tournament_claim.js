require('dotenv').config({ path: 'backend/.env' });
require('dotenv').config({ path: '.env.local' });
const { MongoClient } = require('mongodb');

async function resetClaim() {
  const uri = process.env.MONGODB_URI;
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');
    await db.collection('tournaments').updateOne(
      { id: '195cd5d8-1309-44c5-a387-5472c86b3d1b' },
      { 
        $set: { 
          escrowTournamentId: '0x15af951fad30ef6bae8cd6d9c6c3881cae8c2682c59fc3f07bb88957b3b732e1',
          isClaimed: false,
          claimed: false,
          onchainSettlementTxHash: null,
          claimTxHash: null,
          onchainSettlementStatus: 'PENDING_RETRY',
          updatedAt: new Date()
        },
        $unset: {
          claimedAt: "",
          claimedBy: ""
        }
      }
    );
    console.log('Successfully reset all claim flags in MongoDB for tournament 195cd5d8-1309-44c5-a387-5472c86b3d1b!');
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await client.close();
  }
}
resetClaim();
