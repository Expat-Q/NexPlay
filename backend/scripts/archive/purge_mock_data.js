const { getDatabase, connectToDatabase } = require('../src/config/database.config');

async function purgeMockData() {
  await connectToDatabase();
  const db = getDatabase();
  if (!db) {
    console.error('Database connection failed');
    process.exit(1);
  }

  const mockUsernames = [
    'WinnerPlayer',
    'LoserPlayer',
    'TestGamer',
    'HostMaster',
    'WebGamer1',
    'CrossPlatformHero',
    'ChallengerX',
    'kkkkk',
  ];

  const regexFilter = {
    $or: [
      { username: { $in: mockUsernames } },
      { username: { $regex: /^(LinkedGamer|Player[1-4]_p16|test_|mock_)/i } },
      { id: { $regex: /^(mock|test|dummy)/i } },
    ],
  };

  // Find users to delete
  const usersToDelete = await db.collection('users').find(regexFilter).toArray();
  const userIds = usersToDelete.map((u) => u.id).filter(Boolean);
  const wallets = usersToDelete.map((u) => u.wallet).filter(Boolean);

  console.log(`Found ${usersToDelete.length} mock users to purge:`, usersToDelete.map(u => u.username));

  if (userIds.length > 0 || wallets.length > 0) {
    const idList = [...userIds, ...wallets];
    await db.collection('users').deleteMany({
      $or: [
        { id: { $in: idList } },
        { wallet: { $in: idList } },
        regexFilter,
      ],
    });

    await db.collection('profiles').deleteMany({
      $or: [
        { userId: { $in: idList } },
        { username: { $in: mockUsernames } },
        { username: { $regex: /^(LinkedGamer|Player[1-4]_p16|test_|mock_)/i } },
      ],
    });

    await db.collection('game_ratings').deleteMany({
      $or: [
        { userId: { $in: idList } },
      ],
    });

    await db.collection('discord_server_ratings').deleteMany({
      $or: [
        { userId: { $in: idList } },
        { username: { $in: mockUsernames } },
        { username: { $regex: /^(LinkedGamer|Player[1-4]_p16|test_|mock_)/i } },
      ],
    });
  }

  console.log('Mock user purge complete!');
  process.exit(0);
}

purgeMockData().catch((err) => {
  console.error('Error purging mock data:', err);
  process.exit(1);
});
