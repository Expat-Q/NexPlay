// src/lib/fetchXProfile.ts
// Enhanced fetcher for X profiles with more detailed information

export async function fetchXProfile(username: string): Promise<{ 
  name?: string; 
  avatar?: string;
  bio?: string;
  followers?: number;
  following?: number;
  tweets?: number;
}> {
  const u = username.replace(/^@+/, "").trim();
  if (!u) return { name: undefined, avatar: undefined };
  
  // Use unavatar for avatar
  const avatar = `https://unavatar.io/twitter/${encodeURIComponent(u)}`;
  
  // For additional profile data, we would need X API keys
  // For now, we'll return basic information
  return { 
    name: u,
    avatar,
    bio: undefined,
    followers: undefined,
    following: undefined,
    tweets: undefined
  };
}