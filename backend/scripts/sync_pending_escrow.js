require('dotenv').config({ path: 'backend/.env' });
require('dotenv').config({ path: '.env.local' });
const { MongoClient } = require('mongodb');

async function syncPending() {
  const uri = process.env.MONGODB_URI;
  const client = new MongoClient(uri);
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DB_NAME || 'baseminiappv2');
    const tourney = await db.collection('tournaments').findOne({ id: '195cd5d8-1309-44c5-a387-5472c86b3d1b' });
    console.log('Current Tournament in DB:', {
      id: tourney?.id,
      escrowTournamentId: tourney?.escrowTournamentId,
      escrowTxHash: tourney?.escrowTxHash,
      onchainSettlementTxHash: tourney?.onchainSettlementTxHash
    });

    if (!tourney?.escrowTournamentId || tourney.escrowTournamentId !== '0x15af951fad30ef6bae8cd6d9c6c3881cae8c2682c59fc3f07bb88957b3b732e1') {
      await db.collection('tournaments').updateOne(
        { id: '195cd5d8-1309-44c5-a387-5472c86b3d1b' },
        { 
          $set: { 
            escrowTournamentId: '0x15af951fad30ef6bae8cd6d9c6c3881cae8c2682c59fc3f07bb88957b3b732e1',
            isClaimed: false, // Reset so user can claim onchain
            updatedAt: new Date()
          } 
        }
      );
      console.log('Successfully set escrowTournamentId to 0x15af951fad30ef6bae8cd6d9c6c3881cae8c2682c59fc3f07bb88957b3b732e1 and reset isClaimed in DB!');
    }
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await client.close();
  }
}
syncPending();
