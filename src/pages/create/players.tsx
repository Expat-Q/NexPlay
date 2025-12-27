// src/pages/create/players.tsx
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/router";
import { useSquadStore } from "@/store/squadStore";
import { usePrivy } from "@privy-io/react-auth";
import { toast } from "react-hot-toast";

import UserSearchInput from "@/components/UserSearchInput";
import FriendsSelectorModal from "@/components/squad/FriendsSelectorModal";

export default function PlayersPage() {
  const router = useRouter();
  const { user } = usePrivy();
  const sport = useSquadStore((s) => s.sport);
  const rosters = useSquadStore((s) => s.rosters);
  const addPlayerToRoster = useSquadStore((s) => s.addPlayerToRoster);
  const removePlayer = useSquadStore((s) => s.removePlayerFromRoster);

  const [handle, setHandle] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const currentRoster = sport ? rosters[sport] || [] : [];

  const addOne = () => {
    const clean = handle.replace(/^@+/, "").trim();
    if (!clean || !sport) return;

    // Prioritize selected avatarUrl, else fallback to Twitter
    const finalAvatar = avatarUrl || `https://unavatar.io/twitter/${encodeURIComponent(clean)}`;

    const p = {
      id: String(Date.now().toString(36) + Math.floor(Math.random() * 999)),
      username: clean,
      avatar: finalAvatar,
      score: Math.floor(60 + Math.random() * 30),
      position: null,
    };
    addPlayerToRoster(p, sport);
    setHandle("");
    setAvatarUrl("");
    toast.success(`Added @${clean}`);
  };

  const handleImportFriends = (friends: any[]) => {
    if (!sport) return;
    friends.forEach(friend => {
      const p = {
        id: String(Date.now().toString(36) + Math.random().toString(36).substr(2, 5)), // Unique ID
        username: friend.username,
        avatar: friend.pfp?.url || null,
        score: Math.floor(60 + Math.random() * 30),
        position: null,
      };
      addPlayerToRoster(p, sport);
    });
    toast.success(`Imported ${friends.length} friends!`);
  };

  return (
    <main className="min-h-screen p-6 bg-[#0f0f0f]">
      {sport && (
        <FriendsSelectorModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          onSelectFriends={handleImportFriends}
          currentRosterIds={currentRoster.map(p => p.id)}
        />
      )}

      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/create/formation"><span className="text-2xl text-white">←</span></Link>
          <h1 className="text-2xl font-extrabold text-white">Add Players — {sport?.toUpperCase()}</h1>
        </div>

        <div className="bg-white p-4 rounded-xl border-4 border-black mb-4">
          <div className="flex flex-col gap-3">
            <div className="flex gap-2 items-start">
              <div className="flex-1">
                <UserSearchInput
                  value={handle}
                  onChange={(val) => {
                    setHandle(val);
                    setAvatarUrl("");
                  }}
                  onSelect={(user) => {
                    setHandle(user.username);
                    setAvatarUrl(user.pfp.url);
                  }}
                  placeholder="@username"
                  className="w-full p-3 rounded-lg border-2 border-black/40"
                />
              </div>
              <button onClick={addOne} className="px-4 py-2 bg-pink-600 text-white rounded-lg font-bold h-[50px]">Add</button>
            </div>

            {/* Import Button */}
            {/* Check if Farcaster is linked (login or linked account) */}
            {/* Import Button */}
            {/* Check if Farcaster is linked (login or linked account) */}
            {/* Import Button */}
            {/* Check if Farcaster is linked (login or linked account) */}
            {/* TODO: Re-enable when Neynar plan is upgraded */}
            {false && (user?.farcaster || user?.linkedAccounts?.some(a => a.type === 'farcaster')) ? (
              <button
                onClick={() => {
                  console.log("[PlayersPage] Import Clicked. Opening Modal... Sport:", sport);
                  setIsImportModalOpen(true);
                }}
                className="w-full py-3 bg-purple-600/10 border-2 border-purple-600 border-dashed rounded-lg text-purple-700 font-bold hover:bg-purple-600/20 transition-all flex items-center justify-center gap-2"
              >
                <span>👥</span> Import from Farcaster
              </button>
            ) : (
              <button
                // We'll define a simple connect handler or just use the global login/link flow if easy, 
                // but since we don't have the full handlers here, let's guide them or import usePrivy link methods
                onClick={() => {
                  // Try to link if authenticated, or login if not
                  // We need linkFarcaster from usePrivy
                  // but we only destructured user. Let's fix that in the import.
                  toast.error("Please go to Profile to Connect Farcaster first!");
                  router.push("/profile");
                }}
                className="w-full py-3 bg-gray-100 border-2 border-gray-300 border-dashed rounded-lg text-gray-500 font-bold hover:bg-gray-200 transition-all flex items-center justify-center gap-2"
              >
                <span>🔌</span> Connect Farcaster to Import
              </button>
            )}
          </div>
        </div>

        <div className="bg-yellow-200 p-4 rounded-xl border-4 border-black">
          <h3 className="font-extrabold mb-3">Roster ({currentRoster.length})</h3>
          {currentRoster.length === 0 ? (
            <p className="text-sm text-black/60">No players yet for {sport}.</p>
          ) : (
            <div className="space-y-3">
              {currentRoster.map((r) => (
                <div key={r.id} className="flex items-center gap-3 p-3 rounded-lg border-2 border-black bg-white">
                  <img src={r.avatar || `https://unavatar.io/${r.username}`} className="w-12 h-12 rounded-full object-cover bg-gray-200" />
                  <div className="flex-1">
                    <div className="font-bold">@{r.username}</div>
                    <div className="text-xs text-black/60">Position: {r.position ?? "—"}</div>
                  </div>
                  <button onClick={() => removePlayer(r.id, sport)} className="px-3 py-1 border-2 border-black rounded font-bold hover:bg-red-50">Remove</button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6">
          <button onClick={() => router.push("/create/positions")} className="w-full py-3 rounded-xl bg-black text-white font-extrabold">Go to Squad Builder</button>
        </div>
      </div>
    </main>
  );
}
