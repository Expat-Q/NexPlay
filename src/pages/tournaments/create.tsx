import { useEffect } from 'react';
import { useRouter } from 'next/router';

export default function CreateTournamentRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/studio?tab=tournaments');
  }, [router]);

  return (
    <div className="min-h-screen bg-[#070D1B] text-white flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-[#2563EB] border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
