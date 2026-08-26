import React, { useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import OnboardingFlow from '@/components/onboarding/OnboardingFlow';

export default function OnboardingPage() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const isCompleted = localStorage.getItem('bsf_onboarding_completed') === 'true';
      if (isCompleted) {
        router.replace('/');
      }
    }
  }, [router]);

  return (
    <>
      <Head>
        <title>Base Sport Fantasy | Welcome</title>
      </Head>
      <OnboardingFlow onComplete={() => router.push('/')} />
    </>
  );
}
