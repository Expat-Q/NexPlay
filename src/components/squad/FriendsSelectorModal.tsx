
import { Fragment, useState, useEffect } from 'react';
import { Dialog, Transition } from '@headlessui/react';
import { usePrivy } from '@privy-io/react-auth';
import type { Player } from '@/types/index';

interface FriendsSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectFriends: (friends: Player[]) => void;
  currentRosterIds: string[];
}

export default function FriendsSelectorModal({ isOpen, onClose, onSelectFriends, currentRosterIds }: FriendsSelectorModalProps) {
  const { user } = usePrivy();
  const [friends, setFriends] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  // Get Farcaster ID from login or linked accounts
  const farcasterAccount = user?.linkedAccounts?.find(a => a.type === 'farcaster') || user?.farcaster;
  // @ts-ignore - FID might be on subject or fid property depending on object shape
  const farcasterId = farcasterAccount?.fid || farcasterAccount?.subject;

  console.log("[FriendsSelector] Render. isOpen:", isOpen, "FID:", farcasterId);

  useEffect(() => {
    if (isOpen && farcasterId) {
      fetchFriends();
    }
  }, [isOpen, farcasterId]);

  const fetchFriends = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/farcaster/following?fid=${farcasterId}`);
      const data = await res.json();

      console.log("[FriendsSelector] API Response:", data);

      if (!res.ok) {
        console.error("Backend Error Details:", data);
        throw new Error(data.details || data.error || 'Failed to fetch following list');
      }

      setFriends(data.users || []);
    } catch (err: any) {
      console.error(err);
      // Show the actual error message from the backend (e.g. "Missing API Key")
      setError(err.message || 'Could not load friends. Make sure your Farcaster account is linked.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelection = (friend: any) => {
    // Check if already in roster
    if (currentRosterIds.includes(`fc_${friend.fid}`)) return;

    if (selectedIds.includes(friend.fid)) {
      setSelectedIds(prev => prev.filter(id => id !== friend.fid));
    } else {
      setSelectedIds(prev => [...prev, friend.fid]);
    }
  };

  const handleConfirm = () => {
    const selectedFriends = friends
      .filter(f => selectedIds.includes(f.fid))
      .map(f => ({
        id: `fc_${f.fid}`,
        name: f.displayName,
        username: f.username, // Use simple username for PFP lookups
        position: 'Forward', // Default, user can change later
        team: 'Farcaster Friend',
        price: 5000000, // Default price
        score: 0,
        avatar: f.pfp
      }));

    onSelectFriends(selectedFriends as unknown as Player[]);
    onClose();
    setSelectedIds([]);
  };

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <div className="fixed inset-0 bg-black/80" aria-hidden="true" />
        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <Dialog.Panel className="w-full max-w-md transform overflow-hidden rounded-2xl bg-white dark:bg-[#13152A] p-6 text-left align-middle shadow-xl transition-all border border-gray-200 dark:border-white/10">
              <Dialog.Title as="h3" className="text-lg font-bold leading-6 text-gray-900 dark:text-white mb-4">
                Import Farcaster Friends
              </Dialog.Title>

              {!farcasterId ? (
                <div className="text-center py-8">
                  <p className="text-gray-500 mb-4">You need to link your Farcaster account first.</p>
                  <button onClick={onClose} className="px-4 py-2 bg-gray-200 dark:bg-white/10 rounded-lg font-bold">Close</button>
                </div>
              ) : (
                <>
                  <div className="mb-4 h-64 overflow-y-auto pr-2 space-y-2 custom-scrollbar">
                    {loading ? (
                      <div className="text-center py-8 text-gray-500">Loading friends...</div>
                    ) : error ? (
                      <div className="text-center py-8 text-red-500">{error}</div>
                    ) : friends.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">No friends found. Go follow some people on Warpcast!</div>
                    ) : (
                      friends.map(friend => {
                        const isSelected = selectedIds.includes(friend.fid);
                        const isInRoster = currentRosterIds.includes(`fc_${friend.fid}`);

                        return (
                          <div
                            key={friend.fid}
                            onClick={() => !isInRoster && toggleSelection(friend)}
                            className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${isInRoster
                              ? 'opacity-50 border-gray-200 dark:border-white/5 bg-gray-50 dark:bg-white/5'
                              : isSelected
                                ? 'border-purple-500 bg-purple-500/10'
                                : 'border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-white/5'
                              }`}
                          >
                            <img src={friend.pfp} alt={friend.username} className="w-10 h-10 rounded-full" />
                            <div className="flex-1 min-w-0">
                              <div className="font-bold text-sm truncate text-gray-900 dark:text-white">{friend.displayName}</div>
                              <div className="text-xs text-gray-500">@{friend.username}</div>
                            </div>
                            {isInRoster ? (
                              <span className="text-xs text-gray-400 font-medium">Added</span>
                            ) : (
                              <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${isSelected ? 'bg-purple-500 border-purple-500' : 'border-gray-300 dark:border-white/20'
                                }`}>
                                {isSelected && <span className="text-white text-xs">✓</span>}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="flex gap-3 justify-end pt-4 border-t border-gray-200 dark:border-white/10">
                    <button
                      onClick={onClose}
                      className="px-4 py-2 text-sm font-bold text-gray-500 hover:text-gray-700 dark:hover:text-white"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleConfirm}
                      disabled={selectedIds.length === 0}
                      className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg text-sm font-bold disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-lg transition-all"
                    >
                      Import {selectedIds.length > 0 ? `(${selectedIds.length})` : ''}
                    </button>
                  </div>
                </>
              )}
            </Dialog.Panel>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
