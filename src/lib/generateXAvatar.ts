// src/lib/generateXAvatar.ts
// Generate a Twitter-like avatar based on username

export function generateXAvatar(username: string): string {
  // Simple hash function to generate consistent colors
  let hash = 0;
  for (let i = 0; i < username.length; i++) {
    hash = username.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  // Generate HSL color similar to Twitter's color palette
  const hue = (hash % 360 + 360) % 360; // Ensure positive hue
  const saturation = 70 + (Math.abs(hash) % 20);
  const lightness = 45 + (Math.abs(hash) % 10);
  
  // Create SVG data URL with Twitter-like styling
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400">
      <rect width="400" height="400" fill="hsl(${hue}, ${saturation}%, ${lightness}%)"/>
      <circle cx="200" cy="170" r="80" fill="white"/>
      <circle cx="200" cy="170" r="50" fill="hsl(${hue}, ${saturation}%, ${lightness}%)"/>
      <path d="M 150 250 Q 200 300 250 250" stroke="white" stroke-width="20" fill="none"/>
    </svg>
  `;
  
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}