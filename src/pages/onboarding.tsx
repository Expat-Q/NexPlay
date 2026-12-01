import React, { useEffect } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { usePrivy } from '@privy-io/react-auth';
import OnboardingFlow from '@/components/onboarding/OnboardingFlow';
import { hasAuthToken } from '@/lib/authToken';

export default function OnboardingPage() {
  const router = useRouter();
  const { authenticated, ready } = usePrivy();

  useEffect(() => {
    if (!ready || typeof window === 'undefined') return;
    const hasSession = hasAuthToken() || authenticated;
    if (!router.query.force && hasSession) {
      localStorage.setItem('bsf_onboarding_completed', 'true');
      sessionStorage.setItem('bsf_onboarding_done', 'true');
      router.replace('/?app=true');
    }
  }, [router, router.query.force, authenticated, ready]);

  return (
    <>
      <Head>
        <title>NexPlay | Welcome</title>
      </Head>
      <OnboardingFlow onComplete={() => {
        localStorage.setItem('bsf_onboarding_completed', 'true');
        sessionStorage.setItem('bsf_onboarding_done', 'true');
        router.push('/?app=true');
      }} />
    </>
  );
}
