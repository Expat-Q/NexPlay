const { ethers } = require('ethers');
const { MongoClient } = require('mongodb');
const dns = require('dns');
require('dotenv').config();

// Public DNS resolver if on Windows
if (process.platform === 'win32') {
  try {
    dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
  } catch (e) {}
}

async function executeRefunds() {
  const provider = new ethers.JsonRpcProvider('https://sepolia.base.org');
  const pk = process.env.PRIVATE_KEY;
  const wallet = new ethers.Wallet(pk, provider);
  const targetAddress = '0xFE15279535Fb336746B4B98DB245b5C492BD1c46';
  const escrowAddress = '0x4A591bD5f4bf04f68B84475189Efe4753aC67962';
  const usdcAddress = '0x036CbD53842c5426634e7929541eC2318f3dCF7e';

  console.log('----------------------------------------------------');
  console.log('NEXPLAY ESCROW REFUND OPERATIONAL RUNNER');
  console.log('Admin Relayer Wallet:   ', wallet.address);
  console.log('Target Refund Address:  ', targetAddress);
  console.log('Escrow Contract Address:', escrowAddress);
  console.log('USDC Token Address:     ', usdcAddress);
  console.log('----------------------------------------------------');

  const erc20Iface = new ethers.Interface([
    'function balanceOf(address) view returns (uint256)'
  ]);

  const initialBalRes = await provider.call({
    to: usdcAddress,
    data: erc20Iface.encodeFunctionData('balanceOf', [targetAddress])
  });
  const initialBal = erc20Iface.decodeFunctionResult('balanceOf', initialBalRes)[0];
  console.log('Target Initial USDC Balance:', ethers.formatUnits(initialBal, 6), 'USDC');

  const iface = new ethers.Interface([
    'function cancelTournament(bytes32 _tournamentId)',
    'event TournamentCancelled(bytes32 indexed tournamentId, address indexed sponsor, uint256 refundedAmount)'
  ]);
  const contract = new ethers.Contract(escrowAddress, iface, wallet);

  const realTournaments = [
    { key: '0x8117c5f314390f3e202f3323fa4213c12d4ff5b73956047db60181eb0e8a9c79', name: 'NexPlay Chess Championship', amount: '10.0 USDC' },
    { key: '0xfb3a4f259ddacf570ef54caddb562cecadd1cb3630abc37e0fdf7faf5183a684', name: 'NexPlay Ludo Cup', amount: '10.0 USDC' },
    { key: '0x5ff78b7a636cf05e9ed4b1464e16c7f5676123112ef3e6da6d877bc7496358d5', name: 'NexPlay Checkers Cup', amount: '15.0 USDC' },
    { key: '0x7cc6b34debf5195299924501a98280e61b6ff90d9da59a23029b21bc6389c0a2', name: 'NexPlay Checkers Cup 2.0', amount: '5.0 USDC' },
    { key: '0x365408e42d4f5dd6f1791ae964a6170afdf171070003a7599cb03e6723a9913e', name: 'NexPlay Ludo Cup 2.0', amount: '5.0 USDC' },
  ];

  const results = [];

  for (let i = 0; i < realTournaments.length; i++) {
    const item = realTournaments[i];
    console.log(`\n[${i+1}/${realTournaments.length}] Cancelling onchain escrow for: ${item.name} (${item.amount})...`);
    try {
      const tx = await contract.cancelTournament(item.key);
      console.log('  -> Broadcasted Tx:', tx.hash);
      const receipt = await tx.wait(1);
      console.log('  -> Confirmed in block:', receipt.blockNumber, 'Status:', receipt.status === 1 ? 'SUCCESS' : 'FAILED');
      results.push({ item, txHash: tx.hash, blockNumber: receipt.blockNumber, status: receipt.status === 1 ? 'SUCCESS' : 'FAILED' });
    } catch (err) {
      console.error('  -> Error executing refund:', err.message);
      results.push({ item, error: err.message, status: 'FAILED' });
    }
  }

  // Also refund remaining 0.000167 ETH dust
  console.log('\nSending remaining 0.000167 ETH from admin wallet directly to target...');
  try {
    const ethTx = await wallet.sendTransaction({
      to: targetAddress,
      value: ethers.parseEther('0.000167')
    });
    console.log('  -> ETH Tx broadcasted:', ethTx.hash);
    const ethReceipt = await ethTx.wait(1);
    console.log('  -> Confirmed in block:', ethReceipt.blockNumber, 'Status: SUCCESS');
    results.push({ item: { name: 'Escrow ETH Dust Refund', amount: '0.000167 ETH' }, txHash: ethTx.hash, blockNumber: ethReceipt.blockNumber, status: 'SUCCESS' });
  } catch (err) {
    console.error('  -> Error sending ETH:', err.message);
  }

  // Check Final USDC Balance
  const finalBalRes = await provider.call({
    to: usdcAddress,
    data: erc20Iface.encodeFunctionData('balanceOf', [targetAddress])
  });
  const finalBal = erc20Iface.decodeFunctionResult('balanceOf', finalBalRes)[0];
  console.log('\nTarget Final USDC Balance:', ethers.formatUnits(finalBal, 6), 'USDC');
  console.log('Net USDC Received:       ', ethers.formatUnits(finalBal - initialBal, 6), 'USDC');

  // Update Database records
  const uri = process.env.MONGODB_URI || 'mongodb+srv://expatq:maxwell471@baseminiappv2.gtcz7ai.mongodb.net/?appName=baseminiappv2';
  try {
    const client = new MongoClient(uri);
    await client.connect();
    const db = client.db('baseminiappv2');
    for (const r of results) {
      if (r.status === 'SUCCESS' && r.item.key) {
        await db.collection('tournaments').updateMany(
          { $or: [
            { escrowTournamentId: r.item.key },
            { title: { $regex: r.item.name, $options: 'i' } }
          ]},
          { $set: {
            status: 'CANCELLED',
            escrowRefundTxHash: r.txHash,
            escrowRefundedTo: targetAddress,
            escrowRefundedAt: new Date()
          }}
        );
      }
    }
    await client.close();
    console.log('Updated tournament statuses in MongoDB to CANCELLED / REFUNDED.');
  } catch (dbErr) {
    console.warn('Could not update MongoDB:', dbErr.message);
  }

  console.log('\n====================================================');
  console.log('SUMMARY OF ALL COMPLETED REFUND TRANSACTIONS:');
  console.log(JSON.stringify(results, null, 2));
  console.log('====================================================');
}

executeRefunds().catch(console.error);
