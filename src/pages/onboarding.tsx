import React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import OnboardingFlow from '@/components/onboarding/OnboardingFlow';

export default function OnboardingPage() {
  const router = useRouter();

  return (
    <>
      <Head>
        <title>Base Sport Fantasy | Welcome</title>
      </Head>
      <OnboardingFlow onComplete={() => router.push('/')} />
    </>
  );
}
