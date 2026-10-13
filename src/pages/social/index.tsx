import React, { useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';

export default function SocialFriendsPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/leaderboard');
  }, [router]);

  return (
    <div className="min-h-screen bg-[#F0FDF4] flex items-center justify-center">
      <Head>
        <title>NexPlay | Community</title>
      </Head>
      <div className="w-6 h-6 border-2 border-[#16A34A] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
