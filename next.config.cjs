/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  // Enable static exports for GitHub Pages
  output: 'export',
};

module.exports = nextConfig;