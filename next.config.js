/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    async headers() {
        return [
            {
                source: '/(.*)',
                headers: [
                    {
                        key: 'Content-Security-Policy',
                        value: "frame-ancestors 'self' https://farcaster.xyz https://*.farcaster.xyz https://base.org https://*.base.org;",
                    },
                ],
            },
        ];
    },
};

export default nextConfig;