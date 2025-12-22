// src/pages/create/players.tsx
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/router";
import { useSquadStore } from "@/store/squadStore";

import UserSearchInput from "@/components/UserSearchInput";

export default function PlayersPage() {
  const router = useRouter();
  const sport = useSquadStore((s) => s.sport);
  const rosters = useSquadStore((s) => s.rosters);
  const addPlayerToRoster = useSquadStore((s) => s.addPlayerToRoster);
  const removePlayer = useSquadStore((s) => s.removePlayerFromRoster);

  const [handle, setHandle] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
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
  };

  return (
    <main className="min-h-screen p-6 bg-[#0f0f0f]">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <Link href="/create/formation"><span className="text-2xl text-white">←</span></Link>
          <h1 className="text-2xl font-extrabold text-white">Add Players — {sport?.toUpperCase()}</h1>
        </div>

        <div className="bg-white p-4 rounded-xl border-4 border-black mb-4">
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
        </div>

        <div className="bg-yellow-200 p-4 rounded-xl border-4 border-black">
          <h3 className="font-extrabold mb-3">Roster</h3>
          {currentRoster.length === 0 ? (
            <p className="text-sm text-black/60">No players yet for {sport}.</p>
          ) : (
            <div className="space-y-3">
              {currentRoster.map((r) => (
                <div key={r.id} className="flex items-center gap-3 p-3 rounded-lg border-2 border-black bg-white">
                  <img src={r.avatar} className="w-12 h-12 rounded-full object-cover" />
                  <div className="flex-1">
                    <div className="font-bold">@{r.username}</div>
                    <div className="text-xs text-black/60">Position: {r.position ?? "—"}</div>
                  </div>
                  <button onClick={() => removePlayer(r.id, sport)} className="px-3 py-1 border-2 border-black rounded font-bold">Remove</button>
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
