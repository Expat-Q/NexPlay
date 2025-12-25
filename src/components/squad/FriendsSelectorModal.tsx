import { Dialog, Transition } from '@headlessui/react';
import { Fragment, useState, useEffect } from 'react';
import { usePrivy } from '@privy-io/react-auth';
import { toast } from 'react-hot-toast';
import { getPfpUrl } from '@/utils/pfp';

interface Friend {
  fid: number;
  username: string;
  displayName: string;
  pfp: { url: string };
  bio?: string;
}

interface FriendsSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (friends: Friend[]) => void;
  sport: string;
}

export default function FriendsSelectorModal({ isOpen, onClose, onSelect, sport }: FriendsSelectorModalProps) {
  const { user } = usePrivy();
  const [loading, setLoading] = useState(false);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [selected, setSelected] = useState<Record<number, Friend>>({});
  const [cursor, setCursor] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && user?.farcaster?.fid) {
      loadFriends(true);
    }
  }, [isOpen, user?.farcaster?.fid]);

  const loadFriends = async (reset = false) => {
    try {
      setLoading(true);
      const fid = user?.farcaster?.fid;
      if (!fid) return;

      const url = `/api/farcaster/following?fid=${fid}&limit=50${!reset && cursor ? `&cursor=${cursor}` : ''}`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.users) {
        setFriends(prev => reset ? data.users : [...prev, ...data.users]);
        setCursor(data.nextCursor);
      }
    } catch (e) {
      console.error("Failed to load friends", e);
      toast.error("Could not load Farcaster friends");
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (friend: Friend) => {
    setSelected(prev => {
      const next = { ...prev };
      if (next[friend.fid]) {
        delete next[friend.fid];
      } else {
        next[friend.fid] = friend;
      }
      return next;
    });
  };

  const handleSubmit = () => {
    const values = Object.values(selected);
    if (values.length === 0) return;
    onSelect(values);
    setSelected({});
    onClose();
  };

  const selectedCount = Object.keys(selected).length;

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm" />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <Dialog.Panel className="w-full max-w-2xl transform overflow-hidden rounded-2xl bg-[#13152A] p-6 text-left align-middle shadow-xl transition-all border border-white/10">
                <Dialog.Title
                  as="h3"
                  className="text-lg font-bold leading-6 text-white flex justify-between items-center mb-4"
                >
                  <span>Import from Farcaster</span>
                  <span className="text-xs font-normal text-gray-400 bg-white/5 px-2 py-1 rounded">
                    Following ({friends.length})
                  </span>
                </Dialog.Title>

                <div className="h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {!user?.farcaster?.fid ? (
                    <div className="text-center py-20 text-gray-400">
                      Please sign in with Farcaster to import friends.
                    </div>
                  ) : friends.length === 0 && loading ? (
                    <div className="text-center py-20 text-gray-400">Loading...</div>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {friends.map(friend => {
                        const isSelected = !!selected[friend.fid];
                        return (
                          <div 
                            key={friend.fid}
                            onClick={() => toggleSelect(friend)}
                            className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center gap-3 ${
                              isSelected 
                                ? 'bg-purple-600/20 border-purple-500' 
                                : 'bg-white/5 border-white/5 hover:bg-white/10'
                            }`}
                          >
                            <img 
                              src={getPfpUrl(friend.username, friend.pfp?.url)} 
                              className="w-10 h-10 rounded-full object-cover bg-black"
                              alt={friend.username}
                              onError={(e) => {
                                const t = e.target as HTMLImageElement;
                                t.src = `https://source.boringavatars.com/beam/40/${friend.username}`;
                              }}
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate">{friend.displayName}</div>
                              <div className="text-xs text-gray-400 truncate">@{friend.username}</div>
                            </div>
                            {isSelected && (
                              <div className="ml-auto text-purple-400">✓</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                  
                  {loading && friends.length > 0 && (
                    <div className="text-center py-4 text-xs text-gray-500">Loading more...</div>
                  )}
                  
                  {!loading && cursor && (
                    <button 
                      onClick={() => loadFriends()}
                      className="w-full py-3 mt-4 text-sm text-gray-400 hover:text-white bg-white/5 rounded-lg"
                    >
                      Load More
                    </button>
                  )}
                </div>

                <div className="mt-6 flex justify-between items-center border-t border-white/10 pt-4">
                  <div className="text-sm text-gray-400">
                    {selectedCount} selected
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      className="inline-flex justify-center rounded-lg bg-white/5 px-4 py-2 text-sm font-medium text-white hover:bg-white/10 focus:outline-none focus:visible:ring-2 focus:visible:ring-blue-500 focus:visible:ring-offset-2"
                      onClick={onClose}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="inline-flex justify-center rounded-lg bg-purple-600 px-4 py-2 text-sm font-bold text-white hover:bg-purple-500 focus:outline-none focus:visible:ring-2 focus:visible:ring-purple-500 focus:visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      onClick={handleSubmit}
                      disabled={selectedCount === 0}
                    >
                      Import Selected
                    </button>
                  </div>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
