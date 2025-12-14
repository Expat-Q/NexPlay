import React, { useState } from 'react';
import { registerUser, getUserProfile, saveSquad, getSquads } from '../lib/backendApi';

const BackendTest: React.FC = () => {
  const [testResult, setTestResult] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const runTests = async () => {
    setLoading(true);
    setTestResult('Running tests...\n');

    try {
      // Test user registration
      setTestResult(prev => prev + '1. Testing user registration...\n');
      const user = await registerUser('0x1234567890123456789012345678901234567890', 'testuser');
      setTestResult(prev => prev + `   ✓ User registered: ${user.wallet}\n`);

      // Test user profile retrieval
      setTestResult(prev => prev + '2. Testing user profile retrieval...\n');
      const profile = await getUserProfile('0x1234567890123456789012345678901234567890');
      setTestResult(prev => prev + `   ✓ User profile retrieved: ${profile.user.wallet}\n`);

      // Test squad saving
      setTestResult(prev => prev + '3. Testing squad saving...\n');
      const squadData = {
        team_id: '1',
        owner_wallet: '0x1234567890123456789012345678901234567890',
        team_name: 'Test Squad',
        sport: 'football',
        players: [{ name: 'Player 1', position: 'Forward' }],
        metadata_cid: 'QmTest123'
      };
      const squad = await saveSquad(squadData);
      setTestResult(prev => prev + `   ✓ Squad saved: ${squad.team_name}\n`);

      // Test squads retrieval
      setTestResult(prev => prev + '4. Testing squads retrieval...\n');
      const squads = await getSquads(10, 0);
      setTestResult(prev => prev + `   ✓ Retrieved ${squads.length} squads\n`);

      setTestResult(prev => prev + '\nAll tests passed! ✅');
    } catch (error) {
      setTestResult(prev => prev + `\n❌ Test failed: ${error.message}\n`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 bg-gray-100 rounded-lg">
      <h2 className="text-xl font-bold mb-4">Backend Integration Test</h2>
      <button
        onClick={runTests}
        disabled={loading}
        className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-blue-300"
      >
        {loading ? 'Running Tests...' : 'Run Backend Tests'}
      </button>
      <pre className="mt-4 p-4 bg-white rounded border overflow-auto max-h-96">
        {testResult}
      </pre>
    </div>
  );
};

export default BackendTest;